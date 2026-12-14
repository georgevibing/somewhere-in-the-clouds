import { Group } from 'three/webgpu';
import { boiler } from './boiler';
import { cockpit } from './cockpit';
import { wings } from './wings';
import {
  brass,
  bronze,
  cream,
  finishes,
  iron,
  leather,
  oldGold,
  type Point,
  red,
  TAU,
  Workshop,
} from './workshop';

function propeller(frame: Workshop) {
  // A fixed cast bell carries the propeller bearing. The radial flutes
  // taper into it, safely behind the spinning cuffs.
  frame.turn(
    [0, 0, -2.88],
    [0, 0, -1],
    [
      [-0.055, 0.524, 0.53],
      [0.035, 0.533, 0.92],
      [0.073, 0.506, 1.33],
      [0.086, 0.472, 0.77],
      [0.081, 0.426, 0.47],
      [0.113, 0.358, 0.62],
      [0.17, 0.32],
      [0.2, 0.262, 0.79],
      [0.23, 0.214, 0.74],
      [0.23, 0],
    ],
    iron,
    36,
  );
  frame.hoop([0, 0, -2.964], 0.47, 0.012, bronze);
  frame.hoop([0, 0, -3.04], 0.319, 0.031, oldGold);
  for (let i = 0; i < 16; i++) {
    frame.patch(
      5,
      5,
      (u, v) => {
        const a = (TAU * i) / 16 + 0.144 * u + 0.088 * v;
        const r = 0.483 - 0.161 * v;
        return [
          r * Math.cos(a),
          r * Math.sin(a),
          -2.955 - 0.061 * v * v - 0.031 * Math.sin(Math.PI * u),
        ];
      },
      i % 4 === 0 ? bronze : iron,
      'metal',
      (u) => 0.48 + 0.87 * Math.sin(u * Math.PI),
    );
  }
  const prop = frame.fork();
  prop.ball([0, 0, -0.045], [0.226, 0.226, 0.312], oldGold, 'metal', [0, 0, 0], 24);
  prop.hoop([0, 0, 0.026], 0.217, 0.03, brass);
  for (let i = 0; i < 3; i++) {
    const angle = (i * TAU) / 3;
    const dx = Math.cos(angle),
      dy = Math.sin(angle);
    // Twist the airfoil from a fat root to a rounded swept tip. Bands share
    // their end cross-sections, keeping the soft paint edges flush in motion.
    const blade = (u: number, t: number): Point => {
      const a = TAU * u;
      const r = 0.163 + 1.373 * t;
      const trim = Math.sqrt(1 - t ** 10);
      const width = (0.064 + 0.102 * Math.sin(Math.PI * t * 0.83) ** 1.37) * trim;
      const thickness = (0.057 - 0.033 * t) * trim;
      const pitch = 0.69 - 0.52 * t;
      const chord = width * Math.cos(a);
      const sweep = -0.083 * t ** 3 + 0.018 * Math.sin(Math.PI * t);
      const f = chord * Math.cos(pitch) + sweep;
      return [r * dx - f * dy, r * dy + f * dx, thickness * Math.sin(a) + chord * Math.sin(pitch)];
    };
    for (const [start, end, steps, tint] of [
      [0, 0.78, 15, leather],
      [0.78, 0.818, 2, cream],
      [0.818, 0.849, 2, leather],
      [0.849, 0.89, 2, cream],
      [0.89, 1, 7, red],
    ] as const) {
      prop.patch(
        13,
        steps,
        (u, v) => blade(u, start + (end - start) * v),
        tint,
        'paint',
        (u, v) => 0.91 + 0.17 * Math.cos(u * TAU) + 0.08 * Math.sin(v * 8),
      );
    }
    prop.turn(
      [dx * 0.187, dy * 0.187, 0],
      [dx, dy, 0],
      [
        [0, 0.079, 0.55],
        [0.048, 0.107, 1.3],
        [0.112, 0.093],
        [0.131, 0.097, 1.2],
        [0.137, 0.067, 0.5],
      ],
      oldGold,
      14,
    );
    prop.bolt([dx * 0.276, dy * 0.276, -0.094], [0, 0, -1], 0.029, iron);
  }
  prop.turn(
    [0, 0, -0.139],
    [0, 0, -1],
    [
      [0, 0.198, 0.59],
      [0.029, 0.222],
      [0.082, 0.191],
      [0.166, 0.152],
      [0.182, 0.126, 1.36],
      [0.21, 0.096],
      [0.216, 0.064, 0.66],
    ],
    iron,
    25,
  );
  prop.bolt([0, 0, -0.353], [0, 0, -1], 0.081, brass);
  const assembly = prop.bake('Propeller');
  assembly.position.z = -3.164;
  return assembly;
}

/** Metres, pilot facing local −Z. Animate entirely from the flight clock and controls. */
export function createAircraft() {
  const root = new Group();
  root.name = 'Steam courier';
  const materials = finishes();
  const frame = new Workshop(materials);
  const gears = boiler(frame);
  const { head, scarf } = cockpit(frame);
  const flaps = wings(frame);
  const rotor = propeller(frame);
  root.add(frame.bake('Airframe'), head, scarf, ...gears, ...flaps.map((f) => f.mesh), rotor);

  function update(
    time: number,
    throttle: number,
    bank: number,
    pitch: number,
    boost: number,
    revolution: number,
    recoil: number,
    spent: number,
    heat: number,
  ) {
    const power = Math.min(Math.max(throttle, 0), 1) + boost * 0.51;

    rotor.rotation.z = revolution;
    for (const gear of gears) gear.rotation.x = revolution * 0.086;
    for (const { mesh: flap, rest } of flaps) {
      flap.quaternion.copy(rest);
      flap.rotateX(-0.27 * bank * Math.sign(flap.position.x) - 0.27 * pitch);
    }
    head.rotation.set(
      0.046 * Math.sin(time * 2.7) + 0.19 * pitch - boost * 0.16 - recoil * 0.41 - spent * 0.26,
      -0.18 * Math.cos(time * 1.22) + bank * 0.42 - 0.08,
      -bank * 0.19,
    );
    scarf.rotation.set(
      0.034 +
        (0.077 + boost * 0.05) * Math.sin(time * 10) +
        0.039 * Math.sin(time * 13) +
        recoil * 0.29,
      0.082 * Math.cos(time * 7) + bank * 0.08,
      0.084 * Math.sin(time * 12),
    );
    materials.light.emissiveIntensity =
      (3.1 + power * 2.77 + Math.sin(time * 26) * 0.46) * (1 - spent * 0.95) * heat;
  }
  return { root, update };
}
