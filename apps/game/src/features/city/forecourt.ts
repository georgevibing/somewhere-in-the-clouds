import { bronze, type District, gild, iron, yellow } from './foundry';
import { barrel, crate } from './harbour';
import { casting } from './station-moulds';

const STONE = 0xb68866,
  DARK = 0x5c423c,
  VERDIGRIS = 0x326163,
  HONEY = 0xe6a45e;
const white = 0xfff9f0;

// A paving stone has a slightly sunken seam with a bevel on all four
// edges. Map from metres on the ground, including the angled border.
export function pavingStone() {
  const mesh = casting();
  const edge = [
    [-0.5, -0.45],
    [-0.5, 0.45],
    [-0.47, 0.5],
    [0.47, 0.5],
    [0.5, 0.45],
    [0.5, -0.45],
    [0.47, -0.5],
    [-0.47, -0.5],
  ] as const;
  const profile = [
    [0.996, -1, 0.51],
    [0.996, -0.12, 0.55],
    [0.957, -0.012, 1.21],
    [0.92, 0, 1.01],
    [0, 0, 1.02],
  ] as const;
  mesh.grid(8, 4, (u, _v, j) => {
    const [x, z] = edge[Math.round(8 * u) % 8] ?? edge[0];
    const [w, y, light] = profile[j] ?? profile[0];
    return [x * w, y, z * w, 0xffffff, light, x * w * 0.78, z * w * 0.48 + y * 0.37];
  });
  return mesh.finish();
}

function standard(site: District, x: number, y: number, z: number) {
  site.add('lanternPost', white, x, y, z, 1, 1, 1, 'metal');
  site.add('cap', yellow, x, y + 3.55, z, 0.72, 1.59, 0.72, 'glow');
}

// The upper station is set into a grassy shoulder. Meet its doors above
// the turf and descend six risers to the curved passenger promenade.
export function promenade(site: District) {
  const { add, bar } = site;
  const level = -124.51;
  for (let i = -12; i <= 12; i++) {
    const x = 165 + i * 3;
    const edge = -966.3 - 0.006 * (x - 165) ** 2;
    const pitch = (edge + 990) / 11;
    for (let j = 0; j < 11; j++) {
      const border = Math.abs(i) === 4 || j === 9;
      const tint = border ? VERDIGRIS : (i + j) % 3 === 0 ? 0xab7956 : 0x91634f;
      add('flagstone', tint, x, level, -990 + pitch * (j + 0.5), 3, 2.1, pitch, 'paint');
    }
    const turn = Math.atan((x - 165) * 0.012);
    add('quayLedge', bronze, x, level - 0.22, edge + 0.75, 3.54, 0.68, 2.62, 'metal', 0, turn);
  }
  for (const s of [-1, 1]) {
    const x = 165 + 37.5 * s;
    const turn = (s * Math.PI) / 2;
    add('quayLedge', iron, x, level - 1.42, -981.88, 16.3, 2.33, 2.71, 'metal', 0, turn);
    add('quayLedge', bronze, x, level - 0.39, -981.88, 16.4, 0.63, 3.16, 'metal', 0, turn);
    for (let i = 0; i < 5; i++) {
      const z = -975.08 - 3.56 * i;
      add('stationColumn', white, x, level - 0.75, z, 0.84, 0.59, 0.78, 'metal');
      add('corbel', 0xb87543, x + 0.58 * s, level - 3.67, z, 1.08, 2.85, 1.61, 'metal', 0, turn);
      if (i !== 0) {
        add('baluster', white, x, level, z, 1.35, 1.13, 1.35, 'metal');
        add('spanRail', white, x, level - 0.81, z + 1.78, 0.36, 0.72, 1, 'metal', 0, turn);
      } else standard(site, x, level, z);
      if (i !== 4)
        for (const h of [0.51, 1.86])
          bar([x, level + h, z], [x, level + h, z - 3.56], 0.133, h < 1 ? iron : bronze);
    }
    // Side gates and benches either side of the wind rose.
    for (const z of [-977.7, -983.4]) {
      const x = 165 + s * 20.55;
      const yaw = -turn;
      for (const u of [-1, 1]) {
        add('corbel', iron, x, level, z + 1.94 * u, 0.49, 1.21, 1.47, 'metal', 0, yaw);
        add('rod', bronze, x + 0.44 * s, level + 1.37, z + 1.94 * u, 0.15, 2.77, 0.15, 'metal');
      }
      for (let j = 0; j < 3; j++) {
        add(
          'plank',
          0x945738,
          x + 0.46 * s,
          level + 1.58 + 0.48 * j,
          z,
          4.61,
          0.41,
          0.23,
          'timber',
          0,
          yaw,
        );
        add(
          'plank',
          0xb7794f,
          x + s * (0.37 - 0.52 * j),
          level + 1.22,
          z,
          4.84,
          0.23,
          0.471,
          'timber',
          0,
          yaw,
        );
      }
    }
    standard(site, 165 + s * 14.27, level, -978.78);
  }
  const front = -122.07;
  for (let i = 0; i < 8; i++) {
    const x = 165 + (i - 3.5) * 3;
    for (let row = 0; row < 4; row++)
      add(
        'flagstone',
        i === 0 || i === 7 ? DARK : STONE,
        x,
        front,
        -996.34 + 2.75 * row,
        3,
        2.8,
        2.75,
        'paint',
      );
    for (let step = 0; step < 6; step++) {
      const w = 3 + 0.135 * step;
      add(
        'flagstone',
        step % 2 === 0 ? 0xb48965 : 0xc19871,
        165 + (i - 3.5) * w,
        front - 0.354 * (step + 1),
        -986.2 + step * 1.04,
        w,
        2.48,
        1.04,
        'paint',
      );
    }
  }
  for (const s of [-1, 1]) {
    const x = 165 + s * 10.83;
    for (let step = 0; step <= 6; step += 2) {
      const y = front - 0.354 * step;
      const z = -987.21 + 1.04 * step;
      add('baluster', white, x, y, z, 1.66, 1.04, 1.66, 'metal');
    }
    for (let j = 1; j <= 3; j++)
      add('baluster', white, x, front, -987.21 - 2.73 * j, 1.66, 1.04, 1.66, 'metal');
    for (const h of [0.83, 1.66])
      bar([x, front + h, -987.21], [x, front + h, -995.4], 0.139, bronze);
    bar([x, front + 1.66, -987.21], [x, front - 0.46, -980.97], 0.152, bronze);
  }
  const z = -974.44;
  add('drum', VERDIGRIS, 165, level - 0.11, z, 5.34, 0.32, 5.34, 'metal');
  add('ring', HONEY, 165, level + 0.031, z, 4.95, 4.95, 0.7, 'metal', 0, 0, Math.PI / 2);
  add('wingedSun', white, 165, level + 0.074, z, 2.76, 2.76, 0.61, 'metal', 0, 0, -Math.PI / 2);
  add('cap', gild, 165, level + 0.125, z, 0.9, 0.11, 0.9, 'metal');
}

// A short freight apron meets the alley behind the station. Narrow brass
// runners show the pair of tracks used by the luggage trolleys.
export function serviceYard(site: District) {
  const { add, bar } = site;
  const y = -124.38;
  for (let i = -8; i <= 8; i++) {
    const x = 165 + i * 2.7;
    for (let j = 0; j < 4; j++)
      add(
        'flagstone',
        j === 3 ? DARK : (i + j) % 3 === 0 ? 0x98664d : 0x825c50,
        x,
        y,
        -1031.31 - j * 1.86,
        2.7,
        1.26,
        1.86,
        'paint',
      );
  }
  for (const s of [-1, 1]) {
    const x = 165 + s * 4.56;
    add('quayLedge', bronze, x, y + 0.135, -1031.99, 9.08, 0.38, 1.45, 'metal', 0, Math.PI);
    for (const offset of [-1, 1]) {
      const px = x + offset * 1.54;
      bar([px, y + 0.042, -1031.93], [px, y + 0.042, -1037.63], 0.079, bronze);
    }
    standard(site, 165 + s * 11.83, y, -1034.48);
    // Continue the path over the grass to the works beneath the wheel.
    // The treads descend to meet it, then a stripe of setts marks the kerb.
    for (let j = 0; j < 20; j++) {
      const h = y - Math.min(j + 1, 4) * 0.078;
      const pz = -1038.84 - j * 2.04;
      const centre = 165 + s * 1.94;
      add('flagstone', j % 3 === 0 ? 0x92674f : 0x80584a, centre, h, pz, 3.88, 0.96, 2.04, 'paint');
      add('flagstone', DARK, 165 + s * 4.29, h + 0.048, pz, 0.82, 1.08, 2.04, 'paint');
      if (j === 5 || j === 14) standard(site, 165 + s * 4.29, h + 0.07, pz);
    }
  }
  crate(site, 150.19, y, -1033.27, 2.22);
  crate(site, 147.81, y, -1033.19, 2.02);
  crate(site, 149.11, y + 2.2, -1033.21, 1.43);
  barrel(site, 180.23, y, -1033.07, 1.85);
  barrel(site, 182.13, y, -1033.24, 1.74);
}
