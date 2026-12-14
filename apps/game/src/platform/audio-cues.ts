import type { Player } from '../features/player/player';
import { bell, burst, note, stereo, whistle } from './audio-voices';

export type Cue =
  'launch' | 'restart' | 'pause' | 'resume' | 'hover' | 'select' | 'camera' | 'denied' | 'photo';

export function interfaceSounds(ui: AudioNode, noise: AudioBuffer) {
  let last = -1;
  return (cue: Cue = 'select') => {
    const now = ui.context.currentTime;
    if (cue === 'hover' && now - last < 0.095) return;
    last = now;
    if (cue === 'hover') {
      burst(ui, noise, 2200, 0.053, 0.065);
      note(ui, 1240, 0.016, 0.094, 0, 995);
    } else if (cue === 'launch' || cue === 'restart') {
      burst(ui, noise, 980, 0.176, 1.1, 0, 2800, 0.089);
      bell(ui, cue === 'restart' ? 369.99 : 293.66, 0.086);
      bell(ui, 440, 0.082, 0.16);
      bell(ui, 587.33, 0.09, 0.328, 2.4);
    } else if (cue === 'photo' || cue === 'camera') {
      burst(ui, noise, 1730, 0.23, 0.091);
      burst(ui, noise, 800, 0.2, 0.134, cue === 'photo' ? 0.104 : 0.045);
      note(ui, 340, 0.065, 0.16, 0, 118);
    } else if (cue === 'denied') {
      // A latch that won't turn. A descending pair of dry wooden knocks
      // sits below the bright shutter snap and mirrors the rebounding key.
      for (const echo of [false, true]) {
        const delay = echo ? 0.146 : 0;
        const pitch = echo ? 228 : 356;
        burst(ui, noise, pitch * 3, 0.24, 0.094, delay, pitch, 0.002);
        note(ui, pitch, 0.162, 0.28, delay, pitch * 0.86, 0.003);
        note(ui, pitch * 2.67, 0.061, 0.109, delay, pitch * 2.54, 0.001);
      }
    } else {
      burst(ui, noise, 1300, 0.14, 0.084);
      bell(ui, cue === 'pause' ? 740 : 493.88, 0.047, 0, 0.36);
      bell(ui, cue === 'pause' ? 493.88 : 740, 0.035, 0.078, 0.56);
    }
  };
}

// A ratchet pawl winds progressively faster and lands against the stop.
function ratchet(output: AudioNode, noise: AudioBuffer, gain: number) {
  for (let i = 0; i < 4; i++) {
    const t = 0.11 * i - 0.011 * i * i;
    burst(output, noise, 1980 + 240 * i, gain * 0.21, 0.078, t);
    note(output, 657 + 121 * i, gain * 0.055, 0.105, t, 443);
  }
  note(output, 251, gain * 0.116, 0.24, 0.293, 108);
}

function mend(output: AudioNode, noise: AudioBuffer) {
  ratchet(output, noise, 1.15);
  burst(output, noise, 2180, 0.23, 0.79, 0.222, 590, 0.058);
  // Two rivets seat against the spars, then the restored wings answer in turn.
  const left = stereo(output, -0.78);
  const right = stereo(output, 0.78);
  for (const wing of [left, right]) {
    const t = wing === left ? 0.307 : 0.472;
    const hz = wing === left ? 742 : 914;
    burst(wing, noise, 2780, 0.21, 0.128, t, 910, 0.002);
    note(wing, hz, 0.119, 0.215, t, hz * 0.96, 0.001);
    note(wing, hz * 2.67, 0.056, 0.36, t + 0.006, hz * 2.64, 0.002);
    burst(wing, noise, 3480, 0.13, 0.37, t + 0.044, 1120, 0.021);
  }
  bell(left, 739.99, 0.092, 0.626, 0.91);
  bell(right, 1108.73, 0.079, 0.836, 1.13);
}

function castOff(output: AudioNode, noise: AudioBuffer) {
  // Both deck valves peel away from the keel as the mooring releases.
  const now = output.context.currentTime;
  for (const side of [-1, 1]) {
    const vent = stereo(output, 0);
    vent.pan.setValueAtTime(side * 0.14, now);
    vent.pan.linearRampToValueAtTime(side * 0.89, now + 0.29);
    burst(vent, noise, 1270 + side * 177, 0.296, 1.18, side > 0 ? 0.049 : 0, 318, 0.068);
  }
  // Three strokes with shortening gaps as the crank picks up the load.
  for (let i = 0; i < 3; i++) {
    const t = 0.035 + i * 0.22 - i * i * 0.035;
    note(output, 72 + 28 * i, 0.171, 0.31, t, 46 + 18 * i, 0.008);
    burst(output, noise, 546 + 95 * i, 0.168, 0.18, t, 1010);
  }
  note(output, 81, 0.118, 1.47, 0.052, 175, 0.32);
}

function strike(output: AudioNode, noise: AudioBuffer, p: Player, damage: number) {
  const size = p.dead ? 1 : Math.min(1, 0.33 + p.contactSpeed / 126 + Math.max(0, damage) * 0.62);
  const { x, z } = p.contactNormal;
  const dx = (p.contactPoint.x - p.pos.x) / 5 - x * 0.62;
  const dz = (p.contactPoint.z - p.pos.z) / 5 - z * 0.62;
  const side = Math.max(
    -1,
    Math.min(1, Math.cos(p.contactHeading) * dx + Math.sin(p.contactHeading) * dz),
  );
  const spot = stereo(output, Math.max(-0.82, Math.min(0.82, side)));
  // A centred low thud keeps its weight even with a glancing wing strike.
  note(output, 134, size * 0.51, 0.63, 0, 32, 0.003);
  burst(spot, noise, 1070, size * 0.71, 0.35, 0, 285, 0.002);
  const ground = p.contactKind === 'ground';
  const airborne = p.contactKind === 'aircraft';
  const pitch = (ground ? 128 : airborne ? 537 : 315) * (1 + Math.sin(p.hitId * 5.37) * 0.074);
  burst(spot, noise, ground ? 1410 : 3560, size * 0.49, 0.96, 0.04, ground ? 220 : 780, 0.043);
  note(spot, pitch, size * 0.16, ground ? 0.48 : 1.35, 0.012, pitch * (airborne ? 0.82 : 0.96));
  // Splintering spars and dented sheet metal break up at different rates.
  for (let i = 0; i < 5; i++) {
    const bite = 0.015 + i * (ground ? 0.022 : 0.031) + 0.009 * Math.sin(i * 5 + p.hitId);
    burst(spot, noise, pitch * (2 + (i % 3) * 2.4), size * 0.66, 0.11, bite, pitch, 0.001);
  }
  if (ground) {
    // The hollow deck flexes twice. A short splintering scrape trails the skid.
    note(spot, 228, size * 0.22, 0.34, 0.062, 161, 0.002);
    note(spot, 347, size * 0.123, 0.29, 0.118, 275, 0.002);
    for (let i = 0; i < 6; i++) {
      const t = 0.122 + i * 0.034 + i * i * 0.005;
      burst(
        spot,
        noise,
        1800 + 840 * Math.sin(i * 5),
        size * (0.32 - 0.033 * i),
        0.087,
        t,
        360,
        0.002,
      );
    }
  } else if (airborne) {
    // The second hull rings and recedes. A snapped stay whips across the stereo field.
    const wire = stereo(output, -side * 0.68);
    burst(wire, noise, 2740, size * 0.34, 0.74, 0.094, 570, 0.058);
    note(wire, 1490, size * 0.049, 0.64, 0.08, 805);
    bell(spot, 862, size * 0.092, 0.046, 1.3);
  } else {
    // Steel plates ring together, slightly out of tune as the frame buckles.
    note(spot, pitch * 2.78, size * 0.109, 1.62, 0.06, pitch * 2.72);
    note(spot, pitch * 2.81, size * 0.076, 1.25, 0.063, pitch * 2.74);
    note(spot, pitch * 5.42, size * 0.054, 0.58, 0.078, pitch * 4.77);
  }
  // Three uneven, progressively smaller rebounds of timber, stone or loose fittings.
  for (let i = 0; i < 3; i++) {
    const t = 0.076 + 0.137 * i + ((p.hitId * 17 + 7 * i) % 13) * 0.006;
    const intensity = size / (1 + i * 0.55);
    const piece = stereo(output, Math.sin(p.hitId + 4 * i) * 0.72);
    burst(piece, noise, ground ? 1030 : 2310, intensity * 0.34, 0.23, t);
    bell(piece, pitch * (1.44 + 0.39 * i), intensity * 0.134, t, ground ? 0.27 : 0.84);
  }
  if (p.dead) {
    // The flywheel coasts to a stop. A last sigh of steam leaves room for the lost-flight bell.
    note(output, 66, 0.33, 1.78, 0, 27, 0.062);
    note(output, 193, 0.18, 2.39, 0.104, 35, 0.088);
    burst(output, noise, 2610, 0.36, 2.6, 0.28, 211, 0.14);
    bell(output, 293.66, 0.099, 0.47, 2.8);
    bell(output, 220, 0.075, 0.86, 2.9);
    bell(output, 146.83, 0.098, 1.28, 3.5);
  }
}

export function flightSounds(output: AudioNode, noise: AudioBuffer) {
  let running = false,
    docked = false,
    releasing = false,
    boost = false,
    cooling = false,
    outside = false,
    assist = false,
    bank = false,
    repair = 0,
    health = 1,
    hit = 0,
    leg = '';
  return (player: Player, silent: boolean) => {
    const active = player.active && !player.dead;
    const charging = active && player.boosting;
    const struck = player.hitId > hit;
    const repairing = player.repair > repair;
    if (!silent && struck) strike(output, noise, player, health - player.health);
    if (!silent && !player.dead) {
      if (player.launching && !releasing) {
        ratchet(output, noise, 0.84);
        burst(output, noise, 428, 0.19, 1.48, 0.084, 1104, 0.145);
        note(output, 92, 0.101, 1.51, 0.031, 118, 0.24);
      }
      if (docked && active) castOff(output, noise);
      else if (!running && active) {
        note(output, 40, 0.24, 1.27, 0, 103);
        burst(output, noise, 468, 0.3, 1.3, 0, 1090);
        ratchet(output, noise, 0.57);
      }
      if (!docked && player.docked) {
        // Keep the catch lighter than a deck strike so the first bell leads.
        note(output, 91, 0.19, 1.32, 0, 32);
        burst(output, noise, 1950, 0.21, 1.6, 0, 345);
        ratchet(output, noise, 0.73);
        bell(output, 293.66, 0.118, 0.28, 2.7);
        bell(output, 369.99, 0.081, 0.49, 2.4);
        bell(output, 440, 0.071, 0.68, 2);
        bell(output, 587.33, 0.068, 1.04, 2.6);
        const tug = stereo(output, 0.47);
        whistle(tug, noise, 220, 0.806, 0.168);
        whistle(tug, noise, 293.66, 1.193, 0.398);
      }
      if (charging && !boost) {
        note(output, 66, 0.21, 1.17, 0, 162);
        burst(output, noise, 258, 0.4, 1.13, 0, 1780, 0.066);
        burst(output, noise, 1960, 0.255, 0.18);
      } else if (boost && !charging && !struck) {
        burst(output, noise, 3220, 0.37, 1.05, 0, 647);
        note(output, 751, 0.057, 0.6, 0.062, 234);
      }
      if (player.cooling && !cooling) {
        note(output, 223, 0.098, 0.42, 0.04, 135);
        note(output, 194, 0.12, 0.5, 0.2, 102);
      } else if (cooling && !player.cooling && active) bell(output, 880, 0.038, 0, 0.6);
      if (repairing) mend(output, noise);
      else if (repair > 0 && !player.repair && active) bell(output, 740, 0.034, 0, 0.6);
      if (!struck && active && player.assist !== assist) {
        bell(output, player.assist ? 587.33 : 880, 0.04, 0, 0.43);
        bell(output, player.assist ? 880 : 587.33, 0.043, 0.094, 0.67);
      } else if (assist && player.assist && leg !== player.leg) bell(output, 987.77, 0.039);
      if (!bank && Math.abs(player.bank) > 0.59) {
        const wing = stereo(output, player.bank * 0.78);
        note(wing, 228, 0.038, 0.69, 0, 107);
        burst(wing, noise, 545, 0.18, 0.94, 0, 1260, 0.129);
      }
      if (!outside && player.outside) {
        bell(output, 392, 0.083);
        bell(output, 329.63, 0.079, 0.31);
      }
    }
    bank = Math.abs(player.bank) > (bank ? 0.44 : 0.59);
    hit = player.hitId;
    health = player.health;
    repair = player.repair;
    running = active;
    docked = player.docked;
    releasing = player.launching;
    assist = player.assist;
    leg = player.leg;
    boost = charging;
    cooling = player.cooling;
    outside = player.outside;
    // Let pressure build back through the wing chimes as the joint seals.
    return silent ? 0 : repairing ? 0.558 : struck ? 0.37 : 0;
  };
}
