import { bronze, type District, gild, iron, type Point, roof } from './foundry';

// The clock faces away from the berth, towards the industrial yard. All local
// projections therefore run north and the hands face the returning pilot.
export function trainShed(site: District) {
  const { add, bar } = site;
  const white = 0xfff8ef;
  const pi = Math.PI;
  const y = -111.32,
    z = -1015.98;
  add('shedGlazing', 0x3e7177, 165, y, z, 1, 1, 1, 'glass');
  add('shedBars', white, 165, y, z, 1, 1, 1, 'metal');
  for (const sign of [-1, 1]) {
    const end = z + sign * 15.15;
    const turn = sign === 1 ? 0 : pi;
    add('shedBow', white, 165, y, end, 1, 1, 1, 'metal', 0, turn);
    add(
      'shedFan',
      sign === 1 ? 0xc97633 : 0xac5528,
      165,
      y,
      end + sign * 0.16,
      1,
      1,
      1,
      'glass',
      0,
      turn,
    );
    add('acorn', white, 165, y + 10.88, end, 4, 5.25, 4, 'metal');
  }
  // The brass finials sit along the spine where the transverse hoops meet.
  const ridge = y + 10.99;
  bar([165, ridge, z - 15.15], [165, ridge, z + 15.15], 0.2, gild);
  for (let i = -3; i <= 3; i++)
    add('baluster', white, 165, ridge, z + (i * 15.15) / 4, 1.56, 0.7, 1.56, 'metal');
  bar([165, ridge + 1.12, z - 15.15], [165, ridge + 1.12, z + 15.15], 0.103, bronze);
  const end = z - 15.15;
  const spoke = (a: number, r: number): Point => [
    165 + r * Math.cos(a),
    y + r * Math.sin(a),
    end - 0.31,
  ];
  for (let j = 0; j <= 16; j++) {
    const a = (pi * j) / 16;
    bar(spoke(a, 3.8), spoke(a, 9.24), j % 2 ? 0.078 : 0.14, j % 2 ? iron : bronze);
    if (j) bar(spoke(a - pi / 16, 6.83), spoke(a, 6.83), 0.103, gild);
  }
  // Recessed ground floor, divided into loading doors and a transom.
  add('plank', iron, 165, -118.67, -1029.89, 21, 15.1, 2.38, 'metal');
  for (const sign of [-1, 1]) {
    const x = 165 + 4.56 * sign;
    for (const leaf of [-1, 1]) {
      add('plank', 0x95402e, x + leaf * 2.15, -120.41, -1031.19, 4.27, 10.36, 0.56, 'timber');
      add('doorPanel', white, x + leaf * 2.15, -120.57, -1031.44, 1.92, 4.44, 1.34, 'metal', 0, pi);
      add('ring', gild, x + leaf * 0.54, -120.57, -1031.78, 0.36, 0.36, 0.63, 'metal');
      add('stud', bronze, x + leaf * 0.54, -120.18, -1031.81, 0.17, 0.17, 0.46, 'metal');
      for (const row of [-1, 1]) {
        const cx = x + 2.12 * leaf + row * 0.94;
        add('pane', 0xff9a47, cx, -113.43, -1031.26, 1.61, 3.23, 1, 'glass', 0, pi);
        add('surround', bronze, cx, -113.43, -1031.26, 1.61, 3.23, 1.61, 'metal', 0, pi);
      }
    }
    add('stationColumn', white, 165 + sign * 10.19, y - 0.29, -1030.84, 1.17, 0.615, 1.22, 'metal');
    add('lanternPost', white, 165 + sign * 10.19, y + 0.12, -1031.02, 0.77, 0.91, 0.77, 'metal');
    add('cap', 0xff9b35, 165 + sign * 10.19, y + 3.33, -1031.02, 0.51, 1.36, 0.51, 'glow');
  }
  add('quayLedge', bronze, 165, y, -1031.08, 22.64, 0.84, 2.63, 'metal', 0, pi);
  add('regulator', 0xc3b5a9, 165, y + 1.36, -1032.14, 0.94, 0.94, 1, 'metal', 0, pi);
  add('stud', gild, 165, y + 1.36, -1033, 0.43, 0.43, 0.51, 'metal');
  add('canopy', 0xffffff, 165, -115.89, -1030.52, 1, 0.89, 0.81, 'metal', 0, pi);

  // The pairs of dispatch offices on each side share a deep sill. At the
  // ends the gallery projects on swept brackets with turned railings.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = 165 + side * (15 + 10 * i);
      add(
        'stationColumn',
        white,
        165 + side * (i === 0 ? 11.62 : 10 * i + 10),
        -107.68,
        -1029.69,
        0.92,
        0.74,
        0.93,
        'metal',
      );
      add('stationCornice', white, x, -107.62, -1030.42, 1.09, 0.89, 1, 'metal', 0, pi);
      for (const s of [-1, 1]) {
        const cx = x + s * 2.06;
        add('surround', 0xa46c45, cx, -114.84, -1030.5, 2.81, 8.05, 6.2, 'metal', 0, pi);
        add(
          'pane',
          i === 1 ? 0xffad5b : s === side ? 0xf58732 : 0xae542c,
          cx,
          -114.84,
          -1030.5,
          2.81,
          8.05,
          1,
          'glass',
          0,
          pi,
        );
        add('key', gild, cx, -110.23, -1030.94, 1.07, 1.29, 1.19, 'metal', 0, pi);
        add('quayLedge', bronze, cx, -119.11, -1030.5, 4.18, 0.81, 2.4, 'metal', 0, pi);
        add('corbel', 0xb87543, cx, -122.37, -1030.47, 1.12, 2.87, 2.66, 'metal', 0, pi);
      }
      add('quayLedge', iron, x, -120.11, -1030.24, 10.28, 1.41, 2.87, 'metal', 0, pi);
      if (i === 1) {
        add('quayLedge', bronze, x, -119.52, -1031.12, 9.39, 0.93, 4.12, 'metal', 0, pi);
        for (let j = -4; j <= 4; j++)
          add('baluster', white, x + j, -119.02, -1032.78, 1.01, 1.04, 1.01, 'metal');
        for (const h of [-118.2, -117.37]) {
          bar([x - 4, h, -1032.78], [x + 4, h, -1032.78], 0.13, h > -118 ? gild : bronze);
          for (const s of [-1, 1])
            bar([x + 4 * s, h, -1032.78], [x + 4 * s, h, -1029.31], 0.123, bronze);
        }
      }
      for (const y of [-123.68, -123.01]) {
        bar([x - 5, y, -1029.75], [x + 5, y, -1029.75], 0.16, y < -123.2 ? bronze : iron);
      }
    }
    add(
      'quayLedge',
      roof,
      165 + side * 25.12,
      -125.41,
      -1029.66,
      30.28,
      1.88,
      1.82,
      'metal',
      0,
      pi,
    );
  }
}
