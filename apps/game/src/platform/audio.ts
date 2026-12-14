import type { Settings } from '../core/settings';
import type { Player } from '../features/player/player';
import { type Cue, flightSounds, interfaceSounds } from './audio-cues';
import {
  air,
  airBuffer,
  bell,
  burst,
  bus,
  echoes,
  engineTone,
  filter,
  glide,
  note,
  piston,
  stereo,
  whistle,
} from './audio-voices';

type Position = { x: number; y: number; z: number };
type Craft = { position: Position };

const FALLS = { x: 260, y: -213, z: -813 };
const LAUNCH = { x: 26, y: -8, z: -27 };
const BERTH = { x: 165, y: -130, z: -909 };
const WHEEL = [
  { x: 131, y: -74, z: -1066 },
  { x: 199, y: -74, z: -1066 },
] as const;
const SCORE = [
  0, 7, 12, 16, 14, 7, 4, 0, -3, 4, 12, 16, 11, 7, 2, 7, -5, 2, 7, 11, 16, 14, 11, 2, -7, 0, 4, 9,
  14, 12, 9, 7,
];

// A music box in triple time on the title card. Its opening intervals return
// when the courier launches and resolve in the bells at Brasswick.
const WALTZ = [
  [0, 12, 19, 24],
  [-3, 23, 19, 16],
  [-5, 21, 16, 12],
  [-7, 14, 19, 23],
  [0, 24, 19, 28],
  [-3, 26, 24, 19],
  [-7, 16, 14, 19],
  [0, 12, 19, 24],
  [5, 28, 26, 21],
  [4, 24, 19, 16],
  [2, 19, 14, 11],
  [-3, 12, 16, 21],
  [-5, 23, 19, 14],
  [-3, 16, 19, 24],
  [-7, 26, 23, 19],
  [0, 24, 19, 16],
] as const;
const key = (step: number) => 146.83 * 2 ** (step / 12);

function titleMusic(output: AudioNode, noise: AudioBuffer) {
  const left = stereo(output, -0.37);
  const right = stereo(output, 0.37);
  let next = 0,
    bar = 0;
  return (now: number) => {
    if (now + 0.1 < next) return;
    const [bass, a, b, c] = WALTZ[bar] ?? WALTZ[0];
    const start = next ? Math.max(0, next - now) : 0.079;
    const fundamental = key(bass);
    // Let the last note linger at each cadence, then draw breath before
    // repeating. Schedule the whole bar on the audio clock to retain swing.
    const beat = bar % 8 === 7 ? 0.68 : 0.545;
    const ease = bar % 4 === 3 ? 0.85 : 1;
    note(output, fundamental, 0.153, 4.7, start, fundamental, 0.26);
    note(output, fundamental * 1.503, 0.055, 4, start + 0.21, fundamental * 1.498, 0.28);
    note(left, fundamental * 1.996, 0.063, 3.14, start + 0.19, fundamental * 2.002, 0.51);
    if (bar >= 4) {
      note(right, key(a - 12) * 1.006, 0.081, 2.8, start, key(a - 12) * 0.999, 0.44);
      note(left, key(c - 12), 0.061, 2.21, start + beat * 1.6, key(c - 12) * 0.996, 0.28);
    }
    bell(output, key(a), 0.123 * ease, start, 2.85);
    bell(left, key(b), 0.089 * ease, start + beat, 1.89);
    bell(right, key(c), 0.081 * ease, start + beat * 1.97, 1.96);
    // A soft key mechanism beneath each strike, then a celeste-like answer.
    for (let i = 0; i < 3; i++)
      burst(output, noise, 1320 + i * 320, 0.047, 0.117, start + i * beat);
    if (bar % 4 === 2 || bar % 4 === 1) {
      note(right, key(b + 12), 0.048, 1.45, start + 1.57 * beat);
      bell(left, key(c + 12), 0.041, start + 2.5 * beat, 1.38);
    }
    next = now + start + beat * 3;
    bar = (bar + 1) % WALTZ.length;
  };
}

// Stereo projection onto the pilot's right axis. The low pass approximates air
// absorption and the muffled harbour heard through a bank of cloud.
function emitter(destination: AudioNode, range: number) {
  const pan = stereo(destination, 0);
  const veil = filter(pan, 'lowpass', 1600);
  const input = bus(veil);
  let previous: Position | undefined,
    previousDistance = 0,
    previousTime = 0,
    shift = 1;
  return {
    input,
    move(now: number, time: number, player: Player, source: Position) {
      const x = source.x - player.pos.x,
        y = source.y - player.pos.y,
        z = source.z - player.pos.z;
      const distance = Math.max(1, Math.hypot(x, y, z));
      const level = 1 / (1 + (distance / range) ** 2);
      glide(input.gain, level, now);
      glide(veil.frequency, 250 + level * 3900 * (1 - player.cloud * 0.86), now);
      glide(
        pan.pan,
        (0.91 * (Math.cos(player.heading) * x + Math.sin(player.heading) * z)) / distance,
        now,
      );
      // Measure relative closing speed, including the other ship's motion.
      const dt = time - previousTime;
      if (dt === 0 && previous === source) return shift;
      const speed = previous === source && dt > 0 ? (previousDistance - distance) / dt : 0;
      previous = source;
      previousDistance = distance;
      previousTime = time;
      shift = 1 + Math.max(-100, Math.min(100, speed)) / 343;
      return shift;
    },
  };
}

function harbour(output: AudioNode, noise: AudioBuffer) {
  const cataract = emitter(output, 84);
  const dock = emitter(output, 105);
  const bearings = [emitter(output, 172), emitter(output, 172)] as const;
  let lastCatch = -1;
  let settleUntil = 0;
  const packet = emitter(output, 207);
  const siren = bus(packet.input, 1.85);
  const traffic = emitter(output, 23);
  const horn = engineTone(packet.input, 'triangle', 51, 0.52);
  const portScrew = engineTone(packet.input, 'triangle', 146, 0.56, 0.068);
  const starboardScrew = engineTone(packet.input, 'triangle', 151, 0.48, 0.074);
  const mill = engineTone(dock.input, 'triangle', 73, 0.76);
  const rotor = engineTone(traffic.input, 'triangle', 221, 0.64, 0.054);
  const slipstream = air(traffic.input, noise, 0.94, 874);
  const spray = air(cataract.input, noise, 0.74, 1140);
  spray.volume.value = 0.4;
  slipstream.volume.value = 0.28;
  let previous: Position | undefined;
  let canSignal = true;
  return (
    now: number,
    time: number,
    player: Player,
    liner: Position | undefined,
    fleet: Craft[],
    beat: number,
  ) => {
    cataract.move(now, time, player, FALLS);
    dock.move(now, time, player, player.distance < 500 ? BERTH : LAUNCH);
    mill(now, 74.3, 0.065, 2.4);
    // Two pawls either side of the great wheel. Four ratchet steps between
    // each pair of teeth, following the 16-tooth wheel in city/skyline.
    const escapement = Math.floor((time * 0.059 * 64) / (Math.PI * 2));
    const left = bearings[0].move(now, time, player, WHEEL[0]);
    const right = bearings[1].move(now, time, player, WHEEL[1]);
    if (escapement !== lastCatch) {
      lastCatch = escapement;
      if (player.distance < 337 && !player.docked && !player.dead && player.repair < 10) {
        const side = escapement % 2 === 0 ? 0 : 1;
        const pawl = bearings[side].input;
        const pitch = (side === 0 ? 167 : 148) * (side === 0 ? left : right);
        const weight = escapement % 4 === 0 ? 1 : 0.78;
        // The chain draws tight in three uneven steps. The shoe hits the
        // stop, then the links drop back against the housing. Keep the
        // metal resonances short and inharmonic beside the musical bells.
        burst(pawl, noise, 321, 0.29, 0.53, 0, 1530, 0.114);
        for (const delay of [0, 0.064, 0.111]) {
          burst(pawl, noise, 1940 + delay * 5400, 0.34 * weight, 0.083, delay, 642, 0.001);
          note(pawl, pitch * 4.7, 0.049, 0.093, delay, pitch * 3.75, 0.002);
        }
        burst(pawl, noise, 1750, 0.62 * weight, 0.39, 0.153, 232, 0.002);
        note(pawl, pitch * 1.39, 0.27 * weight, 0.55, 0.156, pitch * 0.57, 0.004);
        note(pawl, pitch * 2.27, 0.078 * weight, 0.73, 0.159, pitch * 2.24, 0.002);
        note(pawl, pitch * 5.86, 0.046, 0.31, 0.158, pitch * 5.83, 0.002);
        burst(pawl, noise, 1310, 0.42, 0.23, 0.289, 413);
        note(pawl, pitch * 1.71, 0.098, 0.42, 0.291, pitch * 1.23, 0.002);
        burst(pawl, noise, 2120, 0.19, 0.12, 0.348, 460);
        settleUntil = time + 0.4;
      }
    }
    if (beat % 9 === 1) {
      bell(dock.input, 481, 0.062, 0, 1.47);
      bell(dock.input, 754, 0.036, 0.047, 0.57);
    }
    let alongside = 0;
    if (liner) {
      const shift = packet.move(now, time, player, liner);
      // The centre marker can still be 50 m away when the courier grazes
      // the liner. Let the slightly mismatched screws beat across the bow.
      const x = liner.x - player.pos.x,
        z = liner.z - player.pos.z;
      const range = Math.max(1, Math.hypot(x, liner.y - player.pos.y, z));
      const ahead = (Math.sin(player.heading) * x - Math.cos(player.heading) * z) / range;
      const rear = 1 + 0.63 * Math.min(0, ahead);
      alongside = rear / (1 + (Math.max(0, range - 43) / 46) ** 2);
      portScrew(now, 146 * shift, 0.136 * alongside, 6.2 * shift);
      starboardScrew(now, 151 * shift, 0.102 * alongside, 6.7 * shift);
      horn(now, 52 * shift, 0.088 * rear, 4.6);
      if (range > 165) canSignal = true;
      if (canSignal && range < 96 && ahead > 0) {
        canSignal = false;
        // Above the twin screws, between the courier's second and third
        // harmonics. Stagger the valves so both pitches read on small speakers.
        whistle(siren, noise, 196 * shift, 0.052, 0.89);
        whistle(siren, noise, 293.66 * shift, 0.217, 0.64);
      } else if (beat % 23 === 5 && range > 165) {
        note(packet.input, 92 * shift, 0.19, 4.4, 0, 90, 0.32);
        note(packet.input, 138 * shift, 0.096, 3.8, 0.09, 135, 0.24);
        note(packet.input, 184 * shift, 0.044, 3.2, 0.13, 180, 0.26);
      }
    }
    // Reserve a single positional voice for the most audible smaller craft.
    // Hysteresis keeps two neighbours at similar ranges from rapidly swapping ears.
    let nearest: Position | undefined,
      best = Infinity;
    for (const { position: p } of fleet) {
      if (p === liner) continue;
      const d = (p.x - player.pos.x) ** 2 + (p.y - player.pos.y) ** 2 + (p.z - player.pos.z) ** 2;
      const weight = p === previous ? 0.76 * d : d;
      if (weight < best) {
        best = weight;
        nearest = p;
      }
    }
    previous = nearest;
    if (nearest) {
      const shift = traffic.move(now, time, player, nearest);
      rotor(now, 221 * shift, 0.203, 12.5 * shift);
      glide(slipstream.cutoff, 1080 * shift, now);
    }
    const mechanism = time < settleUntil ? 0.65 / (1 + (player.distance / 174) ** 2) : 0;
    return Math.max(mechanism, alongside * 0.46, 1 / (1 + best / 18 ** 2));
  };
}

function soundscape(context: AudioContext) {
  const compressor = context.createDynamicsCompressor();
  compressor.threshold.value = -12;
  compressor.knee.value = 9;
  compressor.ratio.value = 5;
  // Leave peak headroom when a full-power pass and a hull strike coincide.
  compressor.connect(bus(context.destination, 0.85));
  const master = bus(compressor);
  const flight = bus(master);
  const engines = bus(flight);
  const music = bus(flight);
  const effects = bus(master);
  const cues = bus(effects);
  const title = bus(master);
  const ambience = bus(flight);
  const noise = airBuffer(context);
  const chime = interfaceSounds(effects, noise);
  const theme = titleMusic(title, noise);
  const feedback = flightSounds(echoes(cues, noise), noise);
  const port = harbour(ambience, noise);
  const cloudVeil = filter(engines, 'lowpass', 7200);
  const stroke = bus(cloudVeil, 1);
  const manifold = filter(stroke, 'lowpass', 260);
  const cylinder = engineTone(manifold, 'sawtooth', 31, 0.57);
  const exhaust = piston(stroke, noise);
  const screw = engineTone(stroke, 'sine', 67, 0.35);
  const pinion = engineTone(manifold, 'triangle', 150, 0.76);
  const linkage = bus(stroke);
  const tappets = [stereo(linkage, -0.41), stereo(linkage, 0.41)] as const;
  const gearTeeth = engineTone(linkage, 'triangle', 555, 0.74, 0.08);
  const hiss = air(cloudVeil, noise, 0.88, 1310);
  const joint = stereo(engines, 0);
  const leak = air(joint, noise, 1.17, 1790);
  const wind = air(stereo(ambience, -0.6), noise, 0.65, 500);
  const gust = air(stereo(ambience, 0.6), noise, 0.72, 500);
  const mist = air(ambience, noise, 0.41, 260);
  const portStrings = stereo(music, -0.5);
  const starboardStrings = stereo(music, 0.5);
  const jet = air(cues, noise, 1.22, 351);
  const turbine = engineTone(cues, 'triangle', 378, 0.37);
  let wasTitle: boolean | undefined;
  let beat = -1,
    duckUntil = 0,
    lastTurn = 0,
    cruise = 0,
    cam = 0,
    tooth = 0;
  function mix(settings: Settings) {
    const now = context.currentTime;
    glide(master.gain, settings.masterVolume, now, 0.012);
    glide(effects.gain, settings.effects, now, 0.012);
    glide(music.gain, settings.music, now);
    glide(ambience.gain, settings.ambience, now);
  }

  function update(
    player: Player,
    time: number,
    paused: boolean,
    settings: Settings,
    liner: Position | undefined,
    fleet: Craft[],
    onTitle: boolean,
  ) {
    const now = context.currentTime;
    mix(settings);
    glide(title.gain, onTitle ? settings.music : 0, now, onTitle ? 0.048 : 0.21);
    glide(flight.gain, paused || onTitle || player.dead ? 0 : 1, now, player.dead ? 0.24 : 0.045);
    // Keep the last impact audible across the transition into the loss screen.
    glide(cues.gain, (paused && !player.dead) || onTitle ? 0 : 1, now, 0.045);
    if (onTitle) theme(now);
    if (paused && !player.dead && !onTitle) return;
    // Keep music and volume controls on the audio clock. Recompute the
    // engines and positional voices only when the simulation has advanced.
    if (time === lastTurn && wasTitle === onTitle) return;
    wasTitle = onTitle;
    // Let the title reset the previous flight's edges and wind the engine down
    // behind the music in case the pilot returned mid-boost.
    const hold = feedback(player, onTitle);
    if (hold) duckUntil = now + hold;
    const step = Math.floor(time / 0.91);
    const nearby =
      onTitle || player.dead ? 0 : port(now, time, player, liner, fleet, beat === step ? -1 : step);
    // Let a passing propeller, hull strike or ratchet cut through the motor.
    // Release more slowly so the engine doesn't surge between debris hits.
    const transient = now < duckUntil;
    const duck = Math.max(
      nearby * settings.ambience * 0.66,
      transient ? settings.effects * 0.56 : 0,
    );
    glide(engines.gain, settings.engines * (1 - duck), now, transient ? 0.018 : 0.13);
    const { boosting, active, bank, cloud, throttle } = player;
    const speed = Math.min(1, player.speed / 58);
    const damage = 1 - player.health;
    const running = active && !player.dead;
    // Drop the cylinder stroke exactly when the damaged joint vents. Leave
    // wind and the escaping steam audible in the gap between piston beats.
    const miss = running && player.misfire ? player.misfire : 0;
    if (miss) glide(joint.pan, player.leakSide * 0.81, now, 0.012);
    glide(stroke.gain, 1 - 0.94 * Math.min(1, miss * 2.8), now, miss ? 0.008 : 0.044);
    glide(leak.volume, miss * (0.32 + damage * 0.33), now, miss ? 0.011 : 0.035);
    glide(leak.cutoff, 1040 + miss * 2130, now, 0.019);
    const load = running ? throttle * 0.63 + speed * 0.37 : 0;
    const rpm = 28 + 37 * load + damage * Math.sin(time * 29) * 2.8 + Math.sin(time * 4) * 0.3;
    const level = running ? 0.083 + 0.072 * load : 0;
    // Keep the crank regular. Alternate the small valve taps above it as
    // the two side drives take the load. Pausing cannot queue a run of taps.
    const portRange = player.distance;
    const harbourMix = 1 / (1 + (portRange / 140) ** 2);
    const strain = Math.min(1, load + Math.max(0, player.pitch) * 0.44 + Math.abs(bank) * 0.13);
    const dt = Math.min(0.1, Math.max(0, time - lastTurn));
    // The pilot opens the cut-off on acceleration. Once up to speed the
    // steam expands in the cylinder and the exhaust recedes under the wind.
    const settled = running && !boosting && speed > 0.37 && strain < 0.94;
    if (!running || onTitle) cruise = 0;
    else cruise += ((settled ? 1 : 0) - cruise) * (1 - Math.exp(-dt * (settled ? 0.93 : 3.6)));
    cam += (dt * rpm) / 23;
    lastTurn = time;
    const turn = cam + tooth;
    const lash = 0.5 + 0.31 * Math.sin(turn * 1.52) + 0.19 * Math.sin(turn * 0.843);
    glide(linkage.gain, running ? (0.25 + 0.75 * strain) * (1 - 0.32 * harbourMix) : 0, now, 0.07);
    if (cam >= 1) {
      cam -= 1;
      tooth++;
      if (running && miss < 0.1 && !transient) {
        const valve = tappets[tooth % 2 === 0 ? 0 : 1];
        const stress = 0.54 + 0.25 * Math.sin(tooth * 1.42) + 0.18 * Math.cos(tooth * 0.53);
        const pitch = 420 + rpm * 5.7 + 74 * stress;
        const gain = 0.062 * stress;
        burst(valve, noise, pitch * 2.7, gain * 1.55, 0.09, 0, pitch * 0.78, 0.002);
        note(valve, pitch, gain * 0.45, 0.09, 0, pitch * 0.68, 0.003);
        if (stress > 0.5)
          burst(valve, noise, pitch * 1.7, gain * 0.88, 0.12, 3.8 / rpm, pitch, 0.004);
      }
    }
    const patter = 0.5 + 0.31 * Math.sin(turn * 0.69) + 0.19 * Math.sin(time * 2.92);
    gearTeeth(now, rpm * (8.43 + 0.06 * lash), level * (0.025 + 0.055 * patter), rpm * 0.51);
    const expansion = 1 - 0.46 * cruise - 0.14 * harbourMix;
    cylinder(now, rpm, level * expansion, rpm * 0.24);
    exhaust(now, rpm, level * (1.48 + 0.25 * patter - cloud * 0.72) * expansion ** 1.32);
    screw(now, rpm * 2.013, level * (0.25 + expansion * 0.35), rpm * 0.46);
    pinion(now, rpm * 5.2, level * (0.072 + 0.076 * patter + damage * 0.25), rpm * 0.25);
    glide(manifold.frequency, 220 + load * 280 - cloud * 125, now);
    glide(cloudVeil.frequency, 7200 * 0.078 ** cloud, now, 0.16);
    glide(hiss.volume, running ? 0.014 + 0.05 * load + 0.079 * damage : 0, now);
    const flow = (0.02 + speed * 0.205 + Math.abs(bank) * 0.05) * (1 - duck * 0.52);
    const eddy = 0.14 * Math.sin(time * 1.39) + 0.08 * Math.sin(time * 3.24);
    glide(wind.volume, flow * (1 + bank * 0.34 + eddy), now);
    glide(gust.volume, flow * (1 - bank * 0.34 - eddy), now);
    glide(wind.cutoff, 280 + speed * 1030 - cloud * 146, now);
    glide(gust.cutoff, 316 + speed * 915 - cloud * 137, now);
    glide(mist.volume, cloud * (0.14 + 0.09 * Math.sin(time * 4.27)), now);
    glide(jet.volume, boosting && running ? 0.24 * (1 - duck) : 0, now, 0.105);
    glide(jet.cutoff, 400 + player.steam * 665, now);
    turbine(now, 145 + speed * 310, boosting && running ? 0.044 : 0, rpm * 0.7);
    if (onTitle || player.dead) return;

    // One score event per simulation beat. A missed frame never replays a backlog.
    if (beat !== step) {
      beat = step;
      const hz = key(SCORE[step % SCORE.length] ?? 0);
      if (step % 8 === 4 && cruise > 0.42 && !transient && damage < 0.3) {
        // A quiet swell between the music-box phrases. Two slightly detuned
        // voices part in stereo, leaving the centre for bearings and horns.
        note(portStrings, hz, 0.078, 4.1, 0, hz * 1.004, 0.54);
        note(starboardStrings, hz * 1.003, 0.067, 4.6, 0.15, hz * 0.998, 0.64);
        note(portStrings, hz * 1.5, 0.039, 3.1, 0.34, hz * 1.499, 0.52);
      }
      if (step % 8 === 0) {
        note(music, hz, 0.101, 7.5, 0, hz, 0.67);
        note(music, hz * 1.501, 0.039, 6.6, 0.24, hz * 1.496, 0.68);
      } else if (step % 4 !== 3) {
        note(music, hz * 2, 0.044, 3.8, 0, hz * 1.998, 0.054);
        note(music, hz * 4.02, 0.007, 1.21);
      }
      if (running && damage > 0.68 && step % 3 === 1) {
        note(engines, 316, 0.068, 0.51, 0, 273);
        note(engines, 316, 0.062, 0.46, 0.19, 273);
      }
    }
  }
  return { update, mix, chime };
}

/** Unlock the audio context on the first input gesture for autoplay policies. */
export class AudioService {
  private context?: AudioContext;
  private activated = false;
  private graph?: ReturnType<typeof soundscape>;
  private pendingCue?: Cue;
  private settings?: Settings;
  liner?: Position;
  traffic: Craft[] = [];

  prepare() {
    // Opening the output device can block the first button for several frames.
    // Prepare a silent context during loading. Start voices only on user input.
    if (typeof AudioContext === 'undefined') return;
    try {
      this.context = new AudioContext();
      if (this.context.state === 'running') void this.context.suspend();
    } catch {
      // Some browsers require a gesture even to construct the context.
    }
  }

  unlock(): void {
    if (typeof AudioContext === 'undefined') return;
    if (!this.activated) {
      // Unlock on the gesture, but let the button and panel paint before
      // generating the noise, room impulse and bank of engine voices.
      const context = this.context ?? new AudioContext();
      this.context = context;
      this.activated = true;
      requestAnimationFrame(() => {
        setTimeout(() => {
          if (this.context !== context) return;
          this.graph = soundscape(context);
          if (this.settings) this.graph.mix(this.settings);
          if (this.pendingCue) this.graph.chime(this.pendingCue);
          this.pendingCue = undefined;
        }, 0);
      });
    }
    if (this.context?.state === 'suspended') void this.context.resume();
  }

  update(player: Player, time: number, paused: boolean, settings: Settings, title = false): void {
    this.settings = settings;
    this.graph?.update(player, time, paused, settings, this.liner, this.traffic, title);
  }

  chime(cue: Cue = 'select'): void {
    if (this.graph) this.graph.chime(cue);
    else if (this.activated && cue !== 'hover') this.pendingCue = cue;
  }

  dispose(): void {
    void this.context?.close();
    this.graph = undefined;
    this.activated = false;
    this.pendingCue = undefined;
    this.context = undefined;
  }
}
