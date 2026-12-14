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
                Math.sin(Math.PI * v) *
                  Math.sin(Math.PI * u) *
                  (-0.049 +
                    0.014 * Math.cos(u * 23 + v * 7 + i) +
                    0.009 * Math.sin(v * 18 + u * 5 + i)),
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
            flap.patch(
              7,
              1,
              (u, v) => toLocal(wingPoint(side, edge, 0.79 + 0.21 * u, v === 1)),
              bronze,
            );
          }
        }
      }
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
                0.006 - 0.018 * Math.sin((s - start) * 8 * Math.PI) + 0.012 * Math.sin(u * Math.PI),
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
      frame.rod(pos(start, 0.79), pos(end, 0.79), 0.027, leatherRim);
    }
    frame.patch(52, 1, (u, v) => wingPoint(side, u, 0, v === 1), oldGold);
    frame.patch(18, 1, (u, v) => wingPoint(side, 1, u, v === 1), red, 'paint');
    frame.pipe([pos(1, 0), pos(1, 0.17), pos(1, 0.45), pos(1, 0.8), pos(1, 1)], 0.047, bronze);
    for (let j = 0; j <= 8; j++) {
      const u = j / 8;
      const end = j >= 3 && j <= 7 ? 0.79 : 1;
      frame.patch(
        5,
        18,
        (a, b) => pos(u + (a - 0.5) * 0.014, b * end, 0.008 + 0.021 * Math.sin(a * Math.PI)),
        leatherRim,
        'paint',
      );
      frame.pipe(
        [pos(u, 0), pos(u, 0.12), pos(u, 0.21), pos(u, 0.43), pos(u, 0.69), pos(u, end)],
        0.034,
        oldGold,
        'metal',
        23,
      );
      frame.pipe(
        [bottom(u, 0), bottom(u, 0.21), bottom(u, 0.43), bottom(u, 0.69), bottom(u, end)],
        0.028,
        bronze,
        'metal',
        13,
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
    frame.rod([side * 0.65, -0.64, -0.71], [side * 1.55, -0.56, -0.63], 0.059, bronze);
    for (const v of [0.18, 0.74]) {
      frame.rod([side * 0.63, -0.69, -1.088], bottom(0.47, v), 0.048, iron);
      frame.rod([side * 1.55, -0.56, -0.63], bottom(0.29, v), 0.032, oldGold);
      frame.ball(bottom(0.47, v), [0.095, 0.079, 0.095], oldGold);
    }
  }
  return flaps;
}
const leatherRim = 0x9f4f2e;
