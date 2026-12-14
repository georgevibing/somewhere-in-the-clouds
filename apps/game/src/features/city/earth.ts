import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshStandardNodeMaterial,
  RepeatWrapping,
  RGBAFormat,
  RGFormat,
} from 'three/webgpu';

const SIZE = 512;
const clip = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => x * x * (3 - 2 * x);

function texture(pixels: Uint8ClampedArray, format: typeof RGFormat | typeof RGBAFormat) {
  const map = new DataTexture(new Uint8Array(pixels.buffer), SIZE, SIZE, format);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

function surface(kind: 'rock' | 'moss') {
  let seed = kind === 'rock' ? 7703 : 50647;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  // Power-of-two periods keep even the warped contours continuous across the UV seam.
  const values = new Float32Array(128 * 128).map(() => random() - 0.5);
  function noise(u: number, v: number, across: number, up = across) {
    const x = u * across,
      y = v * up;
    const i = Math.floor(x),
      j = Math.floor(y);
    const a = i & (across - 1),
      b = (i + 1) & (across - 1);
    const c = (j & (up - 1)) * 128,
      d = ((j + 1) & (up - 1)) * 128;
    const fx = ease(x - i),
      fy = ease(y - j);
    const lower = (values[a + c] ?? 0) * (1 - fx) + (values[b + c] ?? 0) * fx;
    const upper = (values[a + d] ?? 0) * (1 - fx) + (values[b + d] ?? 0) * fx;
    return lower * (1 - fy) + upper * fy;
  }

  const marks = new Float32Array(SIZE * SIZE);
  function dab(x: number, y: number, length: number, radius: number, angle: number, depth: number) {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    for (let j = Math.floor(y - length); j <= y + length; j++) {
      for (let i = Math.floor(x - length); i <= x + length; i++) {
        const u = ((i - x) * c + (j - y) * s) / length;
        const v = ((j - y) * c - (i - x) * s) / radius;
        const falloff = 1 - u * u - v * v;
        if (falloff <= 0) continue;
        const p = (i & (SIZE - 1)) + (j & (SIZE - 1)) * SIZE;
        // A pressed thumb leaves a lip of clay on one side. Buds overlap at their bases.
        const h = depth * falloff;
        marks[p] =
          depth < 0
            ? (marks[p] ?? 0) + h * (falloff + 1.25 * v)
            : Math.max(marks[p] ?? 0, h * (1 + 0.52 * u));
      }
    }
  }

  if (kind === 'rock') {
    for (let i = 0; i < 380; i++) {
      const length = 6 + random() * 26;
      dab(
        random() * SIZE,
        random() * SIZE,
        length,
        length * (0.25 + 0.52 * random()),
        random() * 3,
        -0.55 * random(),
      );
    }
    for (let i = 0; i < 1260; i++) {
      dab(random() * SIZE, random() * SIZE, 1 + random() * 3, 0.9, random() - 0.5, random());
    }
  } else {
    for (let i = 0; i < 1950; i++) {
      const x = random() * SIZE,
        y = random() * SIZE;
      const spread = 3 + random() * 7;
      const lean = random() * Math.PI * 2;
      for (let n = 0; n < 13; n++) {
        const a = lean + 2.4 * n;
        const r = spread * Math.sqrt(n / 13);
        const length = 1.6 + random() * 3;
        dab(
          x + r * Math.cos(a),
          y + r * Math.sin(a),
          length,
          length * 0.53,
          lean + Math.sin(a),
          0.45 + random() * 0.55,
        );
      }
    }
  }

  // Linear tint over the sculpted vertex colours. Pack height and roughness together.
  const colour = new Uint8ClampedArray(4 * SIZE * SIZE);
  const relief = new Uint8ClampedArray(2 * SIZE * SIZE);
  for (let p = 0; p < SIZE * SIZE; p++) {
    const u = (p % SIZE) / SIZE,
      v = Math.floor(p / SIZE) / SIZE;
    const grain = random() - 0.5;
    const stain = noise(u, v, 8);
    const pores = noise(u + 0.43, v, 128);
    const x = u + 0.038 * noise(v, u, 8) + 0.005 * pores;
    const y = v + 0.046 * stain + 0.013 * noise(v, u, 32) + 0.003 * pores;
    const patch = noise(x, y, 16);
    const mark = marks[p] ?? 0;
    const grainy = 38 * grain + 56 * pores;
    if (kind === 'rock') {
      const bedding = noise(x, y, 8, 64);
      const vein = noise(x + 0.31, y, 8, 16) + 0.21 * noise(y, x, 32);
      const fault = clip(1 - 22 * Math.abs(vein)) * clip(0.39 + 2.7 * patch);
      const seam = clip(1 - 13 * Math.abs(bedding)) * clip(0.3 - 2.1 * stain);
      const cut = 118 * fault + 53 * seam;
      const ochre = 67 * stain + 32 * patch + Math.max(0, mark) * 55;
      const tone = 222 + 97 * patch + 75 * bedding + grainy + 61 * mark - cut;
      colour[p * 4] = tone + ochre;
      colour[p * 4 + 1] = tone;
      colour[p * 4 + 2] = tone - ochre;
      relief[p * 2] = 146 + 68 * patch + 51 * bedding + 97 * mark + 0.67 * grainy - cut;
      relief[p * 2 + 1] = 231 - 78 * mark + cut * 0.32;
    } else {
      const cushion = noise(x, y, 32) + 0.64 * noise(y, x, 64);
      const tip = mark - 0.34;
      const fresh = 91 * stain + 41 * tip;
      const tone = 217 + 106 * patch + 94 * cushion + grainy + 91 * tip;
      colour[p * 4] = tone + fresh;
      colour[p * 4 + 1] = tone + 6;
      colour[p * 4 + 2] = tone - fresh;
      relief[p * 2] = 128 + 125 * cushion + 109 * tip + grainy;
      relief[p * 2 + 1] = 249 - 44 * mark;
    }
    colour[p * 4 + 3] = 255;
  }

  const bumpMap = texture(relief, RGFormat);
  return new MeshStandardNodeMaterial({
    vertexColors: true,
    map: texture(colour, RGBAFormat),
    bumpMap,
    bumpScale: kind === 'rock' ? 2.75 : 1.9,
    roughnessMap: bumpMap,
  });
}

export function earthMaterials() {
  return { rock: surface('rock'), moss: surface('moss') };
}
