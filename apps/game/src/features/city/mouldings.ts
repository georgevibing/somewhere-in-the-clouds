import {
  BufferGeometry,
  Float32BufferAttribute,
  type Shape,
  TorusGeometry,
  Vector2,
} from 'three/webgpu';
import { casting, turned } from './station-moulds';

// Sweep the same section at each station along the relief. The fourth number
// bakes a narrow contact shadow into the recesses and picks out rubbed arrises.
type Course = [width: number, height: number, depth: number, value: number];
function profile(outline: Vector2[], rows: Course[], upright = false) {
  const pos: number[] = [],
    color: number[] = [],
    uv: number[] = [],
    index: number[] = [];
  const count = outline.length;
  for (const [j, [w, h, d, light]] of rows.entries()) {
    for (const [i, p] of outline.entries()) {
      if (upright) pos.push(p.x * w, h, p.y * d);
      else pos.push(p.x * w, p.y * h, d);
      color.push(light, light, light);
      uv.push(i / count, j / rows.length);
      if (j === 0) continue;
      const a = (j - 1) * count + i,
        b = (j - 1) * count + ((i + 1) % count);
      index.push(a, b, a + count, a + count, b, b + count);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new Float32BufferAttribute(color, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

// Match the lead came in stainedGlass. The round face of the brass projects
// through the pane and picks up a travelling glint at close range.
function sash() {
  const mesh = casting();
  const copper = 0x925434;
  const line = (x: number, y: number, u: number, v: number) =>
    mesh.bead([new Vector2(x, y), new Vector2(u, v)], 0.003, 0.037, copper);
  line(0, -3.2, 0, 3.24);
  for (const y of [-1.72, 0.86]) line(-1.61, y, 1.61, y);
  for (const sign of [-1, 1]) line(0, 0.86, 1.42 * sign, 2.15);
  const fan = Array.from({ length: 15 }, (_, j) => {
    const a = (Math.PI * j) / 14;
    return new Vector2(0.601 * Math.cos(a), 0.86 + 0.61 * Math.sin(a));
  });
  mesh.bead(fan, 0.008, 0.032, 0xd89041);
  return mesh.finish();
}

export function mouldings(arch: Shape, compact = false) {
  // Reverse the foot print so the winding faces out when lofting upwards along Y.
  const foot = [
    new Vector2(-0.5, -0.38),
    new Vector2(-0.5, 0.38),
    new Vector2(-0.39, 0.5),
    new Vector2(0.39, 0.5),
    new Vector2(0.5, 0.38),
    new Vector2(0.5, -0.38),
    new Vector2(0.39, -0.5),
    new Vector2(-0.39, -0.5),
  ];
  const upright = (rows: Course[]) => profile(foot, rows, true);
  const opening = arch
    .getPoints(compact ? 2 : 7)
    .slice(0, -1)
    .map((p) => p.subScalar(0.5));
  // Local datum is the glass itself. The rebate overlaps its perimeter,
  // the deep outer return beds in the curved brick drum behind the sash.
  const surround = profile(opening, [
    [1.46, 1.25, -0.233, 0.26],
    [1.46, 1.25, 0.052, 0.72],
    [1.42, 1.23, 0.066, 1.65],
    [1.34, 1.19, 0.065, 1.3],
    [1.28, 1.16, 0.036, 0.48],
    [1.16, 1.095, 0.034, 0.28],
    [1.1, 1.06, 0.047, 1.22],
    [1.05, 1.03, 0.047, 1.86],
    [0.968, 0.975, 0.009, 0.26],
    [0.958, 0.967, -0.018, 0.12],
  ]);
  // A simpler rolled edge carries the same silhouette across the skyline.
  const rebate = profile(
    arch
      .getPoints(2)
      .slice(0, -1)
      .map((p) => p.subScalar(0.5)),
    [
      [1.32, 1.21, -0.216, 0.41],
      [1.32, 1.21, 0.032, 0.78],
      [1.19, 1.15, 0.057, 1.69],
      [0.958, 0.97, -0.011, 0.27],
    ],
  );
  const eaves = turned(
    [
      [-0.36, 0.94, 0x562e29],
      [-0.306, 1.057, 0x4e3434],
      [-0.252, 1.072, 0x976048],
      [-0.172, 1.162, 0x493535],
      [-0.155, 1.211, 0x995638],
      [-0.135, 1.218, 0xe7a962],
      [-0.115, 1.191, 0x392937],
      [-0.045, 1.204, 0x4a3339],
      [-0.021, 1.252, 0x996543],
      [0.024, 1.244, 0xc98e52],
      [0.046, 0, 0x534038],
    ],
    16,
  );
  const cornice = profile(
    Array.from(
      { length: 32 },
      (_, i) => new Vector2(Math.sin((i * Math.PI) / 16), Math.cos((i * Math.PI) / 16)),
    ),
    [
      [0, -0.292, 0, 0.13],
      [1.058, -0.292, 1.058, 0.29],
      [1.09, -0.27, 1.09, 0.62],
      [1.09, -0.228, 1.09, 0.32],
      [1.184, -0.158, 1.184, 0.32],
      [1.205, -0.155, 1.205, 1.25],
      [1.205, -0.136, 1.205, 1.61],
      [1.181, -0.125, 1.181, 0.46],
      [1.181, -0.065, 1.181, 0.29],
      [1.247, -0.042, 1.247, 1],
      [1.257, 0.016, 1.257, 1.54],
      [1.232, 0.04, 1.232, 0.96],
      [0, 0.04, 0, 0.48],
    ],
    true,
  );
  const sill = upright([
    [0, -0.5, 0, 0.25],
    [0.84, -0.5, 0.8, 0.47],
    [0.91, -0.24, 0.91, 0.77],
    [0.91, 0.06, 0.91, 0.38],
    [1, 0.12, 1, 1.24],
    [1, 0.36, 1, 1.52],
    [0.98, 0.5, 0.965, 1.65],
    [0, 0.5, 0, 0.75],
  ]);
  const key = upright([
    [0, -0.5, 0, 0.5],
    [0.55, -0.5, 0.8, 0.64],
    [0.62, -0.43, 0.9, 1.08],
    [0.88, 0.29, 0.91, 0.78],
    [1, 0.36, 1, 1.27],
    [1, 0.5, 1, 1.22],
    [0, 0.5, 0, 0.82],
  ]);
  const corbel = upright([
    [0, 0, 0, 0.18],
    [0.69, 0, 0.61, 0.47],
    [0.73, 0.18, 0.68, 0.98],
    [0.63, 0.25, 0.64, 0.53],
    [0.71, 0.56, 0.72, 0.89],
    [0.91, 0.75, 0.98, 1.02],
    [1, 0.81, 1, 1.29],
    [1, 1, 1, 0.86],
    [0, 1, 0, 0.35],
  ]);
  const belt = turned(
    [
      [-0.39, 0.91, 0x2d262b],
      [-0.39, 1.04, 0x3e3131],
      [-0.383, 1.059, 0x83513a],
      [-0.36, 1.061, 0x9f613e],
      [-0.352, 1.052, 0x40282a],
      [-0.323, 1.067, 0x3a2830],
      [-0.315, 1.096, 0xa2643e],
      [-0.303, 1.104, 0xdfa362],
      [-0.289, 1.104, 0xb47c50],
      [-0.28, 1.095, 0x76452f],
      [-0.266, 1.061, 0x4d3530],
      [-0.266, 0.916, 0x7d4733],
    ],
    44,
  );
  // Distant models keep the tapered outline with fewer courses.
  const ledge = upright([
    [0.78, -0.5, 0.66, 0.49],
    [1, 0.14, 1, 0.88],
    [1, 0.49, 1, 1.33],
    [0, 0.5, 0, 0.66],
  ]);
  const wedge = upright([
    [0.49, -0.5, 0.71, 0.57],
    [1, 0.28, 1, 1.15],
    [0.94, 0.5, 0.95, 1.46],
  ]);
  return {
    surround,
    rebate,
    // The short colonnades have a flared shoe and a neck below the
    // impost. Cast both details into a single small shared profile.
    pier: turned(
      [
        [0, 0.121, 0x382a2a],
        [0.051, 0.128, 0x9c5e3d],
        [0.066, 0.103, 0xe9a15b],
        [0.105, 0.085, 0x604343],
        [0.216, 0.073, 0x523735],
        [0.775, 0.058, 0x815635],
        [0.852, 0.077, 0x56362b],
        [0.881, 0.091, 0xf3b670],
        [0.91, 0.087, 0x76412a],
        [0.946, 0.124, 0x553334],
        [1, 0.134, 0xb67242],
      ],
      8,
    ),
    stringCourse: turned(
      [
        [-0.074, 0.91, 0x36252b],
        [-0.067, 1.036, 0x412d32],
        [-0.036, 1.055, 0x945937],
        [0.004, 1.077, 0x412e30],
        [0.026, 1.118, 0xf1a262],
        [0.066, 1.105, 0xaa6242],
        [0.067, 0.91, 0x412e30],
      ],
      16,
    ),
    // A round iron vent sits over a separate, recessed backing. Beads
    // and studs at the crown share the worn edges of the window hoods.
    ventRing: turned(
      [
        [-0.118, 1, 0x35262e],
        [-0.008, 1, 0xb07345],
        [0.031, 0.923, 0xf1b678],
        [0.046, 0.84, 0x77412c],
        [0.053, 0.76, 0xc88649],
        [0.008, 0.62, 0x462e29],
        [-0.04, 0.61, 0x222029],
        [-0.043, 0, 0x2a252e],
      ],
      16,
    ).rotateX(Math.PI / 2),
    shopBlind: shopBlind(),
    promenadeRail: promenadeRail(),
    // The chamfered stile and inset field are one low-cost leaf.
    serviceDoor: profile([...foot].reverse(), [
      [0.996, 0.996, -0.5, 0.36],
      [1, 1, 0.02, 0.89],
      [0.92, 0.97, 0.18, 1.58],
      [0.84, 0.95, 0.18, 1.38],
      [0.72, 0.89, 0.09, 0.42],
      [0.6, 0.8, 0.14, 0.96],
      [0, 0, 0.15, 0.88],
    ]),
    eaves,
    cornice,
    sill,
    key,
    corbel,
    ledge,
    wedge,
    belt,
    sash: sash(),
    elbow: new TorusGeometry(0.13, 0.065, 10, 9, Math.PI / 2),
  };
}

// The shorter shop blinds share a striped scallop and a rolled outer edge.
// Bake the stripes into the cloth to keep a whole street in one draw.
function shopBlind() {
  const mesh = casting();
  for (let i = 0; i < 7; i++) {
    const c = i % 2 ? 0xfada99 : 0x9b3730;
    for (const dir of [-1, 1])
      mesh.grid(4, 4, (u, v) => {
        const x = dir === 1 ? u : 1 - u;
        return [
          (x + i - 3.5) * 0.109,
          0.075 * Math.sin(((x + i) * Math.PI) / 7) -
            0.115 * v +
            0.013 * dir +
            0.011 * Math.sin(Math.PI * x),
          v * 0.39,
          c,
          dir === 1 ? 1 : 0.53,
        ];
      });
    mesh.grid(5, 3, (u, v) => [
      (u + i - 3.5) * 0.109,
      0.075 * Math.sin(((u + i) * Math.PI) / 7) -
        0.101 -
        (1 - v) * (0.083 + Math.sin(Math.PI * u) * 0.043),
      0.39 + 0.016 * Math.sin(v * Math.PI),
      v === 0 ? 0xffbe6e : c,
    ]);
  }
  return mesh.finish();
}

// A shallow bow with a rolled skirt. The curved handrail, lower rail and
// turned posts share a centre line, including both returns to the wall.
function promenadeRail() {
  const mesh = casting();
  const bronze = 0xa46943,
    ebony = 0x392c32,
    brass = 0xf5b660;
  const bow = (u: number) => (u - 0.5) * Math.PI;
  const profile = [
    [0, -0.356, ebony],
    [0.84, -0.356, ebony],
    [0.94, -0.327, bronze],
    [0.96, -0.286, ebony],
    [1, -0.278, brass],
    [1, -0.259, bronze],
    [0.94, -0.248, bronze],
    [0, -0.248, 0x64504a],
  ] as const;
  mesh.grid(14, profile.length - 1, (u, _v, j) => {
    const [r, h, c] = profile[j] ?? profile[0];
    const a = bow(u);
    return [0.264 * r * Math.sin(a), h, 0.38 * r * Math.cos(a), c];
  });
  for (const height of [-0.193, -0.038]) {
    mesh.grid(14, 6, (u, v) => {
      const a = bow(u),
        t = v * Math.PI * 2;
      const w = Math.cos(t) * 0.014;
      return [
        (0.235 + w) * Math.sin(a),
        height + Math.sin(t) * 0.016,
        (0.354 + w) * Math.cos(a),
        height < -0.1 ? ebony : brass,
      ];
    });
  }
  for (let i = 0; i < 11; i++) {
    const a = bow((i + 1) / 12);
    mesh.grid(6, 5, (u, v, j) => {
      const r = j === 1 || j === 4 ? 0.022 : 0.011;
      return [
        0.235 * Math.sin(a) + r * Math.sin(u * Math.PI * 2),
        -0.257 + 0.222 * v,
        0.354 * Math.cos(a) + r * Math.cos(u * Math.PI * 2),
        j === 1 || j === 4 ? brass : ebony,
      ];
    });
  }
  return mesh.finish();
}
