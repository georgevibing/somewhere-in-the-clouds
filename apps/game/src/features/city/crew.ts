import { bronze, type District, gild, iron, type Point } from './foundry';

// The body and feet stay planted. Heads and sleeves are stamped into a separate
// batch, so a dockhand can bob and signal without sliding over the boards.
export function dockhand(
  body: District,
  upper: District,
  foot: Point,
  colour: number,
  style: number,
  heading: number,
  scale = 1,
) {
  const [x, y, z] = foot;
  const dx = Math.cos(heading),
    dz = Math.sin(heading);
  const position = (u: number, v: number, w: number): Point => [
    x + scale * (dx * u + dz * w),
    y + scale * v,
    z + scale * (dx * w - dz * u),
  ];
  const skin = style % 3 === 0 ? 0xb77650 : 0xe9a371;
  const hair = style % 3 === 1 ? 0x8c4c28 : 0x432627;
  const boots = 0x39272a;
  const scarf = style % 2 === 0 ? 0xaf3127 : 0x296570;
  const cap = style % 2 === 0 ? 0x83573b : colour;
  function bead(
    group: District,
    tint: number,
    at: Point,
    w: number,
    h: number,
    d: number,
    tilt = 0,
  ) {
    group.add('ball', tint, ...at, scale * w, scale * h, scale * d, 'paint', tilt, heading);
  }
  for (const sign of [-1, 1]) {
    const pace = sign * (style % 2 === 0 ? 0.058 : 0.014);
    const leg = position(0.141 * sign, 0.12, pace);
    body.bar(leg, position(0.103 * sign, 0.627, 0), 0.105 * scale, iron, 'paint');
    body.add(
      'bell',
      boots,
      ...position(0.14 * sign, 0.209, pace),
      0.129 * scale,
      0.248 * scale,
      0.131 * scale,
      'paint',
    );
    bead(body, boots, position(0.143 * sign, 0.106, pace + 0.052), 0.129, 0.109, 0.194);
    body.add(
      'rod',
      bronze,
      ...position(0.139 * sign, 0.321, pace),
      0.116 * scale,
      0.052 * scale,
      0.115 * scale,
      'metal',
    );
  }
  body.add(
    'coat',
    colour,
    ...position(0, 0.469, 0),
    0.357 * scale,
    0.701 * scale,
    0.289 * scale,
    'paint',
    0.027,
    heading,
  );
  body.add(
    'rod',
    boots,
    ...position(0, 0.744, 0),
    0.311 * scale,
    0.073 * scale,
    0.253 * scale,
    'paint',
    0.04,
    heading,
  );
  body.add(
    'box',
    gild,
    ...position(0, 0.742, 0.254),
    0.133 * scale,
    0.091 * scale,
    0.049 * scale,
    'metal',
    0,
    heading,
  );
  body.add(
    'plank',
    boots,
    ...position(0.281, 0.676, 0.093),
    0.174 * scale,
    0.224 * scale,
    0.192 * scale,
    'paint',
    -0.146,
    heading,
  );
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 2; i++)
      bead(body, gild, position(sign * 0.066, 0.847 + 0.131 * i, 0.229), 0.027, 0.028, 0.032);
    const raised = style % 3 === 0 && sign === -1;
    const hand = raised ? position(-0.563, 1.485, 0.193) : position(sign * 0.355, 0.714, 0.166);
    const elbow = raised ? position(-0.521, 1.107, 0.054) : position(sign * 0.372, 0.914, 0.028);
    const shoulder = position(sign * 0.206, 1.049, 0);
    bead(upper, colour, shoulder, 0.116, 0.121, 0.115);
    upper.bar(shoulder, elbow, 0.107 * scale, colour, 'paint');
    bead(upper, colour, elbow, 0.101, 0.107, 0.106);
    upper.bar(elbow, hand, 0.096 * scale, colour, 'paint');
    bead(upper, boots, hand, 0.11, 0.117, 0.096);
    bead(
      upper,
      boots,
      [hand[0], hand[1] + 0.037 * scale, hand[2] + 0.078 * scale],
      0.057,
      0.076,
      0.052,
    );
  }
  bead(upper, skin, position(0, 1.376, 0.025), 0.277, 0.268, 0.259);
  bead(upper, hair, position(0, 1.401, -0.091), 0.284, 0.264, 0.203);
  bead(upper, skin, position(-0.028, 1.322, 0.287), 0.073, 0.062, 0.068);
  for (const sign of [-1, 1]) {
    bead(upper, hair, position(0.227 * sign, 1.408, 0.11), 0.083, 0.128, 0.09);
    bead(upper, skin, position(0.27 * sign, 1.313, 0.019), 0.059, 0.071, 0.053);
    bead(upper, 0x23151b, position(0.109 * sign, 1.365, 0.259), 0.024, 0.042, 0.026);
    bead(upper, 0xce7357, position(0.157 * sign, 1.284, 0.219), 0.053, 0.03, 0.021);
    if (style % 3 === 0)
      bead(upper, hair, position(0.071 * sign, 1.256, 0.258), 0.091, 0.039, 0.047, -0.24 * sign);
  }
  upper.add(
    'dome',
    cap,
    ...position(0, 1.47, 0),
    0.326 * scale,
    0.274 * scale,
    0.316 * scale,
    'paint',
    -0.053,
    heading,
  );
  upper.add(
    'rod',
    cap,
    ...position(0, 1.467, 0.024),
    0.359 * scale,
    0.074 * scale,
    0.368 * scale,
    'paint',
    -0.053,
    heading,
  );
  upper.add(
    'rod',
    boots,
    ...position(0, 1.54, 0),
    0.323 * scale,
    0.075 * scale,
    0.32 * scale,
    'paint',
    -0.053,
    heading,
  );
  bead(upper, gild, position(-0.027, 1.567, 0.311), 0.061, 0.062, 0.037);
  bead(upper, scarf, position(0, 1.141, 0.003), 0.304, 0.117, 0.264, -0.111);
  bead(upper, scarf, position(-0.184, 1.048, 0.209), 0.081, 0.153, 0.064, 0.14);
}
