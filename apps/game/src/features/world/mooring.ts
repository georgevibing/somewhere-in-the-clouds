import { positionLocal, positionWorld, smoothstep, uniform, vec2 } from 'three/tsl';
import { MathUtils, Mesh, MeshBasicNodeMaterial, PlaneGeometry, type Vector3 } from 'three/webgpu';
import { DOCK } from '../player/player';

// Just clear the crown of the illuminated torus, below the raised brass catches.
const SHADOW_Y = -135.23;

/** Soft occlusion from the hovering courier under the diffuse light at the berth. */
export function mooringShadow() {
  const strength = uniform(0);
  const material = new MeshBasicNodeMaterial({
    color: 0x251e2b,
    transparent: true,
    depthWrite: false,
  });
  // Follow the swept leading edge from the boiler out to the 5.8 m tips.
  const x = positionLocal.x.abs();
  const z = positionLocal.z;
  const chord = z.add(1.86).sub(x.mul(0.26)).abs();
  const wings = smoothstep(0, 3.25, chord)
    .oneMinus()
    .mul(smoothstep(3.9, 7.7, x).oneMinus());
  const hull = vec2(x.div(3.35), z.div(5.85)).length();
  const core = smoothstep(0, 1, hull).oneMinus();
  const penumbra = smoothstep(0, 7.8, vec2(x, z.add(0.2)).length()).oneMinus();

  // Leave the enamel luminous as the shadow crosses it. Keep the opaque
  // deck depth for the cloud composite and fade out before the edge of the pier.
  const radius = positionWorld.xz.sub(vec2(DOCK.x, DOCK.z)).length();
  const enamel = smoothstep(8.15, 8.82, radius).mul(smoothstep(10.85, 11.6, radius).oneMinus());
  material.opacityNode = core
    .mul(0.46)
    .add(wings.mul(0.34))
    .add(penumbra.mul(0.18))
    .mul(enamel.mul(0.68).oneMinus())
    .mul(strength);

  const mesh = new Mesh(new PlaneGeometry(16, 16).rotateX(-Math.PI / 2), material);
  mesh.name = 'Mooring shadow';
  mesh.visible = false;
  function update(position: Vector3, heading: number) {
    const height = position.y - SHADOW_Y;
    const range = Math.hypot(position.x - DOCK.x, position.z - DOCK.z);
    strength.value =
      MathUtils.smoothstep(height, 0, 2) *
      (1 - MathUtils.smoothstep(height, 5.5, 17)) *
      (1 - MathUtils.smoothstep(range, 8, 20));
    mesh.visible = strength.value > 0;
    mesh.position.set(position.x, SHADOW_Y, position.z);
    mesh.rotation.y = -heading;
  }
  return { mesh, update };
}
