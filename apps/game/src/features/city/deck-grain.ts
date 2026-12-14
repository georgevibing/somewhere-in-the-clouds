import { DataTexture, LinearFilter, LinearMipMapLinearFilter, RepeatWrapping } from 'three/webgpu';
import { randomStream, tau } from './foundry';

// Each board takes a different cut from this continuous piece of cedar.
// One texel represents the same distance along and across the grain.
export function deckGrain() {
  const width = 1024,
    height = 512;
  const rand = randomStream(43901);
  const stain = new Uint8ClampedArray(width * height * 4);
  const relief = new Float32Array(width * height);
  const normals = new Uint8Array(stain.length);
  const knots = [
    [0.09, 0.21, 1],
    [0.51, 0.36, 0.64],
    [0.73, 0.79, 1.24],
    [0.37, 0.66, 0.84],
    [0.86, 0.47, 0.76],
    [0.42, 0.93, 1.14],
  ] as const;
  const wrapped = (d: number) => d - Math.round(d);
  for (let j = 0; j < height; j++) {
    const v = j / height;
    const nearby = knots.filter(([, y, size]) => Math.abs(wrapped(v - y)) < 0.08 * size);
    for (let i = 0; i < width; i++) {
      const u = i / width;
      const sweep = Math.sin(tau * (u * 2 + v * 3)) + 0.38 * Math.sin(tau * (u * 5 - v * 6));
      const ripple = Math.sin(tau * (u * 6 + v * 9) + sweep);
      let bend = 0,
        eye = 0;
      // Split the fibres around each oval knot and darken its recessed core.
      for (const [x, y, size] of nearby) {
        const dx = (wrapped(u - x) * 21) / size;
        const dy = (wrapped(v - y) * 9 + ripple * 0.022) / size;
        const d = dx * dx * 0.31 + dy * dy * 6;
        if (d >= 2.5) continue;
        bend += dy * 8 * Math.exp(-d * 2.5);
        eye += Math.exp(-d * 15) + 0.63 * Math.exp(-((d - 0.146) ** 2) * 650);
      }
      const wave = v * 32 + 0.6 * sweep + 0.09 * ripple - bend;
      const wash = Math.sin(tau * v * 11 + sweep) * 0.56 + 0.44 * ripple;
      const phase = tau * wave + 0.95 * Math.sin(tau * (v * 15 + u) + sweep);
      const latewood = (0.5 + 0.5 * Math.sin(phase)) ** 7 * (0.67 + 0.48 * wash);
      const hairline = Math.sin(tau * 3 * wave + ripple);
      const fleck = rand() - 0.5;
      const tone = 189 + 23 * wash - 79 * latewood + 9 * hairline - 140 * eye + 36 * fleck;
      const p = i + j * width;
      stain[4 * p] = tone + 10;
      stain[4 * p + 1] = tone;
      stain[4 * p + 2] = tone - 8;
      stain[4 * p + 3] = 255;
      relief[p] = 0.11 * wash - 0.18 * latewood + 0.026 * hairline - eye + 0.046 * fleck;
    }
  }

  // A gouge has a narrow dark cut and a longer sliver of pale, bare wood.
  // Keep the marks in small groups with long stretches of untouched grain.
  for (let patch = 0; patch < 21; patch++) {
    const x = rand() * width,
      y = rand() * height;
    const slope = (rand() - 0.5) * 0.38;
    for (let stroke = 0; stroke < 4; stroke++) {
      const length = 11 + Math.floor(rand() * 65);
      const start = x + rand() * 32,
        depth = y + rand() * 15;
      const size = rand() * 1.8 + 0.85;
      for (let i = 0; i < length; i++) {
        const mid = depth + i * slope + 1.1 * Math.sin(i * 0.085);
        const radius = Math.sin((Math.PI * i) / length) * size;
        for (let j = Math.floor(mid - radius); j < mid + radius; j++) {
          const p = (Math.floor(start + i) % width) + ((j + height) % height) * width;
          if (Math.abs(j - mid) > radius) continue;
          const tone = j < mid - radius * 0.48 ? 94 : 254;
          stain[4 * p] = tone;
          stain[4 * p + 1] = tone * 0.97;
          stain[4 * p + 2] = tone * 0.89;
          relief[p] = -0.19;
        }
      }
    }
  }

  // Bake tangent-space slopes once. Wrap the differences too, so no seam
  // catches the grazing light where a long plank crosses the texture edge.
  const sample = (x: number, y: number) =>
    relief[((x + width) % width) + ((y + height) % height) * width] ?? 0;
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const x = sample(i - 1, j) - sample(i + 1, j);
      const y = sample(i, j - 1) - sample(i, j + 1);
      const scale = 127 / Math.sqrt(1 + x * x + y * y);
      const p = 4 * (i + j * width);
      normals[p] = 128 + x * scale;
      normals[p + 1] = 128 + y * scale;
      normals[p + 2] = 128 + scale;
      normals[p + 3] = 255;
    }
  function texture(pixels: Uint8Array) {
    const map = new DataTexture(pixels, width, height);
    map.wrapS = map.wrapT = RepeatWrapping;
    map.generateMipmaps = true;
    map.minFilter = LinearMipMapLinearFilter;
    map.magFilter = LinearFilter;
    map.anisotropy = 4;
    map.needsUpdate = true;
    return map;
  }
  return { map: texture(new Uint8Array(stain.buffer)), normalMap: texture(normals) };
}
