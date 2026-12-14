import {
  Break,
  dot,
  exp,
  Fn,
  float,
  fract,
  If,
  Loop,
  length,
  max,
  mix,
  normalize,
  screenCoordinate,
  screenUV,
  smoothstep,
  texture3D,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {
  Data3DTexture,
  LinearFilter,
  type Node,
  type PerspectiveCamera,
  RedFormat,
  RepeatWrapping,
  Vector3,
} from 'three/webgpu';

// A tileable 3D fBm field. Each octave interpolates a different lattice into the same volume.
function erosion() {
  const size = 128;
  let seed = 5193;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const values = new Float32Array(size ** 3);
  for (let n = 4; n <= size; n *= 2) {
    const noise = Float32Array.from({ length: n ** 3 }, () => rand() - 0.5);
    const mask = n - 1;
    const weight = 0.71 * (4 / n) ** 0.73;
    let i = 0;
    for (let z = 0; z < size; z++) {
      const w = (z * n) / size,
        iz = Math.floor(w),
        fz = w - iz;
      for (let y = 0; y < size; y++) {
        const v = (y * n) / size,
          iy = Math.floor(v),
          fy = v - iy;
        const a = n * (iy + n * iz),
          b = n * (((iy + 1) & mask) + n * iz);
        const c = n * (iy + n * ((iz + 1) & mask)),
          d = n * (((iy + 1) & mask) + n * ((iz + 1) & mask));
        for (let x = 0; x < size; x++) {
          const u = (x * n) / size,
            ix = Math.floor(u),
            fx = u - ix,
            j = (ix + 1) & mask;
          const lo =
            ((noise[a + ix] ?? 0) * (1 - fx) + (noise[a + j] ?? 0) * fx) * (1 - fy) +
            ((noise[b + ix] ?? 0) * (1 - fx) + (noise[b + j] ?? 0) * fx) * fy;
          const hi =
            ((noise[c + ix] ?? 0) * (1 - fx) + (noise[c + j] ?? 0) * fx) * (1 - fy) +
            ((noise[d + ix] ?? 0) * (1 - fx) + (noise[d + j] ?? 0) * fx) * fy;
          values[i] = (values[i] ?? 0) + ((1 - fz) * lo + fz * hi) * weight;
          i++;
        }
      }
    }
  }
  const tex = new Data3DTexture(
    Uint8Array.from(values, (v) => Math.min(255, Math.max(0, 128 + v * 310))),
    size,
    size,
    size,
  );
  tex.format = RedFormat;
  tex.wrapS = tex.wrapT = tex.wrapR = RepeatWrapping;
  tex.magFilter = tex.minFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// The art-directed banks are ellipsoidal density envelopes, sampled both by gameplay and the GPU.
const banks = [
  [-490, 294, -930, 385, 164, 350],
  [-533, 155, -1309, 168, 96, 210],
  [-272, 152, -724, 103, 58, 112],
  [-194, 123, -751, 65, 53, 89],
  [-119, 89, -601, 43, 36, 76],
  [-166, 78, -592, 39, 38, 67],
  [-156, 0, -1007, 138, 73, 96],
  [-319, -63, -1189, 169, 92, 178],
  [-112, 225, -1146, 155, 67, 171],
  [206, 44, -1490, 318, 81, 132],
  [397, 131, -1189, 204, 83, 169],
  [460, -225, -720, 161, 91, 129],
  [-287, 263, -820, 178, 132, 170],
  [-415, 205, -735, 206, 117, 166],
  [-356, 72, -524, 80, 31, 74],
  [-161, -111, -730, 93, 42, 110],
  [585, 195, -910, 284, 184, 270],
  [946, 348, -1150, 600, 108, 224],
  [7, -167, -675, 113, 36, 108],
  [304, -111, -604, 90, 54, 130],
  [-112, -143, -445, 94, 83, 103],
  [76, -57, -398, 40, 17, 44],
  [-255, -249, -890, 430, 45, 132],
  [387, -272, -917, 210, 120, 186],
  [260, -314, -759, 110, 66, 119],
  [75, -260, -1131, 159, 75, 195],
  [-960, 65, -1430, 290, 120, 390],
  [0, -190, -1740, 950, 81, 460],
  [1650, 22, -900, 880, 200, 880],
  [660, 112, 740, 240, 143, 225],
  [-603, -68, 505, 246, 170, 154],
  [-418, -70, 737, 500, 118, 200],
  [-920, 133, -360, 360, 158, 218],
  [443, -167, 95, 148, 133, 108],
] as const;
export function cloudCover(v: Vector3) {
  let density = Math.max(0, (-v.y - 305) / 126);
  for (const [x, y, z, rx, ry, rz] of banks) {
    const d = ((v.x - x) / rx) ** 2 + ((v.y - y) / ry) ** 2 + ((v.z - z) / rz) ** 2;
    density = Math.max(density, 1 - d);
  }
  return Math.min(1, density);
}

/** A sparse authored map sampled in world space with turbulent erosion in the march. */
function weather() {
  const nx = 256,
    ny = 96,
    nz = 256;
  const pixels = new Uint8Array(nx * ny * nz);
  for (const [x, y, z, w, h, d] of banks) {
    const cx = 128 + x / 16,
      cy = 48 + y / 12,
      cz = 128 + (z + 600) / 16;
    for (let k = Math.max(0, Math.floor(cz - d / 16)); k <= Math.min(nz - 1, cz + d / 16); k++)
      for (let j = Math.max(0, Math.floor(cy - h / 12)); j <= Math.min(ny - 1, cy + h / 12); j++)
        for (
          let i = Math.max(0, Math.floor(cx - w / 16));
          i <= Math.min(nx - 1, cx + w / 16);
          i++
        ) {
          const f =
            1 -
            ((((i - cx) * 16) / w) ** 2 + (((j - cy) * 12) / h) ** 2 + (((k - cz) * 16) / d) ** 2);
          const offset = i + nx * (j + ny * k);
          pixels[offset] = Math.max(pixels[offset] ?? 0, 255 * f);
        }
  }
  const tex = new Data3DTexture(pixels, nx, ny, nz);
  tex.format = RedFormat;
  tex.minFilter = tex.magFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export function atmosphere() {
  const noise = erosion(),
    map = weather();
  const eye = uniform(new Vector3()),
    right = uniform(new Vector3()),
    up = uniform(new Vector3()),
    forward = uniform(new Vector3());
  const inside = uniform(0);
  const clock = uniform(0),
    samples = uniform(92, 'int');
  function update(camera: PerspectiveCamera, t: number, quality: number) {
    const span = Math.tan((camera.fov * Math.PI) / 360);
    eye.value.copy(camera.position);
    right.value
      .set(1, 0, 0)
      .applyQuaternion(camera.quaternion)
      .multiplyScalar(span * camera.aspect);
    up.value.set(0, 1, 0).applyQuaternion(camera.quaternion).multiplyScalar(span);
    camera.getWorldDirection(forward.value);
    clock.value = t;
    inside.value = cloudCover(camera.position);
    samples.value = quality;
  }
  function composite(source: Node<'vec4'>, viewZ: Node<'float'>) {
    return Fn(() => {
      const uv = screenUV.sub(0.5).mul(2);
      const ray = normalize(forward.add(right.mul(uv.x)).sub(up.mul(uv.y))).toVar();
      const sun = normalize(vec3(-0.343, 0.04, -1));
      const angle = length(ray.sub(sun)).toVar();
      const warmth = exp(angle.mul(-7.3));
      const horizon = exp(ray.y.abs().mul(-4.2));
      const depth = viewZ
        .negate()
        .div(max(0.1, dot(ray, forward)))
        .toVar();
      const glare = warmth.mul(mix(0.08, 1, smoothstep(60, 550, depth))).toVar();
      const jitter = fract(dot(screenCoordinate, vec2(0.06711056, 0.00583715)).fract().mul(52.982));
      // A broken high cloud ceiling catches the last light through gaps in the banks.
      const farRay = ray.mul(vec3(1.71, 3.8, 1.71));
      const wisps = texture3D(noise, farRay, 0)
        .r.sub(0.5)
        .add(texture3D(noise, farRay.mul(3.9), 0).r.sub(0.5).mul(0.48))
        .add(texture3D(noise, farRay.mul(9.7), 0).r.sub(0.5).mul(0.25))
        .toVar();
      const halo = exp(angle.mul(-14)).mul(wisps.mul(0.32).add(0.83));
      const streaks = texture3D(noise, ray.sub(sun).div(angle.max(0.013)).mul(1.35), 0).r;
      const sky = mix(vec3(0.014, 0.039, 0.067), vec3(0.104, 0.199, 0.269), horizon)
        .mul(wisps.mul(0.49).add(0.83))
        .add(vec3(0.084, 0.093, 0.12).mul(smoothstep(0.03, 0.49, wisps)))
        .add(vec3(2.94, 0.87, 0.11).mul(halo).mul(streaks.mul(0.48).add(0.76)))
        .add(vec3(8, 3.64, 0.98).mul(exp(angle.mul(-44))))
        .add(vec3(18, 12, 8).mul(smoothstep(0.015, 0.018, angle).oneMinus()));
      const fog = vec3(0.088, 0.158, 0.219).add(vec3(0.67, 0.345, 0.116).mul(glare));
      const backdrop = mix(
        mix(source.rgb, fog, depth.mul(-0.00065).exp().oneMinus()),
        sky.mul(source.a.oneMinus()).add(source.rgb),
        smoothstep(3800, 4800, depth),
      ).toVar();
      const scatter = vec3(0).toVar();
      const trans = float(1).toVar();
      const stride = float(1730).div(float(samples)).toVar();
      const total = depth.min(1730).toVar();
      const drift = vec3(clock.mul(0.95), clock.mul(0.18), clock.mul(0.42));
      const coverage = (p: Node<'vec3'>) =>
        max(
          texture3D(
            map,
            p
              .add(vec3(8, 6, 608))
              .div(vec3(4096, 1152, 4096))
              .add(0.5),
            0,
          ).r,
          p.y.negate().sub(300).div(129).clamp(),
        );
      const fbm = (p: Node<'vec3'>) => texture3D(noise, p, 0).r.sub(0.5);
      const shadow = vec3(0.032, 0.048, 0.083).add(vec3(0.067, 0.033, 0.014).mul(glare));
      const sunny = vec3(0.478, 0.476, 0.486).add(vec3(4.2, 1.61, 0.38).mul(glare));
      const d = jitter.mul(stride).mul(0.066).toVar();
      Loop(samples.mul(3), () => {
        If(d.greaterThan(total).or(trans.lessThan(0.01)), () => {
          Break();
        });
        const pos = eye.add(ray.mul(d)).toVar();
        const cover = coverage(pos).toVar();
        const stepSize = mix(stride, stride.mul(0.34), smoothstep(0.0, 0.015, cover))
          .mul(mix(0.36, 1, smoothstep(0, 40, d)))
          .toVar();
        d.addAssign(stepSize);
        If(cover.greaterThan(0.015), () => {
          const f = pos.sub(drift).div(312).toVar();
          const puff = fbm(f)
            .mul(1.21)
            .add(fbm(f.mul(3.84)).mul(0.75))
            .add(fbm(f.mul(13)).mul(0.31))
            .toVar();
          const rho = cover
            .add(puff)
            .sub(0.444)
            .clamp()
            .mul(smoothstep(0.015, 0.27, cover))
            .mul(smoothstep(3, 26, d))
            .toVar();
          If(rho.greaterThan(0), () => {
            const lightDir = vec3(-0.59, 0.65, -0.47);
            const nearby = fbm(f.add(lightDir.mul(0.034)))
              .mul(1.21)
              .add(fbm(f.mul(3.84).add(lightDir.mul(0.13))).mul(0.75))
              .add(cover)
              .sub(0.419)
              .clamp();
            const ahead = pos.add(lightDir.mul(44));
            const shade = coverage(ahead)
              .add(fbm(f.add(lightDir.mul(0.142))).mul(1.25))
              .sub(0.36)
              .clamp();
            const lighting = exp(shade.mul(-4.42).sub(nearby.mul(3.9)).sub(rho.mul(0.32)));
            const edge = glare.mul(glare).mul(nearby.mul(-5.4).exp()).mul(streaks);
            const sample = mix(
              mix(shadow, sunny, lighting).add(vec3(2.94, 1.25, 0.32).mul(edge)),
              fog,
              d
                .mul(0.00012)
                .add(smoothstep(0, 110, d).oneMinus().mul(0.31))
                .clamp(),
            );
            const absorption = exp(rho.mul(stepSize).mul(-0.072)).oneMinus().toVar();
            scatter.addAssign(sample.mul(absorption).mul(trans));
            trans.mulAssign(absorption.oneMinus());
          });
        });
      });
      // Nearby wisps are lit by the ceiling even when the sun itself is
      // occluded. Parallax comes from sampling at two different distances.
      If(inside.greaterThan(0.08), () => {
        const anchor = eye.sub(drift);
        const veil = fbm(anchor.add(ray.mul(27)).div(102))
          .add(fbm(anchor.add(ray.mul(56)).div(67)).mul(0.56))
          .add(fbm(anchor.add(ray.mul(39)).div(21)).mul(0.27));
        const silver = smoothstep(-0.49, 0.64, veil.add(ray.y.mul(0.68)));
        const energy = trans
          .oneMinus()
          .mul(smoothstep(0.08, 0.71, inside))
          .mul(smoothstep(9, 73, depth));
        const scatterColor = mix(vec3(0.034, 0.074, 0.132), vec3(0.47, 0.454, 0.448), silver).add(
          vec3(1.3, 0.63, 0.14).mul(warmth).mul(silver),
        );
        scatter.addAssign(scatterColor.mul(energy).mul(0.68));
      });
      const vignette = smoothstep(0.38, 1.5, length(uv)).mul(-0.31).add(1);
      return vec4(
        backdrop
          .mul(trans)
          .add(scatter)
          .add(
            vec3(0.34, 0.136, 0.026)
              .mul(halo)
              .mul(streaks)
              .mul(smoothstep(450, 1600, depth)),
          )
          .add(vec3(0.003, 0.004, 0.0065))
          .mul(vignette)
          .add(jitter.sub(0.5).mul(0.0025)),
        1,
      );
    })();
  }
  return {
    composite,
    update,
    dispose: () => {
      map.dispose();
      noise.dispose();
    },
  };
}
