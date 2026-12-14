import { Vector2 } from 'three/webgpu';
import { casting, turned } from './station-moulds';

const IRON = 0x34282b,
  COPPER = 0x975536,
  GOLD = 0xedab60,
  STONE = 0x815e52,
  PATINA = 0x28575b,
  INK = 0x20232b;
const PI = Math.PI,
  ROTATION = 2 * PI;
type Course = [rise: number, depth: number, colour: number];
export const VOUSSOIRS = 17;

export function crossing(span: number) {
  const depth = Math.max(10, span * 0.19);
  return { depth, width: span + depth * 0.6, r: span * 0.41 };
}

// Work in metres around the spring. Each spandrel has a single continuous
// curved boundary, so no course or vertical joint overshoots the intrados.
function ashlar(span: number) {
  const { width, depth, r } = crossing(span);
  const mesh = casting();
  const top = r + depth * 0.47;
  for (const sign of [-1, 1]) {
    mesh.grid(42, 1, (u, v) => {
      const i = Math.round(42 * u);
      const a = (PI * (41 - i)) / 40;
      const x = sign * (i === 0 ? -width / 2 : i === 42 ? width / 2 : r * Math.cos(a));
      const y = i === 0 || i === 42 ? 0 : r * Math.sin(a);
      return [x, y + (top - y) * v, sign * depth * 0.474, STONE];
    });
    mesh.grid(1, 1, (u, v) => [
      (sign * width) / 2,
      v * top,
      sign * depth * (0.5 - u) * 0.948,
      STONE,
    ]);
  }
  const geo = mesh.finish(),
    uv = geo.getAttribute('uv'),
    p = geo.getAttribute('position');
  for (let i = 0; i < uv.count; i++) {
    const u = i % 90 >= 86 ? p.getZ(i) : p.getX(i);
    uv.setXY(i, u / 69, p.getY(i) / 26);
  }
  return geo;
}

// The archivolt turns back onto the soffit. One sweep covers both faces
// and the inset panels between the four longitudinal ribs. Dimensions in
// the arch plane use the arch radius; the z dimension uses the road width.
function archivolt() {
  const mesh = casting();
  const half: Course[] = [
    [1.046, 0.453, INK],
    [1.046, 0.494, IRON],
    [1.057, 0.501, COPPER],
    [1.069, 0.497, GOLD],
    [1.075, 0.486, COPPER],
    [1.081, 0.49, IRON],
    [1.086, 0.513, COPPER],
    [1.082, 0.529, GOLD],
    [1.071, 0.534, COPPER],
    [1.059, 0.532, IRON],
    [1.054, 0.519, IRON],
    [0.946, 0.519, INK],
    [0.944, 0.547, COPPER],
    [0.939, 0.558, GOLD],
    [0.93, 0.559, COPPER],
    [0.919, 0.543, IRON],
    [0.916, 0.517, GOLD],
    [0.921, 0.496, COPPER],
    [0.936, 0.47, INK],
    [0.947, 0.424, STONE],
    [0.951, 0.361, 0x684338],
    [0.936, 0.337, IRON],
    [0.929, 0.333, COPPER],
    [0.929, 0.304, GOLD],
    [0.938, 0.289, IRON],
    [0.956, 0.282, INK],
    [0.957, 0.091, 0x644338],
    [0.941, 0.077, IRON],
    [0.932, 0.071, COPPER],
    [0.927, 0.052, GOLD],
    [0.93, 0.029, IRON],
    [0.942, 0.019, PATINA],
  ];
  const section: Course[] = [
    ...half,
    ...half
      .slice()
      .reverse()
      .map(([r, z, c]): Course => [r, -z, c]),
  ];
  mesh.grid(3 * VOUSSOIRS, section.length - 1, (u, _v, j) => {
    const a = PI * u;
    const [r, z, c] = section[j] as Course;
    return [r * Math.cos(a), r * Math.sin(a), z, c];
  });
  // Angled lacquered straps return from the hood to the opposite face.
  for (let i = 1; i < VOUSSOIRS; i++) {
    const nearKey = Math.min(i, VOUSSOIRS - i) % 4 === 0;
    mesh.grid(4, 4, (u, v) => {
      const width = nearKey ? 0.015 : 0.0065;
      const a = (PI * i) / VOUSSOIRS + width * (u * 2 - 1);
      const z = 0.502 * (1 - 2 * v);
      const r = 0.941 - 0.017 * Math.sin(u * PI) - (nearKey ? 0.013 : 0);
      return [
        r * Math.cos(a),
        r * Math.sin(a),
        z,
        nearKey ? (u === 0.5 ? GOLD : COPPER) : IRON,
        0.52 + 0.54 * Math.sin(u * PI),
      ];
    });
  }
  return mesh.finish();
}

// Each voussoir is a tapered relief casting. A bevel on the radial joint
// continues round the face into a sunken field with a raised gilt arris.
function stone() {
  const mesh = casting();
  const profile: Course[] = [
    [1, 0.494, INK],
    [1, 0.534, IRON],
    [0.94, 0.552, 0xad8060],
    [0.87, 0.554, 0xbb8665],
    [0.77, 0.541, IRON],
    [0.69, 0.55, COPPER],
    [0.63, 0.552, GOLD],
    [0.49, 0.539, 0x694841],
    [0, 0.537, STONE],
  ];
  for (const side of [-1, 1]) {
    mesh.grid(12, profile.length - 1, (u, _v, j) => {
      const [scale, z, c] = profile[j] as Course;
      const a = ROTATION * u;
      const s = Math.cos(a),
        t = Math.sin(a);
      const angle =
        -(PI / VOUSSOIRS - 0.003) * side * 0.5 * scale * Math.sign(s) * Math.abs(s) ** 0.265;
      const r = 1 + 0.056 * scale * Math.sign(t) * Math.abs(t) ** 0.265;
      return [-r * Math.sin(angle), r * Math.cos(angle), side * z, c];
    });
  }
  return mesh.finish();
}

// The ashlar road has a different course count than the walls. Only the
// two proportions in the scene need a pattern; the path remains exactly
// as wide as the collision slab.
function paving(span: number) {
  const { depth, width } = crossing(span);
  const mesh = casting();
  const top = 1.28;
  mesh.grid(1, 1, (u, v) => [width * (u - 0.5), top, depth * (0.5 - v), STONE]);
  for (const sign of [-1, 1]) {
    mesh.grid(1, 1, (u, v) => [
      sign * width * (u - 0.5),
      -0.73 + v * (0.73 + top),
      sign * depth * 0.5,
      STONE,
    ]);
    mesh.grid(1, 1, (u, v) => [
      (sign * width) / 2,
      -0.73 + v * (0.73 + top),
      sign * depth * (0.5 - u),
      STONE,
    ]);
  }
  const geo = mesh.finish(),
    uv = geo.getAttribute('uv'),
    p = geo.getAttribute('position');
  for (let i = 0; i < uv.count; i++)
    uv.setXY(
      i,
      (i >= 8 && i % 8 < 4 ? p.getZ(i) : p.getX(i)) / 45,
      (i < 4 ? p.getZ(i) : p.getY(i)) / 18.6,
    );
  return geo;
}

// The square shoe is carried by a swept console which thickens toward the bank.
// The first two numbers of each course give its height and half width.
function consoleFoot() {
  const mesh = casting();
  const courses: Course[] = [
    [-0.527, 0, INK],
    [-0.527, 0.22, INK],
    [-0.506, 0.263, COPPER],
    [-0.481, 0.27, GOLD],
    [-0.469, 0.254, IRON],
    [-0.447, 0.266, COPPER],
    [-0.42, 0.265, INK],
    [-0.36, 0.288, 0x563832],
    [-0.292, 0.322, STONE],
    [-0.251, 0.366, COPPER],
    [-0.227, 0.389, GOLD],
    [-0.207, 0.38, IRON],
    [-0.184, 0.386, INK],
    [-0.123, 0.452, PATINA],
    [-0.095, 0.491, 0x398582],
    [-0.063, 0.54, IRON],
    [-0.041, 0.561, COPPER],
    [-0.01, 0.564, GOLD],
    [0.02, 0.547, IRON],
    [0.06, 0.52, IRON],
  ];
  mesh.grid(32, courses.length - 1, (u, _v, j) => {
    const [rise, r, c] = courses[j] as Course;
    const a = ROTATION * u;
    const flat = (x: number) => Math.sign(x) * Math.abs(x) ** 0.53;
    const flute = 0.5 + 0.5 * Math.cos(a * 16);
    const relief = j >= 6 && j <= 9 ? 1 - 0.074 * flute : 1;
    return [
      flat(Math.sin(a)) * r * relief + Math.min(0, r - 0.54),
      rise,
      flat(Math.cos(a)) * (r * 0.52 + 0.253) * relief,
      c,
      1 - (1 - relief) * 9,
    ];
  });
  return mesh.finish();
}

// The band carries the feet of the arch, with a matching smaller course
// around any pier that reaches to a lower landing.
function shoe() {
  const mesh = casting();
  const section: Course[] = [
    [-0.102, 0, INK],
    [-0.102, 0.486, INK],
    [-0.089, 0.525, COPPER],
    [-0.078, 0.527, GOLD],
    [-0.061, 0.518, INK],
    [-0.043, 0.555, 0x5c3830],
    [-0.026, 0.58, COPPER],
    [-0.018, 0.586, GOLD],
    [-0.007, 0.582, IRON],
    [0.005, 0.572, INK],
    [0.061, 0.572, PATINA],
    [0.074, 0.584, IRON],
    [0.087, 0.597, COPPER],
    [0.103, 0.596, GOLD],
    [0.12, 0.578, COPPER],
    [0.12, 0, IRON],
  ];
  mesh.grid(24, section.length - 1, (u, _v, j) => {
    const [rise, r, c] = section[j] as Course;
    const a = ROTATION * u;
    const flat = (x: number) => Math.sign(x) * Math.abs(x) ** 0.3;
    return [flat(Math.sin(a)) * r, rise, flat(Math.cos(a)) * r, c];
  });
  return mesh.finish();
}

function parapet() {
  const mesh = casting();
  const rows: Course[] = [
    [-3.16, -0.23, INK],
    [-3.14, 0.18, IRON],
    [-3.01, 0.53, COPPER],
    [-2.8, 0.56, GOLD],
    [-2.64, 0.27, IRON],
    [-2.39, 0.28, INK],
    [-1.88, 0.82, 0x623936],
    [-1.76, 1.02, COPPER],
    [-1.57, 1.09, GOLD],
    [-1.36, 0.99, COPPER],
    [-1.22, 0.87, IRON],
    [-0.98, 0.8, INK],
    [0.27, 0.8, PATINA],
    [0.45, 0.98, IRON],
    [0.62, 1.23, COPPER],
    [0.79, 1.28, GOLD],
    [0.95, 1.27, COPPER],
    [1.16, 1.08, IRON],
    [1.22, 1.09, COPPER],
    [1.33, 1, GOLD],
    [1.32, -1.23, COPPER],
    [1.25, -1.42, IRON],
    [-0.91, -0.96, IRON],
    [-2.96, -0.85, INK],
  ];
  mesh.grid(1, rows.length - 1, (u, _v, j) => {
    const [y, z, c] = rows[j] as Course;
    return [u - 0.5, y, z, c];
  });
  return mesh.finish();
}

// An iron ribbon softened on both edges. Each pair of scrolls grows out
// of the lamp standard and meets the turned upright at the centre.
function railing() {
  const mesh = casting();
  for (const sign of [-1, 1]) {
    const points = Array.from({ length: 15 }, (_, i) => {
      const t = i / 14;
      const a = 2 * PI * (0.5 - 1.11 * t);
      return new Vector2(
        sign * (3.25 + 3.26 * (1 - t * 0.91) * Math.cos(a)),
        2.58 + 1.23 * (1 - t * 0.87) * Math.sin(a),
      );
    });
    points.unshift(new Vector2(0, 1.71));
    points.push(new Vector2(3.21 * sign, 2.52));
    mesh.grid(4, points.length - 1, (u, _v, j) => {
      const a = u * ROTATION;
      const p = points[j] as Vector2;
      const t = new Vector2().subVectors(points[j + 1] ?? p, points[j - 1] ?? p).normalize();
      const w = -0.086 * Math.sin(a);
      return [p.x - w * t.y, p.y + w * t.x, 0.121 * Math.cos(a), j > 10 ? GOLD : COPPER];
    });
    mesh.grid(5, 3, (u, v) => {
      const a = u * ROTATION,
        r = v === 0 || v === 1 ? 0.21 : 0.093;
      return [
        sign * 4.86 + r * Math.sin(a),
        1.69 + 1.83 * v,
        r * Math.cos(a),
        v === 0 || v === 1 ? GOLD : IRON,
      ];
    });
  }
  return mesh.finish();
}

// The rock shelf penetrates the deepest recesses of the soffit at the
// springing. A solid toe plate closes the ribs against the abutment shoe.
function toe() {
  const mesh = casting();
  const courses: Course[] = [
    [0.039, 0.967, IRON],
    [0.047, 0.905, INK],
    [0.058, 0.895, COPPER],
    [0.065, 0.895, GOLD],
    [0.072, 0.902, IRON],
    [0.095, 0.907, PATINA],
    [0.144, 0.91, 0x34615e],
    [0.158, 0.901, INK],
    [0.162, 0.891, COPPER],
    [0.176, 0.89, GOLD],
    [0.183, 0.897, COPPER],
    [0.193, 0.925, IRON],
    [0.195, 0.964, INK],
  ];
  mesh.grid(20, courses.length - 1, (u, _v, j) => {
    const [rise, x, c] = courses[j] as Course;
    const a = ROTATION * (u - 0.5);
    const flatten = (t: number) => Math.sign(t) * Math.abs(t) ** 0.196;
    const width = 1.003 - x;
    return [
      1.003 - width * flatten(Math.cos(a)),
      rise,
      (0.478 + width * 0.233) * flatten(Math.sin(a)),
      c,
    ];
  });
  return mesh.finish();
}

export const APRON_RUN = 18.8;
export const apronLevel = (t: number) => 1.28 - 6.65 * (t - 0.1 * Math.sin(PI * t));

// The east landing drops a little over five metres to the turf. Bed the
// last paving stones in the slope instead of leaving a sharp step there.
function landing(brick: boolean) {
  const mesh = casting();
  const depth = crossing(116).depth;
  if (brick) {
    mesh.grid(16, 1, (u, v) => [APRON_RUN * u, apronLevel(u), depth * (0.5 - v), STONE]);
    for (const sign of [-1, 1])
      mesh.grid(16, 1, (u, v) => {
        const t = sign < 0 ? 1 - u : u;
        return [t * APRON_RUN, -8.7 + (apronLevel(t) + 8.7) * v, (sign * depth) / 2, STONE];
      });
    const geo = mesh.finish(),
      uv = geo.getAttribute('uv'),
      p = geo.getAttribute('position');
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, p.getX(i) / 45, (i < 34 ? p.getZ(i) : p.getY(i)) / 18.6);
    }
    return geo;
  }
  const rim: Course[] = [
    [-3.88, -0.43, IRON],
    [-3.61, 0.34, COPPER],
    [-3.47, 0.39, GOLD],
    [-3.35, 0.29, INK],
    [-2.4, 0.27, PATINA],
    [-1.39, 0.36, INK],
    [-1.19, 0.53, GOLD],
    [-0.93, 0.68, IRON],
    [-0.74, 0.83, COPPER],
    [-0.25, 0.75, GOLD],
    [0.19, 0.48, COPPER],
    [0.21, -1.47, IRON],
    [0, -1.75, INK],
  ];
  for (const sign of [-1, 1]) {
    mesh.grid(16, rim.length - 1, (u, _v, j) => {
      const [rise, out, c] = rim[j] as Course;
      const t = sign < 0 ? 1 - u : u;
      return [t * APRON_RUN, apronLevel(t) + rise, sign * (depth / 2 + out), c];
    });
    for (const strip of [0.358, 0.38])
      mesh.grid(16, 4, (u, v) => {
        return [
          u * APRON_RUN,
          apronLevel(u) + 0.089 * Math.sin(PI * v),
          sign * depth * strip + 0.083 * Math.cos(PI * v),
          strip === 0.38 ? IRON : COPPER,
        ];
      });
  }
  return mesh.finish();
}

export function viaductMoulds() {
  return {
    bridgeToe: toe(),
    eastLanding: landing(true),
    landingTrim: landing(false),
    bridgeLamp: turned(
      [
        [1.18, 0.84, INK],
        [1.41, 0.89, COPPER],
        [1.63, 0.84, GOLD],
        [1.86, 0.44, IRON],
        [3.32, 0.34, PATINA],
        [3.57, 0.47, GOLD],
        [3.83, 0.56, IRON],
        [4.01, 1.14, COPPER],
        [4.23, 1.11, GOLD],
        [4.34, 0.62, IRON],
        [5.77, 0.41, IRON],
        [5.91, 1.38, COPPER],
        [6.11, 1.46, GOLD],
        [6.26, 1.28, COPPER],
        [6.46, 0.77, PATINA],
        [6.82, 0.29, PATINA],
        [6.94, 0.34, GOLD],
        [7.38, 0, COPPER],
      ],
      8,
    ),
    westSpandrels: ashlar(116),
    eastSpandrels: ashlar(36),
    westPaving: paving(116),
    eastPaving: paving(36),
    archivolt: archivolt(),
    voussoir: stone(),
    spanRail: railing(),
    bridgeShoe: shoe(),
    spanCornice: parapet(),
    consoleFoot: consoleFoot(),
  };
}
