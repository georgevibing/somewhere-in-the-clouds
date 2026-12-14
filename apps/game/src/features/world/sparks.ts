import {
  Color,
  DynamicDrawUsage,
  Float32BufferAttribute,
  type Group,
  InstancedMesh,
  MeshBasicNodeMaterial,
  Object3D,
  OctahedronGeometry,
  Vector3,
} from 'three/webgpu';
import type { Player } from '../player/player';

// A single draw for hot cinders, cooler flecks, repairs and impact showers.
// The longitudinal colour gradient follows the velocity tangent of each spark.
export function sparks() {
  const shape = new OctahedronGeometry(1);
  const position = shape.getAttribute('position');
  const stops: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    if (y < 0) stops.push(0.46, 0.12, 0.034);
    else if (y > 0) stops.push(1, 1, 1);
    else stops.push(1, 0.69, 0.39);
    position.setY(i, y < 0 ? -1.35 : y * 0.52);
  }
  shape.setAttribute('color', new Float32BufferAttribute(stops, 3));
  const mesh = new InstancedMesh(shape, new MeshBasicNodeMaterial({ vertexColors: true }), 160);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  const origin = new Vector3(),
    velocity = new Vector3(),
    up = new Vector3(0, 1, 0);
  const bit = new Object3D();
  const tint = new Color(),
    cooling = new Color(0xdc381a),
    hot = new Color(0xffedb5);
  const impacts = Array.from({ length: 84 }, (_, i) => {
    const a = 2.39996 * i,
      jitter = Math.sin(i * 37.96);
    return new Vector3(Math.sin(a), jitter + 0.38, Math.cos(a)).multiplyScalar(
      3.2 + (i % 17) * 0.63,
    );
  });
  function step(p: Player) {
    if (p.impact === 1) origin.copy(p.pos).addScaledVector(p.forward, 1.8);
  }
  function draw(p: Player, ship: Group, time: number) {
    let count = 0;
    function write(width: number, extent: number) {
      bit.scale.set(width, extent, width);
      bit.updateMatrix();
      mesh.setMatrixAt(count, bit.matrix);
      mesh.setColorAt(count++, tint);
    }
    const age = 1 - p.impact;
    if (p.impact > 0)
      for (const [i, v] of impacts.entries()) {
        const t = age * 0.625;
        const life = Math.max(0, 1 - age * (1 + (i % 7) * 0.076));
        if (!life) continue;
        bit.position.copy(origin).addScaledVector(v, t);
        bit.position.y -= 10 * t * t;
        if (i % 5 === 0) {
          bit.rotation.set(i - t * 13, i * 27 + t * 11, i);
          tint.setHex(i % 2 ? 0x7d2c19 : 0xb4935c);
          write(0.081 * life, 0.122 * life);
        } else {
          velocity.copy(v);
          velocity.y -= 20 * t;
          bit.quaternion.setFromUnitVectors(up, velocity.normalize());
          tint
            .copy(cooling)
            .lerp(hot, life)
            .multiplyScalar(life * (4 + (i % 7)));
          write(0.034 * life, life * (0.14 + (i % 6) * 0.061));
        }
      }
    if (p.repair > 11.05)
      for (let i = 0; i < 30; i++) {
        const a = 12 - p.repair,
          angle = i * 2.39 + time * 2.7;
        const intensity = Math.sin((Math.PI * a) / 0.95);
        bit.position.set(
          Math.sin(angle) * (0.86 + (i % 4) * 0.34),
          2.6 * a - 0.7,
          Math.cos(angle) * 2.65,
        );
        bit.position.applyQuaternion(ship.quaternion).add(ship.position);
        bit.quaternion.identity();
        tint.setHex(i % 3 ? 0x58e4eb : 0xffe6a2).multiplyScalar(4.5);
        write(intensity * 0.036, intensity * (i % 2 ? 0.098 : 0.14));
      }
    const boost = p.boosting,
      embers = boost ? 44 : p.active ? 23 : 12;
    for (let i = 0; i < embers; i++) {
      const s = (i * 0.618 + time * (1.14 + 0.19 * (i % 5))) % 1;
      const angle = i * 2.39;
      const r = 0.28 + s * (0.6 + 0.38 * Math.sin(i * 17));
      const size = Math.sin(Math.PI * s) ** 0.78;
      bit.position.set(
        Math.cos(angle) * r,
        Math.sin(angle) * r + (0.44 - s * 0.69) * s,
        3.04 + s * (boost ? 8 : 4.7),
      );
      bit.position.applyQuaternion(ship.quaternion).add(ship.position);
      velocity
        .set(Math.cos(angle), Math.sin(angle) - s, boost ? 8 : 4.7)
        .normalize()
        .applyQuaternion(ship.quaternion);
      bit.quaternion.setFromUnitVectors(up, velocity);
      tint
        .copy(hot)
        .lerp(cooling, s)
        .multiplyScalar(2.4 + size * (boost ? 8 : 3));
      write(size * (boost ? 0.019 : 0.013), size * (boost ? 0.27 : 0.074));
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  return { mesh, step, draw };
}
