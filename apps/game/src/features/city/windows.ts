import {
  atan,
  attribute,
  cameraPosition,
  mix,
  normalWorldGeometry,
  positionWorld,
  reflect,
  smoothstep,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
} from 'three/tsl';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { reflectedPort, stainedGlass } from './glazes';
import { rooms } from './rooms';

/** A single opaque pane shades the glass and the shallow stage behind it.
 * The bench, visitor and far wall recede at different rates as the pilot banks.
 * No per-room meshes, render targets or transparency sorting. */
export function windows() {
  const clock = uniform(0);
  const atlas = rooms();
  const glass = stainedGlass();
  const horizon = reflectedPort();
  const material = new MeshStandardNodeMaterial({ metalness: 0.21 });
  const lamp = attribute('roomLight', 'vec4');
  const fanlight = lamp.w.negate().saturate();
  const seed = lamp.w.max(0);
  const bay = seed.mul(8).floor();
  const tile = vec2(bay.mod(4), bay.div(4).floor());
  const scale = vec2(0.25, 0.5);
  const normal = normalWorldGeometry;
  const eye = cameraPosition.sub(positionWorld).normalize();
  const facing = normal.dot(eye).saturate();
  const side = normal.cross(eye).y;
  const view = vec2(side, eye.y.mul(0.55)).div(facing.add(0.45));
  const pane = texture(glass, uv());
  const warp = pane.g.sub(0.5);
  const opening = uv().sub(0.5).mul(0.83).add(0.5).add(warp.mul(0.017));
  const back = texture(atlas, tile.add(opening.sub(view.mul(0.36)).clamp(0.02, 0.98)).mul(scale));
  const desk = texture(atlas, tile.add(opening.sub(view.mul(0.084)).clamp(0.02, 0.98)).mul(scale));

  // The return happens out of sight, with the cap facing into the new stride.
  const phase = clock.mul(seed.mul(0.24).add(0.31)).add(seed.mul(53));
  const stride = phase.mul(22);
  const walk = phase.sin().mul(0.78);
  const flip = phase.cos().sign();
  const sway = stride.sin().mul(0.011);
  const person = opening
    .sub(view.mul(0.18))
    .sub(0.5)
    .sub(vec2(walk.add(sway), stride.mul(2).cos().mul(0.006)))
    .mul(vec2(flip, 1))
    .add(0.5);
  const profile = texture(atlas, tile.add(person.clamp(0.025, 0.975)).mul(scale)).a;
  // Only half the workshops have a passerby. Occlude them at the near bench.
  const visitor = profile.mul(seed.mul(11).fract().step(0.5));
  const pulse = clock.mul(2.7).add(seed.mul(96)).sin().mul(0.047).add(1);
  const wall = back.r.mul(1.14).add(back.b.mul(0.66).mul(pulse));
  const room = mix(0.032, mix(wall, 0.034, visitor), desk.g);
  const light = mix(room, pane.g.mul(0.4).add(0.55), fanlight);
  const lit = lamp.rgb
    .mul(vec3(1.08, 0.8, 0.45))
    .mul(light)
    .add(
      vec3(0.9, 0.62, 0.24)
        .mul(back.b.pow(4))
        .mul(lamp.r)
        .mul(visitor.oneMinus())
        .mul(desk.g)
        .mul(fanlight.oneMinus()),
    );

  // Specular light comes from the scene's sky probe. Tint its horizon with
  // nearby roof shadows and a broken band of cloud reflected in wavy glass.
  const ray = reflect(eye.negate(), normal);
  const azimuth = atan(ray.z, ray.x)
    .div(2 * Math.PI)
    .add(warp.mul(0.009));
  const elevation = ray.y.mul(0.55).add(0.49).add(warp.mul(0.115)).clamp(0.01, 0.99);
  const port = texture(horizon, vec2(azimuth, elevation));
  const fresnel = facing.oneMinus().pow(3);
  const slope = smoothstep(0.05, 0.84, side.abs());
  const sheen = smoothstep(0.45, 0.93, uv().y.add(uv().x.sub(0.5).mul(side).mul(0.45)));
  // The train shed uses blue-green wired glass. At a grazing angle the
  // sky and the lights in the opposite roofs take over from the interior.
  const vault = fanlight.mul(smoothstep(0.06, 0.19, lamp.b.sub(lamp.r)));
  const strength = slope
    .mul(0.26)
    .add(sheen.mul(0.28))
    .add(fresnel.mul(0.4))
    .add(0.05)
    .mul(fanlight.mul(0.68).oneMinus())
    .add(vault.mul(fresnel.mul(0.34).add(0.46)));
  const reflection = vec3(0.2, 0.42, 0.74)
    .mul(port.r)
    .add(vec3(0.57, 0.64, 0.74).mul(port.g))
    .add(vec3(0.93, 0.43, 0.16).mul(port.b))
    .mul(strength);
  const brass = vec3(0.033, 0.012, 0.008).add(vec3(0.29, 0.135, 0.046).mul(pane.b));
  const transmission = mix(pane.r, 1, fanlight);
  const cove = uv().sub(0.5).abs();
  const rim = smoothstep(0.17, 0.48, cove.x.max(cove.y));
  const below = mix(lit, lit.mul(rim.mul(-0.23).add(0.54)), vault);
  material.colorNode = vec3(0.018, 0.026, 0.04);
  material.roughnessNode = mix(0.42, pane.g.mul(0.16).add(0.08), transmission);
  material.emissiveNode = mix(
    brass,
    below.mul(strength.mul(port.r.mul(0.62).add(0.38)).oneMinus()).add(reflection),
    transmission,
  );
  return {
    material,
    dispose() {
      horizon.dispose();
      glass.dispose();
      atlas.dispose();
    },
    update(time: number) {
      clock.value = time;
    },
  };
}
