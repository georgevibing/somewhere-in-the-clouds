import { Color, MathUtils, Quaternion, Vector3 } from 'three/webgpu';
import { DOCK, type Player } from '../player/player';
import type { sparks } from './sparks';

const { smoothstep: ease } = MathUtils;
const UP = new Vector3(0, 1, 0);
const cooling = new Color(0xe2290c),
  gold = new Color(0xffedb5),
  electric = new Color(0x9feaff);

// Keep soot on the raised chevron inset or the surrounding boards, clear
// of the lamp ring, fasteners, and ends of the landing platform.
function timberHeight(at: Vector3) {
  const radius = Math.hypot(at.x - DOCK.x, at.z - DOCK.z);
  if (radius < 8.72) return -135.264;
  if (radius > 11.32 && Math.abs(at.x - 165) < 29.7 && Math.abs(at.z + 913) < 32.7) return -135.514;
  return 0;
}

/** Keep the hit in world space even if steering or the obstacle moves away.
 * Separate the pressurised steam, heavy falling parts and incandescent swarf. */
export function impact(batch: ReturnType<typeof sparks>) {
  const centre = new Vector3(),
    surface = new Quaternion();
  const at = new Vector3(),
    velocity = new Vector3(),
    color = new Color();
  const drift = new Vector3(),
    across = new Vector3();
  const track = new Vector3();
  let timber = 0,
    reach = 0;
  let age = Infinity,
    phase = 0,
    power = 0,
    fatal = false,
    ground = false,
    traffic = false;
  function start(p: Player) {
    centre.copy(p.contactPoint).addScaledVector(p.contactNormal, 0.22);
    surface.setFromUnitVectors(UP, p.contactNormal);
    drift.copy(p.forward).addScaledVector(p.contactNormal, -p.forward.dot(p.contactNormal));
    across.crossVectors(drift, p.contactNormal).normalize();
    ground = p.contactKind === 'ground';
    drift.multiplyScalar(p.contactSpeed * (ground ? 0.9 : 0.34));
    timber = ground && Math.abs(p.contactPoint.y + 135.5) < 0.08 ? timberHeight(centre) : 0;
    if (timber) {
      track.copy(drift).setY(0).normalize();
      reach = 0;
      while (reach < Math.min(7.5, drift.length() * 0.28)) {
        at.copy(centre).addScaledVector(track, reach + 0.3);
        if (
          timberHeight(at.addScaledVector(across, 0.91)) !== timber ||
          timberHeight(at.addScaledVector(across, -1.82)) !== timber
        )
          break;
        reach += 0.3;
      }
    }
    traffic = p.contactKind === 'aircraft';
    fatal = p.dead;
    power = fatal ? 1.27 : 0.52 + ease(p.contactSpeed, 6, 54) * 0.58;
    phase = p.hitId * 1.75;
    age = 0;
  }

  function splinters(t: number) {
    for (let side = -1; side <= 1; side += 2) {
      const length = Math.min(t * drift.length(), reach * (side > 0 ? 0.84 : 1));
      at.copy(centre)
        .addScaledVector(track, length * 0.5)
        .addScaledVector(across, side * 0.62);
      at.y = timber;
      batch.scuff(at, Math.atan2(-track.x, -track.z), length, 0.94 * (1 - ease(t, 0.83, 2.1)));
    }
    if (t > 1.3) return;
    for (let i = 0; i < 30; i++) {
      const seed = i * 7.42 + phase;
      const k = 0.5 + 0.5 * Math.sin(seed);
      const age = t - 0.1 * ((i % 5) / 5);
      const life = 0.72 + 0.47 * k;
      if (age <= 0 || age >= life) continue;
      const fade = ease(age, 0, 0.03) * (1 - ease(age / life, 0.62, 1));
      const skip = 0.29 + 0.42 * k;
      const u = age / skip;
      const bounce = u < 1 ? u : Math.min(1, (u - 1) * 2.2);
      const lift = skip * skip * (u < 1 ? 17 : 3.52) * bounce * (1 - bounce);
      const flight = (1 - Math.exp(-age * 3.2)) / 3.2;
      at.copy(centre)
        .addScaledVector(drift, flight * (0.77 + 0.34 * Math.cos(seed * 2.7)))
        .addScaledVector(
          across,
          flight * (i % 2 ? 1 : -1) * power * (13 + 10 * Math.sin(i * 3.67)),
        );
      at.y = timber + 0.08 + lift;
      const spin = seed + Math.min(age, 1.43 * skip) * (7.3 + 4.4 * k);
      color.setHex(i % 3 === 0 ? 0x491e10 : i % 3 === 1 ? 0xffc475 : 0x913617);
      batch.shard(
        at,
        color,
        fade * (0.101 + 0.158 * k),
        fade * (0.33 + 0.61 * k),
        spin,
        Math.sin(spin * 1.71) * ease(lift, 0, 0.23),
      );
    }
  }

  function vent(t: number) {
    if (t > 1) return;
    // A compact jet curls away from the contact normal and loses pressure.
    for (let i = 0; i < 26; i++) {
      const born = i * 0.021;
      const u = (t - born) / 0.45;
      if (u <= 0 || u >= 1) continue;
      const swirl = 12 * u + born * 11;
      at.set(
        4.5 * u + 0.61 * u * Math.sin(swirl),
        0.17 + 4.01 * u - 1.42 * u * u,
        1.56 * u + 0.65 * u * Math.cos(swirl),
      );
      at.applyQuaternion(surface).add(centre);
      const opacity = ease(u, 0, 0.065) * (1 - ease(u, 0.24, 1)) * (1 - ease(born, 0.3, 0.53));
      color.setRGB(0.86, 1.55, 1.77);
      batch.puff(
        at,
        color,
        0.34 + u * (1.9 + 0.43 * Math.cos(i * 4.8)),
        0.88 * opacity,
        swirl * 0.24,
        i,
      );
    }
    for (let i = 0; i < 14; i++) {
      const age = t - 0.016 * (i % 5);
      if (age <= 0 || age > 0.88) continue;
      const angle = i * 2.39 + phase;
      const radius = power * age * (16 - 6 * age);
      at.set(radius * Math.cos(angle), radius * (0.29 + (i % 4) * 0.17), radius * Math.sin(angle));
      at.applyQuaternion(surface).add(centre);
      at.y -= 6.5 * age * age;
      const spin = angle + age * 17;
      const scale = ease(age, 0, 0.033) * (1 - ease(age, 0.38, 0.88));
      color.setHex(i % 3 ? 0x86cde3 : 0xdcf8ff).multiplyScalar(1.71 + 1.12 * Math.sin(spin));
      batch.shard(at, color, 0.21 * scale, (0.26 + 0.082 * (i % 4)) * scale, spin, angle + age * 8);
    }
  }

  // A scrape throws two fans from the moving contact patch. The fast
  // filings skip across the deck while the heavier fittings arc overhead.
  function skid(t: number) {
    for (let i = 0; i < 92 * power; i++) {
      const side = i % 2 ? 1 : -1;
      const seed = i * 87.62 + phase;
      const delay = 0.22 * ((i % 23) / 23) ** 2;
      const a = t - delay;
      const life = 0.51 + 0.23 * Math.cos(seed);
      if (a <= 0 || a >= life) continue;
      const spread = side * power * (21 + 13 * Math.sin(seed * 1.7));
      const drag = Math.exp(-a * 2.92);
      const hop = 0.256 + 0.15 * Math.cos(seed * 0.45);
      const bounce = a > hop ? (a - hop) / (hop * 0.68) : a / hop;
      const height = hop * hop * (a > hop ? 6 : 22);
      const slide = 0.63 + 0.46 * Math.sin(seed);
      at.copy(centre)
        .addScaledVector(drift, delay + a * slide)
        .addScaledVector(across, (spread * (1 - drag)) / 2.92);
      if (bounce < 1) at.y += height * bounce * (1 - bounce);
      velocity
        .copy(across)
        .multiplyScalar(spread * drag)
        .addScaledVector(drift, slide * 0.47);
      if (bounce < 1) velocity.y += (height / hop) * (1 - 2 * bounce);
      const glow = 1 - ease(a / life, 0.14, 1);
      // Rust-red skips against the pale lamp ring, white-hot on the first hop.
      color.setRGB(13 * glow, 0.14 + 4.7 * glow ** 4, 0.04 + 0.82 * glow ** 5);
      batch.streak(
        at,
        velocity,
        color,
        glow * (0.048 + (i % 3) * 0.014),
        glow * (0.16 + 0.039 * velocity.length()),
      );
      if (i % 7 === 0) batch.glowAt(at, color, 1.02, glow * 0.31);
    }
  }
  function draw(offset: number) {
    const t = Math.max(0, age - offset);
    if (t > 2.2) return;
    if (ground && t < 0.98) skid(t);
    if (timber) splinters(t);
    if (traffic) vent(t);
    if (t < 0.24) {
      at.copy(centre).addScaledVector(velocity.copy(UP).applyQuaternion(surface), t * 5);
      if (ground) at.addScaledVector(drift, t);
      color.setRGB(15, 5.2, 0.72);
      batch.glowAt(at, color, (6 + t * 17) * power, 1 - ease(t, 0.01, 0.24));
    }
    const count = Math.floor((traffic ? 116 : ground ? 78 : 97) * power);
    for (let i = 0; i < count; i++) {
      const angle = 2.39996 * i + phase;
      const scatter = 0.5 + 0.5 * Math.sin(i * 83.16 + phase);
      const heavy = i % (traffic ? 8 : 13) === 0;
      const a = t - (i % 7) * 0.012;
      const life = (heavy ? 1.12 : 0.29) + 0.47 * scatter;
      if (a <= 0 || a >= life) continue;
      let fade = 1 - ease(a / life, heavy ? 0.57 : 0.32, 1);
      const speed = (9 + 2.66 * (i % 6)) * power * (heavy ? 0.59 : 1);
      velocity.set(Math.sin(angle), 0.09 + scatter * (ground ? 0.76 : 0.97), Math.cos(angle));
      velocity.applyQuaternion(surface).multiplyScalar(speed).add(drift);
      const drag = heavy ? 0.72 : 1.72;
      at.copy(centre).addScaledVector(velocity, (1 - Math.exp(-a * drag)) / drag);
      at.y -= 8 * a * a;
      if (ground && at.y < centre.y) {
        // A small second bounce keeps the fittings clear of the planks.
        const bounce = Math.min(1, (centre.y - at.y) * 0.62);
        at.y = centre.y + 0.82 * bounce * (1 - bounce);
        fade *= 1 - ease(bounce, 0.4, 1);
        if (fade <= 0) continue;
      }
      if (heavy) {
        color.setHex(i % 2 ? 0xffc77f : 0x915c3a).multiplyScalar(1.3 + Math.exp(-a * 8) * 6);
        batch.fitting(at, color, (0.11 + 0.13 * scatter) * fade, angle + a * 16);
      } else {
        velocity.multiplyScalar(Math.exp(-a * drag));
        velocity.y -= 16 * a;
        const tip = traffic && i % 3 === 1 ? electric : gold;
        color
          .copy(cooling)
          .lerp(tip, (1 - a / life) ** 1.7)
          .multiplyScalar(4 + fade * 12);
        const width = (0.019 + 0.032 * scatter) * fade;
        batch.streak(at, velocity, color, width, fade * (0.063 + velocity.length() * 0.048));
      }
    }

    // Lobes rolling along the contact plane, then a slower, rising dark core.
    const lobes = fatal ? 48 : 24;
    for (let i = 0; i < lobes; i++) {
      const core = i % 3 === 0;
      const k = 0.5 + 0.5 * Math.sin(i * 47.32 + phase);
      // Stagger the size, curl, heat and reach independently. A split boiler
      // vents in several uneven jets above a denser, tumbling mass of soot.
      const w = 0.5 + 0.5 * Math.sin(i * 68.95 + phase * 7);
      const curl = Math.cos(i * 93.37 - phase * 4);
      const a = t - k * (core ? 0.125 : fatal ? 0.14 : 0.047);
      const life = (core ? 1.17 : 0.61) + k * (fatal ? 0.85 : 0.53);
      if (a < 0 || a >= life) continue;
      const u = a / life;
      const reach = core ? 1.2 + k : fatal ? 1.73 + 5.3 * w : 2.5 + w * 3.47;
      const radius = power * reach * (1 - Math.exp(-a * (6 + k * 3)));
      const angle = phase + i * 2.4 + curl * (0.53 + a * 0.67);
      at.set(Math.cos(angle) * radius, radius * (core ? 1 : 0.19), Math.sin(angle) * radius);
      at.applyQuaternion(surface)
        .add(centre)
        .addScaledVector(drift, ground ? t - a * (0.12 + 0.29 * w) : a * 0.42);
      at.y += a * (core ? 1.89 : 0.7) + (fatal ? a * (3 + 2.6 * curl) : 0);
      const bulk = core ? 1.85 + 1.1 * k : 0.8 + (fatal ? 2.1 : 1.45) * (0.5 + 0.5 * curl);
      const diameter = power * bulk * (0.23 + Math.sqrt(u) * 1.51);
      const alpha = (1 - ease(u, 0.15, 1)) * (core ? 0.88 : 0.66) * ease(a, 0, 0.038);
      color.setHex(core ? 0x69616a : ground ? 0xd4ae80 : traffic ? 0xd9e6ef : 0xb39b85);
      if (fatal) color.setHex(core ? 0x7d4942 : w > 0.67 ? 0x513f46 : 0xbc7446);
      const hot = fatal ? (core ? 6.7 : k * 3.67) : core ? 2.3 : 0.45;
      const burn = hot * (1 - ease(a, 0, fatal ? 0.12 + 0.77 * k : 0.32));
      batch.puff(at, color, diameter, alpha, k * 2 - 1 + a * Math.sin(i), i, burn);
    }
  }
  return {
    start,
    draw,
    step(dt: number) {
      age += dt;
    },
    reset() {
      age = Infinity;
    },
  };
}
