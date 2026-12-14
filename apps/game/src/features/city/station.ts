import {
  amber,
  bronze,
  type District,
  gild,
  iron,
  type Point,
  red,
  roof,
  tau,
  yellow,
} from './foundry';

export function gearHouse(site: District) {
  const { add } = site;
  add('plank', 0x9b4e3b, 165, -73, -1102, 112, 106, 38, 'brick');
  add('disc', iron, 165, -74, -1081, 48, 48, 6, 'metal');
  add('ring', bronze, 165, -74, -1079, 44, 44, 13, 'metal');
  for (let i = 0; i < 48; i++) {
    const a = (i * tau) / 48;
    const dx = Math.cos(a),
      dy = Math.sin(a);
    add(
      'box',
      i % 3 === 0 ? gild : bronze,
      165 + 45 * dx,
      -74 + 45 * dy,
      -1076,
      3.7,
      i % 3 === 0 ? 1.7 : 0.87,
      2,
      'metal',
      a,
    );
    if (i % 2 === 0)
      add(
        'box',
        i % 4 === 0 ? amber : 0x7f3621,
        165 + 24 * dx,
        -74 + 24 * dy,
        -1077,
        7,
        1.13,
        0.95,
        'glow',
        a,
      );
  }
  for (const sign of [-1, 1]) {
    const x = 165 + sign * 51;
    add('gearPier', 0xffffff, x, 0, -1079, 1, 1, 1, 'metal');
    for (const y of [-60.9, -111]) {
      for (let j = -2; j <= 2; j++) {
        const a = j * 0.59;
        const r = y === -111 ? 5.49 : 5.66;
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
        );
      }
    }
    for (let i = 0; i < 5; i++) {
      const radius = 40 - i * 7.5;
      const bay = 165 + sign * radius;
      add('arch', bronze, bay, -27, -1081, 5.3, 9.5, 7, 'metal');
      add('surround', 0xb77b46, bay, -27, -1077.35, 3.68, 7.2, 5.7, 'metal');
      add('key', 0xd69551, bay, -22.82, -1077.09, 1.38, 1.76, 1.46, 'metal');
      add('pane', yellow, bay, -27, -1077.35, 3.68, 7.2, 1, 'glass');
      add('sill', iron, bay, -31, -1078.15, 5.67, 1.13, 3.8, 'metal');
      add('sill', gild, bay, -30.58, -1077, 5.81, 0.33, 1.79, 'metal');
    }
  }
  add('plank', roof, 165, -18.47, -1101, 112, 4, 44, 'tile');
  for (let i = -10; i <= 10; i++) {
    const x = 165 + 5.22 * i;
    add('box', bronze, x, -16.38, -1101, 0.64, 0.55, 44, 'metal');
  }
  add('gearCrest', 0xffffff, 165, -19, -1074.3, 1, 1, 1, 'metal');
  add('disc', iron, 165, -15.42, -1075.05, 3.56, 3.56, 1.8, 'metal');
  add('wingedSun', 0xffffff, 165, -15.42, -1074.17, 2.4, 2.4, 3, 'metal');
  add('stud', gild, 165, -15.42, -1073.97, 1.3, 1.3, 1.27, 'metal');
  add('sill', iron, 165, -119, -1081, 112, 4, 11, 'metal');
  add('sill', bronze, 165, -117, -1081, 113, 2, 12, 'metal');
}

// The western return faces the viaduct. Continue the clerestory and cornice
// along the short walls so the hall also reads from a side approach.
function sideGallery(site: District, side: number) {
  const { add } = site;
  const wall = 165 + 40 * side;
  const turn = (side * Math.PI) / 2;
  for (let i = 0; i < 5; i++) {
    const z = -1006 + i * -5;
    add('arch', iron, wall + side * 0.41, -115, z, 4.25, 9.91, 1.06, 'metal', 0, turn);
    add(
      'pane',
      i === 1 ? 0x894327 : 0xf59849,
      wall + side * 1.03,
      -115,
      z,
      3.25,
      8.5,
      1,
      'glass',
      0,
      turn,
    );
    add('key', bronze, wall + side * 0.66, -110.51, z, 0.85, 1.22, 1.45, 'metal', 0, turn);
    add('corbel', bronze, wall + side * 0.58, -109.26, z, 1.2, 1.56, 1.81, 'metal', 0, turn);
  }
  add('sill', iron, wall + side * 0.47, -120.11, -1016.5, 2.38, 1.72, 27.1, 'metal');
  add('sill', bronze, wall + side * 0.74, -119.44, -1016.5, 2.36, 0.61, 27.3, 'metal');
  add('box', bronze, wall + side * 0.84, -107.85, -1016.5, 1.99, 0.64, 29.61, 'metal');
  add('box', gild, wall + side * 1.41, -106.99, -1016.5, 0.48, 0.23, 29.42, 'metal');
}

// The fan's iron ribs land on a continuous arch rail. Both entrances echo the
// wheel above the station, with a small brass sun where the ribs meet the sill.
function fanlight(site: District, y: number, z: number, rx: number, ry: number) {
  const { add, bar } = site;
  const point = (index: number, scale: number): Point => {
    const a = (index * Math.PI) / 12;
    const rise = Math.sin(a);
    return [165 + rx * Math.cos(a) * scale, y + ry * rise * (0.78 + 0.22 * rise) * scale, z];
  };
  for (let i = 0; i < 12; i++) {
    bar(point(i, 1), point(i + 1, 1), 0.15, bronze);
    bar(point(i, 0.53), point(i + 1, 0.53), 0.088, gild);
    if (i !== 0) bar(point(i, 0), point(i, 1), i % 2 ? 0.081 : 0.135, iron);
  }
  add('sill', iron, 165, y, z, 2 * rx + 1.36, 0.53, 0.74, 'metal');
  add('sill', gild, 165, y - 0.2, z + 0.28, 2 * rx + 1.48, 0.12, 0.31, 'metal');
  add('disc', bronze, 165, y, z + 0.15, 1.34, 1.34, 0.69, 'metal');
  add('key', 0xbd7842, 165, y + ry + 0.65, z, 0.26 * rx, 0.28 * ry, 1.33, 'metal');
  add('stud', gild, 165, y + ry + 0.65, z + 0.65, 0.28, 0.28, 0.19, 'metal');
  add('disc', iron, 165, y, z + 0.5, 1.1, 1.1, 0.33, 'metal');
  add('disc', gild, 165, y, z + 0.71, 0.8, 0.8, 0.28, 'metal');
  add('disc', yellow, 165, y, z + 0.87, 0.41, 0.41, 0.12, 'glow');
}

function passengerHall(site: District) {
  const { add, bar } = site;
  for (let i = 0; i < 8; i++) {
    const x = 130 + i * 10;
    add('box', 0x94513d, x, -117, -1016, 10, 19, 27, 'brick');
    if (i === 3 || i === 4) continue;
    for (const sign of [-1, 1]) {
      const centre = x + sign * 2.08;
      add('surround', 0xa7643f, centre, -115, -1001.28, 2.73, 7.86, 5.9, 'metal');
      add(
        'pane',
        (i * 3 + sign) % 5 === 0 ? 0x874329 : i % 3 === 0 ? 0xed7522 : 0xffaf50,
        centre,
        -115,
        -1001.28,
        2.73,
        7.86,
        1,
        'glass',
      );
      add('sill', bronze, centre, -119, -1001.42, 4.12, 0.88, 2.31, 'metal');
      add('key', 0xc98e54, centre, -110.69, -1001.11, 0.96, 1.49, 1.08, 'metal');
    }
    const post = x + (x < 165 ? -4.85 : 4.85);
    add('stationColumn', 0xffffff, post, -107.68, -1001.84, 0.93, 0.735, 0.95, 'metal');
    const tall = i === 0 || i === 7;
    const h = tall ? 15.51 : 6.42;
    const radius = tall ? 6.4 : 5.12;
    add(tall ? 'steeple' : 'observatory', roof, x, -106.5, -1013, radius, h, 8.43, 'tile');
    add(tall ? 'spireSeams' : 'domeSeams', bronze, x, -106.5, -1013, radius, h, 8.43, 'metal');
    add('cone', gild, x, -104.73 + h, -1013, 0.733, 3.92, 0.733, 'metal');
    add('rod', bronze, x, -106.52 + h, -1013, 1.07, 0.76, 1.07, 'metal');
    // A row of corbels carries the copper gutter past each capital.
    for (let j = -1; j <= 1; j++)
      add('corbel', 0xaa7442, x + 3.68 * j, -109.59, -1001.54, 1.1, 1.85, 2.77, 'metal');
  }
  add('plank', iron, 165, -107, -1016, 83, 2, 30, 'metal');
  add('box', bronze, 165, -107.85, -1001, 83.3, 0.64, 2.08, 'metal');
  add('box', roof, 165, -106.48, -1001.37, 83.1, 1.61, 2.81, 'tile');
  add('box', gild, 165, -106.99, -999.98, 83.6, 0.23, 0.42, 'metal');
  add('sill', iron, 165, -120.11, -1001.87, 82.4, 1.72, 2.83, 'metal');
  add('sill', bronze, 165, -119.44, -1001.65, 82.9, 0.61, 3.18, 'metal');

  // A glazed train shed with a vaulted roof behind the front gable.
  add('disc', roof, 165, -111.88, -1016.66, 10.79, 10.11, 29.16, 'tile');
  add('arch', iron, 165, -114, -1002, 22, 25, 5, 'metal');
  add('surround', 0x9c5e39, 165, -114, -998.35, 17.4, 21.21, 6.1, 'metal');
  add('pane', 0xffab49, 165, -114, -998.35, 17.4, 21.21, 1, 'glass');
  fanlight(site, -111.54, -998.08, 8.82, 8.18);
  add('box', iron, 165, -120.73, -997.58, 18.42, 11.67, 1.641, 'metal');
  for (let i = 0; i < 10; i++)
    add(
      'box',
      i % 2 ? 0xa05639 : 0x98482c,
      157.35 + i * 1.7,
      -120.42,
      -996.64,
      1.663,
      10.391,
      0.53,
      'timber',
    );
  for (const yy of [-116, -122.49])
    add('box', bronze, 165, yy, -996.17, 17.14, 0.68, 0.567, 'metal');
  add('box', iron, 165, -120.2, -996.3, 0.53, 10.82, 0.84, 'metal');

  add('canopy', 0xffffff, 165, -114.7, -998.71, 1, 1, 1, 'metal');
  for (const side of [-1, 1]) {
    sideGallery(site, side);
    const x = 165 + side * 10.77;
    add('rod', iron, x, -115.3, -998, 1.54, 22, 1.54, 'metal');
    add('cupola', roof, x, -104.52, -998, 2.667, 3.17, 2.667, 'tile');
    add('rod', bronze, x, -105, -998, 2.375, 1.217, 2.375, 'metal');
    add('rod', bronze, x, -116, -998, 1.731, 0.91, 1.731, 'metal');
    add('plank', red, x, -113, -996.39, 3.915, 14.51, 0.42);
    add('disc', gild, x, -111, -996.13, 1.45, 1.45, 0.42, 'metal');
    add('disc', bronze, x, -111, -995.87, 0.817, 0.817, 0.4, 'metal');
    add('disc', iron, x, -111, -995.66, 0.59, 0.59, 0.28, 'metal');
    add('box', gild, x, -111, -995.53, 0.56, 0.56, 0.15, 'metal', Math.PI / 4);
    for (const edge of [-1, 1])
      add('box', bronze, x + edge * 1.55, -113, -996.17, 0.13, 13.66, 0.21, 'metal');
    bar(
      [x - side, -120.39, -997.4],
      [165 + side * 9.17, -115.63, -992.28],
      0.29,
      bronze,
      'metal',
      true,
    );
    add('doorPanel', 0xffffff, 165 + side * 4.25, -119.44, -996.31, 3.8, 3.16, 1.4, 'metal');
  }
  for (let i = 0; i < 6; i++)
    add(
      'plank',
      0x7d6757,
      165,
      -125.16 - i * 0.77,
      -996 + i * 1.31,
      24 + 1.6 * i,
      1.57,
      2.68,
      'brick',
    );
}

// The retaining wall bows toward the pilot. Place each sash and its ledges
// in the tangent plane of the bay so even the outermost ones sit flush.
function arcade(site: District) {
  const { add } = site;
  add('plank', 0x744433, 165, -139, -985, 74, 25, 30, 'brick');
  for (let i = -4; i <= 4; i++) {
    const offset = 9 * i;
    const turn = Math.atan(offset * 0.012);
    const dx = Math.sin(turn),
      dz = Math.cos(turn);
    const x = 165 + offset,
      z = -964 - 0.006 * offset ** 2;
    const width = 9 / dz;
    function addToBay(
      shape: Parameters<District['add']>[0],
      tint: number,
      y: number,
      depth: number,
      w: number,
      h: number,
      d: number,
      coat: 'metal' | 'brick' | 'glass' = 'metal',
    ) {
      add(shape, tint, x + dx * depth, y, z + dz * depth, w, h, d, coat, 0, turn);
    }
    addToBay('box', 0x824935, -138.5, 0, width + 0.74, 26, 6.42, 'brick');
    if (Math.abs(i) > 1) {
      addToBay('surround', 0xb97844, -136, 4.2, 6.24, 15, 4.47);
      addToBay('pane', (i + 4) % 3 === 0 ? 0x633122 : 0xd27635, -136, 4.2, 6.36, 15, 1, 'glass');
      addToBay('sill', bronze, -134.18, 4.43, 7.44, 0.41, 0.75);
      addToBay('sill', 0x60423b, -139.15, 4.39, 7.59, 0.34, 0.81);
      addToBay('sill', 0x925232, -143.51, 4.01, 8.08, 0.82, 1.8);
      addToBay('key', 0xd0904d, -127.69, 4.43, 1.5, 2.28, 1.46);
      addToBay('disc', 0x28464e, -127.75, 5.08, 0.41, 0.44, 0.41);
      addToBay('stud', gild, -127.75, 5.29, 0.21, 0.23, 0.11);
    }
    addToBay('box', iron, -125.74, 0, width + 0.67, 2.25, 7.89);
    addToBay('box', bronze, -124.81, 0, width + 0.71, 0.41, 7.34);
    addToBay('stationCornice', 0xffffff, -125.74, 3.98, width / 9, 1, 1);
    // Each bay is cut to its chord. The round rails terminate inside the
    // turned shoulders of the next post even around the bend.
    const start = x + 2.73 * dx,
      centre = z + 2.73 * dz;
    const chord = width + 0.29 * dz * dz;
    for (const height of [-122.95, -123.81]) {
      const end = (sign: number): Point => [
        start + sign * chord * dz * 0.5,
        height,
        centre - sign * chord * dx * 0.5,
      ];
      site.bar(
        end(-1),
        end(1),
        height === -122.95 ? 0.147 : 0.095,
        height === -122.95 ? bronze : iron,
      );
    }
    for (let j = -1; j <= 1; j++) {
      const delta = (chord * j) / 4;
      add(
        'baluster',
        0xffffff,
        start + dz * delta,
        -124.63,
        centre - dx * delta,
        1.16,
        1,
        1.16,
        'metal',
      );
    }
  }
  for (let i = 0; i <= 9; i++) {
    const offset = 9 * (i - 4.5);
    const turn = Math.atan(offset * 0.012);
    const dx = Math.sin(turn),
      dz = Math.cos(turn);
    // At half a bay the tangent lies just above the quadratic profile.
    const x = 165 + offset,
      z = -964 - 0.006 * (offset ** 2 - 4.5 ** 2);
    if (Math.abs(offset) > 5) {
      const px = x + dx * 4.44,
        pz = z + dz * 4.44;
      add('stationColumn', 0xffffff, px, -124.42, pz, 1, 1, 1, 'metal', 0, turn);
      for (const y of [-131.74, -138.78]) {
        add('stud', gild, px + 1.073 * dx, y, pz + 1.073 * dz, 0.17, 0.17, 0.22, 'metal', 0, turn);
      }
    }
    const sx = x + dx * 2.73,
      sz = z + dz * 2.73;
    if (i === 1 || i === 3 || i === 6 || i === 8) {
      add('lanternPost', 0xffffff, sx, -124.63, sz, 1, 1, 1, 'metal');
      add('cap', yellow, sx, -121.08, sz, 0.72, 1.59, 0.72, 'glow');
      for (const lane of [-1, 1])
        site.bar(
          [sx + lane * 0.57, -121.95, sz + 0.25],
          [sx + lane * 0.71, -120.18, sz + 0.25],
          0.056,
          iron,
        );
    } else {
      add('baluster', 0xffffff, sx, -124.63, sz, 1.71, 1.16, 1.71, 'metal');
      add('ball', gild, sx, -122.58, sz, 0.26, 0.39, 0.26, 'metal');
    }
  }
}

function standard(site: District, x: number, y: number, z: number) {
  const { add } = site;
  site.bar([x - 2.67, y, z], [x + 2.67, y, z], 0.165, bronze);
  for (const side of [-1, 1]) {
    add('ball', gild, x + side * 2.68, y, z, 0.32, 0.29, 0.29, 'metal');
    add('ring', gild, x + side * 1.72, y - 0.108, z, 0.289, 0.336, 1.31, 'metal', 0, Math.PI / 2);
    add('plank', 0x9b4424, x + side * 1.72, y - 0.33, z + 0.09, 0.34, 0.82, 0.19, 'timber');
    add('stud', gild, x + side * 1.72, y - 0.58, z + 0.22, 0.123, 0.123, 0.12, 'metal');
  }
  add('pennant', 0xffffff, x, y - 0.1, z, 1, 1, 1, 'paint');
  add('wingedSun', 0xffffff, x - 0.09, y - 4.29, z + 0.48, 1, 1, 1, 'metal');
  add('disc', bronze, x - 0.09, y - 4.29, z + 0.33, 0.47, 0.47, 0.69, 'metal');
  add('ball', gild, x - 0.09, y - 4.29, z + 0.62, 0.326, 0.326, 0.19, 'metal');
}

function freightDoors(site: District) {
  const { add } = site;
  add('arch', iron, 165, -132, -961.2, 15.87, 14.57, 2.17, 'metal');
  add('surround', 0x9c5838, 165, -132, -959.69, 13, 12.58, 3.58, 'metal');
  add('pane', 0xff9926, 165, -132, -959.69, 13, 12.58, 1, 'glass');
  fanlight(site, -130.48, -959.47, 6.6, 4.83);
  add('box', 0x37232b, 165, -134.58, -959.51, 13.83, 8.03, 0.35, 'metal');
  for (let i = 0; i < 12; i++)
    add(
      'box',
      i % 2 ? 0x924337 : 0x813729,
      165 + (i - 5.5) * 1.12,
      -134.44,
      -959.26,
      1.081,
      7.68,
      0.27,
      'timber',
    );

  add('plank', 0x57352c, 165, -138.53, -959.7, 17.44, 0.59, 3.4, 'brick');
  for (const sign of [-1, 1]) {
    const x = 165 + sign * 9.38;
    add('stationColumn', 0xffffff, x, -125.09, -960.64, 1.1, 0.95, 1.1, 'metal');
    add('corbel', bronze, x, -127.67, -960.12, 1.29, 1.73, 2.74, 'metal');
    standard(site, x, -126.61, -958.87);
    for (const stile of [0.24, 6.65])
      add('plank', iron, 165 + sign * stile, -134.48, -959.1, 0.42, 7.56, 0.37, 'metal');
    add('doorPanel', 0xffffff, 165 + sign * 3.47, -134.37, -959.08, 2.96, 3.11, 1, 'metal');
    for (const y of [-131.08, -137.68]) {
      add('plank', bronze, 165 + sign * 3.48, y, -958.86, 6.91, 0.42, 0.37, 'metal');
      add('rod', iron, 165 + sign * 6.8, y, -958.72, 0.33, 1.13, 0.33, 'metal');
      for (const end of [-1, 1])
        add('rod', bronze, 165 + sign * 6.8, y + end * 0.46, -958.72, 0.36, 0.14, 0.36, 'metal');
      for (let bolt = 0; bolt < 5; bolt++)
        add(
          'stud',
          gild,
          165 + sign * (0.66 + bolt * 1.36),
          y,
          -958.65,
          0.094,
          0.094,
          0.11,
          'metal',
        );
    }
    const latch = 165 + sign * 1.4;
    add('plank', iron, latch, -134.12, -958.85, 1.21, 1.21, 0.69, 'metal', Math.PI / 4);
    add('disc', bronze, latch, -134.12, -958.47, 0.5, 0.5, 0.31, 'metal');
    add('disc', gild, latch, -134.12, -958.26, 0.25, 0.25, 0.2, 'metal');
    add('ring', gild, latch, -134.66, -958.24, 0.56, 0.68, 1.14, 'metal');
  }
}

export function concourse(site: District) {
  passengerHall(site);
  arcade(site);
  freightDoors(site);
}
