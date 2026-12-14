import { TorusGeometry } from 'three/webgpu';
import {
  type Assembly,
  BRASS,
  INK,
  IRON,
  LIGHT,
  type Point,
  RED,
  SIDES,
  TAU,
  WOOD,
} from './assembly';
import { girth } from './envelope';

// The lip of each stack is also the origin of its moving steam plume.
export const STACKS: Point[] = [
  [30, 21, 11],
  [43, 17, 9],
  [13, -3, 19.35],
  [19, -5, 18.73],
];

function engineRoom(kit: Assembly) {
  for (const [x, y, lip] of STACKS) {
    const tall = y > 0,
      r = tall ? 2.54 : 1.39;
    // Wrap the flues around the inflated cells and bring them back over
    // the roof. The top section stays centred on the collision sphere.
    const clearance = tall ? (x === 30 ? 6.93 : 5.57) : 0;
    const z = lip + clearance;
    const shift = (h: number) => clearance * Math.max(0, Math.min(1, (13 - h) / 7));
    const bend: [number, number, number][] = tall
      ? [
          [-8, r * 1.1, 0.94],
          [0, r * 1.06, 0.86],
          [5.19, r * 1.11, 0.8],
          [6, r * 1.13, 0.84],
          [9.33, r * 1.14, 0.96],
          [12.33, r * 1.08, 0.8],
          [13, r, 0.91],
        ]
      : [[-11, r * 1.1, 0.91]];

    kit.turn(
      IRON,
      x,
      0,
      lip,
      [
        [-19, 0.01],
        [-19, 1.3 * r],
        [-18.4, 1.44 * r],
        [-17, 1.39 * r],
        [-16, 1.17 * r],
        ...bend,
        [y - 3, r, 0.72],
        [y - 1, r * 1.04, 0.48],
        [y, 1.13 * r, 0.44],
        [y + 0.12, r, 0.41],
        [y - 0.1, r * 0.78, 0.24],
        [y - 3.1, r * 0.71, 0.12],
        [y - 3.1, 0, 0.05],
      ],
      20,
      false,
      shift,
    );
    for (const h of tall ? [y, -8, 6, -17] : [y, -11, -17]) {
      const s = h === y ? r : h === -17 ? 1.26 * r : r * 1.1;
      const center = lip + shift(h);
      const tint = h === y ? RED : h === -17 ? 0xa86642 : BRASS;
      kit.turn(tint, x, h, center, [
        [-1.4, s, 0.42],
        [-1.23, s * 1.25, 0.55],
        [-0.93, s * 1.3],
        [-0.1, s * 1.3, 1.26],
        [0.12, s * 1.21],
        [0.08, s * 0.94, 0.65],
      ]);
      for (let j = 0; j < 8; j++) {
        const a = (j / 8) * TAU + 0.2;
        kit.globe(
          INK,
          x + Math.sin(a) * s * 1.29,
          h - 0.56,
          center + Math.cos(a) * s * 1.29,
          0.29,
          0.3,
          0.29,
          5,
        );
      }
    }
    kit.beam(IRON, [x, -18, z], [x, -18, 3], 0.91 * r, 1.16 * r, 12);
    if (tall) {
      // Aft inspection ports double as stays between the heavy flues
      // and the catwalk on the far side of the hull.
      kit.beam(INK, [x, -18, 3.19], [x, -18, 2.52], 3.08, 2.71, 12);
      kit.add(new TorusGeometry(2.31, 0.32, 5, 12), BRASS, x, -18, 2.53);
      kit.beam(0x87523b, [x, -18, 2.53], [x, -18, 2.11], 1.47, 1.26, 9);
      kit.beam(BRASS, [x, -18, 2.17], [x, -18, 1.87], 0.63, 0.49, 6);
      kit.beam(IRON, [x, -19.67, 4.06], [x, -21, -7], 0.73, 0.64, 6);
    }
    kit.beam(BRASS, [x, -20.4, z], [x, -18.95, z], 1.13 * r, 1.28 * r, 14);
    kit.beam(INK, [x, -20.6, z], [x, -20.3, z], 1.21 * r, 1.32 * r, 14);
    const portZ = z + 1.23 * r;
    kit.beam(INK, [x, -15.08, portZ - 0.86], [x, -15.08, portZ], 1.08, 0.89);
    kit.add(new TorusGeometry(0.78, 0.23, 5, 12), BRASS, x, -15.08, portZ);
    kit.globe(LIGHT, x, -15.08, portZ, 0.62, 0.64, 0.52, 8);
    kit.beam(IRON, [x - 0.78, -15.08, portZ + 0.49], [x + 0.78, -15.08, portZ + 0.49], 0.14);
    if (tall) {
      kit.pipe(
        0xc87c44,
        [
          [x + r * 0.48, -7, z + r * 0.52],
          [x + r * 1.37, -7.8, z + r],
          [x + r * 1.56, -13.6, z + r],
          [x + r * 1.45, -16, z + r],
          [x + r * 0.71, -17, z + r * 0.72],
        ],
        0.49,
      );
      kit.beam(BRASS, [x, -8, 0], [x, -10, z], 0.64);
      kit.beam(INK, [x, 6, 0], [x, 5, z], 0.71);
      kit.beam(BRASS, [x + 3.91, -13.5, z + r], [x + 3.91, -12.72, z + r], 0.74);
    } else {
      kit.pipe(
        0x9a5437,
        [
          [x, -16, z],
          [x - 1.6, -14, z + 0.81],
          [x - 2.2, -11, z],
          [x - 1, -8, z - 2],
          [x, -7, z],
        ],
        0.41,
        7,
      );
    }
  }
  kit.pipe(
    IRON,
    [
      [19, -17, 18.75],
      [23, -16, 19],
      [24, -13, 19.5],
      [26, -12, 20.86],
      [46, -12, 17.35],
      [48, -11, 15.46],
      [46, -9, 14.51],
      [43, -8, 14.43],
    ],
    0.69,
    22,
    8,
  );
  kit.pipe(
    0xa06241,
    [
      [30, -15, 18],
      [34, -14, 19],
      [39, -14, 17],
      [43, -15, 14.36],
    ],
    0.41,
  );
  kit.beam(IRON, [30, -20, 17.9], [43, -20, 14.65], 1.13);
  for (const x of [30, 37, 43])
    kit.beam(IRON, [x, -20, 17.78 - 0.25 * (x - 30)], [x, -21.5, 6.6], 1.24, 0.81);
  for (const x of [26, 35, 41]) {
    const z = 20.86 - (x - 26) * 0.175;
    kit.beam(BRASS, [x - 0.43, -12, z + 0.07], [x + 0.43, -12, z - 0.07], 1.04, 1.04, 10);
  }
  kit.box(0x443938, 17, -20, 17.3, 14, 2.1, 5.75, 0, 0, 0.63);
  kit.box(BRASS, 17, -21.04, 17.3, 14.5, 0.38, 6.13, 0, 0, 0.14);
  for (const x of [11.4, 16, 21.5]) {
    kit.beam(IRON, [x, -20, 17], [x, -25, 6], 0.7);
    kit.globe(BRASS, x, -19.9, 20.17, 0.4, 0.39, 0.3, 7);
  }
}

function lantern(kit: Assembly, x: number, y: number) {
  kit.turn(
    IRON,
    x,
    y,
    0,
    [
      [-1.53, 1.5],
      [-1.45, 2.12],
      [-1.2, 2.1],
      [-0.35, 1.15],
      [0, 0.72],
    ],
    12,
  );
  kit.beam(BRASS, [x, y - 1.62, 0], [x, y - 1.41, 0], 1.91, 2.21, 12);
  kit.turn(
    LIGHT,
    x,
    y,
    0,
    [
      [-3.61, 0.87, 0.62],
      [-3.3, 1.19],
      [-2.25, 1.41, 1.46],
      [-1.54, 1.41, 0.5],
    ],
    10,
  );
  kit.beam(IRON, [x, y - 3.88, 0], [x, y - 3.37, 0], 0.95, 1.57, 10);
  kit.globe(BRASS, x, y - 3.88, 0, 0.51, 0.59, 0.51, 8);
  for (let i = 0; i < 5; i++) {
    const a = (TAU * i) / 5;
    kit.beam(
      INK,
      [x + 1.31 * Math.sin(a), y - 3.48, 1.31 * Math.cos(a)],
      [x + 1.55 * Math.sin(a), y - 1.58, 1.55 * Math.cos(a)],
      0.16,
      0.12,
      6,
    );
  }
}

function wheelhouse(kit: Assembly) {
  kit.turn(
    0x47383a,
    -15,
    0,
    0,
    [
      [-28, 0],
      [-27.8, 4.2],
      [-27, 6.18],
      [-25.4, 8.17],
      [-16, 8.1],
      [-15, 7.86],
      [-13.2, 5.94],
      [-13, 0],
    ],
    28,
  );
  for (const y of [-25.7, -21.7, -17.5]) {
    kit.turn(
      0x76513d,
      -15,
      y,
      0,
      [
        [-0.73, 7.55, 0.52],
        [-0.5, 9.21],
        [-0.28, 9.5, 1.28],
        [0.28, 9.49],
        [0.6, 9.18],
        [0.61, 7.8, 0.75],
      ],
      30,
    );
    kit.beam(BRASS, [-15, y + 0.32, 0], [-15, y + 0.62, 0], 9.57, 9.48, 30);
    kit.beam(IRON, [-15, y - 0.65, 0], [-15, y - 0.48, 0], 9.12, 9.4, 28);
  }
  for (const y of [-23.67, -19.57]) {
    // One continuous rail and hand-set panes around the curved observation deck.
    kit.beam(INK, [-15, y + 0.39, 0], [-15, y + 0.54, 0], 8.45, 8.45, 36);
    for (let i = -9; i <= 9; i++) {
      const q = (TAU * i) / 26,
        c = Math.cos(q),
        s = Math.sin(q);
      kit.window(
        -15 - 8.29 * c,
        y,
        8.29 * s,
        q - Math.PI / 2,
        1.56,
        2.52,
        0.54 + 0.43 * Math.sin(i * 2.83 + y * 1.79),
        10,
      );
      const b = q + Math.PI / 26;
      const x = -15 - 8.4 * Math.cos(b),
        z = 8.4 * Math.sin(b);
      kit.beam(WOOD, [x, y - 1.55, z], [x, y + 1.55, z], 0.26, 0.18, 6);
      if (i % 3 === 0) {
        kit.beam(BRASS, [x, y + 1.3, z], [x, y + 1.61, z], 0.36, 0.49);
        kit.globe(BRASS, -15 - 9.52 * c, y - 2, 9.52 * s, 0.31, 0.31, 0.31, 6);
      }
    }
  }
  kit.beam(BRASS, [-15, -27.5, 0], [-15, -27.14, 0], 5.8, 6.21, 20);
  for (let i = -3; i <= 3; i++) {
    const q = (TAU * i) / 11,
      c = Math.cos(q),
      s = Math.sin(q);
    kit.beam(IRON, [-15 - c * 4, -28.06, s * 4], [-15 - c * 8, -25.5, s * 8], 0.42, 0.34);
  }
}

function cabin(kit: Assembly) {
  kit.hull(0x514342, 3, -20, 0, [
    [-5, 0, 0, 0.34],
    [-4.82, 21.14, 5.63, 0.79],
    [-3.61, 23, 6, 0.69],
    [2.57, 23, 6, 0.98],
    [4.01, 22.72, 5.71, 0.89],
    [4.62, 21, 5.42, 1.24],
    [4.75, 0, 0, 0.77],
  ]);
  kit.hull(INK, 4, -24.68, 0, [
    [-1.16, 0, 0, 0.48],
    [-0.86, 22.89, 6.41, 0.62],
    [-0.37, 24.49, 6.71, 1.08],
    [0.69, 24.33, 6.64, 1.21],
    [0.91, 23.98, 5.83, 0.58],
  ]);
  kit.hull(BRASS, 5, -25.42, 0, [
    [-0.27, 22.31, 5.79, 0.78],
    [-0.13, 23.91, 6.71, 1.37],
    [0.12, 23.98, 6.81, 0.95],
    [0.27, 23.51, 6.32, 0.58],
  ]);
  kit.hull(WOOD, 2, -21.54, 0, [
    [-0.59, 22.85, 5.95, 0.56],
    [-0.34, 23.99, 6.71, 0.97],
    [0.43, 23.83, 6.73, 1.38],
    [0.59, 22.88, 5.86, 0.64],
  ]);
  kit.hull(IRON, 5, -16.98, 0, [
    [-0.82, 23.2, 5.8, 0.64],
    [-0.5, 24.33, 6.62, 1.18],
    [0.27, 24.53, 6.92, 1.21],
    [0.57, 24.2, 6.28, 1.16],
    [0.89, 0, 0, 0.77],
  ]);
  kit.hull(0x36545a, 5, -26.82, 0, [
    [-1.31, 0, 0, 0.72],
    [-1.28, 12.41, 2.81, 0.92],
    [-0.91, 14.4, 3.54, 1.28],
    [0.12, 15.52, 4.24, 0.91],
    [1.51, 15.12, 4.33, 0.69],
  ]);
  kit.hull(BRASS, -3.96, -28.06, 0, [
    [-0.71, 0, 0, 0.59],
    [-0.69, 5.97, 1.83, 1.12],
    [-0.32, 6.21, 2.28, 0.9],
    [0.54, 6.36, 2.61, 0.62],
  ]);
  for (const x of [3.58, 6.27, 9.12, 11.86, 14.5, 17.1]) {
    kit.pipe(
      0xa87243,
      [
        [x, -25.54, 4.27],
        [x, -27.13, 4.12],
        [x, -28.072, 2.82],
        [x, -28.29, 0],
        [x, -28.072, -2.82],
        [x, -27.13, -4.12],
        [x, -25.54, -4.27],
      ],
      0.23,
      9,
    );
  }
  kit.beam(0x5c4235, [1.73, -28.16, 0], [17.12, -28.12, 0], 0.461, 0.249);
  kit.window(25.95, -19.35, 0, Math.PI / 2, 3.01, 2.46, 0.8);
  for (const side of SIDES) {
    for (let i = 0; i < 11; i++) {
      const x = -6.66 + i * 2.66;
      kit.window(
        x,
        -19.36,
        side * 5.985,
        side < 0 ? Math.PI : 0,
        1.86,
        2.48,
        0.58 + 0.46 * Math.sin(x * 3.32 + side),
        10,
      );
      kit.beam(WOOD, [x - 1.25, -20.9, side * 6.03], [x - 1.25, -17.6, side * 6.03], 0.23, 0.26, 6);
      kit.add(new TorusGeometry(0.56, 0.19, 5, 10), BRASS, x, -23, side * 6);
      kit.globe(i % 3 === 1 ? LIGHT : 0x303136, x, -23, side * 5.99, 0.45, 0.44, 0.13, 8);
    }
    kit.beam(INK, [-8, -19.03, side * 6.24], [25, -19.03, side * 6.24], 0.13);
    kit.beam(BRASS, [-8, -20.92, side * 6.64], [25, -20.92, side * 6.64], 0.14);
    kit.hull(
      0x523e36,
      33,
      -21.18,
      side * 6.1,
      [
        [-1.12, 0, 0, 0.51],
        [-1.06, 6.01, 1.06, 0.65],
        [-0.51, 8.3, 1.49, 1.14],
        [0.81, 8.3, 1.57, 0.91],
        [1.06, 7.53, 1.33, 1.22],
        [1.12, 0, 0, 0.54],
      ],
      5,
    );
    for (const x of [27, 32, 37, 41]) {
      kit.beam(BRASS, [x, -21.31, side * 6.77], [x, -19.26, side * 7.01], 0.19, 0.15);
      kit.globe(0xc2833b, x, -19.29, side * 7, 0.23, 0.24, 0.23, 5);
    }
    kit.beam(IRON, [-23, -26.4, side * 4], [26, -26.4, side * 4], 0.78);
    kit.beam(BRASS, [-23, -25.65, side * 5], [26, -25.65, side * 5], 0.32);
    for (const x of [-23, -8, 0, 9, 17, 25]) {
      const bow = x === -23;
      kit.pipe(
        0x925332,
        [
          [x, -26, side * 3],
          [x, -26, side * 5],
          [x + 1, bow ? -26 : -25, side * 6],
          [x + 2, bow ? -25.72 : -21.75, side * (bow ? 6.43 : 7)],
        ],
        0.42,
        6,
      );
      kit.beam(INK, [x, -27, side * 4], [x, x < 0 ? -25.72 : -24, side * 5], 0.56);
      kit.beam(IRON, [x, -26.71, side * 3], [x, -26.71, side * 5.5], 1.16, 0.75, 10);
      kit.globe(BRASS, x, -26.71, side * 5.6, 0.5, 0.5, 0.26, 6);
    }
    for (const x of [6, 12, 18]) {
      kit.box(IRON, x, -14, side * 4.55, 3.8, 3.3, 3.2, 0, 0, 0.47);
      kit.box(RED, x, -12.49, side * 4.55, 4.7, 1.09, 3.4, 0, 0, 0.37);
    }
  }
}

function suspension(kit: Assembly) {
  for (const side of SIDES) {
    for (const x of [-42, -30, -18, 6, 18, 30, 42]) {
      const r = girth(x);
      const mount: Point = [x, -0.79 * r, side * 0.62 * r];
      // Seat the inboard pickups on the roof coping. A tie extending all
      // the way down to the stringer would cut through the curved salon.
      const salon = x === -18;
      const cabin = x === 6 || x === 18;
      const hanger: Point = salon
        ? [x, -17.48, side * 8.74]
        : cabin
          ? [x, -16.8, side * 6.67]
          : [x, -20.92, side * 7];
      kit.beam(IRON, mount, hanger, 0.29, 0.38);
      kit.beam(BRASS, [x, hanger[1] + 1.1, hanger[2]], hanger, 0.51, 0.68);
      kit.globe(IRON, ...mount, 1.23, 1.21, 1.22, 8);
      kit.globe(BRASS, x, -0.79 * r - 0.53, side * (0.62 * r + 0.68), 0.67, 0.68, 0.67, 7);
      if (!salon && x !== 6) {
        const inside = x === -30 || cabin || x === 30;
        const foot: Point = inside
          ? x === -30
            ? [-21.39, -17.41, side * 6.56]
            : [x - 8, -16.96, side * 6.43]
          : [x + (x < 0 ? 8 : -8), -20.92, side * 7];
        kit.beam(0x67412d, mount, foot, 0.14, 0.14, 5);
        kit.globe(BRASS, ...foot, 0.44, 0.5, 0.41, 5);
      }
    }
    kit.beam(IRON, [-43, -21, side * 7], [43, -21, side * 7], 0.52);
    kit.beam(BRASS, [-43, -21.52, side * 7], [43, -21.52, side * 7], 0.22);
    for (const [a, b] of [
      [-42, -22.79],
      [26, 42],
    ] as const) {
      kit.beam(BRASS, [a, -19.3, side * 7], [b, -19.3, side * 7], 0.13);
      for (const x of [a, b])
        kit.beam(BRASS, [x, -21, side * 7], [x, -19.26, side * 7], 0.19, 0.16, 6);
    }
    kit.beam(IRON, [19, -26, side * 4.51], [39, -21, side * 7], 0.72);
    kit.pipe(
      WOOD,
      [
        [-53, -3.93, side * 4.13],
        [-50, -8, side * 5],
        [-42, -9, side * 7],
        [-30, -12.5, side * 8.15],
      ],
      0.2,
    );
  }
  for (const x of [-42, -30, 42]) {
    kit.beam(IRON, [x, -21, 7], [x, -21, -7], 0.73);
    kit.beam(BRASS, [x, -21, 0], [x, -girth(x), 0], 0.41);
    lantern(kit, x, -21.15);
  }
  lantern(kit, 0, -28.1);
}

export function passengerDeck(kit: Assembly) {
  cabin(kit);
  wheelhouse(kit);
  suspension(kit);
  engineRoom(kit);
}
