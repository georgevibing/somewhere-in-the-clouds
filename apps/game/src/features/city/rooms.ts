import { DataTexture, LinearFilter, LinearMipmapLinearFilter } from 'three/webgpu';

// Eight miniature sets in a single atlas. R is the lit back wall, G is the
// foreground, B the lamp and A a separate figure. Each can move independently.
export function rooms() {
  const width = 192,
    height = 320;
  const pixels = new Uint8ClampedArray(width * height * 8 * 4);
  for (let room = 0; room < 8; room++) {
    const origin = (room % 4) * width + Math.floor(room / 4) * height * width * 4;
    const at = (x: number, y: number) => 4 * (origin + x + y * width * 4);
    let layer = 0;
    function rect(x: number, y: number, w: number, h: number, value: number) {
      for (let j = Math.max(0, Math.round(y)); j < Math.min(height, Math.round(y + h)); j++)
        for (let i = Math.max(0, Math.round(x)); i < Math.min(width, Math.round(x + w)); i++)
          pixels[at(i, j) + layer] = value;
    }
    function oval(x: number, y: number, rx: number, ry: number, value: number) {
      for (let j = Math.ceil(-ry); j <= ry; j++) {
        const half = rx * Math.sqrt(1 - (j / ry) ** 2);
        rect(x - half, y + j, half * 2, 1, value);
      }
    }

    const lampX = [61, 117, 129, 83, 54, 138, 72, 112][room] ?? 96;
    const lampY = 163 + ((room * 27) % 65);
    const loom = room % 3 === 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = at(x, y);
        const dx = (x - lampX) / 80,
          dy = (y - lampY) / 93;
        const light = Math.exp(-(dx * dx + dy * dy));
        pixels[i] = 179 - 0.21 * y + light * 99 + 7 * Math.cos(x * 0.32 + room);
        pixels[i + 1] = 255;
        pixels[i + 2] = 115 * light ** 5;
      }
    }

    // Ceiling trusses, a row of steam risers or the dispatch office's ledgers.
    rect(0, 245 + (room % 4) * 12, width, 10, 70);
    for (let j = 0; j < 65; j++) rect(0, 207 + j, j + 4, 1, 73);
    if (loom) {
      for (const x of [22, 38, 158]) {
        rect(x, 0, 9, height, 54);
        for (let y = 61; y < height; y += 54) rect(x - 2, y, 13, 6, 36);
      }
    } else if (room === 7) {
      // Station wall clock and dangling weights.
      const x = 55;
      rect(x - 12, 65, 2, 112, 62);
      rect(x + 10, 92, 2, 92, 62);
      rect(x - 15, 58, 8, 28, 36);
      rect(x + 7, 85, 8, 28, 36);
      oval(x, 164, 29, 29, 32);
      oval(x, 164, 24, 24, 218);
      for (let j = 0; j < 18; j++) {
        rect(x - 1, 164 + j, 3, 2, 27);
        rect(x + j * 0.68, 164 - j * 0.54, 3, 2, 27);
      }
    } else {
      const x = room % 2 ? 0 : 133;
      for (let j = 0; j < 4; j++) {
        const y = 57 + j * 36 + room * 3;
        rect(x, y, 59, 5, 39);
        for (let i = 0; i < 7; i++) {
          const h = 12 + ((13 * i + 23 * j + 19 * room) % 18);
          rect(x + i * 8, y + 5, 7, h, 51 + ((i * 37 + j * 7) % 66));
          rect(x + i * 8, y + h, 7, 1, 147);
        }
      }
    }
    // Pendant with a spun shade and incandescent core.
    rect(lampX - 1, lampY + 9, 2, height, 32);
    rect(lampX - 5, lampY + 10, 10, 11, 34);
    oval(lampX, lampY + 4, 19, 12, 25);
    rect(lampX - 21, lampY + 1, 42, 4, 36);
    layer = 2;
    oval(lampX, lampY - 1, 8, 8, 255);
    rect(lampX - 19, lampY, 38, 2, 193);

    layer = 1;
    const desk = 44 + ((room * 13) % 31);
    rect(0, 0, width, desk, 47);
    rect(0, desk, width, 5, 15);
    if (loom) {
      const x = room === 3 ? 140 : 46;
      oval(x, desk + 21, 28, 28, 19);
      oval(x, desk + 21, 22, 22, 255);
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        for (let n = 0; n < 26; n++)
          rect(x + Math.cos(a) * n - 1, desk + 20 + Math.sin(a) * n, 3, 3, 30);
        rect(x + Math.cos(a) * 28 - 3, desk + 18 + Math.sin(a) * 28, 6, 7, 19);
      }
      oval(x, desk + 21, 7, 7, 12);
      rect(x - 4, desk, 8, 23, 19);
    } else if (room === 2 || room === 7) {
      // A pot of long, curling leaves on the windowsill.
      const pot = room === 2 ? 55 : 131;
      for (let j = 0; j < 7; j++) {
        const a = (j - 3) * 0.35;
        for (let t = 0; t < 42; t++) {
          oval(
            pot + t * Math.sin(a),
            desk + 24 + Math.cos(a) * t - 0.017 * t * t * Math.abs(a),
            1.4 + 3.1 * Math.sin(t * 0.075),
            2,
            30 + 7 * j,
          );
        }
      }
      rect(pot - 13, desk + 5, 26, 19, 17);
      rect(pot - 16, desk + 21, 32, 5, 28);
    } else {
      const x = room % 2 ? 124 : 24;
      for (let j = 0; j < 3; j++) {
        const bottle = x + 17 * j;
        const h = 10 + ((j * 5 + room * 3) % 13);
        rect(bottle, desk + 4, 12, h, 22 + j * 20);
        oval(bottle + 6, desk + 4 + h, 6, 5, 29);
        rect(bottle + 3, desk + 4 + h, 6, 11, 26);
        rect(bottle + 2, desk + 13 + h, 8, 3, 22);
      }
      for (let j = 0; j < 3; j++)
        rect(width - x - 28 + j * 3, desk + 5 + j * 7, 39, 6, 25 + j * 19);
    }
    // Drawn drapes, gathered to one side.
    if (room % 2) {
      for (let y = 0; y < height; y++) {
        const fold = 12 + 0.0025 * (y - 120) ** 2;
        for (let x = 0; x < fold; x++)
          rect(
            room === 1 || room === 5 ? x : width - 1 - x,
            y,
            1,
            1,
            57 + 22 * Math.cos((21 * x) / fold),
          );
      }
    }
    // A cap, hair, nose in profile, collar and a work coat. The bench hides
    // the lower body so the walk only needs shoulder sway and a small rise.
    layer = 3;
    const head = [136, 154, 141, 129, 160, 151, 143, 156][room] ?? 144;
    const cap = room % 3 !== 2;
    rect(82, 9, 29, head - 37, 255);
    oval(95, head - 37, 18, 18, 255);
    rect(89, head - 28, 13, 22, 255);
    rect(85, head - 24, 22, 5, 255);
    oval(96, head, 14, 16, 255);
    oval(101, head - 7, 9, 10, 255);
    oval(109, head - 3, 4, 3, 255);
    if (room === 1 || room === 4) {
      rect(82, head + 6, 30, 22, 255);
      rect(75, head + 5, 45, 5, 255);
      oval(96, head + 27, 15, 3, 255);
    } else if (cap) {
      oval(96, head + 10, 17, 10, 255);
      oval(104, head + 6, 17, 3, 255);
    } else {
      oval(87, head + 6, 12, 14, 255);
      oval(78, head + 12, 8, 8, 255);
    }
    for (let j = 0; j < 32; j++) {
      oval(86 - j * 0.28, head - 35 - j, 6, 7, 255);
      oval(104 + j * 0.46, head - 36 - j * 0.78, 6, 7, 255);
    }
    if (room % 2) {
      const high = room === 3 || room === 7;
      const shoulder = head - (high ? 39 : 67);
      rect(112, shoulder, 27, 24, 246);
      if (high) {
        for (let j = 0; j < 20; j++) oval(113 + j * 0.8, head - 52 + j * 0.6, 6, 6, 255);
        rect(114, shoulder + 24, 22, 5, 246);
      }
    }
    if (room === 0 || room === 6) {
      // A folded ledger held high, with a second page showing over the cover.
      rect(61, head - 48, 23, 29, 233);
      rect(63, head - 44, 19, 29, 232);
    }
  }
  // Diffusion through thick glass softens silhouettes at close range. Leave
  // the lead on its own sharp layer. Each cell has a generous sampling margin.
  const tmp = new Uint8Array(pixels.length);
  for (const stride of [4, width * 16]) {
    tmp.set(pixels);
    for (let i = stride * 2; i < pixels.length - 2 * stride; i++) {
      pixels[i] =
        ((tmp[i - 2 * stride] ?? 0) +
          4 * (tmp[i - stride] ?? 0) +
          6 * (tmp[i] ?? 0) +
          4 * (tmp[i + stride] ?? 0) +
          (tmp[i + 2 * stride] ?? 0)) /
        16;
    }
  }
  const map = new DataTexture(new Uint8Array(pixels.buffer), width * 4, height * 2);
  map.generateMipmaps = map.needsUpdate = true;
  map.minFilter = LinearMipmapLinearFilter;
  map.magFilter = LinearFilter;
  return map;
}
