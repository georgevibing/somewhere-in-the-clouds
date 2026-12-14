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
  type Node,
  PCFShadowMap,
  type PerspectiveCamera,
  RenderPipeline,
  type Scene,
  WebGPURenderer,
} from 'three/webgpu';
import type { Settings } from '../core/settings';
import { atmosphere } from './atmosphere';
import type { CloudPixels } from './cloud-volume';
import { drawingRatio, FrameBudget } from './frame-budget';
import { skylight } from './skylight';

export async function initRenderer(canvas: HTMLCanvasElement, forceWebGL: boolean, touch = false) {
  // Only the final fullscreen composite renders to the canvas.
  const renderer = new WebGPURenderer({ canvas, antialias: !touch, depth: false, forceWebGL });
  await renderer.init();
  const backend =
    'isWebGPUBackend' in renderer.backend && renderer.backend.isWebGPUBackend ? 'webgpu' : 'webgl2';
  console.info(`[render] backend=${backend}${forceWebGL ? ' (forced)' : ''}`);
  return { renderer, backend, canvas, touch };
}

export function createGfx(
  { renderer, backend, canvas, touch }: Awaited<ReturnType<typeof initRenderer>>,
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
  const lightweight = touch || backend === 'webgl2';
  const budget = new FrameBudget(touch);
  budget.select(settings.quality);
  // Postprocessing reads resolved color and scene depth, never raw MSAA color.
  const scenePass = pass(
    scene,
    camera,
    lightweight ? { samples: 0 } : { storeMultisampledColorBuffer: false },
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
  // The lightweight path has no multisampled scene pass. Reuse the four taps above to
  // soften subpixel movement of nearby rigging without another render pass.
  const base = mix(
    color,
    soft,
    mix(lightweight ? 0.28 : 0, 0.69, smoothstep(35, 180, viewZ.negate())),
  );
  const depth = scenePass.getTextureNode('depth');
  // r187 supports reconstructing normals from depth. Its typings require a texture.
  // @ts-expect-error Three accepts null for the depth-only normal path.
  const gi = lightweight ? null : ssgi(color, depth, null, camera);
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
  const viewAt = (uv: Node<'vec2'>) =>
    perspectiveDepthToViewZ(depth.sample(uv).r, float(camera.near), float(camera.far));
  const { output: image, clouds: weather } = sky.composite(shaded, viewZ, viewAt);
  // Keep translucent steam above the cloud march. Fade it against the opaque depth buffer.
  const smokePass = pass(particles, camera, { samples: 0, depthBuffer: false });
  const z = viewAt(screenUV);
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
    height = 0,
    dirty = true;
  const resize = () => {
    const level = budget.level;
    if (gi) {
      gi.resolutionScale = level.gi;
      gi.sliceCount.value = level.slices;
      gi.stepCount.value = level.steps;
    }
    light.setResolutionScale(level.gi);
    const { clientWidth, clientHeight } = canvas;
    if (!clientWidth || !clientHeight) return;
    const density = capture
      ? 1
      : drawingRatio(level, clientWidth, clientHeight, devicePixelRatio || 1);
    // A settings change and ResizeObserver can report the same dimensions.
    // Reassigning the canvas size would clear a frame we just presented.
    if (clientWidth === width && clientHeight === height && renderer.getPixelRatio() === density)
      return;
    width = clientWidth;
    height = clientHeight;
    dirty = true;
    renderer.setDrawingBufferSize(width, height, density);
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
  };
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  window.addEventListener('resize', resize);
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
      } else {
        // On WebGL2 a browser paint can arrive while the hidden view is
        // still rendering. Poll a fence without blocking the loading UI.
        const gl = canvas.getContext('webgl2');
        const fence = gl?.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (gl && fence) {
          gl.flush();
          while (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED)
            await new Promise<void>((ready) => requestAnimationFrame(() => ready()));
          gl.deleteSync(fence);
        }
      }
      // Submission and browser presentation are separate. Let the browser
      // present the frame before advancing the first physics tick.
      await new Promise<void>((ready) =>
        requestAnimationFrame(() => requestAnimationFrame(() => ready())),
      );
    },
    get dirty() {
      return dirty;
    },
    qualityChanged() {
      budget.select(settings.quality);
      resize();
      dirty = true;
    },
    sample(seconds: number) {
      if (budget.sample(seconds)) resize();
    },
    render(t: number) {
      const level = budget.level;
      sky.update(camera, t, lightweight ? level.fallback : level.sky);
      renderer.info.reset();
      pipeline.render();
      dirty = false;
    },
    dispose() {
      observer.disconnect();
      window.removeEventListener('resize', resize);
      sky.dispose();
      weather.dispose();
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
