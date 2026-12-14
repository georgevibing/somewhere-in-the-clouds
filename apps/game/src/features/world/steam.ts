import { attribute, mix, texture, uv, vec3, vec4 } from 'three/tsl';
import {
  Color,
  DynamicDrawUsage,
  Frustum,
  type Group,
  InstancedBufferAttribute,
  InstancedMesh,
  MathUtils,
  Matrix4,
  MeshBasicNodeMaterial,
  type PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Sphere,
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
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  const local = new Color(0xe4dbd3);
  const distant = new Color(0xcfd4df);
  const carbon = new Color(0x736766);
  const axis = new Vector3(0, 0, 1);
  const frustum = new Frustum();
  const bounds = new Sphere();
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
      strand: Math.sin(i * 81 + j),
      variant: 1 + 0.2 * Math.sin(i * 71 + j * 21),
      windX: 40 + Math.sin(j * 51) * 12,
      rise: 43 + 6 * Math.cos(21 * j),
      windZ: Math.sin(j) * 13,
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
  let phase = 0,
    boost = 0,
    damage = 0,
    idle = 0,
    speed = 0;
  let phaseStep = 0;
  function step(player: Player, dt: number) {
    // Integrate the firing rate. Multiplying total time by the latest
    // throttle would teleport every puff when the pilot moves the lever.
    phaseStep = dt * (0.53 + player.throttle * 0.81) * (1 - 0.47 * idle);
    phase = (phase + phaseStep) % 1;
    boost = MathUtils.damp(boost, player.boosting ? 1 : 0, 12, dt);
    idle = MathUtils.damp(idle, player.docked ? 1 : 0, 4.1, dt);
    speed = MathUtils.damp(speed, player.speed, 8, dt);
    damage = MathUtils.damp(damage, 1 - MathUtils.smoothstep(player.health, 0.25, 0.58), 6, dt);
  }
  function reset() {
    phaseStep = phase = boost = damage = idle = speed = 0;
  }
  function update(t: number, camera: PerspectiveCamera, player: Player, alpha = 1) {
    const firing = (phase - (1 - alpha) * phaseStep + 1) % 1;
    camera.getWorldDirection(dir);
    const eye = dir.dot(camera.position);
    frustum.setFromProjectionMatrix(
      m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      camera.coordinateSystem,
    );
    sorted.length = 0;
    const spent = MathUtils.smoothstep(player.deathTime, 0, 0.8);
    for (const particle of pool) {
      const { source, j, i, liner, count, p, color, variant } = particle;
      const engine = j === 0;
      const age = (i / count + (j < 3 ? firing : t * 0.105) + j * 0.371) % 1;
      const swirl = age * 10 + j * 19 + t * (j < 3 ? 2.3 : 0.58);
      const strand = particle.strand * 0.45;
      const wave = Math.sin(swirl);
      const drift = (wave + strand) * age;
      const faint = 1 - MathUtils.smoothstep(age, 0.33, 1);
      p.copy(source);
      if (j < 3) {
        const trail = engine ? 4.9 + speed * 0.116 : 3.05 + speed * 0.09;
        p.x += drift * 0.26 + age * age * player.turnRate * trail * 0.17;
        p.z += age * trail * (1 - 0.77 * spent) * (1 - 0.82 * idle);
        if (!engine) p.x -= age * 0.87;
        p.x -= age * 1.07 * idle;
        p.y += age * age * (3.36 * idle + 2.92 * spent);
        p.y += age * (engine ? 0.26 : 1.36) + age * Math.cos(swirl) * 0.159;
        p.applyQuaternion(ship.quaternion).add(ship.position);
        particle.size =
          ((engine ? 1 : 0.285) + age * (engine ? 1.72 : 0.98)) * variant * (1 - speed * 0.003);
        particle.hot = engine
          ? Math.exp(-age * (16 - boost * 8)) *
            (2.45 + boost * 3.15) *
            (1 - spent) *
            (1 - idle) *
            (1 - 0.92 * player.misfire)
          : 0;
        particle.opacity =
          faint * (engine ? 0.64 * (1 - spent) : 0.61) * (1 - idle * 0.71) * (1 - speed * 0.005);
        color
          .copy(local)
          .lerp(distant, age)
          .lerp(carbon, damage * 0.84 + (engine ? 0 : 0.1));
      } else {
        const vent = j === 5 || j === 6;
        const f = liner ? (vent ? 0.54 : 1) : source.z > -55 ? 0.145 : 0.91;
        p.x += (age ** 1.5 * particle.windX + drift * 8.6) * f;
        p.y += (age * particle.rise + wave * age * 5.7) * f;
        p.z += age * (particle.windZ + strand * 2) * f;
        if (vent) p.x += 14 * age;
        particle.size = (6.2 + age * 21) * f * variant;
        particle.hot = 0;
        particle.opacity = 0.87 * faint;
        color.copy(carbon).lerp(distant, 0.32 + age * 0.68);
        if (!liner && source.z < -55) color.lerp(distant, 0.56);
      }
      particle.z = dir.dot(p);
      if (particle.z - eye < 0.24 || particle.opacity < 0.009) continue;
      // Include the corners of the rotating unit quad when testing the camera edge.
      if (!frustum.intersectsSphere(bounds.set(p, particle.size * Math.SQRT1_2 + 0.01))) continue;
      particle.angle = particle.strand * 0.6 + wave * 0.27;
      sorted.push(particle);
    }
    sorted.sort((a, b) => b.z - a.z);
    let index = 0;
    for (const { p, color, angle, size, opacity, hot, tile } of sorted) {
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
  return { mesh, material, update, atlas, step, reset };
}
