import { face } from './pilot';
import {
  brass,
  bronze,
  coal,
  cream,
  iron,
  leather,
  oldGold,
  type Point,
  red,
  scarlet,
  steel,
  TAU,
  type Workshop,
} from './workshop';

function canopy(frame: Workshop) {
  // Catwalks enclose the cockpit walls. Longitudinal arches support the forward windscreen.
  frame.box([0, 0.824, -0.804], [1.257, 0.244, 1.71], coal, 'paint', 0.09);
  frame.box([0, 0.994, -0.299], [0.625, 0.565, 0.182], leather, 'paint', 0.086, [-0.16, 0, 0]);
  // Bent walnut dash with an inset brass fillet and bundled indicator lines.
  for (const [z, tint] of [
    [-0.29, bronze],
    [-0.202, oldGold],
  ] as const) {
    frame.pipe(
      [
        [-0.288, 0.953, z],
        [-0.286, 1.197, z + 0.033],
        [-0.192, 1.259, z + 0.04],
        [0, 1.268, z + 0.039],
        [0.192, 1.259, z + 0.04],
        [0.286, 1.197, z + 0.033],
        [0.286, 0.953, z],
      ],
      0.018,
      tint,
      'metal',
      21,
    );
  }
  frame.ball([0, 0.941, -1.44], [0.586, 0.364, 0.26], 0x492c25, 'paint', [0, 0, 0], 24);
  for (const z of [-1.52, -1.366])
    frame.pipe(
      Array.from({ length: 15 }, (_, j) => [
        0.549 * Math.cos((j * Math.PI) / 14),
        0.947 + 0.348 * Math.sin((j * Math.PI) / 14),
        z,
      ]),
      0.017,
      oldGold,
    );
  for (const side of [-1, 1]) {
    frame.pipe(
      [
        [side * 0.527, 1.003, -1.721],
        [side * 0.459, 1.19, -1.601],
        [side * 0.396, 1.195, -1.089],
        [side * 0.457, 0.947, -1.073],
      ],
      0.021,
      iron,
    );
    frame.pipe(
      [
        [side * 0.534, 1.013, -1.706],
        [side * 0.484, 1.159, -1.577],
        [side * 0.429, 1.17, -1.094],
        [side * 0.457, 0.947, -1.083],
      ],
      0.014,
      bronze,
    );
    frame.turn(
      [side * 0.343, 0.987, -0.951],
      [side * 0.25, 0.938, 0.31],
      [
        [0, 0.054, 0.4],
        [0.026, 0.061],
        [0.055, 0.046],
        [0.059, 0.024, 0.6],
      ],
      bronze,
    );
    frame.rod([side * 0.343, 0.989, -0.951], [side * 0.377, 1.13, -0.915], 0.015, brass);
    frame.ball([side * 0.377, 1.13, -0.915], [0.042, 0.042, 0.049], red, 'paint');
  }
  for (const x of [-0.285, 0, 0.285]) {
    frame.rod([x, 1.13, -1.33], [x, 1.13, -1.189], 0.127, bronze, 'metal', 0.12, 18);
    frame.hoop([x, 1.13, -1.188], 0.109, 0.015, brass);
    frame.rod([x, 1.13, -1.189], [x, 1.13, -1.181], 0.095, cream, 'textile', 0.095, 18);
    for (let i = 0; i < 13; i++) {
      const a = (i / 12) * 4.6 - 0.7;
      frame.rod(
        [x + 0.081 * Math.cos(a), 1.13 + 0.081 * Math.sin(a), -1.18],
        [x + 0.062 * Math.cos(a), 1.13 + 0.062 * Math.sin(a), -1.18],
        0.004,
        i === 0 ? red : coal,
        'paint',
        0.004,
        4,
      );
    }
    const a = 1 + x * 3;
    frame.rod(
      [x + 0.066 * Math.cos(a), 1.13 + 0.066 * Math.sin(a), -1.171],
      [x, 1.13, -1.171],
      0.006,
      red,
      'paint',
    );
    frame.bolt([x, 1.13, -1.17], [0, 0, 1], 0.017, bronze);
  }
  for (const side of [-1, 1]) {
    const x = 0.545 * side;
    for (const [z, y] of [
      [-1.785, 0.812],
      [0.144, 0.907],
    ] as const) {
      frame.turn(
        [x, y, z],
        [side, 0, 0],
        [
          [-0.109, 0],
          [-0.108, 0.091, 0.57],
          [-0.079, 0.124],
          [0.074, 0.124],
          [0.103, 0.112, 1.3],
          [0.111, 0.072, 0.67],
          [0.111, 0],
        ],
        bronze,
        14,
      );
      frame.bolt([side * 0.656, y, z], [side, 0, 0], 0.057, oldGold);
    }
    // A cast sill with two proud lips around a recessed, studded waist.
    // The ends curve down into the hull where the canopy pivots seat.
    const sill = [
      [-0.082, 0.963, 0.76],
      [-0.091, 0.761, 0.35],
      [0.093, 0.744, 0.43],
      [0.107, 0.781, 0.79],
      [0.109, 0.799, 1.42],
      [0.097, 0.812, 0.54],
      [0.098, 0.898, 0.87],
      [0.111, 0.915, 1.37],
      [0.102, 0.944, 0.93],
      [0.076, 0.954, 0.5],
      [-0.082, 0.963, 0.76],
    ] as const;
    const row = (v: number) => sill[Math.round(v * (sill.length - 1))] ?? sill[0];
    frame.patch(
      24,
      sill.length - 1,
      (u, v) => {
        const [radius, height] = row(v);
        const z = 1.986 * (u - 0.5);
        const roll = (2 * u - 1) ** 18;
        return [
          x + side * radius * (1 - 0.17 * roll),
          height + 0.047 * z - 0.05 * roll,
          -0.827 + z,
        ];
      },
      oldGold,
      'metal',
      (_, v) => row(v)[2],
    );
    frame.patch(
      24,
      12,
      (u, v) => {
        const z = 1.929 * (u - 0.5);
        const r = 1 - 0.67 * (2 * u - 1) ** 22;
        return [
          x + 0.094 * r * Math.cos(v * TAU),
          0.963 + z * 0.047 + 0.05 * r * Math.sin(v * TAU),
          z - 0.827,
        ];
      },
      leather,
      'paint',
      (_, v) => 0.78 + 0.37 * Math.sin(v * TAU),
    );
    for (let i = 0; i < 9; i++) {
      frame.bolt(
        [x + side * 0.099, 0.832 + 0.01 * i, -1.68 + 0.216 * i],
        [side, 0, 0],
        0.035,
        iron,
      );
    }
    frame.pipe(
      [
        [x + side * 0.082, 0.937, -1.787],
        [x + side * 0.082, 0.977, -0.809],
        [x + side * 0.082, 1.027, 0.129],
      ],
      0.013,
      0xb9774c,
      'paint',
      18,
    );
    for (let i = 0; i < 32; i++) {
      const z = -1.751 + i * 0.057,
        y = 1.006 + 0.047 * (z + 0.821);
      frame.rod(
        [x + side * 0.051, y, z],
        [x + side * 0.051, y + 0.002, z + 0.029],
        0.0048,
        0xd49d72,
        'textile',
        0.0048,
        5,
      );
    }
    for (const z of [-1.709, -1.051, -0.292, 0.038]) {
      const y = 0.943 + 0.047 * (z + 0.821);
      frame.box([x, y, z], [0.209, 0.151, 0.093], oldGold, 'metal', 0.037);
      frame.bolt([x, y + 0.077, z], [0, 1, 0], 0.026, iron);
    }
  }
  for (const side of [-1, 1]) {
    const x = 0.555 * side;
    const p = (u: number, v: number): Point => [
      x * Math.cos(v * 1.14),
      0.869 - 0.05 * u + 1.246 * Math.sin(u * Math.PI) + 0.104 * Math.sin(v * 1.14),
      -0.788 - 1.024 * Math.cos(u * Math.PI),
    ];
    const arch = [] as Point[];
    for (let i = 0; i <= 12; i++) {
      arch.push(p(i / 12, 0));
      if (i > 0 && i < 12 && i % 2 === 0) {
        const [a, b, c] = p(i / 12, 0);
        frame.rod([a - 0.072, b, c], [a + 0.072, b, c], 0.057, oldGold);
        frame.turn(
          [a, b, c],
          [side, 0, 0],
          [
            [0.042, 0.046, 0.53],
            [0.051, 0.071],
            [0.076, 0.068, 1.19],
            [0.078, 0.047, 0.59],
          ],
          bronze,
          14,
        );
        frame.bolt([a + side * 0.078, b, c], [side, 0, 0], 0.037, steel);
      }
    }
    frame.pipe(arch, 0.05, oldGold, 'metal', 38, 10);
    frame.pipe(
      arch.map(([a, b, c]): Point => [a + side * 0.046, b, c]),
      0.011,
      brass,
      'metal',
      38,
      6,
    );
    frame.pipe(
      arch.map(([a, b, c]): Point => [a - side * 0.034, b, c]),
      0.025,
      leather,
      'paint',
      38,
      8,
    );
    for (let i = 0; i < 6; i++) {
      const t = (i + 0.5) / 6;
      const [a, b, c] = p(t, 0);
      frame.turn(
        [a, b, c],
        [0, 1.246 * Math.cos(Math.PI * t), 1.024 * Math.sin(Math.PI * t)],
        [
          [-0.044, 0.045, 0.58],
          [-0.036, 0.059, 1.23],
          [-0.027, 0.057],
          [0.029, 0.058],
          [0.034, 0.061, 1.31],
          [0.045, 0.047, 0.53],
        ],
        iron,
        12,
      );
      frame.bolt([a + side * 0.056, b, c], [side, 0, 0], 0.021, brass);
    }
  }
  // Form the glass and its crossbar on the same shallow bowed mould.
  const windscreen = (u: number, v: number): Point => {
    const bow = Math.sin(v * Math.PI);
    return [
      0.555 * (v * 2 - 1),
      0.869 - 0.05 * u + 1.246 * Math.sin(u * Math.PI) + 0.08 * bow,
      -0.788 - 1.024 * Math.cos(u * Math.PI) - 0.089 * bow * Math.sin((Math.PI * u) / 0.39),
    ];
  };
  frame.patch(14, 16, (u, v) => windscreen(0.39 * u, v), 0xb6dced, 'glass');
  frame.pipe(
    Array.from({ length: 9 }, (_, i) => windscreen(0.19, i / 8)),
    0.023,
    steel,
    'metal',
    16,
    8,
  );
  for (const end of [0, 1]) {
    frame.turn(
      windscreen(0.19, end),
      [1, end ? -0.224 : 0.224, end ? 0.25 : -0.25],
      [
        [-0.085, 0, 0.65],
        [-0.085, 0.022, 0.6],
        [-0.067, 0.038, 1.24],
        [0, 0.051],
        [0.067, 0.038, 1.24],
        [0.085, 0.022, 0.6],
        [0.085, 0, 0.65],
      ],
      bronze,
      10,
    );
    const [x, y, z] = windscreen(0.19, end);
    const side = end ? 1 : -1;
    frame.bolt([x + side * 0.082, y - 0.018, z + 0.02], [side, 0, 0], 0.023, brass);
  }
  for (const f of [0.39, 0.653, 0.947]) {
    const height = 0.869 - 0.05 * f + 1.246 * Math.sin(f * Math.PI),
      z = -0.788 - 1.024 * Math.cos(f * Math.PI);
    frame.pipe(
      [
        [-0.554, height, z],
        [0, height + 0.083, z],
        [0.554, height, z],
      ],
      0.039,
      iron,
    );
    frame.hoop([0, height + 0.086, z], 0.05, 0.014, oldGold, [0, Math.PI / 2, 0]);
  }
  frame.rod([0, 0.925, -1.35], [0, 1.18, -1.057], 0.032, oldGold);
  frame.hoop([0, 1.18, -1.057], 0.202, 0.028, leather, [-0.48, 0, 0], 'paint');
  frame.turn(
    [0, 1.18, -1.057],
    [0, 0.46, 0.887],
    [
      [-0.036, 0.036, 0.41],
      [-0.012, 0.05],
      [0.024, 0.049],
      [0.032, 0.029, 1.3],
      [0.03, 0.026, 0.55],
    ],
    oldGold,
  );
  frame.bolt([0, 1.196, -1.024], [0, 0.46, 0.887], 0.023, iron);
  for (const x of [-0.193, 0.193]) frame.rod([0, 1.18, -1.057], [x, 1.18, -1.057], 0.018, steel);
}

function silk(frame: Workshop) {
  const knot = frame.fork();
  for (const side of [-1, 1]) {
    const coords = (u: number, v: number, thickness = 0): Point => [
      0.012 -
        0.139 * u +
        0.031 * Math.sin(u * 11) +
        side * 0.039 +
        thickness +
        0.038 * Math.sin(v * Math.PI * 2 + u * 5) +
        0.086 * (v - 0.5) * Math.sin(u * 7),
      0.156 * u + side * u * 0.077 + 0.112 * Math.sin(u * 10) * u + (v - 0.5) * (0.137 + u * 0.026),
      u * (1.331 - (side + 1) * 0.134) - 0.063 * v ** 2 - 0.073 * Math.sin(v * Math.PI) * u ** 11,
    ];
    for (const direction of [-1, 1])
      knot.patch(
        34,
        8,
        (u, v) => coords(u, v, direction * 0.015),
        side > 0 ? scarlet : 0xba271d,
        'textile',
        (u, v) => 0.93 + 0.125 * Math.sin(v * TAU + u * 5),
      );
    for (const edge of [0, 1]) {
      const points = Array.from({ length: 24 }, (_, j) => coords(j / 23, edge));
      knot.pipe(points, 0.016, side > 0 ? 0xff5338 : 0x941914, 'textile', 32, 7);
      knot.pipe(
        Array.from({ length: 8 }, (_, j) => coords(edge, j / 7)),
        0.015,
        red,
        'textile',
        10,
        7,
      );
    }
    for (const d of [-1, 1]) {
      knot.patch(4, 8, (u, v) => coords(0.875 + 0.014 * u, v, d * 0.017), 0xff8c58, 'textile');
      knot.patch(4, 8, (u, v) => coords(0.912 + 0.032 * u, v, d * 0.017), 0xfba066, 'textile');
      for (let j = 0; j < 21; j++)
        knot.patch(
          2,
          1,
          (u, v) => coords(0.026 + j * 0.039 + 0.022 * u, 0.121 + v * 0.028, d * 0.017),
          0xf59a69,
          'textile',
        );
    }
  }
  const group = knot.bake('Silk streamers');
  group.position.set(0, 1.417, -0.308);
  return group;
}

function jacket(frame: Workshop, side: number) {
  const s = side;
  const leatherCoat = 0x9b5933;
  frame.sweep(
    [
      [s * 0.166, 1.276, -0.54],
      [s * 0.269, 1.238, -0.581],
      [s * 0.31, 1.126, -0.687],
      [s * 0.294, 1.065, -0.788],
      [s * 0.254, 1.133, -0.919],
      [s * 0.224, 1.178, -0.98],
    ],
    (u) => 0.092 + 0.021 * Math.sin(u * 4.3) + 0.008 * Math.cos(u * 32) * Math.sin(Math.PI * u),
    leatherCoat,
    'paint',
    34,
    16,
  );
  frame.pipe(
    [
      [s * 0.191, 1.325, -0.461],
      [s * 0.329, 1.276, -0.54],
      [s * 0.405, 1.145, -0.661],
      [s * 0.393, 1.095, -0.762],
      [s * 0.358, 1.13, -0.864],
      [s * 0.34, 1.148, -0.921],
    ],
    0.008,
    0x743921,
    'paint',
    19,
    6,
  );
  frame.ball([s * 0.366, 1.087, -0.714], [0.047, 0.082, 0.084], leather, 'paint', [0.71, 0, 0], 13);
  frame.bolt([s * 0.408, 1.102, -0.713], [s, 0, 0], 0.014, oldGold);
  const cuff: Point = [s * 0.245, 1.144, -0.923],
    axis: Point = [-s * 0.337, 0.462, -0.843];
  frame.turn(
    cuff,
    axis,
    [
      [-0.038, 0.074, 0.54],
      [-0.026, 0.105],
      [-0.011, 0.111, 1.08],
      [0.027, 0.103],
      [0.044, 0.092],
      [0.047, 0.069, 0.72],
    ],
    0x68422b,
    17,
    'paint',
  );
  frame.turn(
    cuff,
    axis,
    [
      [0.025, 0.088, 0.63],
      [0.037, 0.101],
      [0.057, 0.107],
      [0.073, 0.099],
      [0.078, 0.069, 0.66],
    ],
    cream,
    17,
    'textile',
  );
  frame.bolt([s * 0.34, 1.159, -0.94], [s, 0, 0], 0.021, brass);
  // Leather mitts curl over the steering hoop, thumb beneath the knuckles.
  frame.ball([s * 0.216, 1.194, -1.024], [0.072, 0.069, 0.073], leather, 'paint', [0.2, 0, 0], 15);
  for (let i = 0; i < 4; i++) {
    const y = 1.14 + 0.034 * i,
      z = -1.039 - 0.016 * i;
    frame.sweep(
      [
        [s * 0.244, y, z + 0.035],
        [s * 0.23, y + 0.013, z - 0.024],
        [s * 0.187, y + 0.015, z - 0.047],
        [s * 0.161, y + 0.005, z - 0.018],
      ],
      (u) => 0.006 + 0.019 * Math.sin(u * Math.PI) ** 0.64,
      i === 0 ? 0x5c3022 : 0x80462c,
      'paint',
      9,
      8,
    );
  }
  frame.sweep(
    [
      [s * 0.206, 1.191, -0.988],
      [s * 0.171, 1.21, -0.988],
      [s * 0.157, 1.231, -1.019],
      [s * 0.169, 1.235, -1.047],
    ],
    (u) => 0.018 + 0.016 * Math.sin(u * Math.PI),
    0x6b3627,
    'paint',
    10,
    8,
  );
}

/** Upholstery, canopy hoops, pilot and scarf. */
export function cockpit(frame: Workshop) {
  canopy(frame);
  frame.ball([0, 1.143, -0.523], [0.291, 0.314, 0.208], 0x925432, 'paint', [0.024, 0, 0], 19);
  for (const side of [-1, 1]) {
    frame.pipe(
      [
        [side * 0.168, 1.214, -0.355],
        [side * 0.22, 1.32, -0.462],
        [side * 0.212, 1.322, -0.602],
        [side * 0.145, 1.15, -0.698],
      ],
      0.026,
      leather,
      'paint',
    );
    frame.hoop([side * 0.147, 1.187, -0.694], 0.045, 0.014, oldGold);
    frame.pipe(
      [
        [side * 0.146, 1.205, -0.7],
        [side * 0.137, 1.117, -0.721],
        [side * 0.171, 0.979, -0.704],
      ],
      0.032,
      leather,
      'paint',
      11,
    );
    jacket(frame, side);
  }
  frame.pipe(
    [
      [0, 0.983, -0.681],
      [0, 1.155, -0.731],
      [0, 1.313, -0.697],
    ],
    0.013,
    leather,
    'paint',
    11,
  );
  for (let i = 0; i < 3; i++)
    frame.bolt([0.028, 1.068 + i * 0.078, -0.731], [0, 0, -1], 0.017, brass);
  for (const [h, r, w, color] of [
    [1.322, 0.226, 0.069, cream],
    [1.381, 0.238, 0.047, red],
    [1.427, 0.228, 0.042, scarlet],
  ] as const) {
    frame.patch(
      42,
      11,
      (u, v) => {
        const a = u * TAU,
          b = v * TAU;
        const radius = r + Math.cos(b) * (w + 0.007 * Math.sin(a * 9 + h * 15));
        return [
          radius * Math.cos(a),
          h + 0.019 * Math.cos(a * 2 + h * 17) + Math.sin(b) * w,
          -0.53 - radius * Math.sin(a),
        ];
      },
      color,
      'textile',
      (_, v) => 0.92 + 0.19 * Math.sin(v * TAU),
    );
  }
  frame.ball([0, 1.416, -0.31], [0.089, 0.079, 0.084], 0xcb2a19, 'textile', [0.48, 0, 0]);
  return { head: face(frame), scarf: silk(frame) };
}
