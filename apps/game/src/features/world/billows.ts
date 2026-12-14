import { DataTexture, LinearFilter, LinearMipmapLinearFilter, MathUtils } from 'three/webgpu';

// Bake four little reliefs from overlapping, noisy lobes. R stores projected
// thickness, G the sun-facing slopes, B the thin, backlit edge. Colour is
// applied in the particle shader, so an exhaust puff can cool as it drifts.
export function billows() {
  const size = 160,
    width = size * 2;
  const data = new Uint8Array(width * width * 4);
  let seed = 1778;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const noise = Float32Array.from({ length: 128 * 128 }, () => rand() - 0.5);
  function field(x: number, y: number) {
    const ix = Math.floor(x),
      iy = Math.floor(y);
    const fx = x - ix,
      fy = y - iy;
    const left = ix & 127,
      right = (ix + 1) & 127,
      a = (iy & 127) * 128,
      b = ((iy + 1) & 127) * 128;
    return (
      ((noise[a + left] ?? 0) * (1 - fx) + (noise[a + right] ?? 0) * fx) * (1 - fy) +
      ((noise[b + left] ?? 0) * (1 - fx) + (noise[b + right] ?? 0) * fx) * fy
    );
  }
  for (let tile = 0; tile < 4; tile++) {
    const heights = new Float32Array(size * size);
    const approx = new Float32Array(size * size);
    for (let i = 0; i < 190; i++) {
      const angle = rand() * 6.283;
      const r = i === 0 ? 0 : rand() ** 0.72 * 0.79;
      const x0 = (1 + r * Math.cos(angle)) * size * 0.5;
      const y0 = (1 + r * Math.sin(angle)) * size * 0.5;
      const radius =
        ((i === 0
          ? 0.57
          : (i < 15 ? 0.29 + rand() * 0.32 : 0.03 + 0.29 * rand() ** 3) * (1 - r * 0.68)) *
          size) /
        2;
      const base = ((1 - r * r) * (0.16 + rand() * 0.27) * size) / 2;
      for (
        let y = Math.max(0, Math.floor(y0 - radius));
        y <= Math.min(y0 + radius, size - 1);
        y++
      ) {
        for (
          let x = Math.max(0, Math.floor(x0 - radius));
          x <= Math.min(x0 + radius, size - 1);
          x++
        ) {
          const d = radius ** 2 - (x - x0) ** 2 - (y - y0) ** 2;
          if (d <= 0) continue;
          const h = Math.sqrt(d);
          const idx = x + y * size;
          const value = h + base * Math.min(1, h / 6);
          approx[idx] = Math.max(approx[idx] ?? 0, value);
        }
      }
    }
    for (let y = 1; y < size - 1; y++)
      for (let x = 1; x < size - 1; x++) {
        const dx = Math.round(field(x / 15, y / 15) * 11 + field(x / 4, y / 4) * 4 + rand());
        const dy = Math.round(
          field(x / 15 + 19, y / 15) * 12 + field(x / 4, y / 4 + 32) * 4 + rand(),
        );
        const h = approx[x + dx + (y + dy) * size] ?? 0;
        const grain = field(x / 6, y / 6) * 3.25 + field(x / 2, y / 2) * 1.8 + rand();
        heights[x + y * size] = h > 0 ? h + grain : 0;
      }
    for (let y = 2; y < size - 2; y++)
      for (let x = 2; x < size - 2; x++) {
        const k = x + y * size;
        const h = heights[k] ?? 0;
        if (h <= 0) continue;
        const slopeX = ((heights[k + 2] ?? 0) - (heights[k - 2] ?? 0)) * 0.25;
        const slopeY = ((heights[k + 2 * size] ?? 0) - (heights[k - 2 * size] ?? 0)) * 0.25;
        const lit = (0.25 - slopeY * 0.8 + slopeX * 0.58) / Math.hypot(slopeX, slopeY, 1);
        const rim = 1 - MathUtils.smoothstep(h, 0, 38);
        const edge = Math.min(1, (Math.min(x, y, size - x, size - y) - 1) / 12);
        const p = 4 * (x + size * (tile % 2) + (y + size * (tile >> 1)) * width);
        data[p] = Math.min(255, h * 4);
        data[p + 1] = Math.round(255 * MathUtils.clamp(lit * 0.65 + 0.28, 0, 1));
        data[p + 2] = Math.round(255 * rim);
        data[p + 3] = Math.round(255 * MathUtils.smoothstep(h, 0, 27) * edge);
      }
  }
  const texture = new DataTexture(data, width, width);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = texture.needsUpdate = true;
  return texture;
}
