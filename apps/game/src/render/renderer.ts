import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ssgi } from 'three/addons/tsl/display/SSGINode.js';
import {
  float,
  mix,
  pass,
  perspectiveDepthToViewZ,
  positionView,
  screenSize,
  screenUV,
  smoothstep,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {
  ACESFilmicToneMapping,
  type MeshBasicNodeMaterial,
  PCFShadowMap,
  type PerspectiveCamera,
  RenderPipeline,
  type Scene,
  WebGPURenderer,
} from 'three/webgpu';
import type { Settings } from '../core/settings';
import { atmosphere } from './atmosphere';
import type { CloudPixels } from './cloud-volume';
import { skylight } from './skylight';

const samples = [32, 56, 92, 126];
const fallbackSteps = [18, 26, 39, 54];
export async function initRenderer(canvas: HTMLCanvasElement, forceWebGL: boolean) {
  // Only the final fullscreen composite renders to the canvas.
  const renderer = new WebGPURenderer({ canvas, antialias: true, depth: false, forceWebGL });
  await renderer.init();
  const backend =
    'isWebGPUBackend' in renderer.backend && renderer.backend.isWebGPUBackend ? 'webgpu' : 'webgl2';
  console.info(`[render] backend=${backend}${forceWebGL ? ' (forced)' : ''}`);
  return { renderer, backend, canvas };
}

export function createGfx(
  { renderer, backend, canvas }: Awaited<ReturnType<typeof initRenderer>>,
  clouds: CloudPixels,
  capture: boolean,
  settings: Settings,
  scene: Scene,
  camera: PerspectiveCamera,
  particles: Scene,
  steam: MeshBasicNodeMaterial,
  mist: MeshBasicNodeMaterial,
  haze: MeshBasicNodeMaterial,
) {
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.info.autoReset = false;
  const sky = atmosphere(clouds);
  const probe = skylight();
  scene.environment = probe;
  scene.environmentIntensity = 0.81;
  const pipeline = new RenderPipeline(renderer);
  const legacy = backend === 'webgl2';
  // Postprocessing reads resolved color and scene depth, never raw MSAA color.
  const scenePass = pass(
    scene,
    camera,
    legacy ? { samples: 0 } : { storeMultisampledColorBuffer: false },
  );
  const color = scenePass.getTextureNode();
  const light = bloom(color, 0.2, 0.52, 1.08);
  // Soften the finest details in the distant skyline. Keep the plane and
  // nearby traffic in focus and avoid pulling bright sky across silhouettes.
  const viewZ = scenePass.getViewZNode();
  const far = smoothstep(48, 780, viewZ.negate());
  const radius = mix(0.51, 0.93, far);
  const a = vec2(0.84, 0.42).mul(radius).div(screenSize);
  const b = vec2(-0.42, 0.84).mul(radius).div(screenSize);
  const soft = color
    .sample(screenUV.add(a))
    .add(color.sample(screenUV.sub(a)))
    .add(color.sample(screenUV.add(b)))
    .add(color.sample(screenUV.sub(b)))
    .mul(0.25);
  const base = mix(color, soft, smoothstep(35, 180, viewZ.negate()).mul(0.69));
  const depth = scenePass.getTextureNode('depth');
  // r187 supports reconstructing normals from depth. Its typings require a texture.
  // @ts-expect-error Three accepts null for the depth-only normal path.
  const gi = backend === 'webgpu' ? ssgi(color, depth, null, camera) : null;
  let shaded = vec4(base.rgb, base.a);
  if (gi) {
    gi.useTemporalFiltering = false;
    gi.radius.value = 1.05;
    gi.thickness.value = 0.42;
    gi.aoIntensity.value = 1.9;
    gi.giIntensity.value = 2.1;
    gi.backfaceLighting.value = 0.19;
    const visibility = gi.getAONode().r;
    const bounce = gi.getGINode().rgb.min(vec3(0.62, 0.54, 0.45));
    const occlusion = mix(vec3(0.22, 0.19, 0.2), vec3(1), visibility);
    shaded = vec4(base.rgb.mul(occlusion).add(bounce.mul(base.rgb.add(0.055)).mul(base.a)), base.a);
  }
  const image = sky.composite(shaded, viewZ);
  // Keep translucent steam above the cloud march. Fade it against the opaque depth buffer.
  const smokePass = pass(particles, camera, { samples: 0, depthBuffer: false });
  const z = perspectiveDepthToViewZ(
    scenePass.getTextureNode('depth').sample(screenUV).r,
    float(camera.near),
    float(camera.far),
  );
  steam.opacityNode = smoothstep(-0.04, 0.19, positionView.z.sub(z)).mul(
    smoothstep(0.32, 1.72, positionView.z.negate()),
  );
  haze.opacityNode = steam.opacityNode;
  // The plume of spray is much larger than a puff of steam. Feather its
  // intersection with the rock and let the sky take over in the distance.
  mist.opacityNode = smoothstep(0, 4, positionView.z.sub(z))
    .mul(smoothstep(1, 13, positionView.z.negate()))
    .mul(smoothstep(130, 760, positionView.z.negate()).oneMinus());
  const fumes = smokePass.getTextureNode();
  pipeline.outputNode = image.mul(fumes.a.oneMinus()).add(fumes).add(light);
  let width = 0,
    height = 0;
  const resize = () => {
    if (gi) {
      gi.resolutionScale = [0.25, 0.36, 0.5, 0.5][settings.quality] ?? 0.5;
      gi.sliceCount.value = settings.quality > 1 ? 3 : 2;
      gi.stepCount.value = [3, 4, 6, 8][settings.quality] ?? 6;
    }
    const ratio = capture ? 1 : Math.min(devicePixelRatio || 1, 1.75);
    const scales = [0.58, 0.78, 1, 1];
    const density = ratio * (scales[settings.quality] ?? 1);
    const { clientWidth, clientHeight } = canvas;
    // A settings change and ResizeObserver can report the same dimensions.
    // Reassigning the canvas size would clear a frame we just presented.
    if (clientWidth === width && clientHeight === height && renderer.getPixelRatio() === density)
      return;
    width = clientWidth;
    height = clientHeight;
    renderer.setDrawingBufferSize(width, height, density);
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
  };
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  return {
    renderer,
    backend,
    // During loading, let the browser finish the close view before
    // submitting the opening frame. Never wait during the flight loop.
    async presentLoadingFrame() {
      if ('device' in renderer.backend) {
        const device = renderer.backend.device as {
          queue: { onSubmittedWorkDone(): Promise<void> };
        };
        await device.queue.onSubmittedWorkDone();
      }
      // Submission and browser presentation are separate. Let the browser
      // present the frame before advancing the first physics tick.
      await new Promise<void>((ready) =>
        requestAnimationFrame(() => requestAnimationFrame(() => ready())),
      );
    },
    resize,
    render(t: number) {
      sky.update(camera, t, (legacy ? fallbackSteps : samples)[settings.quality] ?? 92);
      renderer.info.reset();
      pipeline.render();
    },
    dispose() {
      observer.disconnect();
      sky.dispose();
      scene.environment = null;
      probe.dispose();
      gi?.dispose();
      light.dispose();
      smokePass.dispose();
      scenePass.dispose();
      pipeline.dispose();
      renderer.dispose();
    },
  };
}
