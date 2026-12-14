import {
  brass,
  bronze,
  coal,
  leather,
  oldGold,
  type Point,
  steel,
  TAU,
  type Workshop,
} from './workshop';

const tan = 0xffac78;
const hair = 0x41211b;
const copperHair = 0x663421;

function sculptFace(head: Workshop) {
  // A small pear-shaped jaw and the extra volume of the cheeks make a soft silhouette.
  const taper = (y: number) => 1 - 0.105 * Math.max(0, -y / 0.244) ** 1.5;
  const cheeks = (x: number, y: number) =>
    0.023 * Math.exp(-(((Math.abs(x) - 0.127) / 0.068) ** 2 + ((y + 0.073) / 0.055) ** 2));
  function depth(x: number, y: number) {
    return (
      -0.03 -
      0.236 * Math.sqrt(Math.max(0, 1 - (x / (0.246 * taper(y))) ** 2 - (y / 0.244) ** 2)) -
      cheeks(x, y)
    );
  }
  head.patch(
    48,
    33,
    (u, v) => {
      const y = 0.244 * Math.sin((v - 0.5) * Math.PI);
      const x = 0.246 * taper(y) * Math.cos((v - 0.5) * Math.PI) * Math.cos(u * TAU);
      const z = depth(x, y);
      return [x, y, u < 0.5 ? z : -0.06 - z];
    },
    tan,
    'skin',
    (_, v) => 0.77 + 0.21 * Math.sin(v * Math.PI),
    ([x, y, z]) => (z < -0.03 ? cheeks(x, y) * 16 : 0),
  );
  for (const side of [-1, 1]) {
    const x = side * 0.094;
    const eyeZ = depth(x, 0.003);
    const turn: Point = [-0.032, -side * 0.37, side * 0.039];
    // Warm ivory sclera, iris, pupil, upper lid and a pair of catchlights.
    head.ball([x, 0.003, eyeZ + 0.003], [0.051, 0.059, 0.022], 0xffe6be, 'skin', turn, 19);
    head.ball([x + 0.006, 0.003, eyeZ - 0.009], [0.037, 0.053, 0.025], 0x72422e, 'skin', turn, 18);
    head.ball([x + 0.006, 0.008, eyeZ - 0.015], [0.031, 0.045, 0.024], 0x241719, 'skin', turn, 18);
    head.ball([x + 0.006, 0.026, eyeZ - 0.039], [0.009, 0.012, 0.006], 0xfff9ea, 'skin', turn, 10);
    head.ball([x - 0.005, -0.011, eyeZ - 0.039], [0.004, 0.005, 0.003], 0xffdeb8, 'skin', turn, 7);
    head.sweep(
      [
        [side * 0.047, 0.018, depth(0.047, 0.016)],
        [side * 0.071, 0.052, depth(0.071, 0.052) - 0.014],
        [side * 0.11, 0.057, depth(0.11, 0.057) - 0.012],
        [side * 0.14, 0.028, depth(0.14, 0.028) - 0.011],
        [side * 0.155, 0.03, depth(0.155, 0.03)],
      ],
      (u) => 0.001 + 0.006 * Math.sin(Math.PI * u),
      hair,
      'skin',
      12,
      7,
    );
    const lift = side === 1 ? 0.003 : 0.014;
    head.sweep(
      [
        [side * 0.046, 0.075 + lift, depth(0.046, 0.075 + lift)],
        [side * 0.077, 0.085 + lift, depth(0.077, 0.085 + lift) - 0.003],
        [side * 0.11, 0.084 + lift, depth(0.11, 0.084 + lift) - 0.007],
        [side * 0.142, 0.068 + lift, depth(0.142, 0.068 + lift)],
      ],
      (u) => 0.002 + 0.012 * Math.sin(Math.PI * u) ** 0.52,
      hair,
      'paint',
      12,
      8,
    );

    // Rosy, thumb-blended cheek with a handful of irregular freckles.
    for (const [x, y, r] of [
      [0.132, -0.067, 0.006],
      [0.159, -0.048, 0.005],
      [0.176, -0.068, 0.004],
      [0.149, -0.084, 0.005],
      [0.114, -0.049, 0.003],
      [0.094, -0.078, 0.003],
    ] as const) {
      const offset = side * 0.004 * Math.sin(x * 63);
      head.ball(
        [side * x, y + offset, depth(x, y + offset)],
        [r, r, r],
        0xa95a37,
        'skin',
        [0, 0, 0],
        7,
      );
    }
  }
  head.ball([0, -0.044, -0.257], [0.042, 0.035, 0.045], 0xfa996b, 'skin', [-0.31, 0, 0], 19);
  head.ball([0, -0.061, -0.274], [0.039, 0.028, 0.034], 0xfa996b, 'skin', [0, 0, 0], 18);
  for (const s of [-1, 1])
    head.ball([s * 0.019, -0.077, -0.292], [0.008, 0.005, 0.005], 0x9f4d36, 'skin', [0, 0, 0], 9);
  head.sweep(
    [
      [-0.074, -0.105, depth(0.074, -0.105)],
      [-0.054, -0.115, depth(0.054, -0.115) - 0.003],
      [0, -0.126, depth(0, -0.126) - 0.004],
      [0.045, -0.116, depth(0.045, -0.116) - 0.003],
      [0.076, -0.096, depth(0.076, -0.096)],
    ],
    (u) => 0.002 + 0.006 * Math.sin(Math.PI * u) ** 0.44,
    0x743228,
    'skin',
    16,
    8,
  );
  head.sweep(
    [
      [-0.04, -0.136, depth(0.04, -0.136)],
      [0.005, -0.14, depth(0.005, -0.14) - 0.002],
      [0.042, -0.13, depth(0.042, -0.13)],
    ],
    (u) => 0.001 + 0.007 * Math.sin(Math.PI * u),
    0xf5926a,
    'skin',
    9,
    7,
  );
}

function locks(head: Workshop) {
  for (let i = 0; i < 11; i++) {
    const a = (i - 5) * 0.298;
    const h = 0.024 * Math.sin(i * 12.98);
    const x = Math.sin(a),
      z = Math.cos(a);
    const point = (r: number, y: number, d: number): Point => [
      x * r + z * d,
      y + h,
      0.045 + z * r - x * d,
    ];
    head.sweep(
      [
        point(0.176, 0.145, -0.025),
        point(0.225, 0.019, 0.02),
        point(0.24, -0.081, -0.019),
        point(0.198, -0.146, -0.004),
        point(0.188, -0.119, 0.043),
      ],
      (u) => (0.007 + 0.066 * Math.sin(u * Math.PI) ** 0.62) * (1 - 0.19 * u),
      i % 3 === 0 ? copperHair : hair,
      'paint',
      17,
      12,
    );
    head.sweep(
      [
        point(0.255, 0.065, 0.028),
        point(0.287, -0.033, 0.013),
        point(0.297, -0.077, -0.016),
        point(0.246, -0.15, -0.013),
        point(0.219, -0.143, 0.031),
      ],
      (u) => 0.009 * Math.sin(u * Math.PI) ** 0.47,
      0x86412a,
      'paint',
      15,
      6,
    );
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const p = (x: number, y: number, z: number): Point => [
        s * (x + 0.018 * i),
        y - 0.034 * i,
        z + 0.031 * i,
      ];
      head.sweep(
        [
          p(0.099, 0.177, -0.151),
          p(0.159, 0.125, -0.172),
          p(0.179, 0.076, -0.143),
          p(0.15, 0.048, -0.141),
        ],
        (u) => 0.005 + 0.047 * Math.sin(Math.PI * u) ** 0.45,
        i === 1 ? hair : copperHair,
        'paint',
        14,
        11,
      );
      head.sweep(
        [
          p(0.117, 0.18, -0.171),
          p(0.181, 0.133, -0.208),
          p(0.211, 0.075, -0.166),
          p(0.168, 0.05, -0.149),
        ],
        (u) => 0.007 * Math.sin(Math.PI * u),
        0x91482d,
        'paint',
        10,
        6,
      );
    }
  }
  head.sweep(
    [
      [-0.151, 0.148, -0.143],
      [-0.074, 0.146, -0.214],
      [0.035, 0.13, -0.221],
      [0.11, 0.16, -0.164],
    ],
    (u) => 0.003 + 0.04 * Math.sin(Math.PI * u) ** 0.75,
    hair,
    'paint',
  );
}

function helmet(head: Workshop) {
  const crown = (a: number, v: number, pad = 0): Point => {
    const f = v * Math.PI * 0.51;
    const r = (0.267 + pad) * Math.cos(f);
    return [
      r * Math.sin(a),
      0.068 - 0.076 * Math.cos(a) + (0.277 + 0.076 * Math.cos(a)) * Math.sin(f),
      0.043 + r * Math.cos(a),
    ];
  };
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) * TAU) / 6;
    head.patch(
      9,
      12,
      (u, v) => crown(a + (u * TAU) / 6, v, 0.012 * Math.sin(Math.PI * u)),
      i % 2 === 0 ? leather : 0x874c32,
      'paint',
      (u, v) => 0.73 + 0.27 * Math.sin(Math.PI * u) + 0.12 * v,
    );
    head.pipe(
      Array.from({ length: 9 }, (_, j) => crown(a, j / 8, 0.003)),
      0.009,
      0x562e20,
      'paint',
      14,
      7,
    );
    for (let k = 0; k < 8; k++) {
      head.patch(
        2,
        2,
        (u, v) => crown(a + 0.084 + u * 0.026, 0.157 + k * 0.092 + 0.05 * v, 0.008),
        0xe6b37d,
        'textile',
      );
    }
  }
  head.bolt([0, 0.344, 0.043], [0, 1, 0], 0.033, oldGold);
  // Wide leather goggle strap climbs over the temples and returns through the buckle.
  const strap = (a: number, y: number, extra = 0): Point => [
    Math.sin(a) * (0.281 + extra),
    0.113 - 0.043 * Math.cos(a) + y,
    0.043 + Math.cos(a) * (0.281 + extra),
  ];
  head.patch(
    44,
    7,
    (u, v) => strap(TAU * u, (v - 0.5) * 0.067, 0.01 * Math.sin(v * Math.PI)),
    coal,
    'paint',
  );
  for (const edge of [-0.032, 0.032])
    head.pipe(
      Array.from({ length: 27 }, (_, j) => strap((TAU * j) / 26, edge)),
      0.008,
      0x995134,
      'paint',
      36,
      6,
    );
  for (const s of [-1, 1]) {
    head.box([s * 0.05, 0.07, 0.339], [0.016, 0.087, 0.025], oldGold, 'metal', 0.007);
    head.box([0, 0.07 + s * 0.038, 0.339], [0.107, 0.018, 0.023], brass, 'metal', 0.008);
    head.bolt([s * 0.087, 0.071, 0.321], [s * 0.23, 0, 1], 0.012, brass);
  }
  head.box([0, 0.07, 0.347], [0.059, 0.011, 0.015], oldGold, 'metal', 0.005);
}

function goggles(head: Workshop, side: number) {
  const x = side * 0.222;
  head.ball([x, -0.013, 0.028], [0.063, 0.168, 0.132], leather, 'paint', [0.12, 0, 0], 18);
  head.turn(
    [x, 0, 0.013],
    [side, 0, 0],
    [
      [0.001, 0.088, 0.44],
      [0.042, 0.119, 0.69],
      [0.062, 0.116, 1.08],
      [0.079, 0.106, 1.28],
      [0.079, 0.089, 0.69],
      [0.063, 0.074, 0.47],
    ],
    oldGold,
    21,
  );
  head.ball([x + side * 0.067, 0, 0.013], [0.048, 0.087, 0.087], 0x534443, 'paint');
  head.bolt([x + side * 0.114, 0, 0.013], [side, 0, 0], 0.035, oldGold);
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8;
    head.bolt(
      [x + side * 0.078, 0.099 * Math.cos(a), 0.013 + 0.099 * Math.sin(a)],
      [side, 0, 0],
      0.01,
      ironRing,
    );
  }
  const pos: Point = [side * 0.116, 0.196, -0.179];
  const normal: Point = [side * 0.246, 0.466, -0.865];
  const rot: Point = [0.489, -side * 0.271, 0];
  head.ball([side * 0.115, 0.178, -0.151], [0.122, 0.113, 0.087], coal, 'paint', rot, 20);
  head.turn(
    pos,
    normal,
    [
      [-0.033, 0.103, 0.58],
      [-0.017, 0.122],
      [0.017, 0.119],
      [0.021, 0.096, 0.61],
    ],
    bronze,
    24,
  );
  head.turn(
    pos,
    normal,
    [
      [0.012, 0.113, 0.62],
      [0.019, 0.119],
      [0.028, 0.116, 1.29],
      [0.053, 0.111],
      [0.059, 0.103, 1.44],
      [0.057, 0.091, 0.9],
      [0.036, 0.084, 0.5],
    ],
    brass,
    24,
  );
  head.ball([side * 0.125, 0.215, -0.214], [0.099, 0.098, 0.039], 0x406679, 'metal', rot, 22);
  head.sweep(
    [
      [side * 0.154, 0.243, -0.245],
      [side * 0.127, 0.256, -0.244],
      [side * 0.098, 0.256, -0.236],
    ],
    (u) => 0.001 + 0.005 * Math.sin(Math.PI * u),
    0xb8dee6,
    'metal',
    9,
    6,
  );
}
const ironRing = 0x74432a;

export function face(frame: Workshop) {
  const head = frame.fork();
  sculptFace(head);
  locks(head);
  helmet(head);
  for (const side of [-1, 1]) goggles(head, side);
  head.rod([-0.041, 0.196, -0.187], [0.041, 0.196, -0.187], 0.023, steel, 'metal', 0.023, 10);
  const group = head.bake('Aviator');
  group.position.set(0, 1.614, -0.568);
  group.scale.setScalar(1.09);
  return group;
}
