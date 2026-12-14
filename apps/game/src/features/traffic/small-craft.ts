import { attribute } from 'three/tsl';
import {
  type BufferGeometry,
  Float32BufferAttribute,
  type Group,
  PlaneGeometry,
  Quaternion,
  TorusGeometry,
  Vector3,
} from 'three/webgpu';
import {
  Assembly,
  BLUE,
  BRASS,
  INK,
  IRON,
  LIGHT,
  LINEN,
  type Paintworks,
  type Point,
  RED,
  SIDES,
  skin,
  TAU,
  WOOD,
} from './assembly';

// Keep one opaque batch per moving part. Each casting carries its own
// metalness and roughness so the walnut, steel and brass catch different light.
class Foundry extends Assembly {
  override add(
    shape: BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
    brightness = 1,
    fabric = false,
  ) {
    if (!fabric && color !== LIGHT) {
      const finish =
        color === BRASS
          ? [0.57, 0.44]
          : color === IRON
            ? [0.6, 0.48]
            : color === WOOD || color === LINEN
              ? [0.04, 0.84]
              : color === BLUE || color === RED
                ? [0.12, 0.57]
                : [0.31, 0.68];
      const data = new Float32Array(shape.getAttribute('position').count * 2);
      for (let j = 0; j < data.length; j += 2) data.set(finish, j);
      shape.setAttribute('surfaceFinish', new Float32BufferAttribute(data, 2));
    }
    super.add(shape, color, x, y, z, brightness, fabric);
  }

  // Revolve the bearing or collar about the actual strut, including the
  // return into its socket, so the highlight stays attached on a bank.
  socket(
    color: number,
    centre: Point,
    axis: Point,
    profile: [number, number, number?][],
    sides = 10,
  ) {
    const orient = new Quaternion().setFromUnitVectors(
      new Vector3(1, 0, 0),
      new Vector3(...axis).normalize(),
    );
    const casting = skin(profile.length - 1, sides, (i, _j, a) => {
      const [x, r, shade] = profile[i] ?? [0, 0];
      return [x, r * Math.sin(a), r * Math.cos(a), shade ?? 1];
    });
    this.add(casting.applyQuaternion(orient), color, ...centre);
  }
}

function rotor(paint: Paintworks, vertical: boolean) {
  const blades = new Foundry();
  const reach = vertical ? 2.24 : 4.49;
  const root = vertical ? 0.34 : 0.66;
  const grip = vertical ? 0.129 : 0.207;
  for (const sign of SIDES) {
    const axis: Point = vertical ? [0, sign, 0] : [sign, 0, 0];
    const collar: Point = vertical ? [0, sign * root, 0] : [sign * root, 0, 0];
    blades.socket(
      IRON,
      collar,
      axis,
      [
        [-1.58 * grip, grip * 0.9, 0.43],
        [-0.36 * grip, grip],
        [0.52 * grip, grip * 1.08, 1.3],
        [grip * 0.62, grip * 0.6, 0.57],
      ],
      8,
    );
    blades.socket(
      BRASS,
      collar,
      axis,
      [
        [-0.34 * grip, grip],
        [-0.28 * grip, grip * 1.16, 1.3],
        [0.2 * grip, grip * 1.17],
        [0.36 * grip, grip],
      ],
      8,
    );
    if (!vertical) blades.beam(INK, [sign * root, 0, 0.19], [sign * root, 0, 0.268], 0.07, 0.05, 6);
    // Each painted band shares the last cross section of its neighbour.
    // The thin rolled tip closes the foil without a transparent rotor disc.
    for (const [from, to, steps, color] of [
      [0, 0.745, 7, WOOD],
      [0.745, 0.792, 1, LINEN],
      [0.792, 0.832, 1, WOOD],
      [0.832, 0.857, 1, LINEN],
      [0.857, 1, 5, RED],
    ] as const) {
      const blade = skin(steps, 8, (i, _j, a) => {
        const u = from + ((to - from) * i) / steps;
        const span = root + (reach - root) * u;
        const rim = Math.sqrt(1 - u ** 10);
        const width = (0.037 + 0.086 * Math.sin(u * 2.83) ** 0.86) * reach * rim;
        const camber = (0.49 - u * 0.4) * Math.cos(a) * width;
        return [
          span,
          0.076 * Math.sin(a) * rim + camber,
          Math.cos(a) * width - 0.18 * u * u,
          0.69 + 0.49 * u + 0.14 * Math.sin(a),
        ];
      });
      if (vertical) blade.rotateZ(Math.PI / 2).rotateX(sign > 0 ? 0 : Math.PI);
      else if (sign < 0) blade.rotateY(Math.PI);
      blades.add(blade, color, 0, 0, 0);
      // The angled walnut foil is almost parallel to the projection used by
      // the castings. Run the grain along the moving blade's local span.
      const uv = blade.getAttribute('uv');
      const p = blade.getAttribute('position');
      for (let j = 0; j < p.count; j++) {
        uv.setXY(j, (vertical ? p.getY(j) : p.getX(j)) * 0.23, p.getZ(j) * 0.45);
      }
    }
  }
  const rotor = blades.finish(paint);
  rotor.name = vertical ? 'propeller' : 'rotor';
  return rotor;
}

function carriage(paint: Paintworks, kit: Assembly, vertical: boolean): Group {
  const metal = paint.metal.clone();
  const surface = attribute('surfaceFinish', 'vec2');
  metal.metalnessNode = surface.x;
  metal.roughnessNode = surface.y;
  const finishes = { ...paint, metal };
  const frame = kit.finish(finishes);
  const spinner = rotor(finishes, vertical);
  spinner.position.set(vertical ? -4.47 : 0, vertical ? 0 : 2.44, 0);
  frame.add(spinner);
  return frame;
}

export function gyro(paint: Paintworks) {
  const kit = new Foundry();
  kit.turn(
    IRON,
    0,
    0,
    0,
    [
      [-2.15, 0],
      [-2.1, 1.05],
      [-1.95, 1.15],
      [-1.49, 1.31],
      [-0.8, 1.46],
      [0.42, 1.48],
      [1.11, 1.36],
      [1.86, 1.09],
      [2.28, 0.66],
      [2.37, 0],
    ],
    22,
    true,
  );
  // A Fresnel lens, set into a stepped bezel. Each lip on the glass
  // picks out one warm concentric arc below the four guard ribs.
  const lens = [
    [-2.895, 0, 1.53],
    [-2.881, 0.215, 1.27],
    [-2.867, 0.258, 0.66],
    [-2.876, 0.273, 1.24],
    [-2.831, 0.394, 0.91],
    [-2.792, 0.49, 0.55],
    [-2.804, 0.517, 1.13],
    [-2.716, 0.636, 0.81],
    [-2.665, 0.694, 0.44],
    [-2.678, 0.706, 0.88],
    [-2.492, 0.803, 0.58],
    [-2.263, 0.85, 0.19],
  ] as const;
  const glass = skin(lens.length - 1, 18, (i, _j, a) => {
    const [x, r, shade] = lens[i] ?? lens[0];
    return [x, Math.sin(a) * r, Math.cos(a) * r, shade];
  });
  const uv = glass.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setY(i, 0.5);
  kit.add(glass, LIGHT, 0, 0, 0, 0.53);
  kit.turn(
    BRASS,
    0,
    0,
    0,
    [
      [-2.323, 0.773, 0.44],
      [-2.473, 0.822, 1.14],
      [-2.469, 0.897, 1.34],
      [-2.409, 0.926, 0.72],
      [-2.259, 0.939, 0.38],
    ],
    22,
    true,
  );
  kit.turn(
    IRON,
    0,
    0,
    0,
    [
      [-2.366, 0.908, 0.41],
      [-2.359, 1.096, 1.09],
      [-2.286, 1.179, 1.26],
      [-2.149, 1.189],
      [-2.097, 1.116, 0.55],
    ],
    22,
    true,
  );
  kit.hoop(0x9b694c, -2.14, 0, 0, 1.171, 0.057, 22);
  kit.hoop(RED, -1.617, 0, 0, 1.294, 0.108, 22);
  kit.hoop(0xaf6b43, -1.913, 0, 0, 1.196, 0.104, 22);
  kit.hoop(BRASS, -2.945, 0, 0, 0.25, 0.035, 16);
  for (const x of [-1.25, 1.16]) kit.hoop(BRASS, x, 0, 0, 1.378, 0.135);
  for (let i = 0; i < 8; i++) {
    const a = (TAU * i) / 8;
    const c = Math.cos(a),
      s = Math.sin(a);
    kit.beam(0x795238, [-2.24, 1.12 * s, 1.12 * c], [-1.26, 1.43 * s, 1.43 * c], 0.079, 0.105);
    kit.socket(
      BRASS,
      [-2.35, 1.031 * s, 1.031 * c],
      [-1, 0, 0],
      [
        [-0.012, 0.084, 0.43],
        [0.051, 0.091, 1.37],
        [0.073, 0.062],
        [0.069, 0, 0.45],
      ],
      6,
    );
  }
  for (const side of SIDES) {
    kit.pipe(
      0x683f27,
      [
        [-2.939, side * 0.227, 0],
        [-2.886, side * 0.42, 0],
        [-2.731, side * 0.7, 0],
        [-2.451, side * 0.864, 0],
      ],
      0.049,
      6,
    );
    kit.pipe(
      0x683f27,
      [
        [-2.939, 0, side * 0.227],
        [-2.886, 0, side * 0.42],
        [-2.731, 0, side * 0.7],
        [-2.451, 0, side * 0.864],
      ],
      0.049,
      6,
    );
    kit.beam(IRON, [0.83, 0.78, side * 0.73], [1.35, 1.51, side * 1.08], 0.235);
    kit.beam(BRASS, [1.34, 1.5, side * 1.08], [1.47, 1.58, side * 1.11], 0.27);
    kit.beam(BRASS, [-1.42, -0.45, side * 1.23], [1.34, -0.45, side * 1.23], 0.11);
    for (const x of [-0.88, -0.25, 0.38, 0.99])
      kit.globe(BRASS, x, -0.74, side * 1.11, 0.107, 0.107, 0.107, 6);
  }
  kit.turn(
    INK,
    0,
    0,
    0,
    [
      [1.31, 1.01],
      [1.44, 1.08],
      [1.61, 0.97],
      [1.82, 0.53],
      [1.85, 0],
    ],
    18,
  );
  kit.turn(
    BRASS,
    0,
    0,
    0,
    [
      [1.506, 0.974, 0.48],
      [1.545, 1.082, 1.12],
      [1.652, 1.066, 1.35],
      [1.7, 0.955, 0.59],
    ],
    18,
  );
  kit.turn(
    IRON,
    0,
    0,
    0,
    [
      [1.74, 0.51, 0.53],
      [1.857, 0.472, 1.19],
      [1.916, 0.339],
      [2.248, 0.263],
      [2.34, 0.401, 0.53],
    ],
    14,
  );
  kit.turn(
    0xb35e3a,
    0,
    0,
    0,
    [
      [1.86, 0.411, 0.52],
      [1.921, 0.488, 1.28],
      [2.015, 0.463],
      [2.091, 0.37, 0.62],
    ],
    14,
  );
  kit.turn(
    BRASS,
    0,
    0,
    0,
    [
      [2.059, 0.319],
      [2.098, 0.381, 1.18],
      [2.147, 0.372, 1.36],
      [2.167, 0.265, 0.48],
    ],
    12,
  );
  for (let i = 0; i < 10; i++) {
    const a = (TAU * i) / 10,
      c = Math.cos(a),
      s = Math.sin(a);
    kit.beam(INK, [1.033 * c, 1.604, 1.033 * s], [1.095 * c, 1.604, 1.095 * s], 0.042, 0.035, 5);
  }
  kit.turn(
    BRASS,
    0,
    2.44,
    0,
    [
      [-0.23, 0.27],
      [-0.15, 0.43],
      [0.06, 0.46],
      [0.13, 0.35],
      [0.17, 0.19],
      [0.2, 0],
    ],
    14,
  );
  kit.beam(RED, [0, 2.55, 0], [0, 2.68, 0], 0.29, 0.19, 12);
  kit.beam(IRON, [0, 2.654, 0], [0, 2.74, 0], 0.123, 0.103, 6);
  for (let j = 0; j < 7; j++) {
    const q = (TAU * j) / 7;
    kit.beam(
      INK,
      [0.37 * Math.cos(q), 2.431, 0.37 * Math.sin(q)],
      [0.482 * Math.cos(q), 2.431, 0.482 * Math.sin(q)],
      0.044,
      0.039,
      6,
    );
  }
  for (const sign of SIDES) {
    kit.beam(0xb05d3c, [-0.54, 1.58, sign * 0.27], [-0.28, 2.33, sign * 0.21], 0.085, 0.055);
    kit.beam(0xb05d3c, [0.54, 1.58, sign * 0.27], [0.28, 2.33, sign * 0.21], 0.085, 0.055);
  }
  kit.beam(INK, [1, 0, 0], [3.3, 0, 0], 0.55, 0.18);
  kit.globe(BRASS, 3.3, 0, 0, 0.38, 0.38, 0.38, 9);
  kit.hoop(IRON, 2.49, 0, 0, 0.37, 0.095, 10);
  kit.hoop(BRASS, 3.18, 0, 0, 0.39, 0.08, 12);
  kit.globe(LIGHT, 3.51, 0, 0, 0.26, 0.19, 0.19, 8);
  for (const side of SIDES) {
    for (const x of [-0.487, 0.487]) {
      kit.window(
        x,
        0.36,
        side * 1.459,
        side < 0 ? Math.PI : 0,
        0.904,
        0.87,
        x < 0 ? 0.52 : 0.325,
        16,
        x < 0 ? 0 : 1,
      );
      kit.beam(0x51342b, [x - 0.429, 0.53, side * 1.521], [x + 0.429, 0.53, side * 1.521], 0.027);
    }
    for (const h of [0.834, -0.147])
      kit.pipe(
        0xa5653e,
        [
          [-1.21, h, side * 1.11],
          [-0.93, h, side * 1.429],
          [0, h + 0.036, side * 1.532],
          [0.923, h, side * 1.429],
          [1.23, h, side * 1.008],
        ],
        0.089,
        12,
      );
    kit.beam(BRASS, [0, -0.152, side * 1.537], [0, 0.871, side * 1.537], 0.053);
    for (const x of [-0.942, 0, 0.942])
      kit.globe(BRASS, x, 0.846, side * (1.55 - 0.13 * Math.abs(x)), 0.084, 0.094, 0.092, 7);
    kit.pipe(
      0xba6137,
      [
        [1.04, -0.34, side * 1.39],
        [1.48, -0.31, side * 1.36],
        [1.74, 0.12, side * 1.173],
        [2.09, 0.31, side * 0.92],
        [2.34, 0.37, side * 0.26],
      ],
      0.094,
      10,
    );
    for (let i = 0; i < 4; i++) {
      kit.beam(
        INK,
        [1.34 + i * 0.13, 0.12, side * (1.323 - 0.061 * i)],
        [1.46 + i * 0.13, 0.52, side * (1.193 - 0.066 * i)],
        0.051,
        0.036,
        6,
      );
    }
    kit.beam(INK, [1.14, 1.21, side * 0.935], [1.24, 1.34, side * 1], 0.269, 0.25, 10);
    kit.beam(INK, [1.41, 1.56, side * 1.108], [1.5, 1.64, side * 1.153], 0.174, 0.193, 10);
    kit.pipe(
      0xc97441,
      [
        [-1.119, -0.46, side * 1.277],
        [-0.817, -0.719, side * 1.354],
        [-0.55, -0.94, side * 1.277],
        [0.58, -0.943, side * 1.222],
        [0.891, -0.69, side * 1.309],
        [1.098, -0.468, side * 1.231],
      ],
      0.064,
      13,
    );
    for (const x of [-0.43, 0.43])
      kit.beam(
        BRASS,
        [x - 0.058, -0.954, side * 1.265],
        [x + 0.058, -0.954, side * 1.265],
        0.105,
        0.105,
      );
    kit.pipe(
      IRON,
      [
        [-1.905, -1.556, side * 0.94],
        [-1.69, -1.86, side * 0.94],
        [-1.26, -1.9, side * 0.94],
        [1.35, -1.9, side * 0.94],
        [1.59, -1.74, side * 0.94],
      ],
      0.131,
      12,
      8,
    );
    for (const end of SIDES) {
      const shoe: Point = end < 0 ? [-1.905, -1.556, side * 0.94] : [1.59, -1.74, side * 0.94];
      kit.socket(
        BRASS,
        shoe,
        [end, 1.1, 0],
        [
          [-0.121, 0.122, 0.35],
          [-0.099, 0.159, 1.37],
          [-0.042, 0.158, 0.82],
          [0.07, 0.146],
          [0.142, 0.095, 1.28],
          [0.177, 0, 0.79],
        ],
        8,
      );
    }
    kit.globe(INK, 1.45, 1.56, side * 1.11, 0.21, 0.19, 0.17, 8);
    for (const x of [-0.87, 0.87]) {
      kit.beam(0xac653e, [x, -1, side * 0.44], [x, -1.9, side * 0.94], 0.133, 0.079);
      kit.turn(
        BRASS,
        x,
        -1.904,
        side * 0.94,
        [
          [-0.216, 0.121, 0.45],
          [-0.146, 0.176, 1.28],
          [-0.111, 0.162, 0.72],
          [0, 0.195, 1.28],
          [0.111, 0.162, 0.72],
          [0.146, 0.176, 1.31],
          [0.216, 0.121, 0.41],
        ],
        8,
        true,
      );
      kit.beam(INK, [x, -1.903, side * 1.092], [x, -1.903, side * 1.152], 0.08, 0.057, 6);
    }
  }
  return carriage(paint, kit, false);
}

const UPPER = 2.81;
const LOWER = -0.68;
const SHOULDER = 5.3;
const TIP = 1.26;
const tipSpan = (i: number) => SHOULDER + TIP * Math.sin((i / 7) * Math.PI * 0.5);

function wing(kit: Foundry, side: number, y: number) {
  // The rolled binding and each batten share exact samples with the cloth,
  // especially at the tight turn over the last red panel.
  function point(span: number, a: number): Point {
    const round = Math.sqrt(Math.max(0, 1 - (Math.max(0, span - SHOULDER) / TIP) ** 3));
    const s = Math.sin(a);
    const profile = 0.15 * (1 + 0.12 * Math.sin(span * 6));
    return [
      -1 + 0.07 * span - 1.57 * (1 - span * 0.029) * round * Math.cos(a),
      y + 0.009 * span ** 2 + (s * profile + 0.12 * s ** 2) * round,
      side * span,
    ];
  }
  for (const tip of [false, true]) {
    const steps = tip ? 7 : 12;
    const foil = skin(steps, 12, (i, _j, a) => {
      const span = tip ? tipSpan(i) : (SHOULDER * i) / steps;
      const theta = side > 0 ? a : Math.PI - a;
      return [...point(span, theta), 0.93 + 0.16 * Math.sin(a) + 0.085 * Math.cos(span * 6)];
    });
    kit.cloth(foil, tip ? RED : 0xdda865, 0, 0, 0, tip ? 1 : 4, 3);
  }
  const rim: Point[] = [];
  for (const span of [0, 1.08, 2.98, 4.71, SHOULDER]) rim.push(point(span, 0));
  for (let i = 1; i <= 7; i++) rim.push(point(tipSpan(i), 0));
  for (let i = 6; i >= 0; i--) rim.push(point(tipSpan(i), Math.PI));
  for (const span of [4.71, 2.98, 1.08, 0]) rim.push(point(span, Math.PI));
  const piping = skin(rim.length - 1, 6, (i, _j, a) => {
    const p = rim[i] as Point;
    const prev = rim[i - 1] ?? p,
      next = rim[i + 1] ?? p;
    const dx = next[0] - prev[0],
      dz = next[2] - prev[2];
    const radius = i <= 11 ? 0.078 : 0.049;
    const r = (radius * Math.cos(a)) / Math.hypot(dx, dz);
    return [p[0] - r * dz, p[1] + radius * Math.sin(a), p[2] + r * dx, 0.89 + 0.32 * Math.sin(a)];
  });
  kit.add(piping, BRASS, 0, 0, 0);
  const binding = piping.getAttribute('uv');
  for (let i = 0; i < binding.count; i++)
    binding.setXY(i, binding.getX(i) * 3.2, binding.getY(i) * 0.19);
  for (const span of [1.08, 2.98, 4.71, SHOULDER]) {
    kit.pipe(
      span === SHOULDER ? BRASS : WOOD,
      Array.from({ length: 7 }, (_, i) => point(span, (i * Math.PI) / 6)),
      0.052,
      7,
      5,
    );
    const [x, h, z] = point(span, 0);
    kit.beam(IRON, [x, h + 0.033, z], [x, h + 0.108, z], 0.057, 0.043, 5);
  }
  // Cotton pennants follow the dome of the red tip. Pick out a short
  // contrasting row of stitches on the adjacent load-bearing ribs.
  function stripe(
    centre: (u: number) => number,
    width: number,
    start: number,
    stop: number,
    steps: number,
    tint: number,
  ) {
    const patch = new PlaneGeometry(1, 1, steps, 1);
    const pos = patch.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const u = (i % (steps + 1)) / steps;
      const span = centre(u) + (i <= steps ? -side : side) * width * 0.5;
      const [x, h, z] = point(span, (start + (stop - start) * u) * Math.PI);
      pos.setXYZ(i, x, h + (steps === 1 ? 0.016 : 0.009), z);
    }
    patch.computeVertexNormals();
    kit.add(patch, tint, 0, 0, 0);
  }
  for (const offset of [0.287, 0.554])
    stripe(
      (u) => SHOULDER + offset + 0.22 * (1 - Math.abs(2 * u - 1)),
      0.109,
      0.19,
      0.81,
      10,
      LINEN,
    );
  for (const span of [1.08, 4.71, SHOULDER]) {
    for (let i = 0; i < 10; i++) {
      const t = 0.11 + i * 0.078;
      stripe(() => span - 0.088, 0.025, t, t + 0.038, 1, span === SHOULDER ? LINEN : WOOD);
    }
  }
}

export function scout(paint: Paintworks) {
  const kit = new Foundry();
  kit.turn(
    BLUE,
    0,
    0,
    0,
    [
      [-3, 1.14],
      [-2.5, 1.13],
      [-1.19, 1.08],
      [-0.48, 1.05],
      [0.74, 0.93],
      [1.69, 0.81],
      [3.3, 0.62],
      [4.18, 0.54],
      [4.8, 0.41],
      [4.98, 0.28],
    ],
    18,
    true,
  );
  // A hollow spun cowling rolls back on itself. The pushrods sit behind
  // its nose lip, so each spoke reads as hardware recessed into the shell.
  const cowl = [
    [-3.63, 0.73, 0.41],
    [-4.03, 0.74, 0.64],
    [-4.11, 0.83, 0.85],
    [-4.09, 0.96, 1.24],
    [-3.97, 1.042, 1.19],
    [-3.82, 1.096, 0.9],
    [-3.57, 1.153, 1.09],
    [-3.39, 1.18, 1],
    [-3.23, 1.177, 0.88],
    [-3.15, 1.14, 0.53],
    [-3.15, 0.92, 0.32],
  ] as const;
  const petals = skin(cowl.length - 1, 36, (i, j, a) => {
    const [x, r, light] = cowl[i] ?? cowl[0];
    const seam = i > 3 && i < 9 && j % 4 === 2;
    const curve = seam ? r - 0.041 : r + 0.009 * Math.cos(9 * a);
    return [x, Math.sin(a) * curve, Math.cos(a) * curve, (seam ? 0.57 : 1) * light];
  });
  kit.add(petals, RED, 0, 0, 0);
  kit.turn(
    INK,
    0,
    0,
    0,
    [
      [-3.89, 0],
      [-3.88, 0.69],
      [-3.73, 1.02],
      [-3.21, 1.12],
      [-3.14, 1.071],
      [-2.98, 1.093],
      [-2.71, 1.12],
    ],
    18,
    true,
  );
  kit.hoop(BRASS, -4.094, 0, 0, 0.884, 0.073, 24);
  kit.hoop(BRASS, -3.22, 0, 0, 1.156, 0.048, 20);
  for (const x of [-2.7, -1.15, 1.68, 3.46])
    kit.hoop(BRASS, x, 0, 0, 1.18 - (x + 2.7) * 0.096, 0.089);
  kit.hoop(0xf7ba68, -3.95, 0, 0, 1.05, 0.024, 24);
  for (let i = 0; i < 9; i++) {
    const a = Math.PI / 2 - (TAU * i) / 9,
      c = Math.cos(a),
      s = Math.sin(a);
    kit.beam(IRON, [-3.99, 0.26 * c, 0.26 * s], [-3.99, 0.71 * c, 0.71 * s], 0.07, 0.17, 6);
    kit.beam(BRASS, [-4.051, 0.16 * c, 0.16 * s], [-4.071, 0.72 * c, 0.72 * s], 0.032, 0.047, 5);
    kit.beam(
      BRASS,
      [-4.021, 0.586 * c, 0.586 * s],
      [-4.021, 0.652 * c, 0.652 * s],
      0.168,
      0.174,
      6,
    );
    // Flared exhaust ports have a dark return, a worn lip and a cast heel.
    kit.socket(
      IRON,
      [-3.612, 1.155 * c, 1.155 * s],
      [1, 0.25 * c, 0.25 * s],
      [
        [-0.113, 0.041, 0.42],
        [-0.056, 0.115, 1.23],
        [0.148, 0.107, 0.69],
        [0.219, 0.124, 1.61],
        [0.225, 0.084, 0.62],
        [0.172, 0.061, 0.19],
      ],
      7,
    );
    kit.globe(BRASS, -3.839, 1.098 * c, 1.098 * s, 0.056, 0.051, 0.051, 5);
    kit.beam(INK, [-4.139, 0.897 * c, 0.897 * s], [-4.186, 0.897 * c, 0.897 * s], 0.041, 0.031, 5);
  }
  kit.turn(
    BRASS,
    0,
    0,
    0,
    [
      [-4.96, 0],
      [-4.905, 0.13],
      [-4.74, 0.228],
      [-4.65, 0.27],
      [-4.62, 0.294],
      [-4.516, 0.31],
      [-4.38, 0.325],
      [-4.28, 0.27],
      [-4.12, 0.25],
      [-3.89, 0.41],
    ],
    14,
    true,
  );
  kit.hoop(0x70381d, -4.756, 0, 0, 0.209, 0.031, 14);
  kit.hoop(IRON, -4.63, 0, 0, 0.277, 0.053, 16);
  kit.hoop(IRON, -4.29, 0, 0, 0.291, 0.049, 16);
  kit.beam(IRON, [-4.999, 0, 0], [-4.87, 0, 0], 0.074, 0.108, 6);
  kit.globe(LIGHT, 4.91, 0, 0, 0.54, 0.37, 0.37, 9);
  kit.turn(
    INK,
    4.87,
    0,
    0,
    [
      [-0.29, 0.51],
      [-0.19, 0.57],
      [0.13, 0.55],
      [0.27, 0.42],
    ],
    14,
    true,
  );
  kit.hoop(BRASS, 5.08, 0, 0, 0.46, 0.075, 12);
  // The aft fin is a bent, cambered blade with inset fabric and a return
  // spar around its crest. The tailplanes echo the same cut at half depth.
  const fin = skin(13, 12, (i, _j, a) => {
    const u = i / 13;
    const chord = Math.sqrt(1 - u ** 4);
    return [
      u * 1.99,
      Math.sin(a) * 0.178 * chord,
      0.92 * chord * Math.cos(a) - 0.58 * u,
      0.8 + 0.25 * u,
    ];
  });
  kit.cloth(fin.rotateZ(Math.PI / 2).rotateY(-Math.PI / 2), RED, 3.98, 0, 0, 2, 2);
  kit.pipe(
    BRASS,
    [
      [3.13, 0.21, 0],
      [3.32, 0.87, 0],
      [3.77, 1.61, 0],
      [4.51, 1.98, 0],
      [5.03, 1.81, 0],
      [5.24, 1.28, 0],
      [4.93, 0.09, 0],
    ],
    0.082,
    16,
  );
  kit.globe(LINEN, 4, 0, 0, 0.98, 0.12, 2.35);
  for (const side of SIDES) {
    kit.add(new TorusGeometry(0.224, 0.043, 5, 12), LINEN, 4.32, 1.25, side * 0.156);
    kit.globe(BRASS, 4.32, 1.25, side * 0.17, 0.104, 0.11, 0.056, 7);
    kit.pipe(
      BRASS,
      [
        [3.05, 0, side * 0.31],
        [3.22, 0, side * 1.34],
        [3.55, 0, side * 2.08],
        [4, 0, side * 2.36],
        [4.51, 0, side * 2.04],
        [4.82, 0, side * 1.14],
        [4.93, 0, side * 0.29],
      ],
      0.061,
      15,
    );
    kit.beam(INK, [4.34, 0.98, side * 0.14], [4, 0.08, side * 1.72], 0.036, 0.043, 5);
    kit.pipe(
      0xa25c36,
      [
        [-2.71, 0.22, side * 1.11],
        [-2.53, 0.44, side * 1.203],
        [-1.71, 0.53, side * 1.083],
        [-1.07, 0.23, side * 1.04],
      ],
      0.097,
      9,
    );
    kit.beam(BRASS, [-2.26, 0.482, side * 1.18], [-2.14, 0.509, side * 1.16], 0.131, 0.138);
    for (const x of [1.32, 2.11, 2.85])
      kit.globe(BRASS, x, 0, side * (1.088 - x * 0.139), 0.068, 0.069, 0.089, 6);
  }
  kit.add(
    new TorusGeometry(0.58, 0.093, 6, 16).scale(1.11, 1, 1).rotateX(Math.PI / 2),
    BRASS,
    -0.175,
    1.014,
    0,
  );
  kit.globe(WOOD, -0.175, 0.93, 0, 0.72, 0.24, 0.63, 10);
  kit.globe(0xe5a46f, -0.223, 1.427, 0, 0.37, 0.418, 0.389, 10);
  kit.globe(INK, -0.126, 1.62, 0, 0.4, 0.364, 0.408, 10);
  kit.globe(0xe73929, -0.162, 1.183, 0, 0.436, 0.15, 0.466, 10);
  kit.globe(0xf8b364, -0.571, 1.425, 0, 0.136, 0.082, 0.103, 7);
  kit.pipe(
    WOOD,
    [
      [-0.468, 1.66, 0],
      [-0.326, 1.926, 0],
      [-0.114, 1.979, 0],
      [0.174, 1.849, 0],
      [0.263, 1.56, 0],
    ],
    0.025,
    10,
    5,
  );
  kit.pipe(
    INK,
    [
      [-0.557, 1.337, -0.096],
      [-0.58, 1.315, 0],
      [-0.557, 1.337, 0.096],
    ],
    0.014,
    4,
    4,
  );
  for (const [from, to, color, steps] of [
    [0, 0.776, RED, 7],
    [0.776, 0.821, LINEN, 1],
    [0.821, 1, RED, 4],
  ] as const) {
    const silk = skin(steps, 6, (i, _j, a) => {
      const u = from + ((to - from) * i) / steps;
      const r = Math.sqrt(1 - u ** 12);
      return [
        u * 1.961 - 0.266,
        1.214 + 0.125 * r * Math.sin(a) + 0.093 * Math.sin(7 * u),
        0.283 + 0.044 * r * Math.cos(a) + 0.087 * Math.sin(10 * u),
        0.86 + 0.23 * Math.sin(a),
      ];
    });
    kit.cloth(silk, color, 0, 0, 0, to - from, 0.47);
  }
  for (const side of SIDES) {
    kit.globe(BRASS, -0.528, 1.557, side * 0.195, 0.14, 0.172, 0.186, 8);
    kit.globe(0x274b62, -0.59, 1.555, side * 0.216, 0.113, 0.122, 0.13, 7);
    kit.globe(LINEN, -0.681, 1.59, side * 0.25, 0.021, 0.028, 0.03, 5);
    kit.beam(WOOD, [-0.412, 1.565, side * 0.311], [-0.063, 1.53, side * 0.392], 0.057);
    kit.beam(BRASS, [-0.057, 1.467, side * 0.359], [-0.057, 1.467, side * 0.435], 0.138, 0.097, 8);
    for (const y of [LOWER, UPPER]) wing(kit, side, y);
    for (const span of [1.08, 4.71]) {
      kit.beam(
        IRON,
        [-2.36 + span * 0.11, UPPER + 0.064 + 0.009 * span ** 2, span * side],
        [span < 2 ? -1.511 : -1, -0.59 + 0.009 * span ** 2, span * side],
        0.085,
      );
      kit.beam(
        IRON,
        [0.11, UPPER + 0.064 + 0.009 * span ** 2, span * side],
        [span < 2 ? -1.511 : -1, -0.59 + 0.009 * span ** 2, span * side],
        0.085,
      );
    }
    // Brass sockets seat the interplane V-struts in the ribs.
    for (const span of [1.08, 4.71]) {
      const h = 0.009 * span ** 2;
      for (const x of [-2.36 + span * 0.11, 0.11])
        kit.globe(0xc78242, x, UPPER - 0.047 + h, side * span, 0.175, 0.157, 0.168, 7);
      kit.globe(0xc78242, span < 2 ? -1.511 : -1, -0.456 + h, side * span, 0.229, 0.127, 0.159, 7);
      kit.beam(
        0xb9743e,
        [-2.48 + span * 0.11, UPPER - 0.01 + h, side * (span - 0.128)],
        [-2.48 + span * 0.11, UPPER - 0.01 + h, side * (span + 0.128)],
        0.111,
        0.116,
        7,
      );
    }
    const axle: Point = [-1.68, -1.85, side * 1.27];
    const inward: Point = [-1.68, -1.85, side * 1.064];
    const normal: Point = [0, 0, side];
    for (const x of [-2.442, -0.65])
      kit.beam(IRON, [x, -0.651, side * 0.42], inward, 0.097, 0.064, 7);
    kit.beam(BRASS, inward, axle, 0.116, 0.139, 7);
    kit.add(new TorusGeometry(0.365, 0.146, 7, 16), INK, ...axle);
    kit.socket(
      IRON,
      axle,
      normal,
      [
        [-0.144, 0.051, 0.42],
        [-0.111, 0.21, 0.67],
        [-0.061, 0.29],
        [0.101, 0.275, 1.38],
        [0.148, 0.212, 0.37],
        [0.108, 0.16, 0.43],
        [0.089, 0.052, 0.19],
      ],
      14,
    );
    kit.socket(
      BRASS,
      axle,
      normal,
      [
        [0.093, 0.148, 0.49],
        [0.149, 0.137, 1.37],
        [0.177, 0.093],
        [0.17, 0.047, 0.41],
      ],
      10,
    );
    kit.beam(
      INK,
      [axle[0], axle[1], side * 1.427],
      [axle[0], axle[1], side * 1.491],
      0.073,
      0.053,
      6,
    );
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6;
      const spoke = (r: number): Point => [
        -1.68 + r * Math.cos(a),
        -1.85 + r * Math.sin(a),
        side * 1.403,
      ];
      kit.beam(0xb66e46, spoke(0.118), spoke(0.23), 0.032, 0.022, 5);
    }
    kit.add(new TorusGeometry(0.361, 0.085, 5, 12), BRASS, 0.39, 0, side * 0.935);
    kit.globe(LIGHT, 0.39, 0, side * 0.91, 0.36, 0.36, 0.21, 10);
    kit.beam(INK, [0.39, -0.37, side * 1.11], [0.39, 0.37, side * 1.11], 0.045);
    kit.beam(INK, [0.04, 0, side * 1.11], [0.75, 0, side * 1.11], 0.045);
    kit.beam(BRASS, [-1, UPPER + 0.276, side * 4.68], [-1.511, -0.52, side * 1.08], 0.042);
    kit.beam(BRASS, [-1, UPPER + 0.064, side * 1.08], [-1, -0.36, side * 4.68], 0.042);
    kit.beam(IRON, [-2.1, 0.74, side * 0.51], [-2.1, 1.21, side * 0.7], 0.13);
    kit.beam(BRASS, [-2.1, 1.21, side * 0.7], [-2.1, 1.31, side * 0.7], 0.175);
  }
  return carriage(paint, kit, true);
}
