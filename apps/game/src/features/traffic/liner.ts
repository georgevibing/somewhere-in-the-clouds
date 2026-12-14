import { Mesh, TorusGeometry } from 'three/webgpu';
import {
  Assembly,
  BLUE,
  BRASS,
  INK,
  IRON,
  LIGHT,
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
        (0.13 + billow * 0.68 + 0.11 * Math.sin(t * Math.PI) + 0.047 * Math.sin(t * 7 + u * 5));
      return [...at(u, t, offset), 0.72 + 0.34 * billow + 0.21 * t];
    });
    kit.cloth(sail, RED, 0, 0, 0, 4, 6);
    for (const t of [0, 0.5, 1]) {
      kit.pipe(BRASS, [at(0, t), at(0.5, t), at(1, t)], t === 0.5 ? 0.68 : 0.93, 8);
      for (const u of [0, 0.5, 1]) {
        kit.globe(0xbf8850, ...at(u, t), 1.04, 0.97, 1.01, 7);
        kit.beam(INK, at(u, t, -1.31), at(u, t, 1.31), 0.41, 0.41, 6);
      }
    }
    for (const u of [0, 0.5, 1]) {
      kit.pipe(
        u === 0.5 ? IRON : BRASS,
        [at(u, 0), at(u, 0.25), at(u, 0.5), at(u, 0.75), at(u, 1)],
        0.72,
        8,
      );
    }
    // Both sides share the through-bolts. Take the shrouds around the
    // inflated pockets so the lines stay clear of both faces at all rolls.
    for (const side of SIDES) {
      const stay: Point[] = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        stay.push(at(1 - t, t, side * (1.09 + 0.18 * Math.sin(t * TAU) ** 2)));
      }
      kit.pipe(0x56352c, stay, 0.21, 12, 5);
    }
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

// An open loading bay with a pair of labelled cases on the outboard
// shelf. The davit projects far enough to lift clear of the gunwale.
function cargoBay(kit: Assembly, side: number) {
  kit.box(INK, 0, -14.83, side * 4.04, 18.94, 3.41, 0.21);
  kit.box(0x415c62, 0, -16.72, side * 6.84, 19.48, 0.55, 6.61, 0, 0, 0.23);
  kit.beam(BRASS, [-9.71, -16.61, side * 10.1], [9.71, -16.61, side * 10.1], 0.23, 0.23, 6);
  for (const k of SIDES) {
    const x = 9.41 * k;
    kit.beam(0x8f4b39, [x, -16.67, side * 4.31], [x, -12.97, side * 4.31], 0.49, 0.41, 6);
    kit.beam(IRON, [x * 0.78, -18.68, side * 2.11], [x * 0.78, -16.92, side * 9.71], 0.29, 0.35, 6);
    kit.globe(BRASS, x * 0.78, -18.54, side * 2.83, 0.31, 0.34, 0.31, 5);
    kit.beam(BRASS, [x, -16.62, side * 10.11], [x, -14.25, side * 10.11], 0.179, 0.166, 6);
    kit.beam(BRASS, [x, -14.25, side * 10.11], [x, -14.31, side * 4.31], 0.175, 0.166, 6);
    const center = k < 0 ? -5.82 : -0.07;
    const h = k < 0 ? 3.82 : 3.08;
    const floor = -16.49;
    const y = floor + h / 2;
    kit.box(k < 0 ? 0x9d613a : 0xbf7741, center, y, side * 7.14, 5.38, h, 4.86, 0, 0, 0.24);
    for (const s of SIDES) {
      kit.box(0x70412b, center + s * 2.14, y, side * 7.14, 0.44, h + 0.25, 5.22);
      kit.box(BRASS, center + s * 2.14, y + 0.2, side * 9.79, 0.62, 0.64, 0.16);
      kit.globe(IRON, center + s * 2.14, y + 0.2, side * 9.86, 0.153, 0.156, 0.11, 5);
      kit.box(0xe4ac69, center, y + s * (h * 0.5 - 0.21), side * 9.67, 5.38, 0.41, 0.24);
      // Plank joints follow the side grain over the lid.
      kit.box(0x71412d, center, floor + h, side * (7.14 + s * 0.82), 5.41, 0.067, 0.071);
      kit.box(0x71412d, center, y, side * (7.14 + s * 0.82), 5.43, h, 0.059);
    }
    kit.box(
      0xd99c5a,
      center,
      y,
      side * 9.73,
      Math.hypot(4.28, h - 0.42),
      0.36,
      0.24,
      Math.atan2(h - 0.42, 4.28) * k,
    );
    kit.box(0xffedc1, center - 0.88, y + 0.48 * k, side * 9.59, 0.93, 0.67, 0.08, -0.13);
    kit.box(RED, center - 0.88, y + 0.48 * k, side * 9.636, 0.51, 0.132, 0.04, -0.13);
  }
  // Split bronze cheeks hold the sheave above the hook.
  const end: Point = [5.5, -10.51, side * 13.21];
  kit.beam(RED, [5.5, -13.02, side * 4.31], end, 0.59, 0.42);
  for (const s of SIDES) {
    const foot: Point = [5.5 + s * 1.52, -16.6, side * 8.71];
    kit.beam(0x9d5838, foot, end, 0.35, 0.26, 6);
    kit.beam(IRON, foot, [foot[0] - s * 0.13, -16.01, side * 9.14], 0.61, 0.48, 6);
  }
  kit.add(new TorusGeometry(0.86, 0.24, 5, 12), BRASS, ...end);
  kit.beam(IRON, [5.5, -10.51, side * 12.77], [5.5, -10.51, side * 13.62], 0.74, 0.71, 8);
  kit.globe(LIGHT, 5.5, -10.51, side * 13.61, 0.42, 0.42, 0.29, 7);
  kit.beam(INK, [6.36, -10.51, side * 13.31], [6.36, -19.66, side * 13.31], 0.155, 0.154, 5);
  kit.beam(BRASS, [6.36, -19.06, side * 13.31], [6.36, -20.19, side * 13.31], 0.59, 0.39, 6);
  kit.pipe(
    IRON,
    [
      [6.36, -20.02, side * 13.31],
      [6.36, -21.46, side * 13.31],
      [5.52, -22.04, side * 13.31],
      [4.75, -21.87, side * 13.31],
      [4.49, -21.12, side * 13.31],
    ],
    0.236,
    10,
    6,
  );
  kit.beam(BRASS, [4.49, -21.22, side * 13.31], [4.62, -20.71, side * 13.31], 0.256, 0.077, 6);
}

function packetEngine(kit: Assembly, side: number) {
  const z = side * 6.79;
  // A pair of forked bearers carries the compressor outboard. Between
  // them the copper feed bends back into the turbine's lower manifold.
  for (const x of [18.5, 23.41]) {
    kit.beam(IRON, [x, -17.29, side * 3.1], [x, -18.04, side * 8.46], 0.49, 0.41, 7);
    kit.beam(IRON, [x, -18.01, side * 8.39], [x, -15.99, side * 9.39], 0.43, 0.35, 7);
    kit.globe(BRASS, x, -17.98, side * 8.44, 0.45, 0.49, 0.49, 6);
    kit.beam(BRASS, [x, -16.46, side * 9.18], [x, -15.67, side * 9.49], 0.47, 0.46, 7);
  }
  kit.beam(0x87523b, [18.1, -17.83, z], [23.87, -17.83, z], 0.53, 0.53, 7);
  kit.turn(
    0x3e5863,
    0,
    -14.61,
    z,
    [
      [15.55, 0, 0.19],
      [15.51, 1.52, 0.32],
      [15.19, 1.87, 0.48],
      [15.19, 2.38, 1.12],
      [16.12, 2.81],
      [18.49, 3.06],
      [23.38, 3],
      [24.61, 2.61],
      [25.16, 1.78],
      [27.49, 1.29],
    ],
    16,
    true,
  );
  kit.hoop(BRASS, 15.28, -14.61, z, 2.22, 0.35, 16);
  kit.hoop(RED, 16.58, -14.61, z, 2.86, 0.42, 16);
  kit.beam(LIGHT, [15.28, -14.61, z], [15.71, -14.61, z], 1.61, 1.82, 12);
  for (let i = 0; i < 6; i++) {
    const a = (TAU * i) / 6;
    kit.beam(
      INK,
      [14.8, -14.61, z],
      [15.09, -14.61 + 2.17 * Math.sin(a), z + 2.17 * Math.cos(a)],
      0.163,
      0.118,
      5,
    );
  }
  kit.beam(BRASS, [14.56, -14.61, z], [15.09, -14.61, z], 0.47, 0.82, 9);
  kit.beam(INK, [14.41, -14.61, z], [14.67, -14.61, z], 0.26, 0.32, 6);
  for (const x of [18.5, 23.41]) kit.hoop(BRASS, x, -14.61, z, 3.06, 0.24, 14);
  for (const h of [-1.56, -0.83, 0, 0.83, 1.56]) {
    const offset = Math.sqrt(3.12 ** 2 - h * h);
    kit.beam(
      IRON,
      [18.63, -14.61 + h, z + side * offset],
      [23.32, -14.61 + h, z + side * offset],
      0.23,
      0.22,
      6,
    );
  }
  kit.pipe(
    0xcf7541,
    [
      [17.36, -14.19, side * 9.38],
      [18.4, -13.58, side * 10.46],
      [23.32, -13.67, side * 10.51],
      [24.19, -14.81, side * 10.17],
      [23.46, -16.03, side * 10.19],
      [19.65, -16.23, side * 10.24],
      [19.56, -16.06, side * 9.04],
    ],
    0.253,
    14,
    6,
  );
  kit.beam(BRASS, [20.03, -13.45, side * 10.69], [20.71, -13.46, side * 10.74], 0.407, 0.42, 6);
  // Flared exhaust has a rolled rim, a dark return and inset hot throat.
  kit.turn(
    0x432d2c,
    0,
    -14.61,
    z,
    [
      [24.91, 1.67],
      [25.26, 2.17],
      [26.66, 1.69],
      [27.76, 1.72],
      [29.24, 2.38],
      [29.56, 2.29],
      [29.68, 1.97],
      [28.17, 1.52, 0.29],
      [27.76, 0, 0.19],
    ],
    14,
    true,
  );
  kit.hoop(0x97382b, 25.39, -14.61, z, 2.07, 0.34, 14);
  kit.hoop(BRASS, 29.24, -14.61, z, 2.29, 0.25, 14);
  kit.hoop(LIGHT, 28.22, -14.61, z, 1.28, 0.199, 10);
}

/** Economy freight dirigible with a lighter truss and a single cabin. */
export function freighter(paint: Paintworks) {
  const kit = new Assembly();
  const radius = (x: number) => 12.5 * Math.sqrt(Math.max(0, 1 - (x / 43) ** 2)) * (1 - 0.0019 * x);
  const skinGeometry = skin(44, 40, (i, j, a) => {
    const x = (i / 44 - 0.5) * 86,
      angle = a - Math.PI / 2;
    const rib = Math.cos((TAU * x) / 12),
      seam = Math.cos(20 * a);
    const r =
      radius(x) * (1.021 - 0.016 * rib - 0.012 * seam + 0.006 * Math.sin(x * 0.8 + angle * 7));
    return [
      x,
      r * Math.sin(angle),
      r * Math.cos(angle),
      0.94 + 0.22 * Math.sin(angle) - 0.07 * seam - 0.084 * rib + 0.022 * Math.cos(i * 13 + j),
    ];
  });
  // Keep the 12 m sewn bays registered to the six real straps. The
  // double-width bay for the freight mark is centred at 54 m on the bolt.
  const uv = skinGeometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * 86 + 11) / 120);
  const canvas = new Mesh(skinGeometry, paint.packet);
  canvas.castShadow = canvas.receiveShadow = true;
  for (let x = -36; x <= 36; x += 12) {
    if (!x) continue;
    kit.hoop(x % 24 === 0 ? BLUE : RED, x, 0, 0, radius(x) + 0.12, 1.06);
    kit.hoop(BRASS, x - 0.91, 0, 0, radius(x) + 0.014, 0.22, 16);
    for (const side of SIDES) {
      if (Math.abs(x) < 36) {
        const seat: Point =
          Math.abs(x) === 12 ? [x, -12.88, side * 4.68] : [x, -16.74, side * 4.42];
        kit.beam(IRON, [x, -0.71 * radius(x), side * 0.72 * radius(x)], seat, 0.41);
        kit.globe(BRASS, ...seat, 0.57, 0.54, 0.59, 6);
        kit.globe(BRASS, x, -0.71 * radius(x), side * 0.72 * radius(x), 1.24, 1.21, 1.2, 6);
      }
      kit.globe(BRASS, x, 0, side * (radius(x) + 1.08), 0.76, 0.8, 0.69, 6);
    }
  }
  // Swept copper launch, framed shutters and an offset inspection lantern.
  kit.hull(0x58413b, 0, -15, 0, [
    [-4.5, 0, 0, 0.43],
    [-4.28, 15.7, 1.39, 0.57],
    [-3.12, 21.78, 3.54, 0.86],
    [-2.63, 24.3, 4.27, 0.73],
    [-1.42, 25.89, 4.29, 1.08],
    [-1.11, 26.24, 4.04, 0.91],
    [1.84, 26.3, 4.02, 0.92],
    [2.5, 23.5, 3.7, 0.79],
    [2.63, 0, 0, 0.48],
  ]);
  kit.hull(0x336a69, 0, -12.85, 0, [
    [-0.42, 25.82, 3.86, 0.6],
    [-0.19, 27.54, 4.85, 1.2],
    [0.12, 27.53, 4.86, 1.18],
    [0.59, 26.1, 4.01, 0.91],
    [1.1, 23.62, 2.4, 1.15],
    [1.2, 0, 0, 0.6],
  ]);
  kit.hull(BRASS, 0, -13.1, 0, [
    [-0.18, 26.4, 4.02, 0.63],
    [-0.029, 27.54, 4.91, 1.1],
    [0.19, 27.46, 4.87, 1.39],
    [0.31, 26.85, 4.49, 0.71],
  ]);
  kit.hull(BRASS, 0, -16.51, 0, [
    [-0.54, 25.63, 4.08, 0.69],
    [-0.38, 26.66, 4.71, 1.14],
    [0.02, 26.74, 4.74, 1.28],
    [0.18, 26.12, 4.02, 0.49],
  ]);
  for (let i = -1; i <= 1; i++) {
    kit.window(
      -21.54 - 4.77 * Math.cos(i * 0.76),
      -14.8,
      4 * Math.sin(i * 0.76),
      -Math.PI / 2 + i * 0.76,
      2.46,
      2.49,
      0.81 - 0.15 * i,
      10,
    );
  }
  kit.turn(
    IRON,
    -7,
    -19,
    0,
    [
      [-2.14, 0],
      [-2.03, 1],
      [-1.7, 1.45],
      [-0.43, 1.64],
      [-0.08, 2.42],
      [0.53, 2.53],
    ],
    12,
  );
  kit.beam(LIGHT, [-7, -20.71, 0], [-7, -19.77, 0], 1.53, 1.79, 12);
  kit.beam(BRASS, [-7, -20.97, 0], [-7, -20.7, 0], 1.24, 1.72, 12);
  for (const z of SIDES) kit.beam(IRON, [-7, -19.55, 1.78 * z], [-7, -20.76, 1.55 * z], 0.17);
  for (const x of [-21, -16, -11, 0, 7, 13, 19]) {
    const y = Math.abs(x) > 17 ? -18.28 : -19.28;
    kit.pipe(
      0xa26742,
      [
        [x, -16.89, 4.23],
        [x, y + 0.61, 3.08],
        [x, y, 1.08],
        [x, y, -1.08],
        [x, y + 0.61, -3.08],
        [x, -16.89, -4.23],
      ],
      0.24,
      8,
      5,
    );
  }
  kit.beam(IRON, [-43.51, 0, 0], [-41, 0, 0], 1.66, 4.39, 14);
  kit.hoop(BRASS, -41, 0, 0, 4.32, 0.53, 14);
  kit.globe(LIGHT, -43.72, 0, 0, 1.11, 1.22, 1.21, 8);
  kit.beam(IRON, [35, 0, 0], [51, 0, 0], 4.7, 0.71, 12);
  for (const side of SIDES) {
    const q = side < 0 ? Math.PI : 0;
    cargoBay(kit, side);
    for (const i of [0, 1, 2, 8]) {
      const x = i === 8 ? 11.82 : -20 + i * 4.01;
      kit.window(x, -14.76, 4 * side, q, 2.72, 2.47, 0.57 + 0.28 * Math.cos(i * 42 + side), 10);
      kit.beam(
        WOOD,
        [x - 1.81, -16.43, side * 4.08],
        [x - 1.81, -13.25, side * 4.12],
        0.33,
        0.26,
        6,
      );
      kit.beam(
        BRASS,
        [x - 1.79, -13.81, side * 4.12],
        [x - 1.79, -13.28, side * 4.12],
        0.39,
        0.53,
        6,
      );
    }
    kit.beam(WOOD, [13.79, -16.43, side * 4.08], [13.79, -13.25, side * 4.12], 0.33, 0.26, 6);
    for (const [a, b] of [
      [-21.78, -9.41],
      [9.41, 13.79],
    ] as const)
      kit.beam(INK, [a, -14.34, side * 4.26], [b, -14.34, side * 4.26], 0.115);
    kit.pipe(
      IRON,
      [
        [-36, -6, side * 3],
        [-34, -13, side * 4],
        [-31, -15.92, side * 4.21],
        [-26, -16.63, side * 4.46],
        [24, -16.7, side * 4.44],
        [30, -15.46, side * 4.23],
        [34, -10, side * 3.48],
        [36, -4.7, side * 3.22],
      ],
      0.39,
      23,
    );
    for (const x of [-32.91, 30.23]) {
      kit.globe(BRASS, x, x < 0 ? -14.68 : -15.23, side * 4.14, 0.71, 0.7, 0.72, 7);
      const band = x < 0 ? -24 : 24;
      const arm: Point = [band, -0.71 * radius(band), side * 0.72 * radius(band)];
      kit.beam(0xac6537, [x, x < 0 ? -14.68 : -15.23, side * 4.14], arm, 0.21, 0.14);
    }
    packetEngine(kit, side);
    // Cambered canvas over the swept, rounded tail frame.
    const fin = skin(10, 10, (i, _j, a) => {
      const u = i / 10,
        rim = Math.sqrt(1 - u ** 4);
      return [u * 10, Math.sin(a) * rim * 0.89, 6.4 * Math.cos(a) * rim - 2.7 * u, 0.86 + 0.16 * u];
    });
    kit.cloth(
      fin
        .rotateZ(Math.PI / 2)
        .rotateY(-Math.PI / 2)
        .rotateX(side < 0 ? Math.PI : 0),
      RED,
      40.5,
      side * 2.35,
      0,
      5,
      7,
    );
    kit.pipe(
      BRASS,
      [
        [34.34, 2.92 * side, 0],
        [35.96, 7.88 * side, 0],
        [38.96, 11.1 * side, 0],
        [43.2, 12.34 * side, 0],
        [47.13, 11.04 * side, 0],
        [48.63, 7.44 * side, 0],
        [47, side * 2.2, 0],
      ],
      0.49,
      16,
    );
    kit.beam(IRON, [36, 7.6 * side, 0], [48.55, 7.61 * side, 0], 0.41);
    kit.beam(BRASS, [42, 2 * side, 0], [44.02, 12.22 * side, 0], 0.45);
  }
  const group = kit.finish(paint);
  group.add(canvas);
  return group;
}
