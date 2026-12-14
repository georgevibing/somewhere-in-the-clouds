import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three/webgpu';

const size = 512;
const area = size * size;
const ring = size - 1;
const tau = Math.PI * 2;

function tile(pixels: Uint8ClampedArray) {
  const texture = new DataTexture(new Uint8Array(pixels.buffer), size, size);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/** One block of coloured clay for the whole airframe. The soft cuts displace a little
 * material towards the edges. Save height and how much the surface was burnished
 * independently so neither the cloth dye nor the printed whorls become deep pits. */
export function clayMaps() {
  let seed = 153634;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const relief = new Float32Array(area);
  const polish = new Float32Array(area);
  const pigment = new Uint8ClampedArray(area * 4);
  const sculpt = new Uint8ClampedArray(area * 4);
  const canvas = new Uint8ClampedArray(area * 4);
  const weave = new Uint8ClampedArray(area * 4);
  const lattice = Float32Array.from({ length: area }, rand);
  function layer(x: number, y: number, scale: number) {
    const u = x / scale,
      v = y / scale;
    const i = Math.floor(u),
      j = Math.floor(v),
      mask = size / scale - 1;
    const a = (u - i) * (u - i) * (3 - 2 * (u - i)),
      b = (v - j) * (v - j) * (3 - 2 * (v - j));
    const s = i & mask,
      t = j & mask,
      p = (i + 1) & mask,
      q = (j + 1) & mask;
    return (
      ((lattice[s + t * size] ?? 0) * (1 - a) + (lattice[p + t * size] ?? 0) * a) * (1 - b) +
      ((lattice[s + q * size] ?? 0) * (1 - a) + (lattice[p + q * size] ?? 0) * a) * b -
      0.5
    );
  }
  // Rubs, fingertip impressions, scuffed lines and tiny dry crumbs, in millimetre scales.
  for (let i = 0; i < 640; i++) {
    const thumb = i < 24;
    const rub = i < 90;
    const cx = rand() * size,
      cy = rand() * size;
    const angle = rand() * tau,
      c = Math.cos(angle),
      s = Math.sin(angle);
    const rx = thumb ? 45 + rand() * 34 : rub ? 11 + rand() * 24 : 1 + rand() * 9;
    const ry = thumb ? rx * 0.67 : rub ? 2 + rand() * 10 : 0.7 + rand() * 2.2;
    const depth = thumb ? 15 : rub ? 10 + rand() * 18 : 10 + rand() * 49;
    const sign = rand() > 0.82 ? -1 : 1;
    const bend = (rand() - 0.5) * 1.5;
    for (let y = -Math.ceil(rx); y <= rx; y++)
      for (let x = -Math.ceil(rx); x <= rx; x++) {
        const u = (c * x + s * y) / rx,
          v = (c * y - s * x) / ry + bend * u * u;
        const r = u * u + v * v;
        if (r >= 1) continue;
        const weight = (1 - r) ** (thumb ? 1.25 : 2);
        const k = (Math.floor(cx + x) & ring) + (Math.floor(cy + y) & ring) * size;
        const swipe = depth * weight * (5.2 * r - 1) * sign;
        const print = thumb
          ? 32 *
            Math.sin(
              46 * Math.sqrt((u - 0.35) ** 2 + (v * 0.8 - 0.18 + 0.24 * u * u) ** 2) + u * 7,
            ) *
            weight
          : 0;
        relief[k] = (relief[k] ?? 0) + swipe + print;
        polish[k] = (polish[k] ?? 0) + weight * (thumb ? 56 : rub ? 34 : 15);
      }
  }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const k = x + y * size,
        p = k * 4;
      const clay = layer(x, y, 64);
      const u = x + clay * 11,
        v = y + layer(y, x, 32) * 6;
      const ridges = layer(u, v, 16);
      const grit = layer(x, y, 4) + 0.48 * layer(x, y, 2);
      const fleck = (lattice[k] ?? 0) - 0.5;
      const cut = relief[k] ?? 0,
        burnish = polish[k] ?? 0;
      const height = 128 + 57 * clay + 57 * ridges + 49 * grit + 22 * fleck + cut;
      const tooth = grit + fleck + clay * 0.43 < -0.61 ? -52 : 0;
      const dye = 211 + 47 * clay + 43 * ridges + 38 * grit + 28 * fleck + 1.12 * cut + tooth;
      pigment[p] = dye + 9 * clay;
      pigment[p + 1] = dye - 3;
      pigment[p + 2] = dye - 6 - 16 * clay - 6 * ridges;
      pigment[p + 3] = 255;
      sculpt[p] = height + tooth;
      sculpt[p + 1] = 215 + 35 * grit + 19 * fleck - 22 * ridges - burnish;
      sculpt[p + 3] = 255;
      // The cloth has its own dye. Let the warp and weft trade places at
      // each crossing while retaining a hint of the sculptor’s thumbprints.
      const warp = u / 6.4,
        weft = v / 8;
      const crossing = 0.61 * Math.cos((warp + weft) * Math.PI);
      const thread = (1 + crossing) * Math.cos(warp * tau) + (1 - crossing) * Math.cos(weft * tau);
      const linen =
        211 +
        42 * clay +
        32 * ridges +
        23 * grit +
        21 * fleck +
        9 * thread +
        0.27 * cut +
        0.51 * tooth;
      canvas[p] = linen + 11 * clay;
      canvas[p + 1] = linen - 3;
      canvas[p + 2] = linen - 7 - 17 * clay;
      canvas[p + 3] = 255;
      weave[p] =
        128 +
        32 * clay +
        25 * ridges +
        21 * grit +
        14 * fleck +
        0.19 * cut +
        17 * thread +
        0.35 * tooth;
      weave[p + 1] = 235 + 16 * grit - 9 * thread;
      weave[p + 3] = 255;
    }
  return { colour: tile(pigment), relief: tile(sculpt), cloth: tile(weave), canvas: tile(canvas) };
}

/** Hot amber pockets gather in the centre of each aperture, falling towards a
 * smouldering red edge. Modulate the same colour field with the boiler rhythm. */
export function furnaceMap() {
  const size = 64;
  const pixels = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size - 0.5,
        v = (y + 0.5) / size - 0.5;
      const flame =
        0.036 * Math.sin(22 * u + 4 * Math.cos(6 * v)) +
        0.018 * Math.sin(101 * u + 36 * v) +
        0.023 * Math.cos(x * 16 + y * 7);
      const heat = Math.max(0, 1.116 - 3.68 * (u * u + v * v) + flame);
      const p = (x + y * size) * 4;
      pixels[p] = 82 + 220 * heat;
      pixels[p + 1] = 8 + 68 * heat ** 1.8;
      pixels[p + 2] = 13 * heat ** 3;
      pixels[p + 3] = 255;
    }
  const map = new DataTexture(new Uint8Array(pixels.buffer), size, size);
  map.generateMipmaps = true;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.needsUpdate = true;
  return map;
}
