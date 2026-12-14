import { DataTexture, LinearFilter, LinearMipMapLinearFilter, RepeatWrapping } from 'three/webgpu';

// These are relief stamps in linear colour. The same indent that traps dark pigment
// moves the highlight, including the uneven lip at the edge of each pressed brick.
type Pigment = [number, number, number];
type Stamp = (u: number, v: number, speckle: number, wash: number, pore: number) => Pigment;
const turn = Math.PI * 2;
const fract = (x: number) => x - Math.floor(x);
const clip = (x: number) => Math.max(0, Math.min(1, x));
const rim = (u: number) => Math.abs(fract(u) - 0.5) * 2;

function press(size: number, draw: Stamp, across = 1, up = 1) {
  const pixels = new Uint8ClampedArray(size * size * 4);
  let seed = 193268;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const clay = Float32Array.from({ length: 64 * 64 }, rand);
  function wobble(u: number, v: number, steps: number) {
    const x = Math.floor(u * steps),
      y = Math.floor(v * steps);
    const dx = fract(u * steps),
      dy = fract(v * steps);
    const point = (i: number, j: number) => clay[(i % steps) + 64 * (j % steps)] ?? 0;
    return (
      ((1 - dx) * point(x, y) + dx * point(x + 1, y)) * (1 - dy) +
      ((1 - dx) * point(x, y + 1) + dx * point(x + 1, y + 1)) * dy
    );
  }
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const u = (i + 0.5) / size,
        v = (j + 0.5) / size;
      const pore = wobble(u, v, 64) - 0.5;
      const wash = 0.62 * wobble(u, v, 8) + 0.38 * wobble(u, v, 16) - 0.5;
      const grit = rand() - 0.5 - (rand() < 0.012 ? 0.94 : 0);
      const [r, g, b] = draw(u, v, grit, wash, pore);
      const index = (i + j * size) * 4;
      pixels[index] = r;
      pixels[index + 1] = g;
      pixels[index + 2] = b;
      pixels[index + 3] = 255;
    }
  const map = new DataTexture(new Uint8Array(pixels.buffer), size, size);
  map.needsUpdate = true;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = LinearMipMapLinearFilter;
  map.magFilter = LinearFilter;
  map.repeat.set(across, up);
  return map;
}

export function firedBrick() {
  return press(
    256,
    (u, v, grit, wash, pore) => {
      const y = v * 12 + 0.12 * wash + 0.043 * pore;
      const x = u * 8 + 0.5 * (Math.floor(y) % 2) + 0.13 * wash + 0.025 * pore;
      const joint = clip(Math.min(1 - rim(x), (1 - rim(y)) * 0.59) * 9.5);
      const kiln = Math.sin(Math.floor(x) * 19.8 + Math.floor(y) * 27.1);
      const lip = clip((0.16 - Math.abs(fract(y) - 0.86)) * 7);
      const h = 89 + joint * (91 + lip * 44 + kiln * 34 + 48 * pore + 88 * wash) + grit * 51;
      return [h + kiln * 11, h, h - kiln * 20 + (1 - joint) * 26];
    },
    4,
    2,
  );
}

export function verdigris() {
  return press(
    256,
    (u, v, grit, wash, pore) => {
      const x = u * 8 + 0.058 * wash + 0.02 * pore;
      const y = v * 6 - 0.21 * rim(x) ** 2 + 0.13 * wash + 0.035 * pore;
      const joint = clip(Math.min(1 - rim(x), (1 - rim(y)) * 0.81) * 8);
      const fleck = 38 * Math.sin(1.7 * Math.floor(x) + 9 * Math.floor(y));
      const tide = clip(fract(y) * 5);
      const h = 78 + joint * (60 + 68 * tide + fleck + 41 * pore) + grit * 42 + wash * 92;
      return [h - wash * 48, h, h + wash * 18];
    },
    3,
    1,
  );
}

export function bark() {
  return press(256, (u, v, grit, wash, pore) => {
    const grain = turn * (u * 11 + 0.21 * Math.sin(turn * v) + wash * 0.51 + pore * 0.13);
    const fissure = (0.5 + 0.5 * Math.sin(grain)) ** 5;
    const tone = 187 - 106 * fissure + 29 * Math.sin(2 * grain + wash) + 62 * wash + 61 * grit;
    const moss = Math.max(0, wash + pore * 0.41 - 0.24);
    return [tone - 114 * moss, tone + 85 * moss, tone + 20 * moss];
  });
}

export function cedar() {
  return press(256, (u, v, grit, wash, pore) => {
    const knot = Math.hypot((u - 0.31) * 8, (v - 0.57) * 4.5);
    const bent = Math.exp(-knot * knot * 2);
    const grain =
      turn * (v * 14 + 0.54 * wash + 0.1 * pore + bent * 4.1 + 0.45 * Math.sin(u * turn));
    const h =
      206 -
      76 * bent +
      20 * Math.sin(grain) +
      14 * Math.cos(grain * 3) +
      wash * 86 +
      grit * 48 +
      26 * pore;
    return [h + 7, h, h - 7];
  });
}

export function shale() {
  return press(
    256,
    (u, v, grit, wash, pore) => {
      const bedding = v * 12 + wash * 1.7 + 0.21 * pore + 0.9 * Math.sin(turn * u);
      const h =
        184 +
        49 * grit +
        149 * wash +
        64 * pore +
        16 * Math.sin(turn * bedding) -
        42 * clip((rim(bedding) - 0.91) * 12);
      return [h + wash * 30, h, h + wash * 6];
    },
    3,
    3,
  );
}

export function stainedGlass() {
  // Transmission, uneven rolled glass and the worn edge of the lead came.
  return press(384, (u, v, grit, wash, pore) => {
    const x = Math.abs(u - 0.5);
    const y = (v - 0.63) * 2;
    const roundel = Math.abs(Math.hypot(x, y) - 0.185);
    const fan = y > 0 ? Math.min(roundel, Math.abs(x - y * 1.12) * 0.68) : 1;
    const cross = Math.min(x, Math.abs(y), Math.abs(y + 0.78));
    const seam = Math.min(cross - 0.017, fan - 0.012, 0.48 - x, v * 2 - 0.025);
    const bead = clip(1 - Math.abs(seam + 0.002) * 155);
    const ripple = 124 + 72 * wash + 21 * pore + 4 * grit;
    return [255 * clip(seam * 210), ripple, bead * (212 + 61 * wash)];
  });
}

// An angular band around the sky probe. Domes, steeples and chimneys cut
// into the clouds and a few small lit windows catch in the plate glass.
export function reflectedPort() {
  return press(512, (u, v, grit, wash, pore) => {
    const tower = Math.floor(u * 27);
    const x = rim(u * 27);
    const eave = 0.39 + 0.09 * Math.sin(tower * 47.83);
    const stack = tower % 3 === 0;
    const dome = tower % 3 === 1;
    const roof = stack
      ? x < 0.24
        ? 0.19
        : 0
      : dome
        ? 0.125 * Math.sqrt(1 - x * x)
        : 0.28 * (1 - x) ** 2;
    const height = eave + roof + (x < 0.05 && !stack ? 0.065 : 0) - 0.3 * clip((x - 0.8) * 12);
    const sky = clip((v - height) * 74 + 0.5);
    const cloud = clip(1 - Math.abs(v - 0.54 + 0.216 * wash + 0.075 * pore) * 4.6);
    const lights = v < eave && v > eave - 0.085 && x < 0.71 && rim(u * 135) < 0.39 ? 225 : 0;
    return [sky * 255, cloud * sky * 234 + 5 * grit, lights];
  });
}
