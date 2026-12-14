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
    const cell = skin(6, 32, (i, _j, a) => {
      const u = i / 6;
      const x = left + (right - left) * u;
      const swell = Math.sin(Math.PI * u) ** 0.68;
      const pressure = swell * (0.068 + 0.023 * Math.sin(strip * 5.2)) - 0.013;
      const light = 0.73 + 0.27 * Math.sin(a) + 0.25 * swell + 0.05 * Math.cos(a * 7 + x * 3);
      return [...at(x, a, pressure), light];
    });
    kit.cloth(cell, strip % 2 === 0 ? LINEN : BLUE, 0, 0, 0, 1, 7);
    if (strip === 0) continue;
    const piping: Point[] = [];
    for (let i = 0; i <= 24; i++) piping.push(at(left, (i * TAU) / 24, -0.008));
    kit.pipe(strip % 3 === 0 ? WOOD : 0x9b7855, piping, strip % 3 === 0 ? 0.067 : 0.039, 24, 5);
    // Patches of mending thread. Keep the end panels spare and leave
    // longer runs on the most strained seams around the two buckles.
    for (const side of SIDES) {
      if ((strip + side) % 4 === 0) continue;
      const reinforced = strip === 2 || strip === 8;
      const row =
        (side > 0 ? 0 : Math.PI) +
        side * (reinforced ? -0.59 : 0.38 * Math.sin(strip * 12.98 + side));
      const count = reinforced ? 6 : 2 + (strip % 3);
      for (let j = 0; j < count; j++) {
        const a = row + side * j * 0.075;
        kit.beam(
          0xf5c689,
          at(left - 0.113, a, 0.023),
          at(left + 0.108, a + (j % 2 ? -0.074 : 0.074), 0.026),
          0.027,
          0.029,
          4,
        );
      }
    }
  }
  // Leather load tapes bow into the side of each inflated gore. Crossed
  // thong bindings seat the buckles where the diagonal suspension starts.
  for (const side of SIDES) {
    for (const x of [-4.21, 3.98]) {
      const a = side > 0 ? -0.71 : Math.PI + 0.71;
      const buckle = at(x, a, 0.041);
      kit.globe(0x563325, ...buckle, 0.28, 0.26, 0.19, 7);
      kit.add(
        new TorusGeometry(0.183, 0.044, 5, 12).rotateX(-a),
        BRASS,
        buckle[0],
        buckle[1] + 0.12 * Math.sin(a),
        buckle[2] + 0.12 * Math.cos(a),
      );
    }
    const a = side > 0 ? -0.72 : Math.PI + 0.72;
    const tape: Point[] = [];
    for (let k = 0; k <= 24; k++) {
      const x = -4.21 + (8.19 * k) / 24;
      tape.push(at(x, a - 0.084 * side * Math.cos((k * Math.PI) / 12), 0.085));
    }
    kit.pipe(0x6a4328, tape, 0.068, 32, 5);
  }
  for (const side of SIDES) {
    const x = side * 6.08;
    kit.beam(
      0x483136,
      [x, 0.39 + 0.097 * x, 0],
      [x + side * 0.36, 0.41 + 0.097 * x, 0],
      0.46,
      0.27,
      12,
    );
    kit.globe(BRASS, x + side * 0.32, 0.41 + 0.097 * x, 0, 0.139, 0.218, 0.218, 9);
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
  for (const s of SIDES) {
    kit.beam(INK, [x, -8.12 + h + 0.056, s * 1.18], [x, -7.41, s * 1.39], 0.048, 0.056, 5);
    kit.beam(
      BRASS,
      [x - 0.096, -8.12 + h + 0.09, s * 1.03],
      [x + 0.096, -8.12 + h + 0.09, s * 1.03],
      0.078,
      0.076,
    );
  }
  kit.box(0x523627, x, y, 0, w - 0.082, h - 0.059, 2.21, 0, 0, 0.13);
  for (let i = 0; i < 5; i++) {
    kit.box(
      i === 2 ? 0x976045 : grain,
      x + ((i - 2) * w) / 5,
      y,
      0,
      w / 5 - 0.014,
      h,
      2.29,
      0,
      0,
      0.025,
    );
  }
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
    kit.box(0x4f3126, x, y, side * 1.27, 0.137, h, 0.085, 0, 0, 0.028);
    kit.box(BRASS, x, y + 0.34, side * 1.31, 0.249, 0.207, 0.063, 0, 0, 0.021);
    kit.box(INK, x, y + 0.34, side * 1.35, 0.154, 0.117, 0.023);
    kit.box(0xe4c491, x + 0.255, y + 0.184, side * 1.166, 0.31, 0.204, 0.03, 0.1);
    kit.box(0xac713d, x + side * (w / 2 - 0.13), y + h / 2, 0, 0.141, 0.12, 2.32);
  }
  kit.box(INK, x, y + h / 2 + 0.059, 0, 0.107, 0.084, 2.58);
}

function basket(kit: Assembly) {
  kit.hull(INK, 0, -8.7, 0, [
    [-0.52, 0, 0, 0.44],
    [-0.52, 2.91, 1.14, 0.61],
    [-0.4, 3.54, 1.62, 0.87],
    [-0.24, 3.79, 1.76, 1.21],
    [0, 3.84, 1.77, 0.88],
    [0.25, 3.56, 1.56, 0.76],
    [0.27, 0, 0, 0.4],
  ]);
  kit.hull(BRASS, 0, -8.84, 0, [
    [-0.08, 3.72, 1.69, 0.6],
    [-0.059, 3.847, 1.788, 1],
    [0.043, 3.85, 1.8, 1.26],
    [0.09, 3.73, 1.68, 0.58],
  ]);
  kit.box(WOOD, 0, -8.23, 0, 7.1, 1.1, 3, 0, 0, 0.18);
  for (const x of [-3, -1.7, -0.46, 0.92, 2.14, 3.23])
    kit.box(0x715946, x, -9, 0, 0.29, 0.41, 3.69, 0, 0, 0.11);
  for (const side of SIDES) {
    for (const y of [-7.58, -8.76]) {
      kit.beam(0xba864f, [-3.63, y, side * 1.61], [3.63, y, side * 1.61], 0.117);
      kit.beam(0xba864f, [side * 3.48, y, -1.56], [side * 3.48, y, 1.56], 0.123);
    }
    kit.box(IRON, 0, -8.19, side * 1.52, 7.17, 1.13, 0.27, 0, 0, 0.13);
    for (const end of SIDES) {
      kit.pipe(
        0x97533c,
        [
          [end * 3.4, -7.6, side * 1.41],
          [end * 3.72, -7.73, side * 1.22],
          [end * 3.764, -8.2, side * 1.04],
          [end * 3.45, -8.84, side * 1.01],
        ],
        0.127,
        7,
      );
      for (const row of [-8.41, -8.04])
        kit.box(0x926043, end * 2.15, row, side * 1.674, 1.72, 0.296, 0.091, 0, 0, 0.045);
      kit.beam(BRASS, [end * 1.46, -8.26, side * 1.72], [end * 2.92, -8.26, side * 1.72], 0.039);
    }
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
  // Two webbing slings secure the tallest parcel and gather the shorter
  // crates into the basket. Both loops turn over the upper corners and
  // finish on the cleats, visibly clear of the individual box straps.
  for (const s of SIDES) {
    const x = -0.31 + s * 0.65;
    kit.box(0x753324, x, -5.535, 0, 0.177, 0.099, 2.77);
    for (const face of SIDES) {
      const top: Point = [x, -5.56, face * 1.35];
      const clip: Point = [s * 2.99, -7.56, face * 1.69];
      const clasp: Point = [x * 0.46 + clip[0] * 0.54, -6.64, face * 1.53];
      kit.beam(0xb8753b, top, clip, 0.086, 0.075, 6);
      kit.globe(BRASS, ...top, 0.118, 0.137, 0.112, 6);
      kit.beam(IRON, [clip[0], -7.71, clip[2]], clip, 0.142, 0.17, 6);
      kit.box(BRASS, ...clasp, 0.31, 0.258, 0.184, Math.atan2(-2, clip[0] - x));
      kit.globe(INK, clasp[0], clasp[1], face * 1.631, 0.064, 0.071, 0.041, 5);
    }
  }
}

export function balloon(paint: Paintworks) {
  const kit = new Assembly();
  canopy(kit);
  basket(kit);
  return kit.finish(paint);
}
