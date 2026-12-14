const targets = new WeakMap<AudioParam, number>();

export function glide(parameter: AudioParam, target: number, now: number, lag = 0.06) {
  if (targets.get(parameter) === target) return;
  targets.set(parameter, target);
  parameter.setTargetAtTime(target, now, lag);
}

export function bus(destination: AudioNode, volume = 0) {
  const node = destination.context.createGain();
  node.gain.value = volume;
  node.connect(destination);
  return node;
}

export function stereo(destination: AudioNode, pan: number) {
  const node = destination.context.createStereoPanner();
  node.pan.value = pan;
  node.connect(destination);
  return node;
}

// Different first reflections in each ear, with a much darker, diffuse tail.
// The same small impulse serves all of the harbour's transient sounds.
export function echoes(destination: AudioNode, noise: AudioBuffer) {
  const input = bus(destination, 1);
  const { context } = input;
  const source = noise.getChannelData(0);
  const response = context.createBuffer(2, context.sampleRate, context.sampleRate);
  for (let ear = 0; ear < 2; ear++) {
    const channel = response.getChannelData(ear);
    let tail = 0;
    for (let i = 0; i < channel.length; i++) {
      const time = i / channel.length;
      tail += ((source[i + ear * channel.length] ?? 0) - tail) * 0.21;
      if (time > 0.06) channel[i] = (tail * 24 * Math.exp(-time * 6)) / Math.sqrt(channel.length);
    }
    channel[Math.floor(channel.length * (0.034 + ear * 0.013))] = 0.68;
    channel[Math.floor(channel.length * (0.095 - ear * 0.012))] = 0.4;
  }
  const room = context.createConvolver();
  room.normalize = false;
  room.buffer = response;
  input.connect(room);
  room.connect(bus(destination, 0.16));
  return input;
}

export function filter(destination: AudioNode, type: BiquadFilterType, hz: number, q = 0.65) {
  const node = destination.context.createBiquadFilter();
  node.type = type;
  node.frequency.value = hz;
  node.Q.value = q;
  node.connect(destination);
  return node;
}

// A deterministic noise bed, shared by steam, filtered wind and transient impacts.
// Read each layer at a different speed and offset so they never phase-lock.
export function airBuffer(context: BaseAudioContext) {
  const noise = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
  const channel = noise.getChannelData(0);
  let seed = 1767;
  for (let i = 0; i < channel.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    channel[i] = seed / 2147483648 - 1;
  }
  return noise;
}

export function air(destination: AudioNode, noise: AudioBuffer, rate: number, hz: number) {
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

// Audio-rate modulation keeps each exhaust stroke in time on slower GPUs.
// The first three harmonics shape a brief pressure pulse followed by a rest.
export function piston(output: AudioNode, noise: AudioBuffer) {
  const { context } = output;
  const valve = bus(filter(output, 'lowpass', 1440), 0.35);
  const puff = air(valve, noise, 0.53, 620);
  const cycle = context.createOscillator();
  const harmonics = new Float32Array([0, 0.47, 0.18, 0.056]);
  cycle.setPeriodicWave(
    context.createPeriodicWave(harmonics, new Float32Array(4), {
      disableNormalization: true,
    }),
  );
  cycle.connect(valve.gain);
  cycle.start();
  return (now: number, rpm: number, volume: number) => {
    glide(cycle.frequency, rpm * 0.125, now, 0.12);
    glide(puff.volume, volume, now, 0.1);
    glide(puff.cutoff, 322 + 5.2 * rpm, now);
  };
}

export function engineTone(
  destination: AudioNode,
  type: OscillatorType,
  base: number,
  modulation: number,
  pitchLag = 0.18,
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
    glide(drive.frequency, hz, now, pitchLag);
    glide(pulse.frequency, beat, now, 0.12);
  };
}

// A fast transient and a slower release with a soft landing. Finishing the
// envelope at silence keeps even short ratchet clicks free of discontinuities.
function envelope(
  destination: AudioNode,
  start: number,
  duration: number,
  level: number,
  rise: number,
) {
  const node = bus(destination);
  const attack = start + rise;
  node.gain.setValueAtTime(0, start);
  node.gain.linearRampToValueAtTime(level, attack);
  node.gain.exponentialRampToValueAtTime(level * 0.04, attack + (duration - rise) * 0.61);
  node.gain.exponentialRampToValueAtTime(0.00001, start + duration);
  return node;
}

export function note(
  destination: AudioNode,
  hz: number,
  volume: number,
  duration: number,
  delay = 0,
  endHz = hz,
  rise = 0.008,
) {
  const context = destination.context;
  const tone = context.createOscillator();
  const start = context.currentTime + delay;
  tone.frequency.setValueAtTime(hz, start);
  tone.frequency.exponentialRampToValueAtTime(endHz, start + duration * 0.42);
  tone.connect(envelope(destination, start, duration, volume, rise));
  tone.start(start);
  tone.stop(start + duration);
}

export function burst(
  destination: AudioNode,
  noise: AudioBuffer,
  hz: number,
  level: number,
  duration: number,
  delay = 0,
  endHz = hz,
  rise = 0.006,
) {
  const context = destination.context;
  const source = context.createBufferSource();
  const start = context.currentTime + delay;
  const band = filter(destination, 'bandpass', hz);
  band.frequency.setValueAtTime(hz, start);
  band.frequency.exponentialRampToValueAtTime(endHz, start + duration * 0.56);
  source.buffer = noise;
  source.loop = true;
  source.connect(envelope(band, start, duration, level, rise));
  source.start(start, start % noise.duration);
  source.stop(start + duration);
}

// The short, inharmonic overtones give a struck brass bell its bright edge.
export function bell(destination: AudioNode, hz: number, level: number, delay = 0, ring = 1.5) {
  note(destination, hz, level, ring, delay, hz * 0.998);
  note(destination, hz * 2.013, level * 0.36, ring * 0.5, delay, hz * 2.001, 0.002);
  note(destination, hz * 2.71, level * 0.22, ring * 0.24, delay, hz * 2.69, 0.002);
  note(destination, hz * 4.17, level * 0.12, ring * 0.09, delay, hz * 4.16, 0.001);
}

// Steam pressure bends the pitch up to the whistle's bore resonance. Hold it
// there briefly, then let the pitch sag as the valve closes.
export function whistle(
  output: AudioNode,
  noise: AudioBuffer,
  hz: number,
  delay: number,
  hold: number,
) {
  const { context } = output;
  const start = context.currentTime + delay;
  const release = start + hold;
  const voice = context.createOscillator();
  const breath = bus(output);
  voice.setPeriodicWave(
    context.createPeriodicWave(new Float32Array(5), new Float32Array([0, 1, 0.36, 0.18, 0.062])),
  );
  voice.frequency.setValueAtTime(hz * 0.927, start);
  voice.frequency.exponentialRampToValueAtTime(hz, start + 0.098);
  voice.frequency.linearRampToValueAtTime(hz * 1.002, release);
  voice.frequency.exponentialRampToValueAtTime(hz * 0.94, release + 0.23);
  breath.gain.setValueAtTime(0, start);
  breath.gain.linearRampToValueAtTime(0.072, start + 0.083);
  breath.gain.linearRampToValueAtTime(0.062, release);
  breath.gain.exponentialRampToValueAtTime(0.00001, release + 0.63);
  voice.connect(breath);
  voice.start(start);
  voice.stop(release + 0.63);
  burst(output, noise, 960, 0.081, hold + 0.45, delay - 0.036, 1460, 0.077);
  note(output, hz * 1.435, 0.027, hold + 0.71, delay, hz * 1.495, 0.117);
}
