import { TorusGeometry } from 'three/webgpu';
import {
  Assembly,
  BLUE,
  BRASS,
  INK,
  IRON,
  LIGHT,
  LINEN,
  type Paintworks,
  type Point,
  SIDES,
  skin,
  TAU,
  WOOD,
} from './assembly';

function canopy(kit: Assembly) {
  // Adjacent strips share their seam positions exactly, but the inflation
  // pressure and the run of the bias vary slightly between them.
  const ends = [-6.19, -5.18, -4.21, -3.14, -1.69, -0.28, 1.31, 2.7, 3.98, 5.08, 6.11];
  const at = (x: number, a: number, loft: number): Point => {
    const f = x / 6.2;
    const r = 3.12 * Math.max(0, 1 - f * f) ** 0.4;
    const d =
      r *
      (1 +
        0.009 * Math.sin(a * 5 + 2 * x) +
        0.01 * Math.sin(a * 9 - x * 4) +
        0.011 * Math.cos(a * 2) +
        loft);
    return [
      x + 0.121 * d * Math.sin(a + f * 2.7) + 0.088 * Math.sin(a * 2 + f),
      0.39 + 0.096 * x + d * Math.sin(a),
      d * Math.cos(a) * (0.91 + 0.04 * Math.sin(a)),
    ];
  };
  for (let strip = 0; strip < ends.length - 1; strip++) {
    const left = ends[strip] ?? 0,
      right = ends[strip + 1] ?? 0;
    const cell = skin(8, 36, (i, _j, a) => {
      const u = i / 8;
      const x = left + (right - left) * u;
      const swell = Math.sin(Math.PI * u) ** 0.68;
      const pressure = swell * (0.068 + 0.023 * Math.sin(strip * 5.2)) - 0.013;
      const light = 0.73 + 0.27 * Math.sin(a) + 0.25 * swell + 0.05 * Math.cos(a * 7 + x * 3);
      return [...at(x, a, pressure), light];
    });
    kit.add(cell, strip % 2 === 0 ? LINEN : BLUE, 0, 0, 0);
    if (strip === 0) continue;
    const piping: Point[] = [];
    for (let i = 0; i <= 24; i++) piping.push(at(left, (i * TAU) / 24, -0.008));
    kit.pipe(strip % 3 === 0 ? WOOD : 0x9b7855, piping, strip % 3 === 0 ? 0.067 : 0.039, 24, 5);
    // Waxed twine gathers the lower edge against the harness.
    for (const side of SIDES) {
      const row = side > 0 ? -0.12 : Math.PI + 0.12;
      for (let j = 0; j < 4; j++) {
        const a = row + side * j * 0.095;
        kit.beam(
          0xf5c689,
          at(left - 0.09, a, 0.023),
          at(left + 0.09, a + 0.02, 0.03),
          0.023,
          0.025,
          4,
        );
      }
    }
  }
  for (const x of [-6.12, 6.07]) {
    kit.globe(IRON, x, 0.4 + x * 0.09, 0, 0.31, 0.79, 0.74, 10);
    kit.hoop(BRASS, x, 0.4 + x * 0.09, 0, 0.68, 0.09, 12);
  }
  for (const x of [-4.21, -1.69, 1.31, 3.98]) {
    const anchor = at(x, TAU * 0.75, 0);
    const [hx, hy, hz] = anchor;
    kit.beam(IRON, [hx, hy + 0.25, hz], [hx, hy - 0.38, hz], 0.46, 0.23);
    kit.beam(BRASS, [hx, hy - 0.37, hz], [hx, hy - 0.54, hz], 0.27, 0.29);
    for (const side of SIDES) {
      const eye: Point = [x < 0 ? -3.24 : 3.24, -6.86, side * 1.58];
      kit.beam(0x704126, [hx, hy - 0.49, hz], eye, 0.063, 0.049, 6);
      if (Math.abs(x) > 2) {
        const edge = at(x, side > 0 ? -0.71 : Math.PI + 0.71, 0);
        kit.beam(INK, edge, eye, 0.079, 0.057, 6);
        kit.globe(BRASS, ...edge, 0.17, 0.17, 0.17, 6);
      } else {
        kit.beam(WOOD, [hx, hy - 0.44, hz], [x * 0.66, -7.33, side * 1.63], 0.061, 0.047, 6);
      }
    }
  }
}

function parcel(kit: Assembly, x: number, w: number, h: number, grain: number) {
  const y = -8.12 + h / 2;
  kit.box(grain, x, y, 0, w, h, 2.29, 0, 0, 0.17);
  for (const side of SIDES) {
    for (const k of SIDES) {
      kit.box(0xc89155, x + k * (w * 0.5 - 0.1), y, side * 1.17, 0.16, h, 0.14);
      kit.box(WOOD, x, y + k * (h * 0.5 - 0.105), side * 1.16, w, 0.18, 0.18);
      kit.globe(
        INK,
        x + k * (w * 0.5 - 0.12),
        y + h / 2 - 0.12,
        side * 1.27,
        0.052,
        0.052,
        0.053,
        5,
      );
    }
    const diagonal = Math.hypot(w - 0.2, h - 0.2);
    kit.box(
      0xd19a62,
      x,
      y,
      side * 1.17,
      diagonal,
      0.181,
      0.16,
      Math.atan2(h - 0.2, w - 0.2) * (x < 0 ? 1 : -1),
    );
    kit.box(0x4f3126, x, y, side * 1.27, 0.1, h, 0.085);
    kit.box(0xac713d, x + side * (w / 2 - 0.13), y + h / 2, 0, 0.141, 0.12, 2.32);
  }
  kit.box(INK, x, y + h / 2 + 0.059, 0, 0.107, 0.084, 2.58);
}

function basket(kit: Assembly) {
  kit.box(INK, 0, -8.86, 0, 7.36, 0.51, 3.5, 0, 0, 0.19);
  kit.box(WOOD, 0, -8.23, 0, 7.1, 1.1, 3, 0, 0, 0.18);
  for (const x of [-3, -1.7, -0.46, 0.92, 2.14, 3.23])
    kit.box(0x715946, x, -9, 0, 0.29, 0.41, 3.69, 0, 0, 0.11);
  for (const side of SIDES) {
    for (const y of [-7.58, -8.76]) {
      kit.beam(0xba864f, [-3.63, y, side * 1.61], [3.63, y, side * 1.61], 0.117);
      kit.beam(0xba864f, [side * 3.48, y, -1.56], [side * 3.48, y, 1.56], 0.123);
    }
    kit.box(IRON, 0, -8.19, side * 1.52, 7.17, 1.13, 0.27, 0, 0, 0.13);
    for (const x of [-3.24, -1.19, 1.03, 3.24]) {
      const corner = Math.abs(x) > 2;
      if (corner) {
        kit.add(new TorusGeometry(0.23, 0.083, 5, 12), BRASS, x, -6.89, side * 1.58);
        kit.beam(INK, [x, -8.73, side * 1.58], [x, -6.98, side * 1.58], 0.137);
        kit.beam(BRASS, [x, -7.32, side * 1.58], [x, -7.1, side * 1.58], 0.17);
      }
      kit.box(0x38383c, x, -8.18, side * 1.65, corner ? 0.34 : 0.21, 1.44, 0.19, 0, 0, 0.077);
      for (const y of [-7.79, -8.57]) kit.globe(BRASS, x, y, side * 1.78, 0.093, 0.093, 0.074, 6);
    }
    kit.add(new TorusGeometry(0.411, 0.109, 5, 12), BRASS, 0, -8.19, side * 1.76);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      kit.box(
        0xf2bc71,
        0.513 * Math.sin(a),
        -8.19 + 0.513 * Math.cos(a),
        side * 1.76,
        0.16,
        0.206,
        0.153,
        -a,
      );
      if (i % 2 === 0)
        kit.beam(
          0xe9a551,
          [0, -8.19, side * 1.76],
          [0.44 * Math.sin(a), -8.19 + 0.44 * Math.cos(a), side * 1.76],
          0.049,
          0.049,
          5,
        );
    }
    kit.globe(BRASS, 0, -8.19, side * 1.81, 0.217, 0.214, 0.101, 8);
    kit.beam(INK, [3.23, -7.61, side * 1.28], [3.23, -6.33, side * 1.28], 0.13);
    kit.beam(BRASS, [3.23, -6.44, side * 1.28], [3.23, -6.28, side * 1.28], 0.32);
    kit.beam(LIGHT, [3.23, -6.28, side * 1.28], [3.23, -5.58, side * 1.28], 0.26, 0.31);
    kit.beam(INK, [3.23, -5.59, side * 1.28], [3.23, -5.28, side * 1.28], 0.49, 0.13);
    for (const dx of [-0.19, 0.19]) {
      kit.beam(
        INK,
        [3.23 + dx, -6.34, side * 1.54],
        [3.23 + dx, -5.56, side * 1.54],
        0.043,
        0.048,
        5,
      );
    }
  }
  parcel(kit, -2.14, 1.67, 1.83, 0x966041);
  parcel(kit, -0.31, 1.83, 2.46, 0x76402c);
  parcel(kit, 1.66, 1.79, 1.95, 0xa46e42);
}

export function balloon(paint: Paintworks) {
  const kit = new Assembly();
  canopy(kit);
  basket(kit);
  return kit.finish(paint);
}
