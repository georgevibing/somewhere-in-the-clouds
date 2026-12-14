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
  steel,
  TAU,
  type Workshop,
} from './workshop';

const SIDE: Point = [0, Math.PI / 2, 0];
const HORIZONTAL: Point = [Math.PI / 2, 0, 0];
const radius = (z: number) => 1.04 - 0.044 * (z - 0.5) ** 2;
const polar = (z: number, a: number, r = radius(z)): Point => [r * Math.cos(a), r * Math.sin(a), z];

// Arched brass inspection doors echo the fanlights on the quay. The deep
// return follows the curve of the boiler below the cooler exposed enamel.
function firebox(frame: Workshop, side: number) {
  const opening = (u: number, scale: number, depth: number): Point => {
    const a = TAU * u,
      s = Math.sin(a),
      c = Math.cos(a);
    const round = (x: number) => Math.sign(x) * Math.abs(x) ** 0.39;
    return [
      side * depth,
      0.057 + scale * (s > 0 ? 0.346 * s : 0.21 * round(s)),
      1.23 + scale * 0.252 * (s > 0 ? c : round(c)),
    ];
  };
  function course(rows: [number, number, number][], tint: number) {
    const row = (v: number) => rows[Math.round(v * (rows.length - 1))] as [number, number, number];
    frame.patch(
      24,
      rows.length - 1,
      (u, v) => opening(u, row(v)[0], row(v)[1]),
      tint,
      'metal',
      (_, v) => row(v)[2],
    );
  }
  course(
    [
      [1.31, 0.823, 0.48],
      [1.33, 1.008, 0.67],
      [1.29, 1.039, 1.14],
      [0.84, 1.05, 0.42],
    ],
    coal,
  );
  course(
    [
      [1.23, 1.018, 0.57],
      [1.28, 1.054, 1.3],
      [1.21, 1.077, 1.17],
      [1.11, 1.074, 0.68],
      [1.052, 1.101, 1.19],
      [0.986, 1.115, 1.39],
      [0.915, 1.089, 0.68],
      [0.9, 1.043, 0.36],
    ],
    oldGold,
  );
  frame.patch(
    24,
    2,
    (u, v) => opening(side * u, v * 0.939, 1.059 + 0.025 * (1 - v * v)),
    0xf99632,
    'light',
  );
  for (const i of [1, 3, 5, 7, 9, 11])
    frame.bolt(opening(i / 12, 1.14, 1.073), [side, 0, 0], 0.023, iron);
  const x = side * 1.1;
  frame.rod([x, -0.151, 1.23], [x, 0.384, 1.23], 0.017, iron, 'metal', 0.012, 7);
  frame.rod([x, 0.125, 0.977], [x, 0.125, 1.483], 0.018, iron, 'metal', 0.018, 7);
  for (const edge of [-1, 1])
    frame.rod([x, 0.125, 1.23], [x, 0.277, 1.23 + 0.185 * edge], 0.011, bronze, 'metal', 0.012, 6);
  frame.bolt([side * 1.112, 0.125, 1.23], [side, 0, 0], 0.032, brass);
}

/** Recessed louvers over the pressure manifold between the two belly tubes. */
function bellyVent(frame: Workshop) {
  const centre: Point = [0, -1.035, 0.42];
  const down: Point = [0, -1, 0];
  frame.turn(
    centre,
    down,
    [
      [-0.126, 0.298, 0.43],
      [-0.023, 0.314, 0.76],
      [0.063, 0.31, 1.12],
      [0.079, 0.296, 1.43],
      [0.08, 0.257, 0.81],
      [0.086, 0.244, 1.37],
      [0.079, 0.231, 0.79],
      [0.026, 0.223, 0.31],
    ],
    oldGold,
    28,
  );
  frame.turn(
    centre,
    down,
    [
      [0.013, 0.244],
      [0.036, 0.231],
      [0.034, 0],
    ],
    coal,
    28,
  );
  for (let i = 0; i < 8; i++) {
    const a = (TAU * (i + 0.5)) / 8;
    frame.bolt([0.274 * Math.cos(a), -1.116, 0.42 + 0.274 * Math.sin(a)], down, 0.021, iron);
  }
  for (let i = -2; i <= 2; i++) {
    frame.patch(
      7,
      4,
      (u, v) => {
        const z = 0.077 * i + 0.056 * (v - 0.5);
        const width = Math.sqrt(0.234 ** 2 - z ** 2);
        return [
          (u * 2 - 1) * width,
          -1.083 - 0.024 * v - 0.009 * Math.sin(TAU * v * 0.5) - 0.011 * Math.sin(TAU * u * 0.5),
          0.42 + z,
        ];
      },
      bronze,
      'metal',
      (_, v) => 0.44 + v * 0.97,
    );
  }
}
function carapace(frame: Workshop) {
  bellyVent(frame);
  frame.patch(
    38,
    16,
    (u, v) => polar(v * 5.36 - 2.95, u * TAU, radius(v * 5.36 - 2.95) - 0.056),
    coal,
  );
  // Leave the socket open over the pilot's seat.
  for (const [front, back] of [
    [-2.9, -2.36],
    [-2.35, -1.7],
    [-1.69, -0.8],
    [-0.79, 0.02],
    [0.03, 0.82],
    [0.83, 1.63],
    [1.64, 2.38],
  ] as const) {
    for (let i = 0; i < 12; i++) {
      if (i >= 2 && i <= 3 && front > -1.7 && front < 0.02) continue;
      const enamel = (i <= 6 || i === 11) && (front < 1.64 || (i !== 11 && i !== 6));
      const color = enamel ? (i === 1 || i === 4 ? 0x922c23 : red) : i % 2 === 0 ? iron : 0x413b3d;
      const key = i * 57 + front * 39;
      const point = (u: number, v: number, extra = 0): Point => {
        const z = front + (back - front) * v;
        const edge = Math.min(u, 1 - u) * 2;
        const angle =
          ((i + 0.011 + u * 0.978 + 0.011 * Math.sin(v * 11 + key) * Math.sin(v * Math.PI)) * TAU) /
          12;
        const press = Math.cos(v * 11 + key) * Math.sin(u * 9 - key);
        return polar(
          z,
          angle,
          radius(z) +
            extra -
            0.047 * Math.max(0, 1 - edge * 6) ** 2 +
            0.012 * press +
            0.036 * Math.sin(v * Math.PI) * Math.sin(u * Math.PI),
        );
      };
      frame.patch(9, 7, point, color, enamel ? 'paint' : 'metal', (u, v) => {
        const edge = Math.min(u, 1 - u);
        const wear = Math.sin(38 * v + u * 5 + key);
        // Dark seam, polished rolled lip and soft occlusion beneath the hoops.
        return (
          (edge < 0.05 ? 0.42 : edge < 0.145 ? 1.26 + 0.26 * wear : 1) *
          (0.64 + 0.36 * Math.min(1, Math.min(v, 1 - v) * 4))
        );
      });
      if (enamel) {
        for (const v of [0.205, 0.5, 0.804]) {
          const a = ((i + 0.125) * TAU) / 12;
          frame.bolt(point(0.12, v), [Math.cos(a), Math.sin(a), 0], 0.021, steel);
        }
        // Thin islands of exposed undercoat on the rubbed lip.
        for (let mark = 0; mark < 7; mark++) {
          const chip = Math.sin(key * 3 + mark * 31);
          const x = chip > 0 ? 0.104 : 0.871;
          const y = 0.08 + mark * 0.122 + 0.024 * Math.cos(key * 33 + mark);
          if (Math.abs(chip) < 0.27) continue;
          frame.patch(
            2,
            3,
            (u, v) =>
              point(
                x +
                  (0.071 + 0.049 * chip) * (u - 0.4) * Math.sin(Math.PI * v) +
                  0.014 * Math.sin(v * 8),
                y + 0.15 * Math.abs(chip) * v,
                0.012,
              ),
            mark % 3 === 0 ? 0x6a2a19 : 0xe1ad78,
            'paint',
          );
        }
      }
    }
  }
  for (const z of [-2.88, -2.37, -1.7, -0.8, 0.025, 0.82, 1.64, 2.36]) {
    const r = radius(z) + 0.005;
    const rim = z !== -0.8;
    const trim = z === 0.82 || z === -1.7;
    const span = trim ? 0.092 : 0.079;
    const arc = rim ? TAU : TAU * 0.805;
    const strap = (u: number, v: number, extra = 0): Point => {
      const a = u * arc + (rim ? 0 : TAU * 0.345);
      const depth = Math.min(v, 1 - v);
      const bevel =
        0.068 - 0.095 * Math.max(0, 1 - depth * 4) ** 2 + 0.008 * Math.sin(14 * a - z * 9);
      return polar(z + (v - 0.5) * span * 2 + 0.009 * Math.sin(a * 7 - z), a, r + bevel + extra);
    };
    frame.patch(54, 8, strap, trim ? oldGold : iron, 'metal', (_, v) =>
      v === 0 || v === 1 ? 0.36 : v === 0.25 || v === 0.75 ? 1.55 : 1,
    );
    for (const v of [0.22, 0.76])
      frame.patch(54, 1, (u, t) => strap(u, v + 0.026 * t, 0.005), trim ? brass : steel);
    for (let i = 0; i < 18; i++) {
      const angle = (i * TAU) / 18;
      if (!rim && i >= 3 && i <= 6) continue;
      frame.bolt(
        polar(z, angle, r + 0.063),
        [Math.cos(angle), Math.sin(angle), 0],
        0.041,
        trim ? iron : oldGold,
      );
    }
  }
  for (const side of [-1, 1]) {
    firebox(frame, side);
    frame.pipe(
      [
        [side * 0.538, 0.395, 2.14],
        [side * 0.767, 0.548, 2.1],
        [side * 0.808, 0.627, 1.941],
        [side * 0.78, 0.64, 1.81],
        [side * 0.91, 0.53, 0.74],
        [side * 0.99, 0.46, 0.57],
        [side * 1.1, 0.27, 0.54],
        [side * 1.1, -0.38, 0.54],
        [side * 0.9, -0.72, 0.63],
        [side * 0.65, -0.84, 1.83],
        [side * 0.44, -0.67, 2.15],
      ],
      0.105,
      iron,
      'metal',
      38,
      10,
    );
    frame.turn(
      [side * 0.755, 0.55, 2.1],
      [side * 0.82, 0.56, 0],
      [
        [-0.085, 0.137, 0.46],
        [-0.046, 0.164],
        [0.005, 0.168, 1.31],
        [0.029, 0.142],
        [0.032, 0.073, 0.58],
      ],
      bronze,
      14,
    );
    for (const [px, py, z] of [
      [0.79, 0.641, 1.74],
      [0.85, 0.591, 1.204],
      [0.92, 0.516, 0.72],
    ] as const) {
      frame.turn(
        [side * px, py, z],
        [-side * 0.126, 0.1, 1],
        [
          [-0.082, 0.099, 0.46],
          [-0.059, 0.132, 1.22],
          [-0.046, 0.134],
          [-0.036, 0.123],
          [0.051, 0.122],
          [0.068, 0.134, 1.3],
          [0.078, 0.087, 0.4],
        ],
        bronze,
        12,
      );
      frame.bolt([side * (px + 0.122), py, z], [side, 0, 0], 0.031, brass);
    }
    frame.pipe(
      [
        [side * 0.41, -0.584, 2.13],
        [side * 0.801, -0.52, 1.976],
        [side * 0.95, -0.432, 1.757],
        [side * 0.977, -0.385, 0.921],
        [side * 1.082, -0.303, 0.546],
      ],
      0.066,
      bronze,
    );
    for (const [x, y, z] of [
      [0.95, -0.432, 1.757],
      [0.977, -0.385, 0.921],
      [0.967, -0.4, 1.335],
    ] as const)
      frame.hoop([side * x, y, z], 0.071, 0.024, brass);
    for (const y of [0.22, -0.21])
      frame.hoop([side * 1.1, y, 0.54], 0.095, 0.03, oldGold, HORIZONTAL);
    frame.pipe(
      [
        [side * 0.35, -0.8, 1.7],
        [side * 0.51, -0.99, 1.25],
        [side * 0.61, -1, 0.21],
        [side * 0.65, -0.92, -0.72],
        [side * 0.54, -0.54, -2.19],
        [side * 0.43, -0.46, -2.26],
        [side * 0.28, -0.32, -2.25],
      ],
      0.089,
      bronze,
    );
    frame.turn(
      [side * 0.49, -0.5, -2.228],
      [side * 0.66, -0.68, 0.36],
      [
        [-0.08, 0.102, 0.4],
        [-0.06, 0.16],
        [-0.034, 0.165, 1.35],
        [-0.016, 0.148, 0.54],
        [0.05, 0.139],
        [0.061, 0.092],
      ],
      iron,
      12,
    );
    for (const [x, y, z, angle] of [
      [0.51, -0.99, 1.25, 0.25],
      [0.61, -1, 0.21, -0.055],
      [0.65, -0.92, -0.72, -0.195],
    ] as const) {
      frame.hoop([side * x, y, z], 0.093, 0.027, steel, [angle, 0, 0]);
      frame.rod([side * x, y, z], [side * x * 0.77, y * 0.7, z], 0.085, iron);
    }
    frame.rod(
      [side * 0.94, -0.09, 0.05],
      [side * 1.165, -0.09, 0.05],
      0.465,
      coal,
      'metal',
      0.465,
      32,
    );
    frame.hoop([side * 1.156, -0.09, 0.05], 0.45, 0.04, bronze, SIDE);
    for (const z of [-0.42, -0.22, 0.08, 0.28, 0.46])
      frame.box([side * 0.844, -0.65, z], [0.07, 0.26, 0.115], iron, 'metal', 0.02, [
        0,
        0,
        side * 0.67,
      ]);
  }
}

/** Hammered funnels are hollow. The throat leans back against the wind.
 * Each collar carries its own turned bevel and a ring of cold rivets. */
function chimney(frame: Workshop, x: number, height: number) {
  const point = (a: number, y: number, r: number): Point => {
    const f = (y - 0.91) / (height - 0.91);
    const d = r * (1 + 0.024 * Math.sin(7 * a + x * 14) + 0.02 * Math.sin(3 * a + 5 * y));
    return [
      x + 0.097 * x * f + d * Math.cos(a),
      y + 0.012 * Math.sin(3 * a + y),
      1.34 + 0.084 * f * f - d * Math.sin(a),
    ];
  };
  const make = (profile: [number, number, number][], tint: number, sides = 23) => {
    const row = (v: number) =>
      profile[Math.round(v * (profile.length - 1))] ?? (profile[0] as [number, number, number]);
    frame.patch(
      sides,
      profile.length - 1,
      (u, v) => point(u * TAU, row(v)[0], row(v)[1]),
      tint,
      'metal',
      (_, v) => row(v)[2],
    );
  };
  make(
    [
      [0.91, 0.261, 0.4],
      [1.16, 0.22, 0.71],
      [1.28, 0.197, 1],
      [1.52, 0.184, 0.94],
      [height - 0.36, 0.161, 0.83],
      [height - 0.19, 0.158, 0.67],
      [height - 0.1, 0.178, 0.5],
      [height, 0.204, 0.46],
      [height + 0.064, 0.196, 0.48],
      [height + 0.068, 0.16, 0.28],
      [height + 0.049, 0.145, 0.12],
      [height - 0.25, 0.105, 0.05],
      [height - 0.29, 0, 0.03],
    ],
    iron,
  );
  for (const [y, r, color] of [
    [1.066, 0.27, bronze],
    [1.185, 0.235, iron],
    [height - 0.44, 0.208, oldGold],
    [height, 0.247, iron],
  ] as const) {
    const lip = y === height;
    make(
      [
        [y - 0.09, r * 0.72, 0.33],
        [y - 0.081, r * 0.914, 0.71],
        [y - 0.063, r * 0.99, 1.32],
        [y - 0.042, r, 1.1],
        [y + 0.033, r * (lip ? 1.05 : 1), 0.85],
        [y + 0.058, r * (lip ? 1.028 : 0.989), 1.5],
        [y + 0.072, r * 0.89, 1.08],
        [y + 0.063, r * 0.774, 0.66],
        [y + 0.042, r * 0.73, 0.4],
      ],
      color,
    );
    make(
      [
        [y - 0.066, r, 0.65],
        [y - 0.054, r * 1.014, 1.07],
        [y - 0.043, r * 0.996, 0.86],
      ],
      lip ? oldGold : brass,
    );
    for (let i = 0; i < 9; i++) {
      const a = (i * TAU) / 9;
      frame.bolt(
        point(a, y, r * (lip ? 1.031 : 1)),
        [Math.cos(a), 0, -Math.sin(a)],
        0.029,
        color === iron ? bronze : iron,
      );
    }
  }
}

function turbine(frame: Workshop) {
  const tail: Point = [0, 0, 1];
  frame.turn(
    [0, 0, 0],
    tail,
    [
      [2.28, 0.884, 0.6],
      [2.43, 0.904],
      [2.48, 0.913, 1.35],
      [2.54, 0.857],
      [2.61, 0.802, 0.55],
      [2.791, 0.688, 0.51],
      [2.82, 0.619],
      [2.912, 0.606],
      [2.985, 0.49, 0.42],
      [2.99, 0, 0.2],
    ],
    coal,
    40,
  );
  frame.turn(
    [0, 0, 0],
    tail,
    [
      [2.282, 0.882, 0.49],
      [2.333, 0.958],
      [2.399, 0.968, 1.3],
      [2.497, 0.941],
      [2.532, 0.905, 1.24],
      [2.526, 0.868, 0.79],
    ],
    iron,
    39,
  );
  frame.turn(
    [0, 0, 0],
    tail,
    [
      [2.735, 0.658, 0.47],
      [2.767, 0.728],
      [2.797, 0.728, 1.28],
      [2.852, 0.687],
      [2.869, 0.645, 0.69],
      [2.927, 0.662],
      [2.96, 0.625, 1.3],
      [3.031, 0.578],
      [3.055, 0.535, 1.3],
      [3.053, 0.445, 0.64],
      [3.027, 0.417, 0.44],
    ],
    iron,
    43,
  );
  for (const [z, r, thickness, color] of [
    [2.48, 0.933, 0.026, oldGold],
    [2.79, 0.712, 0.027, iron],
    [2.93, 0.645, 0.024, bronze],
    [3.041, 0.443, 0.036, iron],
    [3, 0.362, 0.033, oldGold],
  ] as const)
    frame.hoop([0, 0, z], r, thickness, color);
  for (let i = 0; i < 18; i++) {
    const angle = (TAU * i) / 18;
    // Each cooling fin is a pressed strip with a pinched edge. The slots
    // between adjacent fins expose the darker liner under the exhaust.
    frame.patch(
      7,
      7,
      (u, v) => {
        const pinch = Math.sin(Math.PI * u) ** 0.53;
        const r = 0.856 - 0.158 * v + 0.057 * pinch + 0.014 * Math.sin(v * Math.PI);
        return polar(
          2.492 + 0.317 * v,
          angle + (u - 0.5) * 0.291 + 0.018 * Math.sin(v * Math.PI),
          r,
        );
      },
      i % 4 === 0 ? 0x745351 : iron,
      'metal',
      (u, v) => 0.58 + 0.51 * Math.sin(u * Math.PI) + 0.17 * Math.sin(v * Math.PI),
    );
    const offset = angle + TAU / 36;
    frame.bolt(polar(2.435, offset, 0.955), [Math.cos(offset), Math.sin(offset), 0], 0.042, bronze);
    frame.bolt(polar(3.045, angle, 0.513), tail, 0.035, oldGold);
    frame.rod(
      polar(3.05, angle, 0.368),
      polar(3.062, angle + 0.133, 0.205),
      0.018,
      bronze,
      'metal',
      0.007,
      7,
    );
    frame.rod(
      polar(2.834, angle, 0.677),
      polar(2.975, angle, 0.625),
      0.035,
      iron,
      'metal',
      0.022,
      7,
    );
  }
  frame.ball([0, 0, 3], [0.347, 0.347, 0.059], 0xffb957, 'light');
  frame.hoop([0, 0, 3.06], 0.185, 0.018, oldGold);
  frame.hoop([0, 0, 3.057], 0.316, 0.012, bronze);
  for (const x of [-0.288, 0.288]) {
    const height = x < 0 ? 2.36 : 2.08;
    chimney(frame, x, height);
    for (const [a, b, y, z] of [
      [2.465, 0.951, 0.93, 1.35],
      [3.065, 0.124, 0.712, 0.986],
    ] as const) {
      frame.turn(
        [x * a, y, z],
        [Math.sign(x) * b, -0.7, -0.49],
        [
          [-0.045, 0.074, 0.58],
          [-0.036, 0.107, 1.25],
          [0.032, 0.106],
          [0.049, 0.101, 1.14],
          [0.054, 0.073, 0.58],
        ],
        iron,
        12,
      );
    }
    frame.pipe(
      [
        [x, 1.23, 1.34],
        [x * 2, 1.1, 1.34],
        [x * 2.7, 0.84, 1.34],
        [x * 3.1, 0.68, 0.86],
        [x * 3.1, 0.38, 0.77],
      ],
      0.078,
      bronze,
    );
  }
}

// The foil narrows into a round nose. All of the stitching, webbing and
// lettering use its own surface so they follow the camber on either side.
function fin(frame: Workshop, top: boolean) {
  const flip = top ? 1 : -0.79;
  const front = (t: number) => 1.49 + 0.48 * t + 0.28 * t ** 3 + 0.38 * t ** 13;
  const spar = (t: number) => 2.71 + 0.681 * t;
  const height = (t: number) => 0.64 + 1.94 * t;
  const hingeAxis: Point = [0, flip * 1.94, 0.681];
  frame.pipe(
    [
      [0, flip * 0.52, 2.52],
      [0, flip * height(0), spar(0)],
      [0, flip * height(1), spar(1)],
    ],
    0.116,
    leather,
    'paint',
    10,
    12,
  );
  for (const side of [-1, 1]) {
    const foil = (t: number, u: number, d = 0): Point => {
      const bell = 1 - 0.2 * t;
      const nose = Math.sqrt(Math.min(1, Math.max(0, u * 6)));
      const web = Math.sin(Math.PI * u);
      const thickness =
        bell * nose * (0.105 + 0.067 * web - 0.013 * Math.sin(3 * t * Math.PI) ** 2 * web);
      return [side * (thickness + d), flip * height(t), front(t) + (spar(t) - front(t)) * u];
    };
    frame.patch(
      15,
      26,
      (u, v) => foil(v, u),
      red,
      'paint',
      (u, v) =>
        (0.72 + 0.33 * Math.sin(u * Math.PI) ** 0.4) * (0.82 + 0.23 * Math.sin(v * Math.PI * 0.75)),
    );
    // Rolled leading seam, gold welt and a reinforced darker trailing band.
    const inset = (t: number, distance: number, d: number) =>
      foil(t, distance / (spar(t) - front(t)), d);
    frame.patch(
      3,
      30,
      (u, v) => inset(v, 0.041 + u * 0.092, 0.011 + 0.009 * Math.sin(u * Math.PI)),
      0x762d23,
      'paint',
    );
    frame.pipe(
      Array.from({ length: 25 }, (_, j) => inset(j / 24, 0.117, 0.018)),
      0.016,
      oldGold,
      'metal',
      28,
      6,
    );
    frame.patch(
      5,
      16,
      (u, v) => foil(v, 0.792 + u * 0.21, 0.014 + 0.012 * Math.sin(u * Math.PI)),
      0x692a20,
      'paint',
    );
    for (let i = 0; i < 15; i++) {
      const t = 0.11 + i * 0.059;
      frame.patch(
        2,
        2,
        (u, v) => inset(t + v * 0.023, 0.065 + u * 0.014, 0.023 + 0.006 * Math.sin(Math.PI * v)),
        0xf2bb80,
        'textile',
      );
      if (i % 2 === 0) frame.bolt(foil(t + 0.01, 0.853, 0.025), [side, 0, 0], 0.022, brass);
    }
    // A stitched cream gear on the curved facing.
    const cog = (r: number, a: number, d = 0): Point => {
      r *= top ? 0.91 : 0.81;
      const t = ((top ? 1.72 : 1.81) + (Math.cos(a) * r) / Math.abs(flip) - 0.64) / 1.94;
      const u = ((top ? 2.46 : 2.5) + Math.sin(a) * r - front(t)) / (spar(t) - front(t));
      return foil(t, u, 0.012 + d);
    };
    frame.patch(
      40,
      3,
      (u, v) => cog(0.185 + v * 0.104, u * TAU),
      cream,
      'textile',
      (_, v) => 0.79 + 0.4 * Math.sin(v * Math.PI),
    );
    frame.patch(18, 2, (u, v) => cog(v * 0.083, u * TAU), cream, 'textile');
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8;
      frame.patch(
        4,
        2,
        (u, v) => cog(0.284 + v * 0.091, a + (u - 0.5) * (0.36 - 0.094 * v), 0.002),
        cream,
        'textile',
      );
      for (const sign of [-1, 1])
        frame.patch(
          1,
          2,
          (u, v) =>
            cog(
              0.261 + v * 0.049,
              a + sign * 0.275 + u * 0.043,
              0.006 + 0.006 * Math.sin(v * Math.PI),
            ),
          leather,
          'textile',
        );
    }
    // Lay an ogee-shaped brass strap over the leather spar. Its thick end
    // meets the turned knuckle and the small end rivets through the foil.
    for (const t of [0.217, 0.544, 0.919]) {
      const tip = t === 0.919;
      const span = tip ? 0.51 : t < 0.4 ? 0.445 : 0.243;
      const clasp = (s: number, v: number): Point => {
        const half = 0.036 + 0.039 * s ** 2 + 0.026 * Math.cos(TAU * s);
        const row = t + (v * half) / 1.94;
        const u = 1 - (span * (1 - s)) / (spar(row) - front(row));
        return foil(row, u, 0.02 + 0.033 * (1 - v * v) + 0.012 * s);
      };
      frame.patch(
        12,
        6,
        (u, v) => clasp(u, v * 2 - 1),
        oldGold,
        'metal',
        (u, v) => 0.51 + 0.84 * Math.sin(Math.PI * v) + 0.12 * u,
      );
      for (const v of [-0.62, 0.62])
        frame.pipe(
          Array.from({ length: 9 }, (_, j) => clasp(j / 8, v)),
          0.011,
          brass,
          'metal',
          10,
          5,
        );
      const pad = clasp(0.069, 0);
      frame.bolt(pad, [side, 0, 0], 0.052, iron);
    }
  }
  // Fold the cloth over the tip and form a polished toe where it joins the hull.
  for (const t of [0, 1]) {
    frame.patch(
      8,
      15,
      (u, v) => [
        (0.119 + 0.061 * Math.sin(v * Math.PI)) *
          (1 - 0.2 * t) *
          Math.sqrt(Math.min(1, v * 6)) *
          Math.cos(TAU * u),
        flip * height(t) + 0.052 * Math.sin(TAU * u) * Math.sqrt(Math.min(1, v * 6)),
        front(t) + (spar(t) - front(t)) * v,
      ],
      t === 0 ? leather : 0xbb5840,
      'paint',
    );
  }
  for (const t of [0.217, 0.544, 0.919]) {
    const center: Point = [0, height(t) * flip, spar(t)];
    frame.turn(
      center,
      hingeAxis,
      [
        [-0.139, 0.102, 0.58],
        [-0.125, 0.16, 1.3],
        [-0.097, 0.167],
        [-0.078, 0.154, 0.4],
        [-0.066, 0.163],
        [0.064, 0.171],
        [0.076, 0.154, 0.57],
        [0.092, 0.17, 1.2],
        [0.12, 0.157],
        [0.131, 0.106, 0.53],
      ],
      oldGold,
      12,
    );
    for (const sign of [-1, 1])
      frame.bolt([sign * 0.165, center[1], center[2]], [sign, 0, 0], 0.052, iron);
  }
  frame.turn(
    [0, flip * height(1), spar(1)],
    hingeAxis,
    [
      [-0.053, 0.089],
      [-0.024, 0.141],
      [0.013, 0.139, 1.3],
      [0.065, 0.09],
      [0.085, 0, 0.75],
    ],
    brass,
    12,
  );
  // A low cast saddle bridges the joint to the boiler hoops.
  frame.patch(
    10,
    14,
    (u, v) => {
      const z = 1.48 + v * 1.14;
      const h = radius(z) + 0.19 * Math.sin(Math.PI * u) ** 0.63 - 0.057;
      return [(u - 0.5) * (0.37 + 0.13 * Math.sin(v * Math.PI)), Math.sign(flip) * h, z];
    },
    bronze,
    'metal',
    (u) => 0.42 + 0.82 * Math.sin(Math.PI * u),
  );
}

/** Build hull and two independent side-drives. */
export function boiler(frame: Workshop) {
  carapace(frame);
  turbine(frame);
  fin(frame, true);
  fin(frame, false);
  const gears = [];
  for (const side of [-1, 1]) {
    const wheel = frame.fork();
    wheel.hoop([0, 0, 0], 0.334, 0.062, brass, SIDE);
    wheel.rod([-0.077, 0, 0], [0.077, 0, 0], 0.12, oldGold, 'metal', 0.12, 18);
    wheel.rod([-0.095, 0, 0], [0.095, 0, 0], 0.069, iron, 'metal', 0.069, 6);
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12;
      wheel.box(
        [0, 0.414 * Math.cos(a), 0.414 * Math.sin(a)],
        [0.092, 0.147, 0.106],
        brass,
        'metal',
        0.014,
        [a, 0, 0],
      );
      if (i % 2 === 0)
        wheel.rod(
          [0, 0, 0],
          [0, 0.331 * Math.cos(a), 0.331 * Math.sin(a)],
          0.047,
          oldGold,
          'metal',
          0.031,
          8,
        );
    }
    for (const dir of [-1, 1]) {
      wheel.turn(
        [0, 0, 0],
        [dir, 0, 0],
        [
          [0.067, 0.135, 0.45],
          [0.079, 0.12, 1.23],
          [0.085, 0.087],
          [0.084, 0.062, 0.5],
        ],
        bronze,
        16,
      );
      wheel.bolt([dir * 0.094, 0, 0], [dir, 0, 0], 0.054, steel);
      for (let i = 0; i < 6; i++)
        wheel.bolt(
          [dir * 0.055, 0.335 * Math.sin((i * TAU) / 6), 0.335 * Math.cos((i * TAU) / 6)],
          [dir, 0, 0],
          0.021,
          iron,
        );
    }
    const gear = wheel.bake('Transmission');
    gear.position.set(side * 1.235, -0.09, 0.05);
    gears.push(gear);
  }
  return gears;
}
