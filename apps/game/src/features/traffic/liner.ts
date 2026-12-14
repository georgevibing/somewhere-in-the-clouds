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
  RED,
  SIDES,
  skin,
  TAU,
  WOOD,
} from './assembly';
import { airCells, straps } from './envelope';
import { passengerDeck } from './passenger-deck';

export { STACKS } from './passenger-deck';

function stabilizers(kit: Assembly) {
  kit.turn(
    IRON,
    0,
    0,
    0,
    [
      [47, 6.41],
      [53, 6.76],
      [56, 6.28],
      [58, 4.76],
      [59, 3.8],
      [60, 3.74],
      [61, 2.52],
      [69, 2.14],
      [74, 1.56],
      [78, 1.31],
      [80, 0.6],
      [80.6, 0],
    ],
    18,
    true,
  );
  for (const [x, r] of [
    [53, 6.74],
    [56, 6.19],
    [60, 3.75],
    [65, 2.34],
    [72, 1.87],
    [77, 1.39],
  ] as const) {
    kit.hoop(BRASS, x, 0, 0, r, 0.39);
  }
  for (const roll of [0, Math.PI, Math.PI / 2, -Math.PI / 2]) {
    // Fabric bows out between spars. Sweep the hinge and roll the tips back
    // into the brass end caps instead of stretching a flat rectangle.
    function at(u: number, t: number, offset = 0): Point {
      const y = 1.44 + 15.52 * t + 0.94 * u - 0.58 * Math.sin(Math.PI * u);
      const x = 54 + 7 * t + 19.2 * u + 1.5 * Math.sin(t * Math.PI) * (1.26 - u);
      const z = offset + Math.sin(Math.PI * t) * 0.82 - u * u * 0.48;
      return [x, y * Math.cos(roll) - z * Math.sin(roll), y * Math.sin(roll) + z * Math.cos(roll)];
    }
    const sail = skin(12, 24, (i, j) => {
      const u = i / 12,
        t = 1 - Math.abs(j / 12 - 1);
      const billow = Math.sin(u * Math.PI * 2) ** 2 * Math.sin(t * Math.PI * 2) ** 2;
      const offset =
        (j < 12 ? 1 : -1) *
        (0.26 + billow * 0.83 + 0.36 * Math.sin(t * Math.PI) + 0.11 * Math.sin(t * 7 + u * 5));
      return [...at(u, t, offset), 0.72 + 0.34 * billow + 0.21 * t];
    });
    kit.add(sail, RED, 0, 0, 0);
    for (const t of [0, 0.5, 1]) {
      kit.pipe(BRASS, [at(0, t), at(0.5, t), at(1, t)], t === 0.5 ? 0.57 : 0.93, 8);
      for (const u of [0, 0.5, 1]) {
        kit.globe(0xbf8850, ...at(u, t), 1.04, 0.97, 1.01, 7);
        kit.beam(INK, at(u, t, -1.19), at(u, t, 1.19), 0.41);
      }
    }
    for (const u of [0, 0.5, 1]) {
      kit.pipe(u === 0.5 ? IRON : BRASS, [at(u, 0), at(u, 0.5), at(u, 1)], 0.72, 8);
    }
    kit.beam(IRON, [52, 0, 0], at(0.5, 0.5, -0.61), 0.28);
  }
}

/** Main packet liner. All craft share a local -X heading and +Y up axis. */
export function liner(paint: Paintworks) {
  const kit = new Assembly();
  straps(kit);
  passengerDeck(kit);
  stabilizers(kit);
  kit.globe(LIGHT, -61.7, 0, 0, 1.33, 1.21, 1.21);
  const group = kit.finish(paint);
  group.add(airCells(paint));
  return group;
}

/** Economy freight dirigible with a lighter truss and a single cabin. */
export function freighter(paint: Paintworks) {
  const kit = new Assembly();
  const radius = (x: number) => 12.5 * Math.sqrt(Math.max(0, 1 - (x / 43) ** 2)) * (1 - 0.0019 * x);
  kit.add(
    skin(44, 40, (i, _j, a) => {
      const x = (i / 44 - 0.5) * 86,
        rib = Math.cos((TAU * x) / 12);
      const seam = Math.cos(10 * a);
      const r =
        radius(x) * (1.024 - 0.025 * rib - 0.017 * seam + 0.011 * Math.sin(x * 0.8 + a * 7));
      return [
        x,
        r * Math.sin(a),
        r * Math.cos(a),
        0.94 + 0.22 * Math.sin(a) - 0.07 * seam - 0.11 * rib,
      ];
    }),
    LINEN,
    0,
    0,
    0,
  );
  for (let x = -36; x <= 36; x += 12) {
    kit.hoop(x % 24 === 0 ? BLUE : RED, x, 0, 0, radius(x) + 0.12, 1.06);
    kit.hoop(BRASS, x - 0.91, 0, 0, radius(x) + 0.014, 0.22, 16);
    for (const side of SIDES) {
      if (Math.abs(x) < 36) {
        kit.beam(
          IRON,
          [x, -0.71 * radius(x), side * 0.72 * radius(x)],
          [x, -16, side * 4.31],
          0.41,
        );
        kit.globe(BRASS, x, -0.71 * radius(x), side * 0.72 * radius(x), 1.24, 1.21, 1.2, 6);
      }
      kit.globe(BRASS, x, 0, side * (radius(x) + 1.08), 0.76, 0.8, 0.69, 6);
    }
  }
  kit.box(IRON, 0, -15, 0, 49, 5.08, 8.13, 0, 0, 1.38);
  kit.box(INK, 0, -17.35, 0, 45, 1.9, 8.96, 0, 0, 0.78);
  kit.box(WOOD, 1, -12.67, 0, 54, 1.12, 9.3, 0, 0, 0.49);
  kit.box(IRON, 0, -18.48, 0, 28, 2.26, 6.24, 0, 0, 0.91);
  kit.beam(IRON, [-43.51, 0, 0], [-41, 0, 0], 1.66, 4.39, 14);
  kit.hoop(BRASS, -41, 0, 0, 4.32, 0.53, 14);
  kit.globe(LIGHT, -43.72, 0, 0, 1.11, 1.22, 1.21, 8);
  kit.beam(IRON, [35, 0, 0], [51, 0, 0], 4.7, 0.71, 12);
  for (const side of SIDES) {
    for (let x = -21; x <= 21; x += 4) {
      kit.box(LIGHT, x, -14.8, side * 4, 2.32, 1.98, 0.4);
      kit.beam(INK, [x, -18.1, side * 3], [x, -16.77, side * 4.7], 0.35);
    }
    kit.beam(BRASS, [-25, -16.74, side * 4.63], [26, -16.74, side * 4.63], 0.41);
    kit.beam(IRON, [-34, -16, side * 4], [32, -16, side * 4], 0.51);
    kit.beam(WOOD, [-36, -6, side * 3], [-34, -16, side * 4], 0.27);
    kit.box(RED, 41, side * 6, 0, 13, 9.8, 1.63, side * 0.26, 0, 0.71);
    kit.box(BRASS, 40, side * 10.56, 0, 14, 0.99, 2.09, side * 0.26, 0, 0.36);
    kit.box(BRASS, 42, side * 2.24, 0, 14, 0.83, 1.92, side * 0.26, 0, 0.34);
    kit.beam(IRON, [47.5, side * 4, 0], [46.3, side * 12.23, 0], 0.88);
    kit.globe(IRON, 21, -14, side * 5, 4.61, 2.79, 2.65);
    kit.hoop(BRASS, 21, -14, side * 5, 2.76, 0.48, 12);
  }
  return kit.finish(paint);
}
