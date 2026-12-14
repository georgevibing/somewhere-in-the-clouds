import { Quaternion, Vector3 } from 'three/webgpu';
import {
  brass,
  bronze,
  coal,
  cream,
  iron,
  oldGold,
  type Point,
  red,
  steel,
  TAU,
  type Workshop,
} from './workshop';

function wingPoint(side: number, span: number, chord: number, top: boolean, offset = 0): Point {
  const taper = 1 - 0.174 * span - 0.089 * span ** 4;
  const length = 2.29 * taper;
  const scallop = Math.sin(Math.PI * 8 * span) ** 2;
  const z =
    -2.733 + Math.max(0, span) ** 1.21 * 1.641 + length * chord - 0.165 * scallop * chord ** 5;
  const camber = Math.sin(chord * Math.PI);
  const nose = 0.042 + 0.19 * camber ** 0.77;
  // The seams scallop between battens. Near the trailing edge the cloth gathers
  // where it was pulled tight, leaving short alternating folds at the stitching.
  const roll = 0.01 * Math.sin(chord * 14 + span * 17 + side) * Math.cos(span * 8);
  const ripple = 0.023 * chord ** 3 * Math.sin(span * TAU * 26 + chord * 6 + side);
  const y =
    0.019 -
    0.199 * span ** 2 +
    0.039 * camber -
    0.046 * scallop * chord ** 2 +
    (top ? 1 : -1) * taper * (nose + offset) +
    roll +
    ripple;
  const x = 0.821 + 4.953 * span - 0.225 * span ** 8 * (2 * chord - 1) ** 2;
  return [side * x, y, z];
}

const pucker = (i: number, u: number, v: number) =>
  Math.sin(Math.PI * v) *
  Math.sin(Math.PI * u) *
  (-0.049 + 0.014 * Math.cos(u * 23 + v * 7 + i) + 0.009 * Math.sin(v * 18 + u * 5 + i));

/** Sew alternating panels onto curved ribs, leaving the trailing flaps free to move. */
export function wings(frame: Workshop) {
  const flaps = [];
  for (const side of [-1, 1]) {
    const pos = (u: number, v: number, offset = 0) => wingPoint(side, u, v, true, offset);
    const bottom = (u: number, v: number, offset = 0) => wingPoint(side, u, v, false, offset);
    const flap = frame.fork();
    const origin = pos(0.375, 0.79);
    const pivot = new Vector3(...origin);
    const axis = new Vector3(...pos(0.875, 0.79)).sub(pivot).multiplyScalar(side).normalize();
    const orientation = new Quaternion().setFromUnitVectors(new Vector3(1, 0, 0), axis);
    const inverse = orientation.clone().invert();
    const toLocal = (point: Point): Point =>
      new Vector3(...point).sub(pivot).applyQuaternion(inverse).toArray();
    for (let i = 0; i < 8; i++) {
      const start = i / 8,
        end = (i + 1) / 8;
      const c = i === 0 || i === 4 || i === 7 ? red : i % 2 === 0 ? 0xe7be87 : cream;
      for (const [a, b, tint] of [
        [0, 0.233, red],
        [0.233, 0.79, c],
        [0.79, 1, c],
      ] as const) {
        const moving = a === 0.79 && i >= 3 && i !== 7;
        const target = moving ? flap : frame;
        for (const surface of [pos, bottom])
          target.patch(
            12,
            surface === bottom ? 6 : b === 0.79 ? 10 : 7,
            (u, v) => {
              const p = surface(
                start + (end - start) * u,
                a + (b - a) * v,
                // Fade the folds into the seams so both sides meet the solid rim.
                pucker(i, u, v),
              );
              return moving ? toLocal(p) : p;
            },
            tint,
            'textile',
            (u, v) => {
              const rim = Math.min(u, 1 - u);
              return (
                (rim < 0.03 ? 0.72 : rim < 0.1 ? 1.13 : 1) *
                (0.88 + 0.12 * Math.sin(Math.PI * v)) *
                (0.99 + 0.07 * Math.sin(u * 19 - v * 6 + i))
              );
            },
          );
        if (moving) {
          frame.patch(
            12,
            1,
            (u, v) => wingPoint(side, start + (end - start) * u, 0.788, v === 1),
            leatherRim,
            'paint',
          );
          flap.patch(
            12,
            1,
            (u, v) => toLocal(wingPoint(side, start + (end - start) * u, 0.79, v === 1)),
            bronze,
          );
          for (const edge of [start, end]) {
            if (edge === start || i === 6) {
              flap.rod(toLocal(pos(edge, 0.79)), toLocal(pos(edge, 1)), 0.03, oldGold);
              const p = pos(edge, 0.983);
              flap.bolt(toLocal(p), [0, 1, 0], 0.065, iron);
              flap.rod(toLocal(bottom(edge, 0.985)), toLocal(p), 0.086, oldGold, 'metal', 0.1, 10);
            }
            // The four moving panels share a single volume. Cap both ends
            // of the flap and the exposed cheeks of the stationary wing.
            if (edge === 0.375 || edge === 0.875) {
              flap.patch(
                7,
                1,
                (u, v) => toLocal(wingPoint(side, edge, 0.79 + 0.21 * u, v === 1)),
                bronze,
              );
              frame.patch(
                7,
                1,
                (u, v) =>
                  wingPoint(
                    side,
                    edge + (edge === 0.375 ? -0.001 : 0.001),
                    0.79 + 0.21 * u,
                    v === 1,
                  ),
                leatherRim,
              );
            }
          }
        }
      }
      // The forward guard is pressed around the spar, with a bright bevel
      // between the red crown and the turned lower lip.
      const guard = (u: number, v: number): Point => {
        const s = start + u / 8;
        const t = Math.PI * v;
        const [x, y, z] = pos(s, 0);
        const underside = bottom(s, 0);
        const r = (y - underside[1]) * 0.5;
        return [x, y - r + (r + 0.009) * Math.cos(t), z + 0.008 - (r + 0.028) * Math.sin(t)];
      };
      frame.patch(7, 6, guard, i % 2 ? 0x8e3727 : red, 'paint', (_, v) =>
        v === 0.5 ? 1.33 : 0.91,
      );
      frame.patch(
        7,
        2,
        (u, v) => {
          const [x, y, z] = guard(u, 0.42 + v * 0.15);
          return [x, y, z - 0.007];
        },
        oldGold,
      );
      const joint = i >= 3 && i < 7 ? flap : frame;
      const point = (p: Point) => (joint === flap ? toLocal(p) : p);
      const contour = (t: number) => point(pos(start + t / 8, 1));
      joint.pipe(
        [0, 0.16, 0.33, 0.5, 0.66, 0.83, 1].map(contour),
        0.024,
        c === red ? leatherRim : 0xd9ad7f,
        'textile',
        14,
      );
      joint.patch(12, 1, (u, v) => point(wingPoint(side, start + u / 8, 1, v === 1)), leatherRim);
      // The folded hem follows the trailing edge and moves with the flap.
      joint.patch(
        12,
        3,
        (u, v) =>
          point(pos(start + u / 8, 0.95 + v * 0.046, -0.019 * Math.sin(u * Math.PI) + 0.012)),
        c === red ? 0xb15b3e : 0xe8c294,
        'textile',
      );
      for (let j = 0; j < 7; j++) {
        const s = start + (j + 0.64) * 0.017;
        joint.patch(
          2,
          2,
          (u, v) =>
            point(
              pos(
                s + 0.0023 * u,
                0.939 + 0.04 * v,
                0.02 - 0.014 * Math.sin((s - start) * 8 * Math.PI) + 0.01 * Math.sin(u * Math.PI),
              ),
            ),
          c === red ? 0xeeb483 : leatherRim,
          'textile',
        );
      }
      frame.patch(
        10,
        3,
        (u, v) => pos(start + u / 8, 0.22 + 0.027 * v, 0.015 - 0.017 * Math.sin(Math.PI * u)),
        leatherRim,
        'paint',
      );
      for (let j = 0; j < 11; j++) {
        const v = 0.26 + 0.047 * j;
        for (const m of [-1, 1]) {
          if (m === -1 && i === 0) continue;
          frame.patch(
            1,
            2,
            (a, b) =>
              pos(
                start + m * (0.009 + 0.003 * a),
                v + 0.026 * b,
                0.011 + 0.006 * Math.sin(b * Math.PI),
              ),
            m === -1 ? 0xc28754 : 0xeed4a5,
            'textile',
          );
        }
      }
      const mount = pos(start, 0.79);
      const stop = pos(end, 0.79);
      frame.rod(mount, stop, 0.027, leatherRim);
      if (joint === flap) {
        const axis = new Vector3(...stop).sub(new Vector3(...mount));
        const hub: Point = [
          mount[0] + axis.x * 0.5,
          mount[1] + axis.y * 0.5,
          mount[2] + axis.z * 0.5,
        ];
        // The knuckle and straps pivot with the moving cloth. The short pin
        // belongs to the fixed rear spar and continues through the knuckle.
        const pin: Point = [side, 0, 0];
        flap.turn(
          toLocal(hub),
          pin,
          [
            [-0.108, 0.031],
            [-0.092, 0.057, 1.3],
            [-0.076, 0.053, 0.68],
            [-0.065, 0.048],
            [0.064, 0.048],
            [0.076, 0.054, 0.62],
            [0.092, 0.057, 1.33],
            [0.108, 0.031],
          ],
          bronze,
          8,
        );
        flap.patch(
          3,
          5,
          (u, v) =>
            toLocal(
              pos(
                start + 0.0625 + (u - 0.5) * (0.018 - 0.011 * v),
                0.79 + 0.085 * v,
                pucker(i, 0.5 + (u - 0.5) * 0.12, (0.085 * v) / 0.21) +
                  0.017 +
                  0.011 * Math.sin(Math.PI * u),
              ),
            ),
          oldGold,
        );
      }
      frame.patch(
        8,
        3,
        (u, v) => bottom(start + u / 8, 0.225 + v * 0.039, 0.014 - 0.006 * Math.sin(Math.PI * u)),
        0x71372a,
        'paint',
      );
      if (i === 4) {
        // Paired cream chevrons are stitched into the middle red stripe.
        for (const y of [0.323, 0.44])
          for (const face of [pos, bottom]) {
            frame.patch(
              8,
              3,
              (u, v) => {
                const s = 0.11 + 0.78 * u;
                const chord =
                  y + 0.122 * Math.abs(2 * u - 1) + 0.053 * (1 - 0.52 * Math.abs(2 * u - 1)) * v;
                const t = (chord - 0.233) / (0.79 - 0.233);
                return face(start + s / 8, chord, pucker(i, s, t) + 0.021);
              },
              0xf3cb8b,
              'textile',
              (u, v) => 0.78 + 0.25 * Math.sin(v * Math.PI) + 0.07 * Math.sin(u * 19),
            );
          }
      }
    }
    // Close the root ahead of the bearing where the nose tapers away.
    frame.patch(
      24,
      2,
      (u, v) => {
        const [x, y, z] = pos(0, u);
        return [x - side * 0.033 * Math.sin(v * Math.PI), y + (bottom(0, u)[1] - y) * v, z];
      },
      leatherRim,
    );
    // The wingtip is a continuous rolled cap joining upper and lower skins.
    frame.patch(
      26,
      7,
      (u, v) => {
        const [x, y, z] = pos(1, u);
        const h = (y - bottom(1, u)[1]) * 0.5;
        const t = Math.PI * v;
        return [x + side * 0.084 * Math.sin(t), y - h + h * Math.cos(t), z];
      },
      0x9b3b2d,
      'paint',
      (_, v) => 0.68 + 0.61 * Math.sin(Math.PI * v),
    );
    frame.pipe(
      Array.from({ length: 10 }, (_, i) => {
        const [x, y, z] = pos(1, i / 9);
        return [x + side * 0.083, (y + bottom(1, i / 9)[1]) * 0.5, z];
      }),
      0.016,
      oldGold,
      'metal',
      16,
      6,
    );
    frame.pipe([pos(1, 0), pos(1, 0.17), pos(1, 0.45), pos(1, 0.8), pos(1, 1)], 0.047, bronze);
    for (let j = 0; j <= 8; j++) {
      const u = j / 8;
      const end = j >= 3 && j <= 7 ? 0.79 : 1;
      frame.patch(
        4,
        14,
        (a, b) => pos(u + (a - 0.5) * 0.014, b * end, 0.008 + 0.021 * Math.sin(a * Math.PI)),
        leatherRim,
        'paint',
      );
      frame.pipe(
        [pos(u, 0), pos(u, 0.12), pos(u, 0.21), pos(u, 0.43), pos(u, 0.69), pos(u, end)],
        0.034,
        oldGold,
        'metal',
        16,
        7,
      );
      frame.pipe(
        [bottom(u, 0), bottom(u, 0.21), bottom(u, 0.43), bottom(u, 0.69), bottom(u, end)],
        0.028,
        bronze,
        'metal',
        12,
        6,
      );
      for (const chord of [0.04, 0.294, end]) {
        const [x, y, z] = pos(u, chord);
        frame.turn(
          [x, y, z],
          [0, 1, 0],
          [
            [-0.106, 0.084, 0.42],
            [-0.086, 0.092],
            [-0.012, 0.094],
            [0.045, 0.092],
            [0.064, 0.074, 1.31],
            [0.068, 0.038, 0.61],
          ],
          oldGold,
          10,
        );
        frame.bolt([x, y + 0.065, z], [0, 1, 0], 0.048, iron);
      }
    }
    const action = flap.bake('Aileron');
    action.position.copy(pivot);
    action.quaternion.copy(orientation);
    flaps.push({ mesh: action, rest: orientation });
    for (const [chord, radius, tint] of [
      [0.031, 0.057, bronze],
      [0.293, 0.058, brass],
    ] as const)
      frame.pipe(
        Array.from({ length: 9 }, (_, i) => pos(i / 8, chord)),
        radius,
        tint,
      );
    const [lx, ly, lz] = pos(1, 0.025);
    frame.turn(
      [lx, ly, lz],
      [0, 1, 0],
      [
        [-0.115, 0.084, 0.55],
        [-0.103, 0.122],
        [0.047, 0.118],
        [0.086, 0.099, 1.45],
        [0.08, 0.058, 0.61],
      ],
      bronze,
    );
    frame.ball([lx, ly + 0.084, lz], [0.078, 0.06, 0.073], cream, 'light');
    for (let i = 0; i < 5; i++) {
      const angle = (i * TAU) / 5;
      frame.rod(
        [lx + 0.083 * Math.cos(angle), ly + 0.06, lz + 0.083 * Math.sin(angle)],
        [lx, ly + 0.15, lz],
        0.009,
        iron,
        'metal',
        0.009,
        5,
      );
    }
    frame.rod(
      [side * 0.59, 0.024, -1.31],
      [side * 1.14, 0.024, -1.31],
      0.52,
      coal,
      'metal',
      0.425,
      28,
    );
    frame.turn(
      [side * 1.14, 0.024, -1.31],
      [side, 0, 0],
      [
        [-0.145, 0.468, 0.62],
        [-0.122, 0.49],
        [-0.091, 0.503, 1.3],
        [0.045, 0.488],
        [0.078, 0.456, 1.33],
        [0.082, 0.395, 0.72],
        [0.026, 0.374, 0.47],
      ],
      iron,
      30,
    );
    frame.hoop([side * 1.2, 0.024, -1.31], 0.465, 0.018, steel, [0, Math.PI / 2, 0]);
    for (let i = 0; i < 15; i++) {
      const a = (i * TAU) / 15;
      frame.bolt(
        [side * 1.217, 0.024 + 0.426 * Math.cos(a), -1.31 + 0.426 * Math.sin(a)],
        [side, 0, 0],
        0.032,
        oldGold,
      );
    }
    frame.pipe(
      [
        [side * 0.48, -0.01, -2.36],
        [side * 0.86, 0.019, -2.31],
        [side * 1.13, 0.052, -1.7],
      ],
      0.14,
      oldGold,
    );
    // The telescoping underwing braces terminate at the battens. Short
    // flared sockets bridge the skin and the strut on both ends.
    const fork: Point = [side * 1.54, -0.62, -0.74];
    frame.rod([side * 0.48, -0.615, -0.71], fork, 0.086, bronze, 'metal', 0.052, 9);
    frame.turn(
      fork,
      [0, -1, 0],
      [
        [-0.104, 0.038],
        [-0.052, 0.072],
        [0.01, 0.091],
        [0.068, 0.086, 1.21],
        [0.084, 0.063, 0.41],
        [0.084, 0],
      ],
      iron,
      10,
    );
    frame.bolt([side * 1.54, -0.703, -0.74], [0, -1, 0], 0.046, brass);
    const hub: Point = [side * 0.53, -0.751, -1.088];
    for (const row of [0, 1]) {
      const root = row === 0 ? fork : hub;
      const radius = row === 0 ? 0.033 : 0.05;
      for (const v of [0.18, 0.74]) {
        const end = bottom(row === 0 ? 0.25 : 0.5, v);
        frame.rod(root, end, radius, row === 0 ? oldGold : iron, 'metal', radius, 8);
        const brace = new Vector3(...end).sub(new Vector3(...root)).normalize();
        frame.turn(
          end,
          brace.toArray(),
          [
            [-0.233, radius],
            [-0.21, radius * 1.49, 1.31],
            [-0.173, radius * 1.35, 0.67],
            [-0.12, radius * 1.3],
            [-0.068, 0.095],
            [-0.052, 0.105, 1.3],
            [0.02, 0.084],
            [0.042, 0.028],
          ],
          row === 0 ? iron : oldGold,
          8,
        );
        frame.turn(
          end,
          [0, -1, 0],
          [
            [-0.036, 0.106],
            [0.005, 0.132],
            [0.026, 0.117, 1.25],
            [0.045, 0.092, 0.76],
            [0.046, 0.024],
          ],
          bronze,
          10,
        );
        frame.bolt([end[0], end[1] - 0.055, end[2]], [0, -1, 0], 0.044, iron);
      }
    }
  }
  return flaps;
}
const leatherRim = 0x9f4f2e;
