import { attribute, mix, smoothstep, vec3, vec4 } from 'three/tsl';
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Euler,
  type Group,
  MathUtils,
  Mesh,
  MeshBasicNodeMaterial,
  type PerspectiveCamera,
  Vector3,
} from 'three/webgpu';
import type { Player } from '../player/player';

const KNOTS = 31;
const { smoothstep: ease, lerp } = MathUtils;

/** Leave each vortex in the air as the aircraft rolls away from it. Both
 * filaments taper independently, so releasing boost never clips the wake. */
export function wingWake() {
  const geometry = new BufferGeometry();
  const positions = new BufferAttribute(new Float32Array(4 * KNOTS * 2 * 3), 3);
  const profile = new BufferAttribute(new Float32Array(4 * KNOTS * 2 * 3), 3);
  geometry.setAttribute('position', positions.setUsage(DynamicDrawUsage));
  geometry.setAttribute('vortex', profile.setUsage(DynamicDrawUsage));
  const indices = [];
  for (let i = 0; i < KNOTS * 4; i++) {
    if (i % KNOTS === KNOTS - 1) continue;
    const v = 2 * i;
    indices.push(v, v + 1, v + 2, v + 2, v + 1, v + 3);
  }
  geometry.setIndex(indices);
  const material = new MeshBasicNodeMaterial({
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
    forceSinglePass: true,
  });
  const air = attribute('vortex', 'vec3');
  const edge = air.x.abs();
  const core = smoothstep(0.01, 0.33, edge).oneMinus();
  const veil = smoothstep(0.08, 1, edge).oneMinus();
  const light = mix(vec3(0.63, 1.37, 1.7), vec3(2.6, 2.45, 1.72), air.z);
  material.colorNode = vec4(
    light.mul(core.mul(0.85).add(0.58)),
    veil.mul(0.32).add(core.mul(0.67)).mul(air.y),
  );
  const mesh = new Mesh(geometry, material);
  mesh.name = 'Wingtip vortices';
  mesh.frustumCulled = false;
  const history = Array.from({ length: KNOTS + 1 }, () => ({
    left: new Vector3(),
    right: new Vector3(),
    lift: 0,
    thrust: 0,
  }));
  const attitude = new Euler(0, 0, 0, 'YXZ');
  const point = new Vector3();
  const trim = new Vector3();
  const last = new Vector3();
  const tangent = new Vector3();
  const eye = new Vector3();
  const across = new Vector3();
  let head = 0,
    length = 0,
    strength = 0,
    primed = false;
  function step(p: Player, dt: number) {
    const thrust = p.boosting ? 1 : 0;
    const slip = ease(p.speed, 18, 38) * Math.max(p.cloud, ease(Math.abs(p.bank), 0.34, 0.8));
    const target = p.dead ? 0 : Math.max(thrust, 0.56 * slip);
    strength = MathUtils.damp(strength, target, target > strength ? 18 : 9, dt);
    head = (head + history.length - 1) % history.length;
    const knot = history[head];
    if (!knot) return;
    knot.lift = strength;
    knot.thrust = thrust;
    if (strength > 0.01) length = KNOTS;
    else length = Math.max(0, length - 1);
    attitude.set(p.pitch, -p.heading, p.bank);
    knot.left.set(-5.61, -0.18, 0.55).applyEuler(attitude).add(p.pos);
    knot.right.set(5.61, -0.18, 0.55).applyEuler(attitude).add(p.pos);
    if (!primed) {
      for (const sample of history) {
        sample.left.copy(knot.left);
        sample.right.copy(knot.right);
      }
      primed = true;
    }
  }
  function draw(ship: Group, camera: PerspectiveCamera, time: number, alpha: number) {
    // Let the first loading frame compile the shader with degenerate triangles.
    mesh.visible = !primed || length > 0;
    if (!length) return;
    let v = 0;
    for (let ribbon = 0; ribbon < 4; ribbon++) {
      const side = ribbon < 2 ? -1 : 1;
      const key = side < 0 ? 'left' : 'right';
      const wisp = ribbon % 2 === 1;
      for (let i = 0; i < KNOTS; i++) {
        const to = history[(head + i) % history.length];
        const from = history[(head + i + 1) % history.length];
        if (!to || !from) continue;
        const u = i / (KNOTS - 1);
        point.lerpVectors(from[key], to[key], alpha);
        // Blend the displayed wing's idle roll and bob into the first
        // metre of the wake without moving old knots when steering.
        if (!i)
          trim
            .set(side * 5.61, -0.18, 0.55)
            .applyQuaternion(ship.quaternion)
            .add(ship.position)
            .sub(point);
        point.addScaledVector(trim, 1 - ease(u, 0, 0.29));
        eye.subVectors(camera.position, point);
        if (i) tangent.subVectors(last, point);
        else tangent.set(0, 0, -1).applyQuaternion(ship.quaternion);
        last.copy(point);
        across.crossVectors(eye, tangent).normalize();
        const angle = u * 11 + time * 5 + side;
        const curl = (wisp ? -0.58 : 0.21) * Math.sqrt(u);
        point.addScaledVector(across, Math.cos(angle) * curl * side);
        point.y += Math.sin(angle) * curl - 0.43 * u;
        const width = (wisp ? 0.066 : 0.19) * (0.64 + 1.2 * Math.sin(Math.PI * u));
        const gain = lerp(from.lift, to.lift, alpha) * (1 - ease(u, 0.05, 0.94));
        const opacity = gain * ease(eye.length(), 1, 5) * (wisp ? 0.52 : 0.94);
        const heat = lerp(from.thrust, to.thrust, alpha) * (1 - ease(u, 0, 0.26));
        for (let sign = -1; sign <= 1; sign += 2) {
          const d = sign * width;
          positions.setXYZ(
            v,
            point.x + d * across.x,
            point.y + d * across.y,
            point.z + d * across.z,
          );
          profile.setXYZ(v++, sign, opacity, heat);
        }
      }
    }
    positions.needsUpdate = profile.needsUpdate = true;
  }
  function reset() {
    length = strength = 0;
    primed = false;
    mesh.visible = false;
    profile.array.fill(0);
    profile.needsUpdate = true;
    for (const knot of history) knot.lift = 0;
  }
  return { mesh, step, draw, reset };
}
