import type { Settings } from '../core/settings';
import type { Player } from '../features/player/player';

type Position = { x: number; y: number; z: number };

const FALLS = { x: 260, y: -213, z: -813 };
const LAUNCH = { x: 26, y: -8, z: -27 };
const BERTH = { x: 165, y: -130, z: -909 };
const SCORE = [
  0, 7, 12, 16, 14, 7, 4, 0, -3, 4, 12, 16, 11, 7, 2, 7, -5, 2, 7, 11, 16, 14, 11, 2, -7, 0, 4, 9,
  14, 12, 9, 7,
];

function glide(parameter: AudioParam, target: number, now: number, lag = 0.06) {
  parameter.setTargetAtTime(target, now, lag);
}

function bus(destination: AudioNode, volume = 0) {
  const node = destination.context.createGain();
  node.gain.value = volume;
  node.connect(destination);
  return node;
}

function filter(destination: AudioNode, type: BiquadFilterType, hz: number, q = 0.65) {
  const node = destination.context.createBiquadFilter();
  node.type = type;
  node.frequency.value = hz;
  node.Q.value = q;
  node.connect(destination);
  return node;
}

// A deterministic noise bed, shared by steam, filtered wind and transient impacts.
// Read each layer at a different speed and offset so they never phase-lock.
function airBuffer(context: AudioContext) {
  const noise = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
  const channel = noise.getChannelData(0);
  let seed = 1767;
  for (let i = 0; i < channel.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    channel[i] = seed / 2147483648 - 1;
  }
  return noise;
}

function air(destination: AudioNode, noise: AudioBuffer, rate: number, hz: number) {
  const gain = bus(destination);
  const band = filter(gain, 'bandpass', hz, 0.82);
  const source = destination.context.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  source.playbackRate.value = rate;
  source.connect(band);
  source.start(0, rate * 1.72);
  return { volume: gain.gain, cutoff: band.frequency };
}

function engineTone(
  destination: AudioNode,
  type: OscillatorType,
  base: number,
  modulation: number,
) {
  const context = destination.context;
  const gain = bus(destination);
  const tremolo = bus(gain, 1);
  const drive = context.createOscillator();
  const pulse = context.createOscillator();
  drive.type = type;
  drive.frequency.value = base;
  drive.connect(tremolo);
  const depth = context.createGain();
  depth.gain.value = modulation;
  depth.connect(tremolo.gain);
  pulse.connect(depth);
  pulse.start();
  drive.start();
  return (now: number, hz: number, level: number, beat: number) => {
    glide(gain.gain, level, now, 0.14);
    glide(drive.frequency, hz, now, 0.18);
    glide(pulse.frequency, beat, now, 0.12);
  };
}

function note(
  destination: AudioNode,
  hz: number,
  volume: number,
  duration: number,
  delay = 0,
  endHz = hz,
  rise = 0.012,
) {
  const context = destination.context;
  const gain = bus(destination);
  const tone = context.createOscillator();
  const start = context.currentTime + delay;
  tone.frequency.setValueAtTime(hz, start);
  tone.frequency.exponentialRampToValueAtTime(endHz, start + duration * 0.71);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + rise);
  gain.gain.exponentialRampToValueAtTime(0.00001, start + duration);
  tone.connect(gain);
  tone.start(start);
  tone.stop(start + duration + 0.01);
}

function burst(
  destination: AudioNode,
  noise: AudioBuffer,
  hz: number,
  level: number,
  duration: number,
) {
  const context = destination.context;
  const source = context.createBufferSource();
  const envelope = bus(filter(destination, 'bandpass', hz));
  envelope.gain.setValueAtTime(0, context.currentTime);
  envelope.gain.linearRampToValueAtTime(level, context.currentTime + 0.017);
  envelope.gain.exponentialRampToValueAtTime(0.00001, context.currentTime + duration);
  source.buffer = noise;
  source.connect(envelope);
  source.start();
  source.stop(context.currentTime + duration);
}

// Stereo projection onto the pilot's right axis. The low pass approximates air
// absorption and the muffled harbour heard through a bank of cloud.
function emitter(destination: AudioNode, range: number) {
  const pan = destination.context.createStereoPanner();
  pan.connect(destination);
  const veil = filter(pan, 'lowpass', 1600);
  const input = bus(veil);
  return {
    input,
    move(now: number, player: Player, source: Position) {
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
      return (player.velocity.x * x + player.velocity.y * y + player.velocity.z * z) / distance;
    },
  };
}

function soundscape(context: AudioContext) {
  const compressor = context.createDynamicsCompressor();
  compressor.threshold.value = -12;
  compressor.knee.value = 9;
  compressor.ratio.value = 5;
  compressor.connect(context.destination);
  const master = bus(compressor);
  const flight = bus(master);
  const engines = bus(flight);
  const music = bus(flight);
  const effects = bus(flight);
  const ui = bus(master);
  const ambience = bus(flight);
  const noise = airBuffer(context);
  const manifold = filter(engines, 'lowpass', 260);
  const cylinder = engineTone(manifold, 'sawtooth', 31, 0.57);
  const screw = engineTone(engines, 'sine', 67, 0.35);
  const pinion = engineTone(manifold, 'triangle', 150, 0.76);
  const hiss = air(engines, noise, 0.88, 1310);
  const wind = air(ambience, noise, 0.65, 500);
  const mist = air(ambience, noise, 0.41, 260);
  const jet = air(effects, noise, 1.22, 351);
  const cataract = emitter(ambience, 84);
  const dock = emitter(ambience, 105);
  const packet = emitter(ambience, 207);
  const horn = engineTone(packet.input, 'triangle', 51, 0.52);
  const mill = engineTone(dock.input, 'triangle', 73, 0.76);
  const spray = air(cataract.input, noise, 0.74, 1140);
  spray.volume.value = 0.4;
  let previousActive = false,
    previousBoost = false,
    previousImpact = 0,
    previousRepair = 0,
    previousBank = 0;
  let beat = -1;

  function chime() {
    note(ui, 659.26, 0.072, 0.44);
    note(ui, 987.77, 0.035, 0.61, 0.077);
  }

  function update(
    player: Player,
    time: number,
    paused: boolean,
    settings: Settings,
    liner?: Position,
  ) {
    const now = context.currentTime;
    glide(master.gain, settings.masterVolume, now);
    glide(engines.gain, settings.engines, now);
    glide(effects.gain, settings.effects, now);
    glide(ui.gain, settings.effects, now);
    glide(music.gain, settings.music, now);
    glide(ambience.gain, settings.ambience, now);
    glide(flight.gain, paused ? 0 : 1, now, 0.045);
    if (paused) return;
    const { boosting, active, impact, bank, cloud, throttle, repair } = player;
    const speed = Math.min(1, player.speed / 58);
    const damage = 1 - player.health;
    const running = active && player.health > 0;
    const load = running ? throttle * 0.63 + speed * 0.37 : 0;
    const rpm = 28 + 37 * load + damage * Math.sin(time * 29) * 2.8 + Math.sin(time * 4) * 0.3;
    const level = running ? 0.083 + 0.072 * load : 0;
    cylinder(now, rpm, level, rpm * 0.24);
    screw(now, rpm * 2.013, level * 0.6, rpm * 0.46);
    pinion(now, rpm * 5.2, level * (0.11 + damage * 0.25), rpm * 0.25);
    glide(manifold.frequency, 220 + load * 280 - cloud * 125, now);
    glide(hiss.volume, running ? 0.014 + 0.05 * load + 0.055 * damage : 0, now);
    glide(wind.volume, 0.025 + speed * 0.38 + Math.abs(bank) * 0.046, now);
    glide(wind.cutoff, 280 + speed * 1030 - cloud * 146, now);
    glide(mist.volume, cloud * (0.14 + 0.09 * Math.sin(time * 4.27)), now);
    glide(jet.volume, boosting ? 0.29 : 0, now, 0.105);
    glide(jet.cutoff, 400 + player.steam * 665, now);
    if (previousActive !== running) {
      note(engines, running ? 43 : 91, 0.19, 1.12, 0, running ? 91 : 36);
      burst(engines, noise, running ? 615 : 1740, 0.26, 1.21);
    }
    if (previousBoost !== boosting) burst(effects, noise, boosting ? 364 : 2530, 0.29, 0.69);
    if (impact > previousImpact + 0.15) {
      burst(effects, noise, 540, 0.62, 0.65);
      note(effects, 131, 0.41, 0.62, 0, 31);
      note(effects, 864, 0.065, 0.75, 0.03, 823);
      note(effects, 671, 0.045, 0.36, 0.078);
    }
    if (repair > previousRepair) {
      burst(effects, noise, 2420, 0.2, 0.4);
      note(effects, 924, 0.078, 0.28);
      note(effects, 1301, 0.039, 0.41, 0.13);
    }
    if (Math.abs(bank) > 0.59 && previousBank <= 0.59) note(engines, 224, 0.014, 0.47, 0, 131);
    previousBank = Math.abs(bank);
    previousActive = running;
    previousBoost = boosting;
    previousRepair = repair;
    previousImpact = impact;
    cataract.move(now, player, FALLS);
    dock.move(now, player, player.distance < 500 ? BERTH : LAUNCH);
    mill(now, 74.3, 0.048, 2.4);
    if (liner) {
      const approach = packet.move(now, player, liner);
      horn(now, 52 * (1 + approach / 343), 0.088, 4.6);
    }

    // One score event per simulation beat. A missed frame never replays a backlog.
    const step = Math.floor(time / 0.91);
    if (beat !== step) {
      beat = step;
      const hz = 146.83 * 2 ** ((SCORE[step % SCORE.length] ?? 0) / 12);
      if (step % 8 === 0) {
        note(music, hz, 0.077, 7.5, 0, hz, 0.67);
        note(music, hz * 1.501, 0.039, 6.6, 0.24, hz * 1.496, 0.68);
      } else if (step % 4 !== 3) {
        note(music, hz * 2, 0.031, 3.8, 0, hz * 1.998, 0.054);
        note(music, hz * 4.02, 0.007, 1.21);
      }
      if (step % 7 === 1) {
        note(dock.input, 481, 0.062, 1.47);
        note(dock.input, 754, 0.036, 0.57, 0.047);
      }
      if (step % 23 === 9) note(packet.input, 92, 0.18, 4, 0, 90, 0.32);
      if (running && damage > 0.23) burst(engines, noise, 746, damage * 0.17, 0.22);
    }
  }
  return { update, chime };
}

/** Allocate the graph on the first input gesture, including on browsers enforcing autoplay policy. */
export class AudioService {
  private context?: AudioContext;
  private graph?: ReturnType<typeof soundscape>;
  liner?: Position;

  unlock(): void {
    if (typeof AudioContext === 'undefined') return;
    if (!this.context) {
      this.context = new AudioContext();
      this.graph = soundscape(this.context);
    }
    if (this.context.state === 'suspended') void this.context.resume();
  }

  update(player: Player, time: number, paused: boolean, settings: Settings): void {
    this.graph?.update(player, time, paused, settings, this.liner);
  }

  chime(): void {
    this.graph?.chime();
  }

  dispose(): void {
    void this.context?.close();
    this.graph = undefined;
    this.context = undefined;
  }
}
