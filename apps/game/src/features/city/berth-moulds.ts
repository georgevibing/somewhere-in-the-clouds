import { casting, turned } from './station-moulds';

const IRON = 0x35272a,
  BRASS = 0xda9651,
  COPPER = 0x95512e,
  ENAMEL = 0x245057;

// A dovetail let into the mitre of selected timbers. The same casting
// turned through 90 degrees makes the heavier clips around the signal.
function dovetail() {
  const mould = casting();
  const front = [
    [-0.98, 0.34],
    [-0.86, 0.44],
    [0, 0.23],
    [0.86, 0.44],
    [0.98, 0.34],
  ] as const;
  const outline = [...front, ...front.map(([x, z]) => [-x, -z] as const)];
  const profile = [
    [1, -0.23, IRON],
    [1, -0.08, COPPER],
    [0.91, -0.02, BRASS],
    [0.79, -0.02, COPPER],
    [0.73, -0.045, IRON],
    [0.67, -0.035, ENAMEL],
  ] as const;
  mould.grid(outline.length, profile.length - 1, (u, _, j) => {
    const [x, z] = outline[Math.round(u * outline.length)] ?? front[0];
    const [scale, y, color] = profile[j] ?? profile[0];
    return [x * scale, y, z * scale, color];
  });
  // Bridge the narrow waist with an inset of blue-green enamel.
  const [inset, level] = profile[5];
  mould.grid(front.length - 1, 1, (u, v) => {
    const [x, z] = front[Math.round((front.length - 1) * u)] ?? front[0];
    return [x * inset, level, (1 - 2 * v) * z * inset, ENAMEL];
  });
  for (const end of [-1, 1]) {
    mould.grid(8, 3, (u, v) => {
      const a = u * Math.PI * 2;
      const r = v === 1 ? 0 : v > 0.5 ? 0.087 : 0.13;
      return [
        end * 0.442 + r * Math.sin(a),
        -0.05 + v * 0.079,
        r * Math.cos(a),
        v < 0.5 ? IRON : BRASS,
      ];
    });
  }
  return mould.finish();
}

export function berthMoulds() {
  // Measured up from the iron bed. Both lips rise just above the hot
  // enamel, with a dark channel between the glow and the worn edges.
  const berthRim = turned(
    [
      [-0.19, 12.43, IRON],
      [0.038, 12.43, IRON],
      [0.117, 12.31, COPPER],
      [0.127, 12.22, BRASS],
      [0.112, 12.12, IRON],
      [0.12, 12.02, ENAMEL],
      [0.165, 11.88, ENAMEL],
      [0.165, 11.27, ENAMEL],
      [0.18, 11.18, IRON],
      [0.281, 11.07, BRASS],
      [0.295, 10.96, COPPER],
      [0.276, 10.74, IRON],
      [0.173, 10.68, IRON],
      [0.173, 9.05, IRON],
      [0.307, 8.98, IRON],
      [0.316, 8.82, COPPER],
      [0.295, 8.72, BRASS],
      [0.284, 8.64, IRON],
      [0.284, 8.34, ENAMEL],
      [0.318, 8.24, BRASS],
      [0.321, 8.11, COPPER],
      [0.292, 8.04, IRON],
      [0.102, 8.04, IRON],
      [0.102, 0, IRON],
    ],
    72,
  );
  return { berthRim, dovetail: dovetail() };
}
