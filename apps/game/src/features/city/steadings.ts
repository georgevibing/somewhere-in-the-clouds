import { bronze, type District, gild, iron, type Point, red, roof, tau, wood } from './foundry';
import { barrel } from './harbour';

/** Work clearings face out across the basin. Keep the furniture level but
 * bed each foot and each end of a fence rail in the actual summit mesh. */
export function steading(
  district: District,
  x: number,
  y: number,
  z: number,
  angle: number,
  kind: number,
  ground: (x: number, z: number) => number | undefined,
) {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const at = (u: number, h: number, v: number): Point => [
    x + c * u + s * v,
    y + h,
    z - s * u + c * v,
  ];
  const level = (u: number, v: number) => {
    const [px, , pz] = at(u, 0, v);
    return (ground(px, pz) ?? y) - y;
  };
  const add: District['add'] = (shape, tint, u, h, v, w, b, d, coat, roll, yaw = 0, pitch) =>
    district.add(shape, tint, ...at(u, h, v), w, b, d, coat, roll, angle + yaw, pitch);
  function post(u: number, v: number, top: number, width: number) {
    const bottom = level(u, v) - 0.28;
    if (bottom < top)
      add('box', wood, u, (bottom + top) / 2, v, width, top - bottom, width, 'timber');
  }

  function fence(points: [number, number][]) {
    let previous: Point | undefined;
    for (const [u, v] of points) {
      const top = level(u, v) + 1.53 + 0.12 * Math.sin(u * 2 + angle);
      post(u, v, top, 0.25);
      add('box', iron, u, top - 0.08, v, 0.268, 0.098, 0.268, 'metal');
      if (previous) {
        const [pu, ph, pv] = previous;
        const span = Math.hypot(u - pu, v - pv);
        const tilt = Math.atan2(top - ph, span);
        const turn = Math.atan2(pv - v, u - pu);
        for (const drop of [0.35, 0.83]) {
          add(
            'plank',
            0xc18a54,
            (u + pu) / 2,
            (top + ph) / 2 - drop,
            (v + pv) / 2,
            Math.hypot(span, top - ph) + 0.21,
            0.17,
            0.09,
            'timber',
            tilt,
            turn,
          );
        }
      }
      previous = [u, top, v];
    }
  }

  function hive(u: number, v: number, tint: number, boxes: number) {
    const base = level(u, v) + 0.69;
    for (const a of [-0.46, 0.46]) for (const b of [-0.37, 0.37]) post(u + a, v + b, base, 0.16);
    add('plank', wood, u, base, v, 1.36, 0.17, 1.21, 'timber');
    add('box', 0xd6aa63, u, base + 0.08, v + 0.7, 1.08, 0.077, 0.46, 'timber');
    for (let i = 0; i < boxes; i++) {
      const h = base + 0.28 + i * 0.4;
      add('plank', i % 2 ? tint : 0xffdd9d, u, h, v, 1.25, 0.4, 1.09, 'timber');
      add('box', 0x342628, u, h - 0.04, v + 0.547, i === 0 ? 0.86 : 0.43, 0.097, 0.024, 'timber');
      if (i) add('box', bronze, u, h + 0.035, v + 0.58, 0.53, 0.071, 0.12, 'metal');
    }
    const cap = base + 0.08 + boxes * 0.4;
    // Narrow courses close the gables under the copper flashing.
    for (let i = 0; i < 4; i++)
      add('box', 0xc58742, u, cap + i * 0.095 + 0.04, v, 1.2 - 0.28 * i, 0.095, 1.08, 'timber');
    for (const side of [-1, 1]) {
      // Straps keep the stack together in the crosswinds.
      add('box', bronze, u + side * 0.474, (base + cap) / 2, v, 0.061, cap - base, 1.117, 'metal');
      for (const h of [base + 0.22, cap - 0.126]) {
        add('disc', gild, u + side * 0.474, h, v + 0.556, 0.047, 0.047, 0.032, 'metal');
      }
      add('plank', roof, u + side * 0.389, cap + 0.195, v, 0.97, 0.14, 1.47, 'tile', -side * 0.53);
      add(
        'box',
        gild,
        u + side * 0.389,
        cap + 0.195,
        v + 0.727,
        0.97,
        0.155,
        0.052,
        'metal',
        -side * 0.53,
      );
    }
    add('disc', bronze, u, cap + 0.44, v, 0.087, 0.087, 1.58, 'metal');
  }

  function dovecote() {
    post(0, 0, 2.1, 0.44);
    add('collar', bronze, 0, 1.59, 0, 0.38, 0.34, 0.38, 'metal');
    add('rod', wood, 0, 2.08, 0, 1.08, 0.18, 1.08, 'timber');
    add('drum', 0xffda97, 0, 2.74, 0, 0.89, 1.18, 0.89, 'timber');
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8,
        dx = Math.sin(a),
        dz = Math.cos(a);
      const h = 2.64 + (i % 2) * 0.22;
      add('arch', 0x32232a, dx * 0.856, h, dz * 0.856, 0.34, 0.47, 0.13, 'timber', 0, a);
      add('box', red, dx * 0.99, h - 0.25, dz * 0.99, 0.51, 0.083, 0.41, 'timber', 0, a);
      if (i % 2 === 0)
        district.bar(at(0, 1.4, 0), at(dx * 0.9, 2.07, dz * 0.9), 0.073, wood, 'timber', true);
    }
    add('rod', bronze, 0, 3.32, 0, 1.11, 0.13, 1.11, 'metal');
    add('cupola', roof, 0, 3.34, 0, 1.19, 0.88, 1.19, 'tile');
    add('rod', gild, 0, 4.42, 0, 0.052, 0.62, 0.052, 'metal');
    add('ball', gild, 0, 4.73, 0, 0.093, 0.11, 0.093, 'metal');
    add('box', bronze, 0, 4.51, 0, 1.54, 0.067, 0.073, 'metal');
    add('cone', gild, 0.74, 4.51, 0, 0.16, 0.4, 0.072, 'metal', -Math.PI / 2);
    for (const side of [-1, 1])
      add('box', red, -0.65, 4.51 + side * 0.07, 0, 0.49, 0.15, 0.065, 'paint', -side * 0.27);

    // A shallow water dish stands just outside the shade of the roof.
    const u = -2.35,
      v = 1.34,
      h = level(u, v);
    add('bell', bronze, u, h + 0.38, v, 0.31, 1.14, 0.31, 'metal');
    add('collar', roof, u, h + 1.02, v, 0.74, 0.31, 0.74, 'metal');
    add('rod', 0x69adc0, u, h + 1.172, v, 0.654, 0.018, 0.654, 'metal');
  }

  function cart() {
    // One rigid axle. Sink the uphill wheel a little into the grass.
    const h = Math.min(level(-0.49, 0.92), level(-0.49, -0.92)) + 0.68;
    add('disc', iron, -0.49, h, 0, 0.104, 0.104, 2.2, 'metal');
    add('plank', wood, 0, h + 0.19, 0, 2.7, 0.23, 1.53, 'timber');
    for (const side of [-1, 1]) {
      const v = side * 0.92;
      add('ring', iron, -0.49, h, v, 0.64, 0.64, 1.17, 'metal');
      add('disc', bronze, -0.49, h, v, 0.19, 0.19, 0.26, 'metal');
      add('disc', gild, -0.49, h, side * 1.1, 0.109, 0.109, 0.079, 'metal');
      for (let i = 0; i < 5; i++)
        add('box', 0xc38d58, -0.49, h, v, 1.29, 0.085, 0.092, 'timber', (i * tau) / 10 + 0.18);
      post(1.06, side * 0.55, h + 0.17, 0.14);
      add('plank', wood, 2.01, h + 0.12, side * 0.55, 2.42, 0.14, 0.13, 'timber', 0.111);
      for (const end of [-1, 1])
        add('box', iron, end * 1.17, h + 0.52, side * 0.74, 0.11, 0.86, 0.17, 'metal');
      for (const row of [0.43, 0.72]) {
        add('box', red, 0, h + row, side * 0.71, 2.65, 0.24, 0.12, 'timber');
        add('box', 0xc2824d, side * 1.25, h + row, 0, 0.13, 0.24, 1.35, 'timber');
      }
    }
    for (let i = 0; i < 10; i++) {
      const u = ((i % 5) - 2) * 0.46 + 0.037 * Math.sin(i),
        v = (i < 5 ? -0.27 : 0.27) + 0.047 * Math.sin(i * 3),
        height = 0.354 + 0.052 * Math.cos(i * 2.7),
        top = h + 0.299 + 2 * height;
      add('ball', i % 3 ? 0xc94826 : 0xfdbc47, u, top - height, v, 0.278, height, 0.31);
      add('box', wood, u, top + 0.023, v, 0.04, 0.16, 0.045, 'timber', 0.42 * Math.sin(i));
      if (i % 3 === 0)
        add('ball', 0x748731, u + 0.079, top + 0.047, v, 0.126, 0.026, 0.065, 'paint', 0.31);
    }
  }

  if (kind === 0) {
    fence([
      [-4.2, 0.56],
      [-3.61, -2.16],
      [-0.74, -2.46],
      [2.5, -2.18],
    ]);
    hive(-1.61, 0.36, 0xe29b3c, 4);
    hive(0.78, -0.13, 0x6ab4ac, 3);
  } else if (kind === 1) {
    fence([
      [-3.69, -1.4],
      [-1.2, -2.6],
      [1.68, -2.91],
      [3.3, -1.1],
      [3.57, 1.84],
    ]);
    dovecote();
  } else {
    fence([
      [-3.75, -1.77],
      [-0.81, -2.6],
      [2.2, -2.51],
    ]);
    cart();
  }
  if (kind !== 1) {
    const u = kind === 0 ? 2.59 : -2.68;
    barrel(district, ...at(u, level(u, 0.88) - 0.07, 0.88), 1.18);
  }
}
