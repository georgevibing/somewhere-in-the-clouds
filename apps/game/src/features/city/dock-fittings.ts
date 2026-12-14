import { bronze, type District, gild, iron, red, tau, yellow } from './foundry';

export function lantern(site: District, x: number, y: number, z: number, scale: number) {
  const { add } = site,
    s = scale;
  add('rod', iron, x, y + 0.51 * s, z, 0.087 * s, s, 0.087 * s, 'metal');
  add('bell', bronze, x, y + 0.17 * s, z, 0.212 * s, 0.4 * s, 0.212 * s, 'metal');
  add('rod', bronze, x, y + s, z, 0.26 * s, 0.12 * s, 0.26 * s, 'metal');
  add('cap', yellow, x, y + 1.316 * s, z, 0.226 * s, 0.54 * s, 0.226 * s, 'glow');
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      add(
        'rod',
        iron,
        x + 0.14 * s * a,
        y + 1.312 * s,
        z + 0.14 * s * b,
        0.019 * s,
        0.536 * s,
        0.019 * s,
        'metal',
      );
  add('cone', iron, x, y + 1.71 * s, z, 0.344 * s, 0.31 * s, 0.344 * s, 'metal');
  add('ball', gild, x, y + 1.89 * s, z, 0.064 * s, 0.096 * s, 0.064 * s, 'metal');
}

export function badge(site: District, x: number, y: number, z: number, scale: number) {
  const { add } = site,
    s = scale;
  add('ring', gild, x, y, z, s, s, s, 'metal');
  add('disc', gild, x, y, z, s * 0.24, s * 0.24, s * 0.17, 'metal');
  for (let i = 0; i < 10; i++) {
    const a = (i * tau) / 10;
    add(
      'box',
      gild,
      x + 1.175 * s * Math.cos(a),
      y + 1.175 * s * Math.sin(a),
      z,
      0.34 * s,
      0.27 * s,
      0.21 * s,
      'metal',
      a,
    );
    if (!(i % 2))
      add(
        'box',
        gild,
        x + 0.5 * s * Math.cos(a),
        y + 0.5 * s * Math.sin(a),
        z,
        s,
        0.124 * s,
        0.075 * s,
        'metal',
        a,
      );
  }
}

export function standard(site: District, x: number, y: number, z: number, s: number) {
  const { add, bar } = site;
  bar([x - s * 0.8, y, z], [x + s * 0.8, y, z], s * 0.06, gild);
  add('flag', 0x812823, x, y, z - 0.057 * s, 1.08 * s, 1.052 * s, s);
  add('flag', red, x, y, z, s, s, s);
  for (const sign of [-1, 1]) {
    add('ball', gild, x + 0.799 * s * sign, y, z, 0.115 * s, 0.112 * s, 0.119 * s, 'metal');
    add(
      'ring',
      bronze,
      x + 0.442 * s * sign,
      y - 0.03 * s,
      z,
      0.115 * s,
      0.133 * s,
      0.23 * s,
      'metal',
      0,
      Math.PI / 2,
    );
    for (let i = 0; i < 5; i++) {
      const v = i * 0.49;
      add(
        'plank',
        0xde9953,
        x + (sign * 0.537 - 0.04 * v * v) * s,
        y - s * (0.296 + v),
        z + s * (0.052 + v * v * 0.048),
        0.024 * s,
        0.431 * s,
        0.02 * s,
        'metal',
        -0.107 * v,
      );
    }
  }
  badge(site, x - 0.052 * s, y - 1.17 * s, z + 0.119 * s, s * 0.327);
}
