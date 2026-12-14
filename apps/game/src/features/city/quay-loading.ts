import { SplineCurve, Vector2 } from 'three/webgpu';
import { bronze, type District, gild, iron, wood } from './foundry';
import { casting } from './station-moulds';

const BRASS = 0xffc374,
  COPPER = 0xab673a,
  ENAMEL = 0x316469,
  SHADE = 0x291e27;
type Section = [width: number, rise: number, depth: number, colour: number];
type Mould = ReturnType<typeof casting>;

// Cargo is winched up against the back wall. A grooved sheave turns the
// cable out over the opening, with a forged hook parked below the spindle.
function pulley(mesh: Mould) {
  const section: [axial: number, radius: number, paint: number][] = [
    [0.31, 0, BRASS],
    [0.31, 0.085, COPPER],
    [0.264, 0.112, BRASS],
    [0.202, 0.115, SHADE],
    [0.184, 0.25, ENAMEL],
    [0.16, 0.342, BRASS],
    [0.091, 0.355, COPPER],
    [0, 0.281, iron],
    [-0.091, 0.355, COPPER],
    [-0.16, 0.342, BRASS],
    [-0.184, 0.25, ENAMEL],
    [-0.202, 0.115, SHADE],
    [-0.264, 0.112, BRASS],
    [-0.31, 0.085, COPPER],
    [-0.31, 0, BRASS],
  ];
  mesh.grid(16, section.length - 1, (u, _v, j) => {
    const [x, r, c] = section[j] as [number, number, number];
    const a = 2 * Math.PI * u;
    return [x, 5.48 + r * Math.sin(a), 1.2 + r * Math.cos(a), c];
  });
  mesh.grid(7, 6, (u, v) => {
    const a = (u * Math.PI) / 2,
      twist = 2 * Math.PI * v;
    const r = 0.32 + 0.039 * Math.cos(twist);
    return [-0.039 * Math.sin(twist), 5.48 + r * Math.sin(a), 1.2 + r * Math.cos(a), 0xad7542];
  });
  const hook = new SplineCurve([
    new Vector2(0, 4.14),
    new Vector2(-0.02, 3.98),
    new Vector2(-0.166, 3.82),
    new Vector2(-0.212, 3.67),
    new Vector2(-0.128, 3.496),
    new Vector2(0.081, 3.465),
    new Vector2(0.223, 3.603),
    new Vector2(0.253, 3.795),
  ]);
  mesh.grid(22, 8, (u, v) => {
    const point = hook.getPoint(u),
      tangent = hook.getTangent(u);
    const r = 0.084 * (1 - u ** 6),
      twist = v * Math.PI * 2;
    const w = r * Math.sin(twist);
    return [
      point.x - w * tangent.y,
      point.y + w * tangent.x,
      1.52 + r * Math.cos(twist),
      u > 0.71 ? BRASS : COPPER,
    ];
  });
}

// Work in the elevation of the rear wall, positive Z out. The springs of
// the lintel and the straight jambs share one section so there is no joint.
export function freightDoor() {
  const mesh = casting();
  const rim: Section[] = [
    [1.82, 0.912, -0.05, SHADE],
    [1.82, 0.912, 0.19, iron],
    [1.76, 0.84, 0.268, COPPER],
    [1.71, 0.78, 0.28, BRASS],
    [1.64, 0.694, 0.211, SHADE],
    [1.525, 0.606, 0.211, ENAMEL],
    [1.49, 0.555, 0.299, COPPER],
    [1.43, 0.47, 0.33, BRASS],
    [1.344, 0.371, 0.308, iron],
    [1.335, 0.369, 0.046, SHADE],
  ];
  mesh.grid(20, rim.length - 1, (u, _v, j) => {
    const [r, h, z, colour] = rim[j] as Section;
    const t = Math.PI * Math.max(0, Math.min(1, (20 * u - 1) / 18));
    return [r * Math.cos(t), u === 0 || u === 1 ? 0.13 : 2.84 + h * Math.sin(t), z, colour];
  });
  for (const sign of [-1, 1]) {
    // Brass portholes, with a dark gasket on the glass side.
    const bezel: [number, number, number][] = [
      [0.463, 0.136, SHADE],
      [0.45, 0.222, COPPER],
      [0.401, 0.26, BRASS],
      [0.338, 0.245, COPPER],
      [0.31, 0.198, SHADE],
      [0.309, 0.138, iron],
    ];
    mesh.grid(20, bezel.length - 1, (u, _v, j) => {
      const [r, z, c] = bezel[j] as [number, number, number];
      return [
        sign * 0.68 + r * Math.cos(u * 2 * Math.PI),
        2.294 + r * Math.sin(u * 2 * Math.PI),
        z,
        c,
      ];
    });
    for (const y of [0.55, 1.59, 2.911]) {
      // Forged hinge straps taper into a round nail head at the free end.
      mesh.grid(6, 4, (u, v) => {
        const t = sign === 1 ? u : 1 - u;
        const w = 0.055 + 0.068 * t + 0.022 * Math.cos(t * 2 * Math.PI);
        return [
          sign * (0.262 + 1.161 * t),
          y - w * Math.cos(v * Math.PI),
          0.148 + 0.081 * Math.sin(v * Math.PI),
          v === 0.5 ? 0x57494b : iron,
        ];
      });
    }
  }
  pulley(mesh);
  return mesh.finish();
}

export function loadingBay({ add, bar }: District, x: number, z: number) {
  add('quayFreight', 0xffffff, x, 0, z, 1, 1, 1, 'metal', 0, Math.PI);
  add('sill', iron, x, 0.1, z - 0.147, 3.66, 0.204, 0.67, 'metal');
  add('rod', bronze, x, 0.115, z - 0.46, 0.095, 2.78, 0.095, 'metal', Math.PI / 2);
  for (const sign of [-1, 1]) {
    const door = x + sign * 0.68;
    add('plank', wood, door, 1.657, z - 0.04, 1.338, 3.153, 0.248, 'timber');
    add('disc', 0xff9225, door, 2.294, z - 0.165, 0.361, 0.361, 0.05, 'glass');
    add('rod', iron, door, 2.294, z - 0.218, 0.029, 0.692, 0.029, 'metal');
    for (const y of [0.55, 1.59, 2.911]) {
      add('stud', gild, x + sign * 0.286, y, z - 0.229, 0.076, 0.076, 0.085, 'metal');
      add('stud', bronze, x + sign * 1.584, y, z - 0.268, 0.089, 0.089, 0.179, 'metal');
    }
    add(
      'quayLedge',
      bronze,
      x + 3.625 * sign,
      0.27,
      z + 0.06,
      4.09,
      0.52,
      0.5,
      'metal',
      0,
      Math.PI,
    );
    add('quayColumn', 0xffffff, x + sign * 5.22, 0.5, z + 0.187, 0.832, 0.807, 0.93, 'metal');
    add('collar', iron, x + sign * 0.188, 1.219, z - 0.246, 0.102, 0.134, 0.145, 'metal');
    add('rod', iron, door, 2.294, z - 0.222, 0.025, 0.688, 0.025, 'metal', Math.PI / 2);
    const axle = x + sign * 0.226;
    bar([axle, 5.48, z - 0.18], [axle, 5.48, z - 1.2], 0.083, iron);
    bar([x + sign * 0.92, 4.184, z - 0.18], [axle, 5.48, z - 1.2], 0.089, bronze);
    add('stud', gild, x + sign * 0.92, 4.104, z - 0.436, 0.137, 0.137, 0.18, 'metal');
  }
  add('rod', bronze, x - 0.04, 1.219, z - 0.271, 0.054, 0.783, 0.054, 'metal', Math.PI / 2);
  add('rod', iron, x, 1.731, z - 0.165, 0.044, 3.051, 0.051, 'metal');
  add('rod', iron, x, 5.928, z - 0.192, 0.104, 3.442, 0.105, 'metal');
  add('disc', iron, x, 5.48, z - 0.218, 0.61, 0.61, 0.215, 'metal');
  add('disc', bronze, x, 5.48, z - 0.344, 0.486, 0.486, 0.113, 'metal');
  bar([x, 5.794, z - 0.244], [x, 5.794, z - 1.2], 0.039, 0xad7542, 'paint');
  bar([x, 5.48, z - 1.52], [x, 4.12, z - 1.52], 0.039, 0xad7542, 'paint');
  add('collar', iron, x, 4.143, z - 1.52, 0.141, 0.25, 0.141, 'metal');
}
