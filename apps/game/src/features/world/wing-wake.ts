import { attribute, fwidth, mix, smoothstep, vec3, vec4 } from 'three/tsl';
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
  type Node,
  type PerspectiveCamera,
  Vector3,
} from 'three/webgpu';
import type { Player } from '../player/player';

const KNOTS = 31;
const { smoothstep: ease, lerp } = MathUtils;

// Integral of the symmetric smoothstep profile, flat past the outer edge.
// Averaging over a pixel keeps the narrow thread visible between pixel centres
// without turning it into a broad, bright stripe at low render resolutions.
function filament(x: Node<'float'>, inner: number, outer: number) {
  const area = (d: Node<'float'>) => {
    const r = d.abs().min(outer);
    const u = r
      .sub(inner)
      .div(outer - inner)
      .clamp();
    const falloff = u
      .mul(u)
      .mul(u)
      .mul(u.mul(-0.5).add(1))
      .mul(outer - inner);
    return r.sub(falloff).mul(d.sign());
  };
  const pixel = fwidth(x).max(0.001);
  const half = pixel.mul(0.5);
  return area(x.add(half))
    .sub(area(x.sub(half)))
    .div(pixel)
    .clamp();
}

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
  const core = filament(air.x, 0.01, 0.33);
  const veil = smoothstep(0.08, 1, air.x.abs()).oneMinus();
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
    span: new Vector3(),
    lift: 0,
    thrust: 0,
  }));
  const strip = Array.from({ length: KNOTS }, (_, i) => {
    const u = i / (KNOTS - 1);
    const radius = Math.sqrt(u);
    return {
      point: new Vector3(),
      curlX: Math.cos(u * 11) * radius,
      curlY: Math.sin(u * 11) * radius,
      fall: 0.43 * u,
      width: 0.64 + 1.2 * Math.sin(Math.PI * u),
      trim: 1 - ease(u, 0, 0.29),
      fade: 1 - ease(u, 0.05, 0.94),
      glow: 1 - ease(u, 0, 0.26),
      heat: 0,
      gain: 0,
    };
  });
  const attitude = new Euler(0, 0, 0, 'YXZ');
  const trim = new Vector3();
  const span = new Vector3();
  const tangent = new Vector3();
  const eye = new Vector3();
  const across = new Vector3();
  const normal = new Vector3();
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
    knot.span.subVectors(knot.right, knot.left).normalize();
    if (!primed) {
      for (const sample of history) {
        sample.left.copy(knot.left);
        sample.right.copy(knot.right);
        sample.span.copy(knot.span);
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
      const curl = wisp ? -0.58 : 0.21;
      const cos = Math.cos(time * 5 + side) * curl;
      const sin = Math.sin(time * 5 + side) * curl;
      // The wake curls in the plane of the original wingspan. Moving the
      // camera can change the width we see, never where the vapour drifts.
      for (let i = 0; i < KNOTS; i++) {
        const to = history[(head + i) % history.length];
        const from = history[(head + i + 1) % history.length];
        const knot = strip[i];
        if (!to || !from || !knot) continue;
        const { point, curlX, curlY } = knot;
        point.lerpVectors(from[key], to[key], alpha);
        // Blend the displayed wing's idle roll and bob into the first
        // metre of the wake without moving old knots when steering.
        if (!i)
          trim
            .set(side * 5.61, -0.18, 0.55)
            .applyQuaternion(ship.quaternion)
            .add(ship.position)
            .sub(point);
        point.addScaledVector(trim, knot.trim);
        span.lerpVectors(from.span, to.span, alpha);
        point.addScaledVector(span, -(curlX * cos - curlY * sin) * side);
        point.y += curlX * sin + curlY * cos - knot.fall;
        knot.gain = lerp(from.lift, to.lift, alpha) * knot.fade;
        knot.heat = lerp(from.thrust, to.thrust, alpha) * knot.glow;
      }
      // Centre the tangent on each knot. Keep the same side of the strip
      // facing outward, carrying the last width axis through end-on views.
      across.set(1, 0, 0).applyQuaternion(camera.quaternion);
      for (let i = 0; i < KNOTS; i++) {
        const knot = strip[i];
        if (!knot) continue;
        const { point, gain, heat } = knot;
        tangent.subVectors(strip[i - 1]?.point ?? point, strip[i + 1]?.point ?? point);
        eye.subVectors(camera.position, point);
        normal.crossVectors(eye, tangent);
        if (normal.dot(across) < 0) normal.negate();
        const scale = eye.lengthSq() * tangent.lengthSq();
        const blend = ease(normal.lengthSq(), 0, Math.max(1e-10, 0.02 * scale));
        across.lerp(normal.normalize(), blend).normalize();
        const width = (wisp ? 0.066 : 0.19) * knot.width;
        const opacity = gain * ease(eye.length(), 1, 5) * (wisp ? 0.52 : 0.94);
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
