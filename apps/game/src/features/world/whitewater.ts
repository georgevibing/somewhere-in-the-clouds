import {
  attribute,
  cameraPosition,
  mix,
  normalWorldGeometry,
  positionLocal,
  positionWorld,
  reflect,
  smoothstep,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MathUtils,
  MeshBasicNodeMaterial,
  RepeatWrapping,
} from 'three/webgpu';

// Pack two wave slopes, fine bubbles and a broad rolling height field in one
// seamless tile. Derive slopes before mip filtering so distant ripples settle.
function currents(random: () => number) {
  const size = 256;
  const data = new Uint8ClampedArray(size * size * 4);
  const height = new Float32Array(size * size);
  for (let cells = 8; cells <= 128; cells *= 2) {
    const field = Float32Array.from({ length: cells * cells }, () => random() - 0.5);
    const scale = (8 / cells) ** 0.78;
    for (let i = 0; i < size * size; i++) {
      const u = ((i % size) * cells) / size,
        v = (Math.floor(i / size) * cells) / size;
      const x = Math.floor(u),
        y = Math.floor(v),
        xx = (x + 1) % cells,
        yy = (y + 1) % cells;
      const dx = MathUtils.smoothstep(u - x, 0, 1),
        dy = MathUtils.smoothstep(v - y, 0, 1);
      const row = (k: number) =>
        MathUtils.lerp(field[x + k * cells] ?? 0, field[xx + k * cells] ?? 0, dx);
      const h = MathUtils.lerp(row(y), row(yy), dy) * scale;
      height[i] = (height[i] ?? 0) + h;
      if (cells === 32) data[i * 4 + 2] = 128 + 702 * h;
    }
  }
  const at = (x: number, y: number) => height[(x & (size - 1)) + size * (y & (size - 1))] ?? 0;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = 4 * (x + y * size);
      data[i] = 128 + 640 * (at(x - 1, y) - at(x + 1, y));
      data[i + 1] = 128 + 640 * (at(x, y - 1) - at(x, y + 1));
      data[i + 3] = 128 + 203 * at(x, y);
    }
  const map = new DataTexture(data, size, size);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = map.needsUpdate = true;
  return map;
}

export function whitewater(random: () => number) {
  const map = currents(random);
  const clock = uniform(0);
  const material = new MeshBasicNodeMaterial({ transparent: true });
  const mask = attribute('water', 'vec4');
  const shore = mask.x.mul(mask.w.oneMinus()),
    fold = mask.y,
    under = mask.z,
    tongue = mask.w;
  const run = uv().y;
  const drop = smoothstep(-0.2, 1.35, run);
  const crest = smoothstep(-1.6, 0.27, run).mul(smoothstep(0.65, 2.1, run).oneMinus());
  const flow = vec2(uv().x, run.sub(clock).mul(9.8));
  const swell = texture(map, flow.mul(vec2(0.021, 0.019)), 0);
  const turbulence = swell.a.sub(0.5).mul(drop.mul(0.56).add(0.74)).mul(tongue.mul(-0.4).add(1));
  const gust = flow.y.mul(0.44).add(uv().x.mul(0.36)).sin().mul(0.22);
  material.positionNode = positionLocal.add(
    vec3(
      gust.add(turbulence).mul(drop),
      turbulence.mul(drop.oneMinus()).mul(0.76),
      turbulence.add(gust).mul(drop),
    ),
  );

  // Shear the fine lacing through slower eddies. V is flight time rather than
  // metres, so the very same patches can travel over the brink and elongate.
  const eddies = texture(
    map,
    uv()
      .mul(vec2(0.014, 0.21))
      .sub(vec2(0, clock.mul(0.115))),
  );
  const warp = vec2(swell.a.sub(0.5).mul(1.08), eddies.a.sub(0.5).mul(2.25));
  const threads = texture(map, flow.add(warp).mul(vec2(0.039, 0.018)));
  const froth = texture(
    map,
    flow
      .mul(vec2(0.092, 0.057))
      .add(warp.mul(0.077))
      .sub(vec2(0, clock.mul(0.071))),
  );
  const ripple = texture(
    map,
    flow
      .mul(vec2(0.043, 0.167))
      .add(warp.mul(0.095))
      .add(vec2(0, clock.mul(0.67))),
  );
  const grain = texture(map, flow.mul(vec2(0.21, 0.14)).add(warp.mul(0.121)));
  const bubbles = froth.b.mul(0.32).add(grain.a.mul(0.25)).add(froth.a.mul(0.43));
  const plume = threads.a.mul(0.57).add(bubbles.mul(0.25)).add(swell.a.mul(0.18));
  const lather = texture(map, flow.mul(vec2(0.29, 0.061)).add(warp.mul(0.083)));
  const lace = plume.mul(0.61).add(threads.b.mul(0.19)).add(lather.a.mul(0.2));
  const churn = shore
    .mul(0.41)
    .add(crest.mul(0.175))
    .add(drop.mul(0.267))
    .add(fold.mul(0.152))
    .add(tongue.mul(0.049))
    .sub(under.mul(0.16));
  const foam = smoothstep(0.68, 1.075, lace.add(churn));
  const flecks = smoothstep(0.755, 0.93, bubbles.add(churn.mul(0.25)));
  const micro = mix(ripple.rg, threads.rg, drop).sub(0.5).add(froth.rg.sub(0.5).mul(0.44));
  const normal = normalWorldGeometry
    .add(vec3(micro.x, micro.y.mul(drop), micro.y.mul(drop.oneMinus())).mul(0.7))
    .normalize();
  const eye = cameraPosition.sub(positionWorld).normalize();
  const ray = reflect(eye.negate(), normal);
  const fresnel = normal.dot(eye).saturate().oneMinus().pow(3);
  const sun = ray.dot(vec3(-0.33, 0.15, -0.932)).saturate();
  const light = normal
    .dot(vec3(-0.49, 0.41, -0.78))
    .mul(0.5)
    .add(0.5);
  const shade = smoothstep(-6.3, -1.5, run).mul(0.58).add(0.42).mul(under.mul(-0.52).add(1));
  const deep = mix(vec3(0.005, 0.031, 0.048), vec3(0.016, 0.155, 0.145), eddies.a);
  const body = mix(deep, vec3(0.051, 0.245, 0.255), fold.mul(drop).mul(0.77))
    .mul(shade)
    .mul(light.add(0.51))
    .add(vec3(0.08, 0.19, 0.175).mul(plume.mul(crest)));
  const sky = vec3(0.39, 0.57, 0.71).mul(ray.y.mul(0.45).add(0.55));
  // The two lit bays facing the spring reflect as broken amber glimmers.
  const bay = (x: number, z: number) =>
    ray
      .dot(vec3(x, -161, z).sub(positionWorld).normalize())
      .saturate()
      .pow(104);
  const windowLight = bay(258, -888)
    .add(bay(271, -880))
    .mul(smoothstep(-5, -1.7, run).oneMinus());
  const reflection = sky
    .mul(fresnel.mul(0.51).add(0.086))
    .add(vec3(1, 0.62, 0.26).mul(sun.pow(23).mul(0.37).add(sun.pow(210).mul(3.2))))
    .mul(shade)
    .add(vec3(1.32, 0.6, 0.18).mul(windowLight));
  const glint = smoothstep(0.73, 0.97, ripple.a.add(micro.y.mul(0.33))).mul(drop.oneMinus());
  const clear = body.add(reflection).add(vec3(0.27, 0.41, 0.42).mul(glint));
  const white = mix(
    vec3(0.18, 0.34, 0.4),
    vec3(1.15, 1.11, 0.96),
    light.mul(0.69).add(bubbles.mul(0.53)),
  )
    .mul(shade)
    .mul(lather.a.mul(0.33).add(0.84));
  const surface = mix(clear, white, foam).add(vec3(0.47, 0.5, 0.44).mul(flecks));
  // Dense folds carry further than the thinner filaments beside them.
  // Finish the fade even for the longest fold before the last ring.
  const erosion = run
    .add(threads.a.sub(0.5).mul(1.15))
    .add(swell.a.sub(0.5).mul(0.91))
    .sub(fold.sub(0.5).mul(1.24));
  const veil = smoothstep(2.48, 4.87, erosion)
    .oneMinus()
    .mul(smoothstep(4.8, 5.78, run).oneMinus());
  // Fine gaps stretch and drift with each filament, even under a moving camera.
  const spray = texture(map, flow.mul(vec2(0.46, 1.08)).add(warp.mul(0.19)), 0);
  const threshold = smoothstep(0.12, 0.88, spray.a.mul(0.71).add(spray.b.mul(0.29)));
  const suspended = smoothstep(2.1, 3.4, run);
  // Enough scattered light must survive the fade on fragments that still
  // write depth, otherwise the occluded sky reads as black spray.
  const floor = suspended.mul(0.54);
  material.alphaTestNode = floor.add(threshold.mul(suspended.mul(0.42)));
  const haze = vec3(0.39, 0.47, 0.52);
  const color = mix(haze, surface, veil.mul(veil));
  material.colorNode = vec4(color, mix(floor, 1, veil));

  // Sparse outer ribbons must not cut off the clouds seen through them,
  // especially when the courier dives past their tips on the scenic route.
  const fringe = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  fringe.positionNode = material.positionNode;
  const taper = smoothstep(0.06, 0.92, mask.x.add(bubbles.sub(0.5).mul(1.68)));
  const emerge = smoothstep(0.06, 0.75, run.add(threads.a.sub(0.5).mul(0.35)));
  const edge = normalWorldGeometry.dot(eye).saturate();
  const density = veil.mul(taper.oneMinus()).mul(emerge).mul(edge.mul(0.6).add(0.4));
  fringe.colorNode = vec4(color, density);
  return { material, fringe, map, clock };
}
