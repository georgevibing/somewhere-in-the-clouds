import { Vector2 } from 'three/webgpu';
import { casting, turned } from './station-moulds';

const patina = 0x327174,
  iron = 0x372830,
  gold = 0xffc674,
  copper = 0xb37145,
  dark = 0x19272d,
  turn = 2 * Math.PI;
type Course = [rise: number, projection: number, color: number];

// The end walls disappear into the paired stair towers. Recess the two rear
// returns far enough that no brick shows through their outside window bays.
const footprint = [
  [-50, -1083],
  [50, -1083],
  [52.4, -1083.19],
  [53.52, -1083.98],
  [54, -1085.4],
  [53.3, -1092],
  [52, -1096],
  [52, -1107],
  [43, -1119.3],
  [41, -1120.64],
  [39, -1121],
  [-39, -1121],
  [-41, -1120.64],
  [-43, -1119.3],
  [-52, -1107],
  [-52, -1096],
  [-53.3, -1092],
  [-54, -1085.4],
  [-53.52, -1083.98],
  [-52.4, -1083.19],
  [-50, -1083],
] as const;

function masonry() {
  const mesh = casting();
  let length = 0;
  const distance = footprint.map(([x, z], i) => {
    const prev = footprint[i - 1];
    if (prev) length += Math.hypot(x - prev[0], z - prev[1]);
    return length;
  });
  mesh.grid(footprint.length - 1, 1, (u, v) => {
    const [x, z] = footprint[Math.round(u * (footprint.length - 1))] as readonly [number, number];
    return [x, -128 + 109 * v, z, 0xffffff];
  });
  // Unwrap by accumulated run instead of scaling a square stamp to the facade.
  // Fired brick repeats every 32 stretchers across and 24 courses vertically.
  const geo = mesh.finish(),
    uv = geo.getAttribute('uv');
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, (distance[i % footprint.length] ?? 0) / 51, (uv.getY(i) * 109) / 19.8);
  return geo;
}

// The barrel roof and its standing seams share the same curved bed. Only the
// rear corners return inward, into the stairs. The front sits under the crest.
const crown = (z: number) => -11.65 - 7.5 * ((z + 1101) / 22) ** 2;
function verge(z: number) {
  return 55 - 12 * Math.min(1, Math.max(0, (-1086 - z) / 22));
}

function tiles() {
  const mesh = casting();
  for (const sign of [-1, 1]) {
    mesh.grid(2, 12, (u, v) => {
      const z = -1101 + sign * 22 * (sign === 1 ? 1 - v : v);
      return [(u * 2 - 1) * verge(z), crown(z), z, patina];
    });
  }
  const geo = mesh.finish(),
    uv = geo.getAttribute('uv'),
    p = geo.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i);
    uv.setXY(i, x / 51, 1.97 - Math.abs(z + 1101) / 12);
  }
  return geo;
}

function roofTrim() {
  const mesh = casting();
  // Rolled standing seams. The middle seam of each wing is replaced by a
  // vaulted skylight; the exposed stubs tuck underneath its flashing.
  for (let i = -9; i <= 9; i++) {
    const x = i * 5.25;
    const run = Math.abs(i) > 8 ? 22 : 44;
    mesh.grid(6, 14, (u, v) => {
      const z = -1079 - run * v;
      const a = u * Math.PI;
      return [
        x - 0.263 * Math.cos(a),
        crown(z) + 0.36 * Math.sin(a) - 0.02,
        z,
        u === 0.5 ? 0xe9a456 : copper,
        0.27 + 0.86 * Math.sin(a),
      ];
    });
    for (const z of [-1085.12, -1116.18]) {
      if (z < -1100 && (Math.abs(i) > 8 || Math.abs(i) < 5)) continue;
      mesh.grid(6, 4, (u, v) => {
        const a = u * Math.PI;
        const t = z + 0.97 * (0.5 - v);
        const r = 0.46 + 0.12 * Math.sin(v * Math.PI);
        return [
          x - r * Math.cos(a),
          crown(t) + r * Math.sin(a) - 0.02,
          t,
          v === 0.5 ? 0xa64f25 : gold,
          0.34 + 0.67 * Math.sin(a),
        ];
      });
    }
  }
  // An arched cap rolls over the ridge and protects the exposed seam ends.
  for (const sign of [-1, 1]) {
    mesh.grid(1, 10, (u, v) => {
      const a = v * Math.PI;
      return [
        sign * (43 * (sign > 0 ? u : 1 - u)),
        -11.75 + 0.64 * Math.sin(a),
        -1101 + 0.96 * Math.cos(a),
        v === 0.2 || v === 0.8 ? gold : 0x9c5330,
      ];
    });
    mesh.grid(24, 4, (u, v) => {
      const z = -1079 - 44 * (sign > 0 ? u : 1 - u);
      return [
        sign * verge(z),
        -20.35 + (crown(z) + 0.03 + 20.35) * v,
        z,
        v === 1 ? gold : v > 0.5 ? copper : iron,
      ];
    });
  }
  // Turned flashing against the centre drum. Follow the roof at the foot,
  // then roll back into the masonry just below the first row of windows.
  const apron: Course[] = [
    [0, 24.5, dark],
    [0.22, 24.46, copper],
    [0.3, 24.11, gold],
    [0.36, 23.76, iron],
    [0.62, 22.17, patina],
    [0.78, 22.11, iron],
    [0.87, 22.38, copper],
    [0.94, 22.35, gold],
    [1, 20.72, iron],
  ];
  mesh.grid(72, apron.length - 1, (u, _v, j) => {
    const [height, r, c] = apron[j] as Course;
    const a = 2.78 * (u - 0.5);
    const z = -1125 + r * Math.cos(a);
    const y = crown(z) - 0.44;
    const end = Math.min(1, Math.sin(u * Math.PI) * 3.65);
    return [r * Math.sin(a), y + (-8.04 - y) * height * end, z, c, 0.9 + 0.1 * Math.cos(a * 18)];
  });
  return mesh.finish();
}

// Each roof lantern rests on the barrel rather than on a flat plinth.
// The square-cut reveals at the ends carry a half-rose in cast brass.
const ridge = (x: number) => 3.68 * Math.sqrt(Math.max(0, 1 - (x / 6.31) ** 2));
function roofLight(glass: boolean) {
  const mesh = casting();
  const surface = (a: number, z: number, rise: number): [number, number, number] => {
    const x = -6.31 * Math.cos(a);
    return [x, crown(z) + 0.69 + ridge(x) + rise, z];
  };
  if (glass) {
    mesh.grid(18, 12, (u, v) => [...surface(Math.PI * u, -1086 - 27 * v, 0), 0xffffff]);
    for (const sign of [-1, 1]) {
      const z = -1099.5 + sign * 13.5;
      mesh.grid(18, 1, (u, v) => {
        const x = sign * 6.31 * (2 * u - 1);
        return [x, crown(z) + 0.69 + ridge(x) * v, z, 0xffffff];
      });
    }
  } else {
    // Sample exactly the same stations as the glass. The radial lift follows
    // the ellipse normal, so the caps hold their thickness down to the sill.
    for (const station of [0, 1.51, 4.5, 9, 13.5, 18, 22.5, 25.49, 27]) {
      const end = station === 0 || station === 27;
      mesh.grid(18, 6, (u, v) => {
        const a = u * Math.PI,
          b = v * Math.PI;
        const z = -1086 - station + (end ? 0.44 : 0.21) * Math.cos(b);
        const [x, y] = surface(a, z, 0);
        const nx = -3.68 * Math.cos(a),
          ny = 6.31 * Math.sin(a);
        const lift = ((end ? 0.66 : 0.52) * Math.sin(b) - 0.055) / Math.hypot(nx, ny);
        return [
          x + nx * lift,
          y + ny * lift,
          z,
          v > 0.5 ? copper : gold,
          0.42 + 0.78 * Math.sin(b),
        ];
      });
    }
    for (let i = 1; i <= 5; i++) {
      mesh.grid(4, 12, (u, v) => {
        const a = u * Math.PI;
        const [x, y, z] = surface((Math.PI * i) / 6, -1086 - 27 * v, 0.04);
        return [
          x - 0.12 * Math.cos(a),
          y - 0.06 + 0.193 * Math.sin(a),
          z,
          i === 3 ? gold : 0x8e5736,
        ];
      });
    }
    const flashing: Course[] = [
      [-0.16, 7.33, iron],
      [0.12, 7.26, copper],
      [0.27, 7.01, gold],
      [0.33, 6.65, iron],
      [0.69, 6.65, 0x793f2f],
      [0.75, 6.82, copper],
      [0.99, 6.79, gold],
      [1.04, 6.09, copper],
    ];
    for (const sign of [-1, 1]) {
      mesh.grid(12, flashing.length - 1, (u, _v, j) => {
        const [y, x, c] = flashing[j] as Course;
        const z = -1099.5 - (13.5 + (x - 6.1) * 0.68) * sign * (2 * u - 1);
        return [sign * x, crown(z) + y, z, c];
      });
      mesh.grid(1, flashing.length - 1, (u, _v, j) => {
        const [y, d, c] = flashing[j] as Course;
        const z = -1099.5 + sign * (13.5 + (d - 6.1) * 0.68);
        return [(2 * u - 1) * sign * d, crown(z) + y, z, c];
      });
      for (let i = 1; i < 6; i++)
        mesh.grid(3, 1, (u, v) => {
          const a = (i * Math.PI) / 6,
            r = (u - 0.5) * 0.31;
          const z = -1099.5 + sign * (13.5 + 0.12 * Math.sin(Math.PI * u));
          return [
            sign * (6.3 * v * Math.cos(a) + r * Math.sin(a)),
            crown(z) + 0.78 + 3.68 * v * Math.sin(a) - r * Math.cos(a),
            z,
            copper,
          ];
        });
    }
    // The fluted ridge sits under the continuous curved ribs.
    for (const sign of [-1, 1]) {
      mesh.grid(7, 12, (u, v) => {
        const z = -1085.9 - 27.2 * v;
        const a = Math.PI * u;
        return [
          0.53 * sign - 0.31 * Math.cos(a),
          crown(z) + 4.31 + 0.34 * Math.sin(a),
          z,
          u < 0.5 ? gold : copper,
          0.51 + 0.37 * Math.sin(a),
        ];
      });
    }
  }
  return mesh.finish();
}

// The flared load-bearing drum sits behind the engine hall. Copper swags on
// the upper shoulder lead down to the deep enamel housing of the star dial.
function drum() {
  return turned(
    [
      [-128, 0, dark],
      [-128, 22, iron],
      [-123, 22, iron],
      [-122.6, 22.58, copper],
      [-121.9, 22.61, gold],
      [-121.6, 22.07, iron],
      [-118.36, 21.6, 0x68423a, 0.2],
      [-116.53, 20.86, iron],
      [-116, 21.88, copper],
      [-115.64, 21.82, gold],
      [-115.49, 18.64, dark],
      [-98.71, 18.64, dark],
      [-98.19, 21.78, copper],
      [-97.82, 21.87, gold],
      [-97.39, 21, iron],
      [-93.02, 19.41, patina, 0.28],
      [-92.19, 19.75, gold],
      [-91.63, 19.41, iron],
      [-91, 18.55, dark],
      [-60, 18.55, dark],
      [-60, 19.71, copper],
      [-59.74, 20.64, gold],
      [-59.2, 20.33, dark],
      [-57.81, 20.74, patina],
      [-54.53, 22.39, patina, 0.27],
      [-52.77, 24.3, 0x915a37, 0.22],
      [-52.48, 24.88, iron],
      [-51.97, 25.32, copper],
      [-51.31, 25.49, gold],
      [-51.06, 25.01, iron],
      [-50.56, 26.04, iron],
      [-49.82, 26.32, copper],
      [-49.48, 26.14, gold],
      [-49.15, 25.91, patina],
      [-47.46, 22.95, iron],
      [-47.28, 20, dark],
    ],
    48,
    12,
  );
}

// An inset astrolabe in the back of the turbine housing. Positive Y along
// the lathe becomes positive Z at the face. The finished bay faces the yard.
function bezel() {
  return turned(
    [
      [-8, 0, iron],
      [-8, 16.56, iron],
      [-4.5, 17.09, 0x5a3830, 0.17],
      [-2.3, 17.57, copper],
      [-1.6, 17.54, gold],
      [-1.3, 16.91, iron],
      [-0.7, 16.82, 0x5f352b],
      [-0.34, 16.72, copper],
      [0, 16.46, gold],
      [0.07, 16.03, copper],
      [-0.17, 15.78, iron],
      [-0.43, 15.62, patina],
      [-0.39, 14.61, patina],
      [-0.08, 14.16, copper],
      [0.11, 14.02, gold],
      [0.06, 13.72, copper],
      [-0.23, 13.49, iron],
      [-0.69, 13.47, dark],
      [-0.71, 11.97, dark],
      [-0.38, 11.89, copper],
      [-0.31, 11.69, gold],
      [-0.66, 11.46, dark],
      [-0.72, 10.99, 0x16353e],
      [-0.76, 6.52, 0x2d6875],
      [-0.64, 0, 0x295a62],
    ],
    72,
    12,
  ).rotateX(Math.PI / 2);
}

function dial() {
  const mesh = casting();
  for (let i = 0; i < 60; i++) {
    const a = (turn * i) / 60;
    const mark = i % 5 === 0;
    mesh.grid(4, 2, (u, v) => {
      const x = (u - 0.5) * (mark ? 0.98 : 0.23) * (v === 0.5 ? 1 : 0.49);
      const y = 13.32 - (1 - v) * (mark ? 1.32 : 0.61);
      return [
        Math.cos(a) * x + Math.sin(a) * y,
        Math.cos(a) * y - Math.sin(a) * x,
        -0.7 + Math.sin(u * Math.PI) * 0.43,
        mark ? 0xffdfa0 : copper,
      ];
    });
  }
  for (const [x, y, r] of [
    [0, 0, 7.65],
    [-2.16, 0, 8.94],
    [0, -3.75, 6.99],
    [0, 0, 2.4],
  ] as const) {
    const circle = Array.from(
      { length: 49 },
      (_, i) => new Vector2(x + r * Math.sin((turn * i) / 48), y + r * Math.cos((turn * i) / 48)),
    );
    mesh.bead(circle, -0.7, 0.13, x ? copper : gold);
  }
  for (let i = 0; i < 8; i++) {
    const a = (turn * (i + 0.33)) / 8;
    const sign = i % 2 === 0;
    mesh.grid(4, 3, (u, v) => {
      const x = (u - 0.5) * 2.6 * (1 - v);
      const y = 1.2 + v * (sign ? 9 : 5.1);
      return [
        Math.cos(a) * x + Math.sin(a) * y,
        Math.cos(a) * y - Math.sin(a) * x,
        -0.52 + 0.25 * Math.sin(u * Math.PI),
        u < 0.5 ? 0x9c5d3b : 0xecad58,
      ];
    });
  }
  for (const [a, length] of [
    [-1.11, 8.75],
    [0.53, 12.41],
  ] as const) {
    const needle: Course[] = [
      [-3.61, 0, iron],
      [-2.64, 0.61, gold],
      [-1.6, 0.29, copper],
      [1.06, 0.46, gold],
      [length * 0.68, 0.18, copper],
      [length * 0.76, 0.57, gold],
      [length, 0, 0xffefa4],
    ];
    mesh.grid(6, needle.length - 1, (u, _v, j) => {
      const [y, r, c] = needle[j] as Course;
      const x = -r * Math.cos(Math.PI * u);
      return [
        x * Math.cos(a) + y * Math.sin(a),
        y * Math.cos(a) - x * Math.sin(a),
        0.17 + r * Math.sin(Math.PI * u),
        c,
        0.33 + 0.94 * Math.sin(Math.PI * u),
      ];
    });
  }
  return mesh.finish();
}

// Radial returns cast into the static part of the engine. A burnished rim
// encloses dark recessed panels, with a bright line at the bearing race.
function race() {
  return turned(
    [
      [-8.2, 0, dark],
      [-8.2, 48.27, iron],
      [-3.3, 48.09, 0x603837],
      [-2.9, 47.82, copper],
      [-2.82, 47.44, gold],
      [-3.06, 47.1, iron],
      [-3.2, 46.94, 0x472e29],
      [-3.21, 43.32, 0x32232b],
      [-2.56, 42.92, copper],
      [-2.28, 42.75, gold],
      [-2.21, 42.39, copper],
      [-2.4, 42.05, iron],
      [-3.53, 41.82, dark],
      [-3.77, 38.44, iron],
      [-2.76, 37.28, 0x885134],
      [-2.51, 36.57, copper],
      [-3, 36.02, iron],
      [-3.21, 31.89, 0x42343b],
      [-2.78, 31.02, gold],
      [-2.68, 30.77, copper],
      [-3.46, 30.39, dark],
      [-3.65, 28.27, iron],
      [-3.41, 28.1, 0x985139],
      [-3.24, 27.82, copper],
      [-3.47, 27.43, dark],
      [-3.53, 20.61, dark],
      [-3.19, 20.02, copper],
      [-3.12, 19.71, gold],
      [-3.88, 19.36, iron],
      [-3.99, 10.51, iron],
      [-1.25, 8.75, copper],
      [-1.13, 0, dark],
    ],
    80,
  ).rotateX(Math.PI / 2);
}

// The two wings reuse one continuous cast profile around the upper gallery,
// the high foundry windows and the plinth. Ends run into the vertical posts.
function lintel() {
  const mesh = casting();
  const section: Course[] = [
    [-1.95, -3, dark],
    [-1.84, 0.8, dark],
    [-1.66, 1.08, copper],
    [-1.5, 1.11, gold],
    [-1.3, 0.94, iron],
    [-0.89, 1.2, 0x784234],
    [-0.31, 1.85, dark],
    [-0.13, 2.17, copper],
    [0.06, 2.29, gold],
    [0.37, 2.18, copper],
    [0.52, 1.98, patina],
    [0.69, -3, dark],
  ];
  mesh.grid(1, section.length - 1, (u, _v, j) => {
    const [rise, depth, c] = section[j] as Course;
    return [u - 0.5, rise, depth, c];
  });
  return mesh.finish();
}

function mullion() {
  return turned(
    [
      [0, 1.42, dark],
      [0.04, 1.38, iron],
      [0.057, 1.08, copper],
      [0.067, 1.09, gold],
      [0.088, 0.81, dark],
      [0.18, 0.68, 0x8e533b, 0.13],
      [0.81, 0.62, 0x834433, 0.19],
      [0.868, 0.78, iron],
      [0.878, 0.89, gold],
      [0.889, 0.92, copper],
      [0.9, 0.72, iron],
      [0.962, 1.16, patina, 0.16],
      [0.976, 1.38, copper],
      [0.992, 1.42, gold],
      [1, 1.18, dark],
      [1, 0, dark],
    ],
    9,
    3,
  );
}

// A cast spandrel fills the space between the round race and the straight
// lintel. Sweep courses from the inside out to the mitre of each corner.
function spandrels() {
  const mesh = casting();
  // Return the arch to a horizontal sole plate without cutting across the
  // sills either side. The same casting inverted closes the foot of the dial.
  const arch: Course[] = [
    [0, -5.43, iron],
    [0, -0.73, iron],
    [0.06, 0.07, copper],
    [0.11, 0.16, gold],
    [0.2, -0.2, iron],
    [0.36, -0.28, patina],
    [0.83, -0.28, dark],
    [0.88, 0.15, copper],
    [0.93, 0.15, gold],
    [1, -0.31, iron],
    [1, -5.4, dark],
  ];
  mesh.grid(32, arch.length - 1, (u, _v, j) => {
    const [f, z, c] = arch[j] as Course;
    const x = (u - 0.5) * 39.61;
    const rise = Math.sqrt(48.42 ** 2 - x * x);
    return [x, rise + (52.39 - rise) * f, z, c];
  });
  for (const sign of [-1, 1]) {
    const wing = Array.from({ length: 29 }, (_, i) => {
      const t = i / 28;
      const a = turn * (0.47 + t * 0.99);
      return new Vector2(
        sign * (13.74 + 4.35 * (1 - t) * Math.cos(a)),
        48.74 + 1.79 * (1 - t) * Math.sin(a),
      );
    });
    mesh.bead(
      [new Vector2(sign * 1.76, 50.43), new Vector2(sign * 5.38, 50.47), ...wing],
      -0.27,
      0.46,
      gold,
      true,
    );
    const profile: Course[] = [
      [0, -5, iron],
      [0, -0.43, copper],
      [0.033, -0.17, gold],
      [0.067, -0.24, copper],
      [0.12, -0.59, dark],
      [0.18, -0.65, patina],
      [0.82, -0.65, 0x235055],
      [0.91, -0.52, iron],
      [0.95, -0.18, gold],
      [1, -0.27, copper],
      [1, -5, iron],
    ];
    mesh.grid(28, profile.length - 1, (u, _v, j) => {
      const a = 0.354 + (sign > 0 ? 1 - u : u) * 0.672;
      const dx = Math.cos(a),
        dy = Math.sin(a);
      const [p, z, c] = profile[j] as Course;
      const span = Math.min(46.5 / dx, 41.82 / dy) - 48.58;
      const r = 48.58 + span * p;
      return [sign * r * dx, r * dy, z, c];
    });
    const spray = Array.from({ length: 34 }, (_, i) => {
      const t = i / 33,
        a = turn * (0.39 + t * 1.04);
      const r = 5.1 * (1 - 0.94 * t);
      return new Vector2(sign * (41.59 + r * Math.cos(a)), 37.04 + r * Math.sin(a));
    });
    mesh.bead(
      [new Vector2(30.87 * sign, 39.82), new Vector2(sign * 36.46, 39.55), ...spray],
      -0.62,
      0.68,
      gold,
      true,
    );
    const curl = Array.from({ length: 14 }, (_, i) => {
      const a = 0.46 + (0.29 * i) / 13;
      return new Vector2(sign * 50.5 * Math.cos(a), 50.5 * Math.sin(a));
    });
    mesh.bead(curl, -0.61, 0.5, copper, true);
  }
  return mesh.finish();
}

export function gearMoulds() {
  return {
    gearSpandrels: spandrels(),
    gearWall: masonry(),
    gearTiles: tiles(),
    gearTrim: roofTrim(),
    lightFrame: roofLight(false),
    lightGlass: roofLight(true),
    turbineDrum: drum(),
    starBezel: bezel(),
    starDial: dial(),
    race: race(),
    gearLintel: lintel(),
    gearMullion: mullion(),
  };
}
