import { mix, smoothstep, texture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import {
  BufferGeometry,
  Color,
  DataTexture,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  LinearFilter,
  LinearMipmapLinearFilter,
  MathUtils,
  Mesh,
  MeshBasicNodeMaterial,
  Object3D,
  type PerspectiveCamera,
  PlaneGeometry,
  RepeatWrapping,
  type Texture,
} from 'three/webgpu';

// Short filaments, broad currents and flecks of reflected sky, all tileable.
function currents(rand: () => number) {
  const n = 256,
    data = new Uint8Array(n * n * 4);
  for (const [w, h, channel] of [
    [48, 16, 0],
    [16, 8, 1],
    [138, 96, 2],
  ] as const) {
    const field = Float32Array.from({ length: w * h }, rand);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const u = (i * w) / n,
          v = (j * h) / n;
        const x = Math.floor(u),
          y = Math.floor(v);
        const ix = (x + 1) % w,
          iy = (y + 1) % h;
        const row = (k: number) =>
          MathUtils.lerp(field[x + k * w] ?? 0, field[ix + k * w] ?? 0, u - x);
        data[4 * (i + n * j) + channel] = 255 * MathUtils.lerp(row(y), row(iy), v - y);
      }
  }
  const map = new DataTexture(data, n, n);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = map.needsUpdate = true;
  return map;
}

/** A water sheet folds over the rock, separates into ribbons and atomises below. */
export function cascade(atlas: Texture) {
  let seed = 3185;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const root = new Group();
  root.position.set(260, -174.48, -827);
  const t = uniform(0);
  const map = currents(rand);
  const positions: number[] = [],
    coords: number[] = [],
    indices: number[] = [],
    tints: number[] = [];
  const tint = new Color();
  function ribbon(center: number, width: number, offset: number, steps: number, veil: boolean) {
    const start = positions.length / 3,
      sections = 64;
    const phase = rand() * 6.28,
      speed = 0.93 + rand() * 0.22,
      eddy = rand() * 3 - 1.5;
    for (let j = 0; j <= sections; j++) {
      const s = j / sections;
      // The stream crosses the island, rounds a lip and then accelerates.
      const river = Math.max(0, 0.12 - s) / 0.12;
      const h = Math.max(0, s - 0.12) / 0.88;
      const fall = h * h * 291;
      const fringe = veil && (center < -25.3 || center > 21.3 || width < 0.24);
      const breakup = 0.09 + 0.091 * (0.5 + 0.5 * Math.cos(phase));
      if (fringe && h > breakup + 0.019) break;
      const strand = fringe ? Math.max(0.02, 1 - MathUtils.smoothstep(h, 0, breakup)) : 1;
      for (let i = 0; i <= steps; i++) {
        const w = i / steps - 0.5;
        // Keep the outer foam attached to the channel until it crests.
        // Narrow streams fan out and break away only after leaving the rock.
        const gather = fringe ? 1 - MathUtils.smoothstep(h, 0, 0.1) : 0;
        const x = center * (1 - 0.15 * gather) + width * w * strand;
        const wave = Math.sin(x * 0.68 + h * 8) + Math.sin(x * 1.35 - h * 9 + phase) * 0.45;
        const crest = Math.sin(x * 0.24) * 1.8 + wave * 0.73;
        const side = veil ? Math.sin(phase + h * 14) * h * 4 : h * eddy;
        positions.push(
          x * (1 - river ** 2 * 0.36) +
            Math.sin(river * 6.3) * 1.85 +
            side +
            wave * h * 0.59 +
            Math.sin(phase + h * 6) * 0.33,
          -fall - river ** 6 * 3.35 + 0.18 * wave + 0.19 * offset * (1 - h),
          2 -
            river * 53 +
            crest +
            15 * (1 - Math.exp(-h * 12)) +
            offset * (1 + h) +
            h * 10 +
            wave * 1.46 * h,
        );
        coords.push(
          x * 0.032 + phase,
          (s - 0.12) * 2.1 * speed - river * (0.54 + 0.061 * Math.sin(x * 0.55)),
        );
        const fold = 0.58 + 0.27 * Math.sin(x * 0.73 + h * 6 + phase) + 0.13 * wave;
        tint.setRGB(
          veil ? 1 : 0.72 + 0.53 * fold,
          veil ? 1.08 : 0.83 + 0.29 * fold,
          veil ? 1.06 : 0.91 + 0.14 * fold,
        );
        tints.push(tint.r, tint.g, tint.b);
        const idx = start + j * (steps + 1) + i;
        if (i < steps && j < sections && !(fringe && h + 1 / (sections * 0.88) > breakup + 0.019))
          indices.push(idx, idx + steps + 1, idx + 1, idx + 1, idx + steps + 1, idx + steps + 2);
      }
    }
  }
  ribbon(-2.3, 49.3, -0.65, 90, false);
  ribbon(21.3, 4.35, 1, 7, false);
  ribbon(-27.28, 1.26, -0.38, 6, false);
  for (let i = 0; i < 42; i++)
    ribbon(rand() * 57 - 30, 0.088 + rand() ** 3 * 1.52, rand() * 3.2 + 0.33, 2, true);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(coords, 2));
  geo.setAttribute('color', new Float32BufferAttribute(tints, 3));
  geo.setIndex(indices);
  const water = new MeshBasicNodeMaterial({ side: DoubleSide, vertexColors: true });
  const flow = texture(map, uv().sub(vec2(0, t.mul(0.219))));
  const ripple = texture(
    map,
    uv()
      .mul(vec2(1.63, 2.29))
      .sub(vec2(0, t.mul(0.67))),
  );
  const run = uv().y;
  const froth = smoothstep(-0.2, 0.13, run).mul(smoothstep(0.11, 0.54, run).oneMinus());
  const foam = smoothstep(
    0.32,
    0.98,
    flow.r.mul(0.68).add(flow.g.mul(0.33)).add(ripple.r.mul(0.21)).add(froth.mul(0.15)),
  );
  const pool = smoothstep(-0.092, 0.023, run);
  const ripples = texture(
    map,
    uv()
      .mul(vec2(0.29, 3.8))
      .sub(vec2(0, t.mul(0.35))),
  );
  const base = mix(
    vec3(0.026, 0.114, 0.142),
    vec3(0.135, 0.296, 0.336),
    mix(ripples.r, ripple.g, pool),
  ).add(
    vec3(0.31, 0.28, 0.16)
      .mul(smoothstep(0.65, 0.89, ripples.g))
      .mul(pool.oneMinus()),
  );
  water.colorNode = mix(base, vec3(0.91, 0.94, 0.87), foam.mul(pool.mul(0.78).add(0.22))).add(
    flow.b.mul(froth).mul(0.22),
  );
  root.add(new Mesh(geo, water));

  const mist = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  const puffs = texture(atlas, uv().mul(0.477).add(0.01));
  mist.colorNode = vec4(
    mix(vec3(0.21, 0.38, 0.44), vec3(1.12, 1.08, 0.95), puffs.g),
    puffs.a.mul(0.165),
  );
  const drops = new InstancedMesh(new IcosahedronGeometry(1), new MeshBasicNodeMaterial(), 568);
  const bit = new Object3D();
  const spray = Array.from({ length: drops.count }, (_, i) => {
    const outer = i >= 412;
    const x = outer ? (i % 2 ? -28.4 : 23.3) + (rand() - 0.5) * 3.2 : rand() * 55 - 29;
    drops.setColorAt(
      i,
      tint
        .setHex(i % 5 === 0 ? 0xffe6c6 : i % 3 === 0 ? 0xd4eae6 : 0x9ec2ce)
        .multiplyScalar(1 + rand()),
    );
    return {
      x,
      z: rand() * 8 - 1,
      outer,
      size: rand() ** 3 * 0.23 + 0.054,
      phase: rand(),
      speed: rand() * 0.15 + 0.19,
    };
  });
  const drift = new InstancedMesh(new PlaneGeometry(), mist, 105);
  const sprayClouds = Array.from({ length: drift.count }, () => ({
    x: rand() * 56 - 28,
    jitter: rand(),
    phase: rand(),
    scale: rand() * 0.65 + 0.58,
  }));
  // Positions span the full animated bounds, including the first frame.
  drops.frustumCulled = drift.frustumCulled = false;
  root.add(drops, drift);
  function update(time: number, camera: PerspectiveCamera) {
    t.value = time;
    for (const [i, d] of spray.entries()) {
      const a = (time * d.speed + d.phase) % 1;
      bit.rotation.set(-0.2 * (1 - a), 0, 0.18 * Math.sin(i));
      bit.position.set(
        d.x + Math.sin(a * 6 + i) * a * 1.6,
        d.outer ? -1.07 - 24 * a * a : -a * a * 108 + Math.sin(a * 3.1) * 5,
        d.outer ? d.z + 14 + 9 * a : d.z + 6 + 24 * a,
      );
      bit.scale
        .set(d.size, d.size * (1 + 2.65 * a), d.size)
        .multiplyScalar(d.outer ? Math.sin(a * Math.PI) ** 0.48 : 1 - a * a);
      bit.updateMatrix();
      drops.setMatrixAt(i, bit.matrix);
    }
    drops.instanceMatrix.needsUpdate = true;
    for (const [i, b] of sprayClouds.entries()) {
      const a = (time * 0.212 + b.phase) % 1;
      const low = i % 3 === 0;
      bit.quaternion.copy(camera.quaternion);
      bit.rotateZ(b.phase * 6.28 + a);
      bit.position.set(
        b.x + (b.jitter - 0.5) * a * 23,
        low ? -77 - a * 64 : 0.9 - a * a * 31,
        12 + a * (low ? 21 : 13) + b.jitter * 4,
      );
      const size = Math.sin(a * Math.PI) ** 0.86 * b.scale * (low ? 39 : 9);
      bit.scale.set(size * (0.66 + b.jitter * 0.8), size * (1.24 - b.jitter * 0.54), 1);
      bit.updateMatrix();
      drift.setMatrixAt(i, bit.matrix);
    }
    drift.instanceMatrix.needsUpdate = true;
  }
  return { root, update, map };
}
