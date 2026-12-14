import {
  Color,
  type Group,
  MathUtils,
  type PerspectiveCamera,
  type Texture,
  Vector3,
} from 'three/webgpu';
import { SIM_DT } from '../../core/loop';
import { DOCK, type Player } from '../player/player';
import { impact } from './impact';
import { sparks } from './sparks';
import { wingWake } from './wing-wake';

const { smoothstep: ease, damp } = MathUtils;
const UP = new Vector3(0, 1, 0),
  GOLD = new Color(0xffe6a2),
  RED = new Color(0xdd2d0b);
const SIDES = [-1, 1];

export function flightEffects(atlas: Texture) {
  const batch = sparks(atlas);
  const wake = wingWake();
  // The main pass sees the distant clouds behind a transparent trail. Use
  // the depth-faded particle pass, in world space like its identity parent.
  batch.haze.add(wake.mesh);
  const hits = [impact(batch), impact(batch), impact(batch), impact(batch)];
  const at = new Vector3(),
    velocity = new Vector3(),
    tint = new Color();
  let hitId = 0,
    boost = 0,
    leaks = 0,
    liftTime = Infinity,
    idle = 0,
    vent = 0,
    dockTime = Infinity,
    docked = false;

  function step(p: Player, dt: number) {
    for (const hit of hits) hit.step(dt);
    if (p.hitId !== hitId && p.impact === 1) {
      hitId = p.hitId;
      hits[hitId % hits.length]?.start(p);
    }
    wake.step(p, dt);
    boost = damp(boost, p.boosting ? 1 : 0, p.boosting ? 17 : 9, dt);
    vent = damp(vent, p.cooling && !p.dead ? 1 : 0, p.cooling ? 9 : 5, dt);
    leaks = damp(leaks, 1 - ease(p.health, 0.05, 0.87), p.dead ? 22 : 5, dt);
    dockTime = p.docked && !docked ? 0 : dockTime + dt;
    liftTime = !p.docked && docked ? 0 : liftTime + dt;
    idle = damp(idle, p.docked ? 1 : 0, 5, dt);
    docked = p.docked;
  }

  function exhaust(ship: Group, time: number, p: Player) {
    const fire = p.dead ? 1 - ease(p.deathTime, 0.02, 0.72) : (1 - idle) * (1 - 0.8 * p.misfire);
    const power = ease(p.speed, 0, 19);
    const length = 4.7 + 4.3 * boost;
    if (fire > 0) {
      for (let i = 0; i < 48; i++) {
        const visibility = (i < 12 ? 1 : i < 23 ? power : boost) * fire;
        if (visibility < 0.006) continue;
        const s = (i * 0.618 + time * (1.14 + 0.19 * (i % 5))) % 1;
        const angle = i * 2.39;
        const r = 0.28 + s * (0.6 + 0.38 * Math.sin(i * 17));
        const size = Math.sin(Math.PI * s) ** 0.78 * visibility;
        at.set(Math.cos(angle) * r, Math.sin(angle) * r + (0.44 - s * 0.69) * s, 3.04 + s * length);
        at.applyQuaternion(ship.quaternion).add(ship.position);
        velocity.set(Math.cos(angle), Math.sin(angle) - s, length).applyQuaternion(ship.quaternion);
        tint
          .copy(GOLD)
          .lerp(RED, s)
          .multiplyScalar(2.4 + size * (3 + 5 * boost));
        batch.streak(
          at,
          velocity,
          tint,
          size * (0.013 + boost * 0.012),
          size * (0.074 + 0.27 * boost),
        );
      }
    }
    if (boost > 0.01) {
      at.set(0, 0, 3.34).applyQuaternion(ship.quaternion).add(ship.position);
      batch.glowAt(at, tint.setRGB(7, 1.53, 0.11), 4.1 + Math.sin(time * 21) * 0.23, boost * 0.58);
    }
    if (leaks < 0.01) return;
    // The side drive spits unevenly with a split pipe. Steam rises in place
    // when the boiler is spent, instead of continuing to stream aft.
    const side = p.leakSide;
    const wreck = p.dead ? ease(p.deathTime, 0, 0.94) : 0;
    // A pressure fault jets out of one actual side bearing. The soot curls
    // behind it and the glow at the valve dies as soon as the ratchet seats.
    if (p.misfire > 0.006) {
      for (let i = 0; i < 19; i++) {
        const u = (i / 19 + time * 2.8) % 1;
        const k = Math.sin(i * 17);
        const size = 0.21 + u * (1.1 + 0.52 * k);
        const fade = p.misfire * (1 - ease(u, 0.44, 1)) * ease(u, 0, 0.1);
        at.set(
          side * (0.91 + u * (2.92 + Math.cos(i) * 0.56)),
          0.26 + u * (0.25 + 0.38 * k) + 1.4 * u * u,
          0.42 + u * u * (2.45 + p.speed * 0.083),
        );
        at.applyQuaternion(ship.quaternion).add(ship.position);
        batch.puff(
          at,
          tint.setHex(i % 4 === 0 ? 0xffe6bc : 0x484051),
          size,
          fade,
          side * (3 * u + k),
          i,
          2.1 * (1 - ease(u, 0, 0.31)),
        );
        if (i % 3 === 0) {
          velocity.set(side * 3, 0.74 + u, 1 + 5 * u).applyQuaternion(ship.quaternion);
          batch.streak(at, velocity, tint.setRGB(11, 2.7, 0.14), 0.036 * fade, 0.39 * fade);
        }
      }
    }
    for (let i = 0; i < 23; i++) {
      const s = (i * 0.618 + time * (0.61 + 0.031 * (i % 5))) % 1;
      const pulse = 0.7 + 0.3 * Math.sin(time * 11 - s * 16);
      const envelope = Math.sin(s * Math.PI) * leaks;
      const x = side * (0.96 + s * (0.88 + 0.52 * Math.cos(i * 6.62)));
      at.set(x, 0.44 + (1.24 + 4 * wreck) * s, 0.56 + s * (2.6 + p.speed * 0.16 - wreck * 1.91));
      at.applyQuaternion(ship.quaternion).add(ship.position);
      const heat = pulse * leaks * (1 - ease(s, 0.02, 0.44));
      batch.puff(
        at,
        tint.setHex(0x5e5560),
        (0.51 + 2.3 * s + wreck) * pulse,
        envelope * 0.88,
        Math.cos(i) + s * 1.7,
        i,
        3.8 * heat,
      );
      if (i % 2 === 0) {
        velocity.set(side * 1.7, 2 + wreck * 4, 3).applyQuaternion(ship.quaternion);
        tint.setRGB(9, 0.73 + pulse * 1.6, 0.12);
        batch.streak(at, velocity, tint, 0.035 * envelope, 0.13 * envelope);
      }
    }
  }

  function pressureRelease(ship: Group, time: number) {
    // Both relief pipes hiss until the gauge clears its low-pressure lockout.
    for (const side of SIDES) {
      for (let i = 0; i < 13; i++) {
        const u = (i / 13 + time * 1.77 + (side < 0 ? 0.36 : 0)) % 1;
        const pulse = 0.81 + Math.cos(i * 19.8 + side + time * 9) * 0.19;
        at.set(side * (0.86 + 1.49 * Math.sqrt(u)), 0.58 + 1.3 * u * pulse, 0.89 + 5.1 * u * u);
        at.applyQuaternion(ship.quaternion).add(ship.position);
        const alpha = (1 - ease(u, 0.14, 1)) * vent * pulse;
        batch.puff(at, tint.setHex(0xc9eef9), 0.21 + 1.5 * u, alpha * 0.69, side * u * 2, i);
      }
    }
  }

  // Centres of the eight spar fasteners on the 0.294 chord in wings.ts.
  const sockets = [
    [1.44, 0.313, -1.942],
    [2.059, 0.299, -1.783],
    [2.678, 0.279, -1.604],
    [3.297, 0.252, -1.413],
    [3.916, 0.218, -1.213],
    [4.532, 0.177, -1.008],
    [5.142, 0.127, -0.801],
    [5.736, 0.069, -0.596],
  ] as const;
  const seat = new Vector3();
  function repair(ship: Group, age: number) {
    for (const side of SIDES) {
      for (const [i, [x, y, z]] of sockets.entries()) {
        const t = age - 0.252 - 0.109 * i - (side < 0 ? 0.039 : 0);
        if (t <= -0.25 || t > 0.33) continue;
        seat
          .set(side * x, y, z)
          .applyQuaternion(ship.quaternion)
          .add(ship.position);
        // Feed from the side drive, turn in flight, then seat the shank in
        // the wing. The cap disappears into the corresponding modelled bolt.
        if (t < 0.2) {
          const u = ease(t, -0.25, 0),
            sink = ease(t, 0.08, 0.2);
          const arc = Math.sin(Math.PI * u);
          at.set(
            side * (1.24 + (x - 1.24) * u),
            0.24 + (y - 0.24) * u + arc * (1.48 + 0.42 * Math.sin(i * 1.93 + side)) - sink * 0.15,
            0.12 + (z - 0.12) * u + arc * 0.42,
          );
          at.applyQuaternion(ship.quaternion).add(ship.position);
          const radius = (0.139 + 0.134 * arc) * ease(t, -0.25, -0.2) * (1 - sink);
          tint.setScalar(1.16 + 0.94 * arc);
          batch.rivet(at, ship.quaternion, tint, radius, side * (1 - u) * 6.8);
        }
        // A brief hot tack on each seat, then gold filings trailing aft.
        const heat = ease(t, -0.048, 0) * (1 - ease(t, 0, 0.22));
        if (heat > 0) {
          // A narrow white cut against a saturated blue-green skirt. The two
          // flares ride the spar, so the weld stays legible over sunlit grass.
          // Put the core on the leading edge, behind the falling brass cap.
          at.set(0, -0.03, -0.18).applyQuaternion(ship.quaternion).add(seat);
          batch.glowAt(at, tint.setRGB(0.09, 4.5, 4.46), 2.26, heat * 0.82);
          tint.setRGB(3.2, 12, 10);
          velocity.set(side, 0.06, 0.36).applyQuaternion(ship.quaternion);
          batch.streak(at, velocity, tint, 0.066 * heat, 0.61 * heat);
          velocity.set(0, -1, 0.21).applyQuaternion(ship.quaternion);
          batch.streak(at, velocity, tint, 0.049 * heat, 0.42 * heat);
        }
        if (t <= 0) continue;
        for (let j = 0; j < 8; j++) {
          const a = t - 0.008 * (j % 4);
          const angle = j * 2.39996 + i * 7.7 + side;
          const life = 0.166 + 0.101 * Math.sin(angle);
          if (a < 0 || a >= life) continue;
          const fade = 1 - ease(a / life, 0.19, 1);
          velocity.set(4.5 * Math.cos(angle), 2.6 + (j % 4) * 1.5, 4.3 + Math.sin(angle) * 3.2);
          velocity.applyQuaternion(ship.quaternion);
          at.copy(seat).addScaledVector(velocity, a);
          at.y -= 10 * a * a;
          velocity.y -= 20 * a;
          if (j % 3 === 0) tint.setRGB(0.79, 6.1, 4.25);
          else tint.setRGB(11, 1.3 + 3.1 * fade, 0.18 + 0.82 * fade);
          batch.streak(at, velocity, tint, 0.037 * fade, (0.152 + 0.027 * (j % 4)) * fade);
        }
        at.copy(seat).addScaledVector(UP, 1.35 * t);
        batch.puff(
          at,
          tint.setHex(0xa6c2bf),
          0.13 + 1.37 * t,
          Math.sin((t * Math.PI) / 0.33) * 0.39,
          t * 3,
          i,
        );
      }
    }
  }

  function liftOff(age: number) {
    // Prop wash travels across the planks after the clamps disengage.
    for (let i = 0; i < 34; i++) {
      const a = i * 2.39996;
      const t = age - 0.12 * (i % 4);
      if (t <= 0 || t >= 1.36) continue;
      const u = t / 1.36;
      const r = 1 + (6 + 0.82 * Math.cos(i * 13)) * (1 - (1 - u) ** 3);
      const alpha = Math.sin(Math.PI * u ** 0.65);
      at.set(DOCK.x + Math.sin(a) * r, -135.02 + 0.89 * t * t, DOCK.z + Math.cos(a) * r);
      batch.puff(
        at,
        tint.setHex(0xfde0af),
        (0.51 + u * 2.69) * (1 + 0.36 * Math.sin(i * 22)),
        alpha * 0.51,
        a - u,
        i,
      );
    }
  }
  function moor(age: number) {
    // Release the twelve bronze catches in pairs around the actual berth.
    // Lower the near jets so the chase view keeps the courier in silhouette.
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6,
        dx = Math.sin(a),
        dz = Math.cos(a);
      const time = age - 0.102 * Math.abs(6 - i);
      if (time <= 0 || time > 2.1) continue;
      const height = 1 - 0.64 * ease(dz, 0.02, 0.9);
      seat.set(DOCK.x + 12.32 * dx, -135.02, DOCK.z + 12.32 * dz);
      const flash = ease(time, 0, 0.09) * (1 - ease(time, 0.13, 0.54));
      if (flash > 0) batch.glowAt(seat, tint.setRGB(8, 3.8, 0.57), 2.24, flash * 0.86);
      for (let j = 0; j < 5; j++) {
        const t = time - j * 0.067;
        if (t <= 0 || t >= 0.79) continue;
        const drift = t * (1.42 + 0.63 * Math.cos(j + i));
        at.copy(seat);
        at.x += dx * drift;
        at.z += dz * drift;
        at.y += height * (3.74 + 0.39 * j) * t;
        const power = ease(t, 0, 0.06) * (1 - ease(t, 0.14, 0.79));
        batch.puff(
          at,
          tint.setHex(0xffefd7),
          0.42 + 1.72 * t,
          power * 0.57,
          a + t * 1.75,
          i + j,
          0.17 * power,
        );
      }
      for (let j = 0; j < 18; j++) {
        const t = time - (j % 6) * 0.059;
        const angle = i * 12.01 + j * 2.39996;
        const lift = height * (10.3 + 3.6 * Math.cos(angle));
        const life = Math.min(1.75, lift / 7.9);
        if (t <= 0 || t >= life) continue;
        const fan = 2.8 * Math.sin(angle),
          radial = 2.2 + 1.81 * Math.cos(angle * 2.9);
        velocity.set(dx * radial + dz * fan, lift, dz * radial - dx * fan);
        at.copy(seat).addScaledVector(velocity, t);
        at.y -= 7.9 * t * t;
        velocity.y -= 15.8 * t;
        const gain = ease(t, 0, 0.055) * (1 - ease(t / life, 0.48, 1));
        const twinkle = 0.77 + 0.23 * Math.cos(23 * t + angle);
        const size = gain * twinkle;
        tint.setRGB(13.5, 3.46 + 4 * twinkle, 0.28 + 1.4 * twinkle * twinkle);
        batch.streak(at, velocity, tint, 0.049 * size, (0.09 + 0.023 * velocity.length()) * size);
        if (j % 5 === 0) batch.glowAt(at, tint, 1.09, 0.21 * size);
        if (t > 0.08) {
          at.addScaledVector(velocity, -0.068);
          at.y -= 0.036;
          batch.streak(at, velocity, tint, 0.025 * gain, 0.04 * gain);
        }
      }
    }
  }

  function draw(p: Player, ship: Group, time: number, camera: PerspectiveCamera, alpha: number) {
    // The first real-time frame can precede the very first fixed tick.
    const offset = Math.min(time, (1 - alpha) * SIM_DT);
    wake.mesh.material.opacityNode ??= batch.haze.material.opacityNode;
    wake.draw(ship, camera, time - offset, alpha);
    batch.begin(camera, ship.position);
    for (const hit of hits) hit.draw(offset);
    exhaust(ship, time - offset, p);
    if (vent > 0.01) pressureRelease(ship, time - offset);
    if (p.repair > 10.6 && !p.dead) repair(ship, 12 - p.repair - offset);
    if (dockTime < 2.75) moor(dockTime - offset);
    if (liftTime < 1.75) liftOff(liftTime - offset);
    batch.finish(camera);
  }
  function reset() {
    for (const hit of hits) hit.reset();
    wake.reset();
    boost = leaks = vent = 0;
    dockTime = liftTime = Infinity;
    idle = 0;
    docked = false;
  }
  function dispose() {
    batch.dispose();
    wake.mesh.geometry.dispose();
    wake.mesh.material.dispose();
  }
  return { mesh: batch.mesh, haze: batch.haze, draw, step, reset, dispose };
}
