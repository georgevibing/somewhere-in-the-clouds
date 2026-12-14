import { CircleGeometry, Vector2 } from 'three/webgpu';
import { casting, turned } from './station-moulds';

const BRASS = 0xc07b40,
  GOLD = 0xffc270,
  JADE = 0x28565d,
  SHADE = 0x2d2330,
  COPPER = 0x90472c;
const WHITE = 0xffffff;
const PI = Math.PI;
type Section = [rise: number, depth: number, colour: number];

// Horizontal courses follow a rounded plan. The straight spans have their own
// UV length, including the back and returns the pilot sees over the ridge.
function plinth(profile: Section[]) {
  const mesh = casting();
  const outline: [number, number, number, number][] = [];
  for (let corner = 0; corner < 4; corner++) {
    const a = (corner * PI) / 2;
    const x = corner < 2 ? 38.5 : -38.5;
    const z = corner === 0 || corner === 3 ? 12 : -12;
    for (let i = 0; i <= 5; i++) {
      const angle = a + (i * PI) / 10;
      outline.push([x, z, Math.sin(angle), Math.cos(angle)]);
    }
  }
  let s = 0;
  let previous: Vector2;
  mesh.grid(outline.length, profile.length - 1, (u, _v, j) => {
    const [rise, depth, colour] = profile[j] as Section;
    const [x, z, nx, nz] = outline[Math.round(u * outline.length) % outline.length] as [
      number,
      number,
      number,
      number,
    ];
    const pt = new Vector2(x + nx * (depth + 1.5), z + nz * (depth + 1.5));
    s = u === 0 ? 0 : s + pt.distanceTo(previous);
    previous = pt;
    return [pt.x, rise, pt.y, colour, 1, s / 30, rise / 11.5];
  });
  return mesh.finish();
}

// The cross wings have individual overlapping courses and a raised standing
// seam descending the hip. The centre of each cupola beds into the crown.
function wing() {
  const cover = casting(),
    copper = casting();
  const half = 14.85;
  const arch = (v: number) => 3.61 * (1 - Math.abs(v * 2 - 1) ** 2.7);
  const eave = (v: number) => (v * 2 - 1) * half;
  for (let lane = 0; lane < 2; lane++) {
    const side = lane === 0 ? 1 : -1;
    for (let i = 0; i < 10; i++) {
      const out = lane + (side * i) / 20;
      const inside = out + side / 20;
      cover.grid(48, 4, (u, v, j) => {
        const x = (0.5 - u) * 31.2;
        const t = side === 1 ? v : 1 - v;
        const lip = side === 1 ? j : 4 - j;
        const k = out + (inside - out) * ([0, 0.008, 0.054, 0.19, 1][lip] ?? 0);
        const ruffle = (1 - Math.cos(48 * PI * u)) * 0.036 * (1 - t);
        const h = arch(k) + ([0, 0.105, 0.16, 0.123, 0][lip] ?? 0);
        return [x, h, eave(k) - side * ruffle, WHITE, 1, x / 31.2, k * 1.65];
      });
    }
  }
  // Standing seams and their dark contact lines cross the laps.
  for (let i = -4; i <= 4; i++) {
    copper.grid(6, 40, (u, v) => {
      const off = (u - 0.5) * 2;
      const top = Math.sqrt(Math.max(0, 1 - off * off));
      return [
        i * 3.86 - 0.165 * off,
        arch(v) + 0.085 + top * 0.225,
        eave(v),
        Math.abs(off) > 0.7 ? SHADE : BRASS,
        0.57 + top * 0.82,
        u,
        v * 4,
      ];
    });
  }
  for (const sign of [-1, 1]) {
    copper.grid(40, 1, (u, v) => {
      const k = sign === 1 ? 1 - u : u;
      return [
        sign * 15.55,
        (arch(k) + 0.08) * v - 0.78 * (1 - v),
        eave(k),
        JADE,
        0.54 + v * 0.49,
        k * 3,
        v,
      ];
    });
  }
  // Vent blades are pitched outwards, with a returned lip. Each blade
  // ends under the bowed surround where it meets the roof slope.
  const vent = casting();
  const head = Array.from({ length: 61 }, (_, i) => new Vector2(eave(i / 60), arch(i / 60) - 0.07));
  // A deep continuous capping encloses the end of each pitched blade.
  const fascia: Section[] = [
    [-0.46, 0.02, SHADE],
    [-0.45, 0.47, SHADE],
    [-0.39, 0.59, GOLD],
    [-0.27, 0.65, BRASS],
    [-0.22, 0.58, JADE],
    [-0.07, 0.59, COPPER],
    [0.02, 0.64, GOLD],
    [0.12, 0.49, BRASS],
    [0.16, -0.27, BRASS],
  ];
  vent.grid(60, fascia.length - 1, (u, _v, j) => {
    const [rise, depth, c] = fascia[j] as Section;
    const k = head[Math.round(u * 60)] as Vector2;
    return [k.x, k.y + rise, depth, c, 1, k.x / 6, (k.y + rise + depth) / 6];
  });
  for (let i = 0; i < 6; i++) {
    const bottom = 0.29 + i * 0.47;

    const section: Section[] = [
      [-0.06, 0.03, SHADE],
      [0, 0.48, COPPER],
      [0.085, 0.52, BRASS],
      [0.17, 0.46, 0x457775],
      [0.43, 0.025, 0x173236],
    ];
    vent.grid(10, 4, (u, _v, j) => {
      const [h, d, c] = section[j] as Section;
      const run = half * (1 - (bottom + h + 0.29) / 3.61) ** (1 / 2.7);
      const x = (2 * u - 1) * run;
      return [x, bottom + h, d, c, 1, x / 7, h];
    });
  }
  for (const side of [-1, 1]) {
    for (const x of [2.4, 6.1, 9.7, 12.4]) {
      const h = arch(0.5 + x / (half * 2)) - 0.31;
      vent.bead([new Vector2(side * x, 0.02), new Vector2(side * x, h)], 0.478, 0.132, BRASS);
    }
    for (let i = 0; i < 3; i++) {
      const pts = Array.from({ length: 16 }, (_, k) => {
        const t = k / 15;
        return new Vector2(
          side * (1.1 + t * (3 + i * 1.15)),
          0.86 + i * 0.39 + t * (1.17 - i * 0.12) + 0.29 * Math.sin(t * PI * 1.6),
        );
      });
      vent.bead(pts, 0.64, 0.16, GOLD, true);
    }
  }
  return { wingCopper: cover.finish(), wingFold: copper.finish(), wingVent: vent.finish() };
}

// The crown is a glazed barrel vault. Glass stops at the spring line. Two
// different meshes close the ends, so shingles never turn onto a vertical face.
function vault() {
  const bars = casting(),
    pane = casting(),
    face = casting();
  const R = 10.72,
    half = 15.15;
  const point = (
    a: number,
    r: number,
    z: number,
    colour: number,
    light = 1,
  ): [number, number, number, number, number, number, number] => [
    r * Math.cos(a),
    r * Math.sin(a),
    z,
    colour,
    light,
    a * 1.57,
    (z - r) / 6,
  ];
  for (let bay = 0; bay < 8; bay++) {
    const from = (bay / 4 - 1) * half;
    for (let segment = 0; segment < 14; segment++) {
      pane.grid(4, 3, (u, v) => {
        const a = (PI * (segment + u)) / 14;
        // A slight camber catches a separate highlight on each sheet.
        const bulge = Math.sin(u * PI) * Math.sin(v * PI);
        return [
          (R + 0.094 * bulge) * Math.cos(a),
          (R + 0.094 * bulge) * Math.sin(a),
          from + (half * v) / 4,
          WHITE,
          1,
          u,
          v,
        ];
      });
    }
  }
  for (let i = -4; i <= 4; i++) {
    const z = (i * half) / 4;
    const hoop: Section[] = [
      [-0.08, -0.27, SHADE],
      [0.12, -0.255, COPPER],
      [0.2, -0.195, BRASS],
      [0.23, -0.156, GOLD],
      [0.18, -0.105, SHADE],
      [0.25, 0, JADE],
      [0.18, 0.105, SHADE],
      [0.23, 0.156, GOLD],
      [0.2, 0.195, BRASS],
      [0.12, 0.255, COPPER],
      [-0.08, 0.27, SHADE],
    ];
    bars.grid(56, hoop.length - 1, (u, _v, j) => {
      const [radius, d, c] = hoop[j] as Section;
      return point(u * PI, R + radius, z + d, c);
    });
  }
  for (let i = 0; i <= 14; i++) {
    bars.grid(6, 8, (u, v) => {
      const t = PI * u;
      return point(
        (i * PI) / 14 - 0.012 * Math.cos(t),
        R - 0.012 + Math.sin(t) * 0.178,
        half * (2 * v - 1),
        i % 2 ? COPPER : BRASS,
      );
    });
  }
  const bead: Section[] = [
    [10.68, -0.45, SHADE],
    [10.97, -0.31, COPPER],
    [11.03, 0.09, GOLD],
    [10.94, 0.33, BRASS],
    [10.68, 0.42, BRASS],
    [10.56, 0.38, SHADE],
    [10.45, 0.46, GOLD],
    [10.34, 0.37, JADE],
    [9.67, 0.35, JADE],
    [9.55, 0.52, BRASS],
    [9.36, 0.58, GOLD],
    [9.18, 0.34, COPPER],
    [9, 0.38, SHADE],
    [8.95, 0.06, SHADE],
  ];
  face.grid(72, bead.length - 1, (u, _v, j) => {
    const [r, d, c] = bead[j] as Section;
    return point(u * PI, r, d, c);
  });
  for (let i = 0; i < 16; i++) {
    const points = Array.from({ length: 13 }, (_, k) => {
      const a = (PI * (i + k / 12)) / 16,
        r = 9.68 + 0.56 * Math.sin((PI * k) / 12);
      return new Vector2(r * Math.cos(a), r * Math.sin(a));
    });
    face.bead(points, 0.37, 0.094, BRASS);
  }
  return {
    shedGlazing: pane.finish(),
    shedBars: bars.finish(),
    shedBow: face.finish(),
    shedFan: new CircleGeometry(9.15, 64, 0, PI),
  };
}

// Enamelled clock in a spun bronze case. Teeth, chapter ring and gold
// lozenges are raised parts, visible even viewed along the wall.
function regulator() {
  const mesh = casting();
  const section: Section[] = [
    [4.23, -0.66, SHADE],
    [4.35, -0.38, BRASS],
    [4.39, -0.17, GOLD],
    [4.22, -0.08, JADE],
    [4.22, 0.24, JADE],
    [4.34, 0.35, GOLD],
    [4.27, 0.5, BRASS],
    [4.1, 0.52, SHADE],
    [4.03, 0.58, COPPER],
    [3.86, 0.62, GOLD],
    [3.78, 0.52, SHADE],
    [3.74, 0.35, 0xf6d8a1],
    [3.02, 0.37, 0xffe6bc],
    [2.98, 0.39, BRASS],
    [2.86, 0.39, BRASS],
    [2.81, 0.35, 0xffd692],
    [1.32, 0.4, 0xffedc7],
    [1.26, 0.42, COPPER],
    [1.18, 0.47, GOLD],
    [1.08, 0.4, JADE],
    [0, 0.41, JADE],
  ];
  mesh.grid(96, section.length - 1, (u, _v, j) => {
    const [r, z, c] = section[j] as Section;
    const x = r * Math.sin(-u * 2 * PI),
      y = r * Math.cos(u * 2 * PI);
    return [x, y, z, c, 1, (x + z) / 4.3, (y - z) / 4.3];
  });
  for (let i = 0; i < 60; i++) {
    const a = (PI * i) / 30;
    const at = (d: number) => new Vector2(d * Math.sin(a), d * Math.cos(a));
    mesh.bead(
      [at(i % 5 ? 3.47 : i % 15 ? 3.11 : 2.86), at(3.66)],
      0.384,
      i % 5 ? 0.035 : i % 15 ? 0.117 : 0.18,
      0x362333,
    );
  }
  for (let i = 0; i < 12; i++) {
    const line = Array.from({ length: 14 }, (_, k) => {
      const a = (PI * (i + k / 13)) / 6,
        r = 1.19 - 0.42 * Math.sin((PI * k) / 13);
      return new Vector2(Math.cos(a) * r, Math.sin(a) * r);
    });
    mesh.bead(line, 0.448, 0.05, GOLD);
  }
  for (const [a, d] of [
    [-1.09, 2.38],
    [0.81, 3.21],
  ] as const) {
    const hand = (t: number) => new Vector2(Math.sin(a) * t, Math.cos(a) * t);
    mesh.bead([hand(-0.74), hand(0), hand(d * 0.6), hand(d)], 0.621, 0.177, 0x2f2530, true);
    mesh.bead([hand(0), hand(d * 0.83)], 0.774, 0.04, GOLD, true);
  }
  return mesh.finish();
}

export function hallMoulds() {
  return {
    ...wing(),
    ...vault(),
    regulator: regulator(),
    hallWall: plinth([
      [-20, 0.15, WHITE],
      [-16, 0, WHITE],
      [-3, 0, WHITE],
      [0.06, 0.05, WHITE],
    ]),
    hallGutter: plinth([
      [-1.76, -0.16, SHADE],
      [-1.42, 0.22, BRASS],
      [-1.32, 0.96, SHADE],
      [-1.2, 1.08, COPPER],
      [-1.08, 1.17, GOLD],
      [-1, 1.14, SHADE],
      [-0.95, 1.05, JADE],
      [-0.46, 1.18, 0x224148],
      [-0.41, 1.33, COPPER],
      [-0.3, 1.55, GOLD],
      [-0.08, 1.61, BRASS],
      [0.15, 1.48, COPPER],
      [0.18, 1.31, JADE],
      [0.46, 1.42, BRASS],
      [0.47, -0.4, SHADE],
    ]),
    cupolaDrum: turned(
      [
        [-2.15, 0.81, SHADE],
        [-1.21, 0.96, BRASS],
        [-0.94, 0.87, JADE],
        [-0.44, 0.85, JADE],
        [-0.39, 0.88, GOLD],
        [-0.29, 0.91, COPPER],
        [-0.17, 0.95, SHADE],
        [0.03, 1, BRASS],
        [0.15, 0.95, GOLD],
        [0.16, 0.84, SHADE],
      ],
      32,
    ),
  };
}
