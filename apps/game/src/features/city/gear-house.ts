import { amber, bronze, type District, gild, iron, roof, tau, yellow } from './foundry';

const enamel = 0xffffff,
  soot = 0x5c342d,
  deep = 0x235157;
const back = Math.PI;

// All reveals use the glass as the depth datum. The same lead, rolled
// arch and graduated sill turn right round the end bays and the drum.
function windowBay(
  site: District,
  x: number,
  y: number,
  z: number,
  yaw: number,
  w: number,
  h: number,
  tint: number,
) {
  const nx = Math.sin(yaw),
    nz = Math.cos(yaw);
  const { add } = site;
  const depth = Math.max(6, h * 0.8);
  add(
    Math.abs(yaw) === back / 2 ? 'rebate' : 'surround',
    0xaa6c42,
    x,
    y,
    z,
    w,
    h,
    depth,
    'metal',
    0,
    yaw,
  );
  add('pane', tint, x, y, z, w, h, 1, 'glass', 0, yaw);
  add('sash', enamel, x + nx * 0.04, y, z + nz * 0.04, w / 3.25, h / 6.62, 1, 'metal', 0, yaw);
  const key = y + 0.59 * h;
  add('key', 0xd6924d, x + nx * 0.42, key, z + nz * 0.42, w * 0.38, 1.87, 1.58, 'metal', 0, yaw);
  add('stud', deep, x + nx * 1.21, key, z + nz * 1.21, 0.42, 0.48, 0.27, 'metal', 0, yaw);
  add('stud', gild, x + nx * 1.31, key, z + nz * 1.31, 0.18, 0.21, 0.28, 'metal', 0, yaw);
  add(
    'sill',
    0x60423b,
    x - nx * 0.26,
    y - h * 0.54,
    z - nz * 0.26,
    1.66 * w,
    1.52,
    4.52,
    'metal',
    0,
    yaw,
  );
  add('ledge', bronze, x, y - h * 0.5, z, 1.69 * w, 0.4, 4.16, 'metal', 0, yaw);
}

// The three-quarter stair drum carries the turret to ground level. The dial
// reads from the mill yard, on the same axis as the wheel on the far face.
function clockTower(site: District) {
  const { add } = site;
  add('keep', 0x894637, 165, -87, -1125, 19.65, 78, 19.65, 'brick');
  add('turbineDrum', enamel, 165, 0, -1125, 1, 1, 1, 'metal');
  for (let i = -4; i <= 4; i++) {
    const a = back + (i * tau) / 15;
    const nx = Math.sin(a),
      nz = Math.cos(a);
    add(
      'corbel',
      0x8e5737,
      165 + 21.64 * nx,
      -59.81,
      -1125 + 21.64 * nz,
      2.1,
      7.62,
      4.42,
      'metal',
      0,
      a,
    );
    add('stud', gild, 165 + 24 * nx, -54, -1125 + 24 * nz, 0.52, 0.52, 0.38, 'metal', 0, a);
    if (Math.abs(i) === 4) continue;
    windowBay(
      site,
      165 + 21 * nx,
      -106.98,
      -1125 + 21 * nz,
      a,
      4.35,
      12.72,
      i === 2 ? 0x663121 : i === -1 ? 0x412429 : 0xf99443,
    );
  }
  for (const sign of [-1, 1]) {
    for (const i of [2.5, 3.5]) {
      const a = back + (sign * i * tau) / 15;
      const nx = Math.sin(a),
        nz = Math.cos(a);
      add(
        'gearMullion',
        enamel,
        165 + 20.1 * nx,
        -94,
        -1125 + 20.1 * nz,
        1.69,
        35,
        1.69,
        'metal',
        0,
        a,
      );
    }
    const a = back + (sign * 3 * tau) / 15;
    windowBay(
      site,
      165 + 20.83 * Math.sin(a),
      -76.15,
      -1125 + 20.83 * Math.cos(a),
      a,
      4.18,
      19.56,
      0xcc6c32,
    );
  }
  const cy = -76.17;
  add('disc', soot, 165, cy, -1136, 16.58, 16.58, 13, 'metal', 0, back);
  add('starBezel', enamel, 165, cy, -1149, 1, 1, 1, 'metal', 0, back);
  add('starDial', enamel, 165, cy, -1149, 1, 1, 1, 'metal', 0, back);
  for (let i = 0; i < 12; i++) {
    const a = (tau * i) / 12;
    const x = 165 + 15.04 * Math.sin(a),
      y = cy + 15.04 * Math.cos(a);
    add('stud', bronze, x, y, -1148.89, 0.71, 0.71, 0.61, 'metal', 0, back);
    add(
      'stud',
      i % 3 === 0 ? 0xffab45 : 0xff6a24,
      x,
      y,
      -1149.19,
      0.43,
      0.43,
      0.22,
      'glow',
      0,
      back,
    );
  }
  for (const [x, y, r] of [
    [-5.67, 5.1, 0.61],
    [3.57, -9.54, 0.75],
    [-9.04, -5.75, 0.51],
    [0, 0, 1.32],
  ] as const) {
    add('stud', gild, 165 + x, cy + y, -1149.07, r, r, 1.48, 'metal', 0, back);
    add(
      'ball',
      x === 0 ? amber : deep,
      165 + x,
      cy + y,
      -1149.81,
      r * 0.6,
      r * 0.6,
      r * 0.51,
      x === 0 ? 'glow' : 'metal',
    );
  }
}

function yardWing(site: District, side: number) {
  const { add } = site;
  const cx = 165 + side * 32;
  // Paired upper offices over one double-height work floor. The piers
  // flank the openings and take the large cornice down to the iron plinth.
  const levels = [-119, -100, -82.4, -55, -37, -20.4];
  for (const [i, y] of levels.entries()) {
    add(
      'gearLintel',
      enamel,
      cx,
      y,
      -1121.24,
      21,
      i === 0 || i === 5 ? 1.67 : 1.04,
      i === 5 ? 1.75 : 1,
      'metal',
      0,
      back,
    );
    const top = levels[i + 1];
    if (!top) break;
    const h = top - y,
      cy = (top + y) * 0.5 - 0.42;
    for (const sign of [-1, 1]) {
      add('gearMullion', enamel, cx + sign * 9.24, y, -1122.28, 1.48, h, 1.48, 'metal');
      if (i !== 2) {
        const tint = i + sign * side === 0 ? 0x472931 : i % 2 === 0 ? 0xde7137 : yellow;
        windowBay(site, cx + 3.71 * sign, cy, -1122.16, back, 4.31, 9.8, tint);
      }
    }
    if (i === 2) {
      windowBay(site, cx, cy, -1122.63, back, 9.34, 18.48, 0xff9834);
      // Service balconies bow around the work floor's fanlights.
      const ledge = cy - 9.61;
      add('sill', deep, cx, ledge, -1124.37, 15.2, 1.08, 6.91, 'metal', 0, back);
      for (let j = -4; j <= 4; j++) {
        const x = cx + j * 1.68;
        const z = -1127.4 + 0.078 * j * j;
        add('baluster', enamel, x, ledge + 0.47, z, 1.18, 1.26, 1.18, 'metal');
        if (Math.abs(j) === 4) {
          site.bar([x, ledge + 2.55, z], [x, ledge + 2.55, -1122.32], 0.13, gild);
        }
        if (j === 4) continue;
        const next = -1127.4 + 0.078 * (j + 1) ** 2;
        for (const y of [ledge + 1.04, ledge + 2.55]) {
          site.bar([x, y, z], [x + 1.68, y, next], 0.13, y > ledge + 2 ? gild : bronze);
        }
      }
      for (const sign of [-1, 1]) {
        add(
          'corbel',
          bronze,
          cx + 5.23 * sign,
          cy - 13.84,
          -1122.66,
          1.83,
          3.54,
          2.74,
          'metal',
          0,
          back,
        );
      }
    } else {
      add('gearMullion', enamel, cx, y, -1121.42, 0.64, h, 0.64, 'metal');
    }
  }
  add('gearLintel', enamel, cx, -122, -1120.64, 21, 3.27, 1, 'metal', 0, back);
  // A return at each end between the pilaster and stair tower.
  const yaw = (side * Math.PI) / 2;
  for (const [i, y] of levels.entries()) {
    add('gearLintel', enamel, 165 + side * 53.64, y, -1088.14, 8.67, 1.05, 0.58, 'metal', 0, yaw);
    const upper = levels[i + 1];
    if (upper)
      windowBay(
        site,
        165 + side * 55.03,
        (y + upper) * 0.5 - 0.53,
        -1088.76,
        yaw,
        3.16,
        i === 2 ? 15 : 9.23,
        i === 1 ? 0x513131 : 0xe98e37,
      );
  }
}

function front(site: District) {
  const { add } = site;
  add('race', enamel, 165, -74, -1074, 1, 1, 1, 'metal');
  for (const angle of [0, Math.PI])
    add('gearSpandrels', enamel, 165, -74, -1078.18, 1, 1, 1, 'metal', angle);
  for (let i = 0; i < 48; i++) {
    const a = (i * tau) / 48;
    const dx = Math.cos(a),
      dy = Math.sin(a);
    add(
      'key',
      i % 3 === 0 ? gild : bronze,
      165 + 45 * dx,
      -74 + 45 * dy,
      -1076.54,
      i % 3 === 0 ? 1.84 : 0.91,
      3.78,
      1.65,
      'metal',
      a - Math.PI / 2,
    );
    if (i % 3 === 0)
      add('stud', iron, 165 + 45 * dx, -74 + 45 * dy, -1075.77, 0.4, 0.4, 0.41, 'metal');
    if (i % 2 !== 0) continue;
    const x = 165 + 24 * dx,
      y = -74 + 24 * dy;
    add('ledge', bronze, x, y, -1077.26, 7.71, 1.61, 1.02, 'metal', a);
    add('ledge', i % 4 === 0 ? amber : 0x7f3621, x, y, -1076.72, 6.93, 1.05, 0.51, 'glow', a);
  }
  for (const sign of [-1, 1]) {
    const x = 165 + sign * 51;
    add('gearPier', enamel, x, 0, -1079, 1, 1, 1, 'metal');
    for (const y of [-60.9, -111]) {
      for (let j = -2; j <= 2; j++) {
        const a = j * 0.59,
          r = y === -111 ? 5.49 : 5.66;
        add(
          'stud',
          gild,
          x + r * Math.sin(a),
          y,
          -1079 + r * Math.cos(a),
          0.67,
          0.67,
          0.67,
          'metal',
          0,
          a,
        );
      }
    }
    add('gearLintel', enamel, 165 + sign * 33.15, -30.58, -1079.4, 26.87, 0.81, 1.69, 'metal');
    for (let i = 0; i < 5; i++) {
      const bay = 165 + sign * (43.15 - i * 5.24);
      add('arch', soot, bay, -26.26, -1081, 4.2, 8.67, 7, 'metal');
      windowBay(site, bay, -26.26, -1077.35, 0, 2.92, 6.54, yellow);
      add('gearMullion', enamel, bay + sign * 2.62, -30.33, -1078.32, 0.72, 8.81, 0.72, 'metal');
    }
  }
  for (const sign of [-1, 1]) {
    add('gearMullion', enamel, 165 + 19.5 * sign, -30.33, -1078.32, 0.77, 8.81, 0.77, 'metal');
    const y = -74 + sign * 50.38;
    add('disc', bronze, 165, y, -1078.26, 1.67, 1.67, 1.1, 'metal');
    add('stud', gild, 165, y, -1077.68, 1.28, 1.28, 0.57, 'metal');
    add('stud', deep, 165, y, -1077.42, 0.85, 0.85, 0.43, 'metal');
  }
  add('gearCrest', enamel, 165, -19, -1074.3, 1, 1, 1, 'metal');
  add('disc', iron, 165, -15.42, -1075.05, 3.56, 3.56, 1.8, 'metal');
  add('wingedSun', enamel, 165, -15.42, -1074.17, 2.4, 2.4, 3, 'metal');
  add('stud', gild, 165, -15.42, -1073.97, 1.3, 1.3, 1.27, 'metal');
  add('gearLintel', enamel, 165, -117, -1080.43, 104, 2.53, 2.32, 'metal');
}

export function gearHouse(site: District) {
  const { add } = site;
  add('gearWall', 0x925044, 165, 0, 0, 1, 1, 1, 'brick');
  add('gearTiles', roof, 165, 0, 0, 1, 1, 1, 'tile');
  add('gearTrim', enamel, 165, 0, 0, 1, 1, 1, 'metal');
  for (const sign of [-1, 1]) {
    const x = 165 + sign * 30;
    add('lightFrame', enamel, x, 0, 0, 1, 1, 1, 'metal');
    add('lightGlass', 0x653f33, x, 0, 0, 1, 1, 1, 'glass');
    yardWing(site, sign);
  }
  front(site);
  clockTower(site);
}
