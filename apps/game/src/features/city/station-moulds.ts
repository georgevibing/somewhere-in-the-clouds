import { BufferGeometry, Color, Float32BufferAttribute, Vector2 } from 'three/webgpu';

// These foundry patterns are measured at the freight arcade in metres. Each
// casting is one indexed mesh, including its painted recesses and worn arrises.
const GOLD = 0xffc270,
  BRASS = 0xc07b40,
  ENAMEL = 0x276568,
  SHADE = 0x281e27;
const TURN = Math.PI * 2;
type Vertex = [
  x: number,
  y: number,
  z: number,
  pigment: number,
  exposure?: number,
  s?: number,
  t?: number,
];

export function casting() {
  const pos: number[] = [],
    uv: number[] = [],
    color: number[] = [],
    indices: number[] = [];
  const tint = new Color();
  function grid(n: number, m: number, point: (u: number, v: number, j: number) => Vertex) {
    const start = pos.length / 3;
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++) {
        const u = i / n,
          v = j / m;
        const [x, y, z, paint, light = 1, s = u, t = v] = point(u, v, j);
        pos.push(x, y, z);
        tint.setHex(paint).multiplyScalar(light);
        color.push(tint.r, tint.g, tint.b);
        uv.push(s, t);
        if (!i || !j) continue;
        const a = start + (n + 1) * (j - 1) + i - 1;
        indices.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1);
      }
  }
  // Roll a half-round bead along a drawing, lifting the middle to pick up
  // a slender highlight. Ends bury in the next casting or taper to a point.
  function bead(points: Vector2[], depth: number, radius: number, paint: number, taper = false) {
    const steps = points.length - 1;
    grid(steps, 4, (u, v) => {
      const i = Math.round(steps * u);
      const p = points[i] as Vector2;
      const tangent = new Vector2().subVectors(points[i + 1] ?? p, points[i - 1] ?? p).normalize();
      const r = radius * (taper ? 1 - 0.93 * u * u : 1);
      const w = -Math.cos(v * Math.PI) * r;
      const d = Math.sin(v * Math.PI);
      return [p.x - w * tangent.y, p.y + w * tangent.x, depth + r * d, paint, 0.27 + d * 1.12];
    });
  }
  function finish() {
    const mesh = new BufferGeometry();
    mesh.setAttribute('position', new Float32BufferAttribute(pos, 3));
    mesh.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    mesh.setAttribute('color', new Float32BufferAttribute(color, 3));
    mesh.setIndex(indices);
    mesh.computeVertexNormals();
    return mesh;
  }
  return { grid, bead, finish };
}

type Course = [rise: number, radius: number, paint: number, flute?: number];

// The undercuts of the flared bases and the crowns are part of the column,
// so the burnished beads sit exactly on the enamel without intersecting it.
export function turned(profile: Course[], steps: number, lobes = 0) {
  const mesh = casting();
  mesh.grid(steps, profile.length - 1, (u, _v, j) => {
    const [y, r, c, depth = 0] = profile[j] as Course;
    const a = TURN * (u - 0.5);
    const groove = 0.5 - 0.5 * Math.cos(a * lobes);
    const w = r - depth * groove;
    return [w * Math.sin(a), y, w * Math.cos(a), c, 1 - groove * depth * 3];
  });
  return mesh.finish();
}
function column() {
  return turned(
    [
      [-24.8, 0, SHADE],
      [-24.8, 1.26, SHADE],
      [-24.54, 1.32, BRASS],
      [-16.1, 1.1, 0x38414a],
      [-15.72, 1.24, BRASS],
      [-15.49, 1.24, GOLD],
      [-15.36, 1.1, SHADE],
      [-14.56, 0.92, SHADE],
      [-14.42, 1.13, BRASS],
      [-14.21, 1.14, GOLD],
      [-14.04, 0.91, BRASS],
      [-13.35, 0.86, 0x51404a, 0.13],
      [-8.75, 0.77, 0x58434a, 0.12],
      [-7.64, 0.8, 0x413139],
      [-7.55, 0.92, BRASS],
      [-7.28, 1.06, 0xdf964a],
      [-7.14, 1.06, GOLD],
      [-7.01, 0.88, SHADE],
      [-6.74, 0.83, ENAMEL],
      [-4.7, 0.81, 0x398082, 0.09],
      [-4, 0.78, SHADE],
      [-3.89, 0.97, BRASS],
      [-3.71, 1, GOLD],
      [-3.6, 0.81, SHADE],
      [-3.34, 0.84, BRASS],
      [-2.81, 1.09, 0xb77741, 0.13],
      [-2.64, 1.31, GOLD],
      [-2.37, 1.4, BRASS],
      [-2.09, 1.17, 0x336062],
      [-0.63, 1.1, ENAMEL],
      [-0.51, 1.28, BRASS],
      [-0.29, 1.36, GOLD],
      [-0.08, 1.3, BRASS],
      [0, 0, SHADE],
    ],
    20,
    5,
  );
}

// The post is anchored at the bottom of the balustrade. The rails cross the
// two turned shoulders, leaving the finial and its brass neck above the rail.
function baluster() {
  return turned(
    [
      [-0.12, 0, SHADE],
      [-0.12, 0.23, SHADE],
      [0.06, 0.24, BRASS],
      [0.23, 0.19, GOLD],
      [0.26, 0.13, SHADE],
      [0.59, 0.09, ENAMEL],
      [0.71, 0.17, BRASS],
      [0.85, 0.16, GOLD],
      [0.94, 0.1, SHADE],
      [1.23, 0.075, ENAMEL],
      [1.54, 0.14, BRASS],
      [1.69, 0.17, GOLD],
      [1.78, 0, SHADE],
    ],
    8,
  );
}

function lantern() {
  return turned(
    [
      [-0.09, 0, SHADE],
      [-0.09, 0.68, SHADE],
      [0.11, 0.73, BRASS],
      [0.25, 0.67, GOLD],
      [0.32, 0.51, SHADE],
      [0.73, 0.36, BRASS],
      [1.46, 0.25, ENAMEL],
      [1.72, 0.32, GOLD],
      [1.87, 0.26, SHADE],
      [2.23, 0.32, BRASS],
      [2.5, 0.56, ENAMEL],
      [2.61, 0.78, BRASS],
      [2.78, 0.78, GOLD],
      [2.86, 0.36, SHADE],
      [4.23, 0.26, SHADE],
      [4.36, 1.05, SHADE],
      [4.55, 1.1, GOLD],
      [4.65, 0.93, BRASS],
      [4.77, 0.84, ENAMEL],
      [5.16, 0.44, 0x408285],
      [5.43, 0.2, BRASS],
      [5.5, 0.24, GOLD],
      [5.82, 0, GOLD],
    ],
    12,
  );
}

function cornice() {
  const mesh = casting();
  // Section from soffit to top of parapet, with a projecting bullnose.
  const profile: Course[] = [
    [-1.25, -0.98, SHADE],
    [-1.24, 0.32, SHADE],
    [-1.11, 0.49, BRASS],
    [-0.98, 0.47, GOLD],
    [-0.87, 0.21, BRASS],
    [-0.75, 0.11, SHADE],
    [-0.53, 0.19, ENAMEL],
    [0.37, 0.19, 0x214348],
    [0.52, 0.25, SHADE],
    [0.57, 0.47, GOLD],
    [0.69, 0.56, BRASS],
    [0.79, 0.57, BRASS],
    [0.96, 0.51, 0xefaf6d],
    [1.11, 0.32, GOLD],
    [1.15, -1.15, BRASS],
  ];
  mesh.grid(10, profile.length - 1, (u, _v, j) => {
    const [h, d, c] = profile[j] as Course;
    const rise = Math.sin(Math.PI * u) ** 2;
    return [(u - 0.5) * 9.4, h + 0.29 * rise * Math.max(0, 0.6 - h), d + 0.06 * rise, c];
  });
  for (const sign of [-1, 1]) {
    const points = Array.from({ length: 17 }, (_, i) => {
      const t = i / 16,
        a = TURN * (0.444 + t);
      const r = 1 - 0.94 * t;
      return new Vector2(sign * (1.87 + 2.09 * Math.cos(a) * r), 0.038 + 0.49 * Math.sin(a) * r);
    });
    mesh.bead([new Vector2(0, 0.39), ...points], 0.23, 0.12, GOLD, true);
  }
  return mesh.finish();
}

// Woven-through gold borders follow the same folds as the red wool. A pair
// of weighted points and the slightly puckered heading hold the cloth taut.
function banner() {
  const mesh = casting();
  const columns = [
    -1, -0.96, -0.925, -0.895, -0.84, -0.816, -0.8, -0.7, -0.54, -0.35, -0.16, 0, 0.16, 0.35, 0.54,
    0.7, 0.8, 0.816, 0.84, 0.895, 0.925, 0.96, 1,
  ];
  mesh.grid(columns.length - 1, 18, (u, v) => {
    const x = columns[Math.round((columns.length - 1) * u)] ?? 0;
    const a = Math.abs(x);
    const fall = 1 - v;
    const tail = Math.sin(a * 1.65) ** 2;
    const pleat = Math.cos(x * 13.8 - 0.52 * fall);
    const wave = 0.16 * Math.sin(x * 5.2 + fall * 2.7) + 0.097 * pleat;
    const seam = (a > 0.89 && a < 0.961) || a === 0.816 || v === 0;
    return [
      2.26 * x - 0.42 * fall ** 3,
      -fall * (7.58 + 1.53 * tail * fall ** 5) - Math.sin(fall * Math.PI) * 0.14,
      wave * (1.4 - v) + 0.61 * fall ** 3 + 0.12 * Math.sin(TURN * fall),
      seam ? 0xf9aa54 : a > 0.84 || v < 0.1 ? 0x731b20 : 0xaa262b,
      (0.8 + 0.37 * pleat) * (0.84 + 0.16 * fall),
    ];
  });
  return mesh.finish();
}

// The wind rose pins the folds at the centre of the pennant.
function badge() {
  const mesh = casting();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TURN;
    const points = Array.from({ length: 10 }, (_, j) => {
      const r = 0.2 + 0.14 * j;
      const theta = a + Math.sin((j / 9) * Math.PI) * 0.37;
      return new Vector2(r * Math.sin(theta), r * Math.cos(theta));
    });
    mesh.bead(points, 0.08, 0.116, 0xffcb76, true);
  }
  const rings: Course[] = [
    [0, 1.3, BRASS],
    [0.06, 1.39, GOLD],
    [0.11, 1.31, 0xffbd63],
    [0.07, 1.21, BRASS],
  ];
  mesh.grid(64, rings.length - 1, (u, _v, j) => {
    const [z, r, c] = rings[j] as Course;
    const a = u * TURN;
    const radius = r + 0.12 * Math.cos(8 * a);
    return [radius * Math.cos(a), radius * Math.sin(a), z, c];
  });
  return mesh.finish();
}

// A panel has a gently arched head and a sunk field. Its outer rim is dark
// and the chased edge rolls back to catch a fine line of light.
function doorPanel() {
  const mesh = casting();
  const profile: Course[] = [
    [-0.08, 1, SHADE],
    [0.08, 1, SHADE],
    [0.15, 0.97, BRASS],
    [0.18, 0.945, GOLD],
    [0.09, 0.89, 0x854031],
    [0.045, 0.85, SHADE],
    [0.085, 0.817, BRASS],
    [0.07, 0.79, 0x4c2421],
  ];
  mesh.grid(32, profile.length - 1, (u, _v, j) => {
    const [z, r, c] = profile[j] as Course;
    const a = u * TURN;
    const x = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.48;
    const y = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.49;
    const arch = 0.32 * x * x * Math.max(0, y);
    return [x * r, (y - arch) * r, z, c];
  });
  for (const sign of [-1, 1]) {
    const points = Array.from({ length: 23 }, (_, i) => {
      const t = i / 22,
        a = TURN * (0.39 + t * 1.04),
        r = 1 - 0.93 * t;
      return new Vector2(sign * (0.33 + 0.45 * Math.cos(a) * r), 0.34 + 0.31 * Math.sin(a) * r);
    });
    mesh.bead([new Vector2(0, 0.78), ...points], 0.017, 0.041, BRASS, true);
  }
  return mesh.finish();
}

// A barrel-vaulted awning with both faces, scalloped valance and folded
// copper seams. Its rear edge keys into the entrance wall above the doors.
function canopy() {
  const mesh = casting();
  const point = (u: number, v: number): Vector2 => {
    const ribs = Math.cos(TURN * 8 * u);
    const drape = Math.sin(Math.PI * u);
    return new Vector2(
      1.63 * drape - 1.42 * v + v * v * 0.68 + 0.073 * ribs,
      6.17 * v + 0.39 * drape,
    );
  };
  for (const sign of [-1, 1]) {
    mesh.grid(48, 6, (s, t) => {
      const u = sign > 0 ? 1 - s : s;
      const p = point(u, t);
      return [
        19 * (u - 0.5),
        p.x + sign * 0.14,
        p.y,
        sign > 0 ? 0x327375 : 0x462e2a,
        0.81 + 0.19 * Math.sin(u * TURN * 8),
      ];
    });
  }
  for (const sign of [-1, 1]) {
    mesh.grid(6, 1, (s, t) => {
      const p = point(0, sign > 0 ? 1 - s : s);
      return [9.5 * sign, p.x + 0.28 * t - 0.14, p.y, BRASS];
    });
  }
  mesh.grid(48, 5, (u, v) => {
    const p = point(u, 1);
    const drop = 0.57 * Math.sin(8 * Math.PI * u) ** 2;
    return [
      19 * (u - 0.5),
      p.x + 0.14 - (1 - v) * (0.76 + drop),
      p.y + 0.16 * Math.sin(Math.PI * v),
      v === 0 || v > 0.7 ? GOLD : ENAMEL,
    ];
  });
  for (let i = 0; i <= 8; i++) {
    mesh.grid(6, 4, (s, v) => {
      const p = point(i / 8, 1 - s);
      return [
        19 * (i / 8 - 0.5) + 0.094 * Math.cos(v * Math.PI),
        p.x + 0.11 + 0.12 * Math.sin(v * Math.PI),
        p.y,
        GOLD,
      ];
    });
  }
  return mesh.finish();
}

// The two bearings carry the wheel on fluted iron shafts. Keep the profile
// at the actual floor heights so the collars meet the cornice and sole plate.
function gearPier() {
  const lacquer = 0x9d3c32;
  return turned(
    [
      [-126, 0, SHADE],
      [-126, 6, SHADE],
      [-125, 6.37, BRASS],
      [-119, 5.86, 0x533f40],
      [-115.4, 5.4, SHADE],
      [-113.8, 6.04, BRASS],
      [-113.1, 6.12, GOLD],
      [-112.5, 5.62, BRASS],
      [-111.8, 5.53, ENAMEL],
      [-110.1, 5.48, ENAMEL],
      [-109.8, 5.81, GOLD],
      [-109.4, 5.84, BRASS],
      [-108.1, 4.93, SHADE],
      [-106.3, 4.65, lacquer, 0.21],
      [-67.8, 4.3, lacquer, 0.26],
      [-65, 4.73, SHADE],
      [-63.6, 5.95, BRASS],
      [-63, 6.12, GOLD],
      [-62.6, 5.85, BRASS],
      [-62.2, 5.63, SHADE],
      [-59.5, 5.64, ENAMEL],
      [-59.1, 6.11, BRASS],
      [-58.6, 6.23, GOLD],
      [-57.8, 5.38, BRASS],
      [-56.7, 4.77, SHADE],
      [-54, 4.49, 0x31494d, 0.28],
      [-30, 4.49, 0x39646a, 0.26],
      [-26.9, 4.7, SHADE],
      [-26.2, 5.12, GOLD],
      [-25.6, 5.08, BRASS],
      [-24.9, 4.78, SHADE],
      [-23, 5.41, 0x8c5038, 0.2],
      [-21.8, 6.25, GOLD],
      [-21, 6.39, BRASS],
      [-20.3, 6.14, SHADE],
      [-17.2, 5.9, ENAMEL],
      [-16.7, 6.54, BRASS],
      [-16.13, 6.67, GOLD],
      [-15.5, 6.33, BRASS],
      [-15.3, 5.72, SHADE],
      [-14.9, 5.69, BRASS],
      [-14.5, 4.91, ENAMEL],
      [-13.6, 3.36, 0x358186, 0.21],
      [-12.2, 2.25, ENAMEL, 0.19],
      [-10, 1.15, BRASS],
      [-9.69, 1.42, GOLD],
      [-9.28, 1.31, BRASS],
      [-9, 0.65, SHADE],
      [-7.87, 1.01, BRASS],
      [-7, 0.79, GOLD],
      [-5.66, 0, BRASS],
    ],
    24,
    6,
  );
}

// Draw a rolled copper pediment over the wheel. The lower courses run level
// along the transoms, the upper courses rise around the sunburst medallion.
function gearCrest() {
  const mesh = casting();
  const profile: Course[] = [
    [-3, -9, SHADE],
    [-3, -2, SHADE],
    [-2.7, -1.32, BRASS],
    [-2.47, -1.19, GOLD],
    [-2.15, -1.38, BRASS],
    [-1.76, -1.9, SHADE],
    [-0.74, -1.23, 0x813e2f],
    [-0.43, -0.71, BRASS],
    [-0.24, -0.73, GOLD],
    [0, -1.09, SHADE],
    [1.71, -1.09, ENAMEL],
    [1.98, 0.16, BRASS],
    [2.28, 0.28, GOLD],
    [2.49, 0.13, BRASS],
    [2.66, -0.42, SHADE],
    [2.95, 0.43, BRASS],
    [3.33, 0.69, GOLD],
    [3.67, 0.59, BRASS],
    [3.88, 0.05, ENAMEL],
    [2.27, -10, 0x245057],
    [-3, -9, SHADE],
  ];
  mesh.grid(64, profile.length - 1, (u, _v, j) => {
    const [rise, z, pigment] = profile[j] as Course;
    const x = 106 * (u - 0.5);
    const arch = 5.76 * Math.exp((-x * x) / 147);
    const lift = j >= 19 ? 0 : Math.min(1, Math.max(0, rise / 1.8)) * arch;
    return [x, rise + lift, z, pigment];
  });
  for (const sign of [-1, 1]) {
    const sweep = Array.from({ length: 34 }, (_, i) => {
      const t = i / 33;
      const a = TURN * (0.36 - t * 1.06);
      return new Vector2(
        sign * (8.4 + (1 - t) * 6.2 * Math.cos(a)),
        2.17 + (1 - t) * 1.92 * Math.sin(a),
      );
    });
    mesh.bead([new Vector2(0, 5.65), ...sweep], -1.08, 0.47, GOLD, true);
  }
  return mesh.finish();
}

export function stationMoulds() {
  return {
    gearPier: gearPier(),
    gearCrest: gearCrest(),
    stationColumn: column(),
    stationCornice: cornice(),
    baluster: baluster(),
    lanternPost: lantern(),
    pennant: banner(),
    wingedSun: badge(),
    doorPanel: doorPanel(),
    canopy: canopy(),
  };
}
