import { attribute, mix, texture, uv, vec3, vec4 } from 'three/tsl';
import {
  Color,
  DynamicDrawUsage,
  type Group,
  InstancedBufferAttribute,
  InstancedMesh,
  MathUtils,
  Matrix4,
  MeshBasicNodeMaterial,
  type PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from 'three/webgpu';
import type { Player } from '../player/player';
import { billows } from './billows';

export function steam(ship: Group, liners: Vector3[], chimneys: Vector3[]) {
  const sources = [
    new Vector3(0, 0, 3.04),
    new Vector3(-0.288, 2.42, 1.34),
    new Vector3(0.288, 2.14, 1.34),
    ...liners,
    ...chimneys,
  ];
  const atlas = billows();
  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  const capacity = 72 + liners.length * 20 + chimneys.length * 15;
  const geometry = new PlaneGeometry();
  const shape = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
  shape.setUsage(DynamicDrawUsage);
  geometry.setAttribute('billow', shape);
  const a = attribute('billow', 'vec4');
  const puff = texture(atlas, uv().mul(0.48).add(0.01).add(a.xy));
  const soot = mix(vec3(0.117, 0.147, 0.196), vec3(0.044, 0.052, 0.074), puff.r);
  const lit = mix(soot, vec3(0.84, 0.73, 0.64), puff.g.mul(0.61).add(puff.b.mul(0.21)));
  material.colorNode = vec4(lit.add(vec3(3.9, 1.14, 0.14).mul(a.w).mul(puff.r)), puff.a.mul(a.z));
  const mesh = new InstancedMesh(geometry, material, capacity);
  mesh.layers.set(1);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  const local = new Color(0xe4dbd3);
  const distant = new Color(0xcfd4df);
  const carbon = new Color(0x736766);
  const axis = new Vector3(0, 0, 1);
  const m = new Matrix4(),
    scale = new Vector3(),
    q = new Quaternion(),
    dir = new Vector3();
  const pool = sources.flatMap((source, j) => {
    const shipStack = j < 3,
      liner = j >= 3 && j < 3 + liners.length;
    const count = shipStack ? 24 : liner ? 20 : 15;
    return Array.from({ length: count }, (_, i) => ({
      source,
      j,
      i,
      liner,
      count,
      p: new Vector3(),
      color: new Color(),
      z: 0,
      opacity: 0,
      hot: 0,
      size: 0,
      tile: (i * 3 + j) % 4,
      angle: 0,
    }));
  });
  const sorted = pool.slice();
  function update(t: number, camera: PerspectiveCamera, player: Player) {
    camera.getWorldDirection(dir);
    const boost = player.boosting;
    const damage = 1 - MathUtils.smoothstep(player.health, 0.25, 0.58);
    for (const particle of pool) {
      const { source, j, i, liner, count, p, color } = particle;
      const engine = j === 0;
      const age = (i / count + t * (j < 3 ? 0.53 + player.throttle * 0.81 : 0.105) + j * 0.371) % 1;
      const swirl = age * 10 + j * 19 + t * (j < 3 ? 2.3 : 0.58);
      const strand = Math.sin(i * 81 + j) * 0.45;
      const drift = (Math.sin(swirl) + strand) * age;
      const faint = 1 - MathUtils.smoothstep(age, 0.33, 1);
      const variant = 1 + 0.2 * Math.sin(i * 71 + j * 21);
      p.copy(source);
      if (j < 3) {
        const trail = engine ? 4.9 + player.speed * 0.116 : 3.05 + player.speed * 0.09;
        p.x += drift * 0.26 + age * age * player.turnRate * trail * 0.17;
        p.z += age * trail;
        if (!engine) p.x -= age * 0.87;
        if (player.docked) {
          p.x -= age * 1.64;
          p.y += age * age * 1.16;
        }
        p.y += age * (engine ? 0.26 : 1.36) + age * Math.cos(swirl) * 0.159;
        p.applyQuaternion(ship.quaternion).add(ship.position);
        particle.size =
          ((engine ? 1 : 0.285) + age * (engine ? 1.72 : 0.98)) *
          variant *
          (1 - player.speed * 0.003);
        particle.hot = engine ? Math.exp(-age * (boost ? 8 : 16)) * (boost ? 5.6 : 2.45) : 0;
        particle.opacity =
          faint * (engine ? 0.64 : 0.61) * (player.docked ? 0.29 : 1) * (1 - player.speed * 0.005);
        color
          .copy(local)
          .lerp(distant, age)
          .lerp(carbon, damage * 0.84 + (engine ? 0 : 0.1));
      } else {
        const vent = j === 5 || j === 6;
        const f = liner ? (vent ? 0.54 : 1) : source.z > -55 ? 0.145 : 0.91;
        p.x += (age ** 1.5 * (40 + Math.sin(j * 51) * 12) + drift * 8.6) * f;
        p.y += (age * (43 + 6 * Math.cos(21 * j)) + Math.sin(swirl) * age * 5.7) * f;
        p.z += age * (Math.sin(j) * 13 + strand * 2) * f;
        if (vent) p.x += 14 * age;
        particle.size = (6.2 + age * 21) * f * variant;
        particle.hot = 0;
        particle.opacity = 0.87 * faint;
        color.copy(carbon).lerp(distant, 0.32 + age * 0.68);
        if (!liner && source.z < -55) color.lerp(distant, 0.56);
      }
      particle.angle = Math.sin(i * 81 + j) * 0.6 + Math.sin(swirl) * 0.27;
      particle.z = dir.dot(p);
    }
    sorted.sort((a, b) => b.z - a.z);
    const eye = dir.dot(camera.position);
    let index = 0;
    for (const { p, color, angle, z, size, opacity, hot, tile } of sorted) {
      if (z - eye < 0.24 || opacity < 0.009) continue;
      q.setFromAxisAngle(axis, angle).premultiply(camera.quaternion);
      scale.setScalar(size);
      mesh.setMatrixAt(index, m.compose(p, q, scale));
      mesh.setColorAt(index, color);
      shape.setXYZW(index, (tile % 2) * 0.5, (tile >> 1) * 0.5, opacity, hot);
      index++;
    }
    mesh.count = index;
    shape.needsUpdate = mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  return { mesh, material, update, atlas };
}
