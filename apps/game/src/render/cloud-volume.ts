import { fillClearance } from './cloud-clearance';

export const EROSION_SIZE = 128;
export const WEATHER_SIZE = [256, 96, 256] as const;

// A tileable 3D fBm field. Each octave interpolates a different lattice into the same volume.
function erosion() {
  const size = EROSION_SIZE;
  let seed = 5193;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const values = new Float32Array(size ** 3);
  for (let n = 4; n <= size; n *= 2) {
    const weight = 0.71 * (4 / n) ** 0.73;
    // At full resolution each voxel lands exactly on a lattice point.
    // Keep the Float32 rounding and the seeded order of the coarser octaves.
    if (n === size) {
      for (let i = 0; i < values.length; i++) {
        values[i] = (values[i] ?? 0) + Math.fround(rand() - 0.5) * weight;
      }
      break;
    }
    const noise = new Float32Array(n ** 3);
    for (let i = 0; i < noise.length; i++) noise[i] = rand() - 0.5;
    const mask = n - 1;
    let i = 0;
    for (let z = 0; z < size; z++) {
      const w = (z * n) / size,
        iz = Math.floor(w),
        fz = w - iz;
      for (let y = 0; y < size; y++) {
        const v = (y * n) / size,
          iy = Math.floor(v),
          fy = v - iy;
        const a = n * (iy + n * iz),
          b = n * (((iy + 1) & mask) + n * iz);
        const c = n * (iy + n * ((iz + 1) & mask)),
          d = n * (((iy + 1) & mask) + n * ((iz + 1) & mask));
        for (let x = 0; x < size; x++) {
          const u = (x * n) / size,
            ix = Math.floor(u),
            fx = u - ix,
            j = (ix + 1) & mask;
          const lo =
            ((noise[a + ix] ?? 0) * (1 - fx) + (noise[a + j] ?? 0) * fx) * (1 - fy) +
            ((noise[b + ix] ?? 0) * (1 - fx) + (noise[b + j] ?? 0) * fx) * fy;
          const hi =
            ((noise[c + ix] ?? 0) * (1 - fx) + (noise[c + j] ?? 0) * fx) * (1 - fy) +
            ((noise[d + ix] ?? 0) * (1 - fx) + (noise[d + j] ?? 0) * fx) * fy;
          values[i] = (values[i] ?? 0) + ((1 - fz) * lo + fz * hi) * weight;
          i++;
        }
      }
    }
  }
  const pixels = new Uint8Array(values.length);
  for (let i = 0; i < values.length; i++) {
    pixels[i] = Math.min(255, Math.max(0, 128 + (values[i] ?? 0) * 310));
  }
  return pixels;
}

// The art-directed banks are ellipsoidal density envelopes, sampled both by gameplay and the GPU.
export const banks = [
  [-490, 294, -930, 385, 164, 350],
  [-533, 155, -1309, 168, 96, 210],
  [-272, 152, -724, 103, 58, 112],
  [-194, 123, -751, 65, 53, 89],
  [-119, 89, -601, 43, 36, 76],
  [-166, 78, -592, 39, 38, 67],
  [-156, 0, -1007, 138, 73, 96],
  [-319, -63, -1189, 169, 92, 178],
  [-112, 225, -1146, 155, 67, 171],
  [206, 44, -1490, 318, 81, 132],
  [397, 131, -1189, 204, 83, 169],
  [460, -225, -720, 161, 91, 129],
  [-287, 263, -820, 178, 132, 170],
  [-415, 205, -735, 206, 117, 166],
  [-356, 72, -524, 80, 31, 74],
  [-161, -111, -730, 93, 42, 110],
  [585, 195, -910, 284, 184, 270],
  [946, 348, -1150, 600, 108, 224],
  [7, -167, -675, 113, 36, 108],
  [304, -111, -604, 90, 54, 130],
  [-112, -143, -445, 94, 83, 103],
  [76, -57, -398, 40, 17, 44],
  [-255, -249, -890, 430, 45, 132],
  [387, -272, -917, 210, 120, 186],
  [260, -314, -759, 110, 66, 119],
  [75, -260, -1131, 159, 75, 195],
  [-960, 65, -1430, 290, 120, 390],
  [0, -190, -1740, 950, 81, 460],
  [1650, 22, -900, 880, 200, 880],
  [660, 112, 740, 240, 143, 225],
  [-603, -68, 505, 246, 170, 154],
  [-418, -70, 737, 500, 118, 200],
  [-920, 133, -360, 360, 158, 218],
  [443, -167, 95, 148, 133, 108],
] as const;
/** A sparse authored map sampled in world space with turbulent erosion in the march. */
function weather() {
  const [nx, ny, nz] = WEATHER_SIZE;
  const field = new Uint8Array(nx * ny * nz * 2);
  for (const [x, y, z, w, h, d] of banks) {
    const cx = 128 + x / 16,
      cy = 48 + y / 12,
      cz = 128 + (z + 600) / 16;
    for (let k = Math.max(0, Math.floor(cz - d / 16)); k <= Math.min(nz - 1, cz + d / 16); k++)
      for (let j = Math.max(0, Math.floor(cy - h / 12)); j <= Math.min(ny - 1, cy + h / 12); j++)
        for (
          let i = Math.max(0, Math.floor(cx - w / 16));
          i <= Math.min(nx - 1, cx + w / 16);
          i++
        ) {
          const f =
            1 -
            ((((i - cx) * 16) / w) ** 2 + (((j - cy) * 12) / h) ** 2 + (((k - cz) * 16) / d) ** 2);
          const offset = 2 * (i + nx * (j + ny * k));
          field[offset] = Math.max(field[offset] ?? 0, 255 * f);
        }
  }
  fillClearance(field, nx, ny, nz);
  return field;
}

export function cloudPixels() {
  return { noise: erosion(), field: weather() };
}

export type CloudPixels = ReturnType<typeof cloudPixels>;
