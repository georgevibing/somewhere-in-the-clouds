import {
  Break,
  Continue,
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
  rtt,
  screenCoordinate,
  screenUV,
  smoothstep,
  texture3D,
  textureSize,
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
  RGFormat,
  Vector3,
} from 'three/webgpu';
import { banks, type CloudPixels, EROSION_SIZE, WEATHER_SIZE } from './cloud-volume';

export function cloudCover(v: Vector3) {
  let density = Math.max(0, (-v.y - 305) / 126);
  for (const [x, y, z, rx, ry, rz] of banks) {
    const d = ((v.x - x) / rx) ** 2 + ((v.y - y) / ry) ** 2 + ((v.z - z) / rz) ** 2;
    density = Math.max(density, 1 - d);
  }
  return Math.min(1, density);
}

export function atmosphere(pixels: CloudPixels) {
  const noise = new Data3DTexture(pixels.noise, EROSION_SIZE, EROSION_SIZE, EROSION_SIZE);
  noise.format = RedFormat;
  noise.wrapS = noise.wrapT = noise.wrapR = RepeatWrapping;
  noise.magFilter = noise.minFilter = LinearFilter;
  noise.needsUpdate = true;

  const map = new Data3DTexture(pixels.field, ...WEATHER_SIZE);
  map.format = RGFormat;
  map.minFilter = map.magFilter = LinearFilter;
  map.needsUpdate = true;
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

  // Both passes need the ray and the distance to the first opaque surface.
  function sightline(viewZ: Node<'float'>) {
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
    const streaks = texture3D(noise, ray.sub(sun).div(angle.max(0.013)).mul(1.35), 0).r;
    const fog = vec3(0.088, 0.158, 0.219).add(vec3(0.67, 0.345, 0.116).mul(glare));
    return { uv, ray, angle, warmth, horizon, depth, glare, jitter, streaks, fog };
  }

  // March a quarter as many rays. Store only in-scattered light and the
  // fraction of the background visible through the cloud, never the plane.
  function march(viewZ: Node<'float'>) {
    return Fn(() => {
      const { ray, warmth, depth, glare, jitter, streaks, fog } = sightline(viewZ);
      const scatter = vec3(0).toVar();
      const trans = float(1).toVar();
      const stride = float(1730).div(float(samples)).toVar();
      const total = depth.min(1730).toVar();
      const drift = vec3(clock.mul(0.95), clock.mul(0.18), clock.mul(0.42));
      const field = (p: Node<'vec3'>) =>
        texture3D(
          map,
          p
            .add(vec3(8, 6, 608))
            .div(vec3(4096, 1152, 4096))
            .add(0.5),
          0,
        );
      const deck = (p: Node<'vec3'>) => p.y.negate().sub(300).div(129).clamp();
      const fbm = (p: Node<'vec3'>) => texture3D(noise, p, 0).r.sub(0.5);
      const shadow = vec3(0.032, 0.048, 0.083).add(vec3(0.067, 0.033, 0.014).mul(glare));
      const sunny = vec3(0.478, 0.476, 0.486).add(vec3(4.2, 1.61, 0.38).mul(glare));
      const d = jitter.mul(stride).mul(0.066).toVar();
      Loop(samples.mul(3), ({ i }) => {
        If(d.greaterThan(total).or(trans.lessThan(0.01)), () => {
          Break();
        });
        const pos = eye.add(ray.mul(d)).toVar();
        const air = field(pos).toVar();
        // Two trilinear footprints (2 * 44 m) plus rounding margin, then
        // L1 / sqrt(3) bounds the distance from below. Respect the deck too.
        // Only skip full strides. Repeated additions preserve f32 sample locations.
        const empty = air.g.mul(1020).sub(92).div(Math.sqrt(3)).min(pos.y.add(299));
        If(d.greaterThan(40).and(empty.greaterThan(stride.mul(3))), () => {
          for (let k = 0; k < 4; k++) d.addAssign(stride);
          i.addAssign(3);
          Continue();
        });
        const cover = max(air.r, deck(pos)).toVar();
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
            const shade = max(field(ahead).r, deck(ahead))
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
      return vec4(scatter, trans);
    })();
  }

  function composite(
    source: Node<'vec4'>,
    viewZ: Node<'float'>,
    viewAt: (uv: Node<'vec2'>) => Node<'float'>,
  ) {
    const clouds = rtt(march(viewZ), null, null, { depthBuffer: false, resolutionScale: 0.5 });
    const output = Fn(() => {
      const { uv, ray, angle, horizon, depth, jitter, streaks, fog } = sightline(viewZ);
      // Reconstruct from the four surrounding rays. Reject taps that hit
      // another surface so bright clouds cannot bleed over the courier.
      // @ts-expect-error r187 returns uvec2 but TextureSizeNode omits the generic.
      const size = vec2(textureSize(clouds)).toVar();
      const pixel = screenUV.mul(size).sub(0.5).toVar();
      const fraction = fract(pixel).toVar();
      const weighted = vec4(0).toVar();
      const weight = float(0).toVar();
      for (const x of [0, 1]) {
        for (const y of [0, 1]) {
          const tap = pixel
            .floor()
            .add(vec2(x + 0.5, y + 0.5))
            .div(size)
            .toVar();
          const distance = viewAt(tap).sub(viewZ).abs();
          const limit = viewZ.negate().mul(0.16).max(12);
          const wx = x ? fraction.x : fraction.x.oneMinus();
          const wy = y ? fraction.y : fraction.y.oneMinus();
          const w = wx
            .mul(wy)
            .mul(smoothstep(limit, limit.mul(2), distance).oneMinus())
            .toVar();
          weighted.addAssign(clouds.sample(tap).mul(w));
          weight.addAssign(w);
        }
      }
      const weather = weighted.div(weight.max(0.0001)).toVar();
      const trans = weight.lessThan(0.0001).select(1, weather.a);
      const scatter = weather.rgb;
      // A broken high cloud ceiling catches the last light through gaps in the banks.
      const farRay = ray.mul(vec3(1.71, 3.8, 1.71));
      const wisps = texture3D(noise, farRay, 0)
        .r.sub(0.5)
        .add(texture3D(noise, farRay.mul(3.9), 0).r.sub(0.5).mul(0.48))
        .add(texture3D(noise, farRay.mul(9.7), 0).r.sub(0.5).mul(0.25))
        .toVar();
      const halo = exp(angle.mul(-14)).mul(wisps.mul(0.32).add(0.83));
      const sky = mix(vec3(0.014, 0.039, 0.067), vec3(0.104, 0.199, 0.269), horizon)
        .mul(wisps.mul(0.49).add(0.83))
        .add(vec3(0.084, 0.093, 0.12).mul(smoothstep(0.03, 0.49, wisps)))
        .add(vec3(2.94, 0.87, 0.11).mul(halo).mul(streaks.mul(0.48).add(0.76)))
        .add(vec3(8, 3.64, 0.98).mul(exp(angle.mul(-44))))
        .add(vec3(18, 12, 8).mul(smoothstep(0.015, 0.018, angle).oneMinus()));
      // Resolved colour contains fractional coverage at a wing or a cable,
      // even when the depth sample hits the opaque surface. Fill the
      // uncovered portion with sky consistently on both sides of the edge.
      const haze = depth
        .mul(-0.00065)
        .exp()
        .oneMinus()
        .mul(smoothstep(3800, 4800, depth).oneMinus());
      const backdrop = mix(source.rgb, fog.mul(source.a), haze)
        .add(sky.mul(source.a.oneMinus()))
        .toVar();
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
    return { output, clouds };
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
