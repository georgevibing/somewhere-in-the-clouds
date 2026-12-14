import type { landforms } from './cliffs';
import { bronze, type District, type Foundry, gild, iron, yellow } from './foundry';
import { APRON_RUN, apronLevel, crossing, VOUSSOIRS } from './viaduct-moulds';

const enamel = 0xffffff;

function eastApproach(
  factory: Foundry,
  site: District,
  x: number,
  y: number,
  z: number,
  depth: number,
) {
  const { add, bar } = site;
  add('eastLanding', 0x9a796a, x, y, z, 1, 1, 1, 'brick');
  add('landingTrim', enamel, x, y, z, 1, 1, 1, 'metal');
  // Keep the new collision steps over the bank, well behind the spring.
  for (let i = 0; i < 4; i++) {
    const level = apronLevel(i / 4) + 1.4;
    factory.solid(
      x + (APRON_RUN * (i + 0.5)) / 4,
      y + (level - 8) / 2,
      z,
      APRON_RUN / 4,
      level + 8,
      depth,
    );
  }
  for (const sign of [-1, 1]) {
    const pz = z + sign * depth * 0.46;
    const start = x - depth * 0.3;
    for (let i = -1; i < 6; i++) {
      const t = i / 6;
      const px = i === -1 ? start : x + APRON_RUN * t;
      const py = y + apronLevel(Math.max(t, 0));
      const end = (i + 1) / 6;
      const nx = x + APRON_RUN * end;
      const ny = y + apronLevel(end);
      if (i < 5)
        for (const h of [0.43, 2.26]) {
          bar([px, py + h, pz], [nx, ny + h, pz], h < 1 ? 0.148 : 0.226, h < 1 ? iron : bronze);
        }
      if (i < 0) continue;
      if (i === 5 || i === 0) {
        add('bridgeLamp', enamel, px, py - 1.11, pz, 0.93, 0.86, 0.93, 'metal');
        add('cap', yellow, px, py + 3.19, pz, 0.84, 1.58, 0.84, 'glow');
      } else add('baluster', enamel, px, py + 0.09, pz, 1.74, 1.37, 1.74, 'metal');
    }
  }
}

function lamps(site: District, west: number, east: number, y: number, z: number) {
  const { add, bar } = site;
  const count = Math.ceil((east - west) / 13),
    pitch = (east - west) / count;
  for (let i = 0; i <= count; i++) {
    const x = west + i * pitch;
    add('bridgeLamp', enamel, x, y, z, 1, 1, 1, 'metal');
    add('cap', yellow, x, y + 5.01, z, 0.94, 1.85, 0.94, 'glow');
    if (i === count) continue;
    const cx = x + pitch / 2;
    add('spanRail', enamel, cx, y, z, pitch / 12.8, 1, 1, 'metal');
    add('baluster', enamel, cx, y + 1.29, z, 1.28, 1.42, 1.28, 'metal');
  }
  for (const h of [1.71, 3.54]) {
    bar([west, y + h, z], [east, y + h, z], h === 1.71 ? 0.18 : 0.23, h === 1.71 ? iron : bronze);
    if (h > 2) bar([west, y + h + 0.19, z], [east, y + h + 0.19, z], 0.083, gild);
  }
}

// The low crossing has one long pier to reach the lower island. A recessed
// inspection gallery faces both directions between its full-height uprights.
function lowerPier(site: District, px: number, foot: number, spring: number, z: number, d: number) {
  const { add } = site;
  const h = spring - foot;
  add('keep', 0x855144, px, foot + h * 0.5, z, d * 0.554, h, d * 0.554, 'brick');
  add('bridgeShoe', enamel, px, foot + d * 0.38, z, 1.1 * d, 1.94 * d, 1.1 * d, 'metal');
  for (const face of [-1, 1]) {
    const yaw = face < 0 ? Math.PI : 0;
    for (const edge of [-1, 1]) {
      add(
        'gearMullion',
        enamel,
        px + edge * d * 0.371,
        foot + d * 0.48,
        z + face * d * 0.435,
        0.96,
        h - d * 0.5,
        0.96,
        'metal',
      );
    }
    const pz = z + face * d * 0.59;
    for (let i = 0; i < 2; i++) {
      const cy = foot + d * 0.51 + ((i + 0.5) * (h - d * 0.53)) / 2;
      add('surround', bronze, px, cy, pz, 3.36, 8.94, d, 'metal', 0, yaw);
      add('pane', i ? 0xed833b : 0x9d542c, px, cy, pz, 3.36, 8.94, 1, 'glass', 0, yaw);
      add('key', gild, px, cy + 5.3, pz + face * 0.3, 1.12, 1.68, 1.18, 'metal', 0, yaw);
      add('sill', 0x684338, px, cy - 4.9, pz - face * 0.4, 5.87, 1.08, 3.29, 'metal', 0, yaw);
    }
  }
}

export function bridge(
  factory: Foundry,
  site: District,
  terrain: ReturnType<typeof landforms>,
  west: number,
  east: number,
  z: number,
) {
  const { add, bar } = site;
  function bank(x: number) {
    for (const isle of terrain.isles) {
      const ground = isle.ground(x, z);
      if (ground !== undefined) return ground;
    }
    throw new Error(`Missing viaduct bank at ${x}, ${z}`);
  }
  const left = bank(west),
    right = bank(east),
    y = Math.max(left, right) + 3.6;
  const span = east - west,
    cx = (west + east) / 2;
  const { depth, width, r } = crossing(span);
  const crown = y - depth * 0.5,
    spring = crown - r;
  const high = span > 60;
  const d = depth;

  function abutment(x: number, ground: number, side: number) {
    const px = x + side * d * 0.21;
    const foot = Math.min(spring, ground - 1.4);
    const height = crown - foot;
    factory.solid(px, crown - height / 2, z, d, height, d);
    add('bridgeShoe', enamel, px, spring, z, d, d, d, 'metal');
    add('bridgeToe', enamel, cx, spring, z, r, r, d, 'metal', 0, side > 0 ? Math.PI : 0);
    if (foot === spring) {
      add('consoleFoot', enamel, px, spring, z, d, d, d, 'metal', 0, side > 0 ? 0 : Math.PI);
      // Keep the three original clearance steps inside the concave return.
      for (let step = 1; step <= 3; step++) {
        factory.solid(
          px - side * step * d * 0.09,
          spring - step * d * 0.15,
          z,
          d * (1.1 - step * 0.18),
          d * 0.16,
          d,
        );
      }
    } else lowerPier(site, px, foot, spring, z, d);

    for (const face of [-1, 1]) {
      for (let j = -2; j <= 2; j++) {
        add(
          'stud',
          gild,
          px + 0.169 * d * j,
          spring + d * 0.031,
          z + face * d * 0.566,
          d * 0.021,
          d * 0.021,
          d * 0.05,
          'metal',
        );
      }
      const yaw = face < 0 ? Math.PI : 0;
      const arm = high ? 1 : 0.45;
      const shaftX = cx - side * (width / 2 - 0.18 * d);
      const pz = z + face * 0.485 * d;
      add(
        'gearMullion',
        enamel,
        shaftX,
        spring + 0.1 * d,
        pz,
        2.38 * arm,
        r + 0.31 * d,
        2.21 * arm,
        'metal',
        0,
        yaw,
      );
      const roseX = cx - side * r * 0.708,
        roseY = spring + r * 0.961,
        scale = r * 0.092;
      add('disc', iron, roseX, roseY, pz, scale, scale, 0.23 * d, 'metal', 0, yaw);
      add('ring', bronze, roseX, roseY, z + face * 0.586 * d, scale, scale, scale, 'metal', 0, yaw);
      add(
        'wingedSun',
        enamel,
        roseX,
        roseY,
        z + face * 0.598 * d,
        scale * 0.56,
        scale * 0.56,
        scale * 0.72,
        'metal',
        0,
        yaw,
      );
      add(
        'stud',
        gild,
        roseX,
        roseY,
        z + face * 0.615 * d,
        scale * 0.32,
        scale * 0.32,
        scale * 0.24,
        'metal',
        0,
        yaw,
      );
    }
  }
  abutment(west, left, 1);
  abutment(east, right, -1);
  if (high) eastApproach(factory, site, cx + width / 2, y, z, depth);
  add(high ? 'westSpandrels' : 'eastSpandrels', 0x825448, cx, spring, z, 1, 1, 1, 'brick');
  add(high ? 'westPaving' : 'eastPaving', 0x9a796a, cx, y, z, 1, 1, 1, 'brick');
  factory.solid(cx, (y + 4 + crown) / 2, z, width, y + 4 - crown, depth);

  // The collision arc stays independent of decorative stone joints so that
  // the 60 Hz tour flies exactly the original opening on both crossings.
  const sector = Math.PI / 12;
  for (let n = 0; n < 12; n++) {
    const by = spring + r * Math.sin((n + 0.5) * sector);
    const x0 = cx + r * Math.cos((n + 1) * sector),
      x1 = cx + r * Math.cos(n * sector);
    factory.solid((x0 + x1) / 2, (by + crown) / 2, z, x1 - x0, crown - by + r * 0.16, depth);
  }

  add('archivolt', enamel, cx, spring, z, r, r, d, 'metal');
  for (let n = 0; n < VOUSSOIRS; n++) {
    const angle = Math.PI * ((n + 0.5) / VOUSSOIRS - 0.5);
    const middle = n === (VOUSSOIRS - 1) / 2;
    const tint = middle ? 0xffba70 : n % 3 === 0 ? 0xebd2cd : enamel;
    add('voussoir', tint, cx, spring, z, r, r, d, 'metal', angle);
    const x = cx - r * Math.sin(angle),
      cy = spring + r * Math.cos(angle);
    const size = r * (middle ? 0.043 : 0.023);
    for (const face of [-1, 1]) {
      add('stud', iron, x, cy, z + face * d * 0.544, size, size, 0.052 * d, 'metal', angle);
      add(
        'stud',
        middle ? yellow : gild,
        x,
        cy,
        z + face * d * 0.569,
        size * 0.58,
        size * 0.58,
        0.024 * d,
        middle ? 'glow' : 'metal',
        angle,
      );
    }
  }
  for (const face of [-1, 1]) {
    const pz = z + face * d * 0.477;
    const yaw = face > 0 ? 0 : Math.PI;
    add('spanCornice', enamel, cx, y, pz, width, 1, 1, 'metal', 0, yaw);
    lamps(site, west, east, y, z + face * d * 0.46);
    const bays = Math.ceil(span / 13);
    for (let j = 0; j <= bays; j++) {
      const x = west + (span * j) / bays;
      add('corbel', 0x6a4539, x, y - 4.56, pz, 1.89, 3.48, 2.18, 'metal', 0, yaw);
      add('stud', gild, x, y - 0.3, pz + face * 0.81, 0.47, 0.47, 0.37, 'metal', 0, yaw);
    }
    for (const strip of [0.358, 0.38]) {
      const zz = z + face * d * strip;
      bar(
        [cx - width / 2, y + 1.277, zz],
        [cx + width / 2, y + 1.277, zz],
        0.085,
        strip === 0.38 ? iron : bronze,
      );
    }
  }
  // Where the causeway ends above the lower island, close off the lookout
  // with the same curled lattice seated between the final pair of lamps.
  if (right < spring) {
    add('spanRail', enamel, east, y, z, (depth * 0.92) / 12.8, 1, 1, 'metal', 0, Math.PI / 2);
    add('baluster', enamel, east, y + 1.29, z, 1.28, 1.42, 1.28, 'metal');
    for (const h of [1.71, 3.54]) {
      bar(
        [east, y + h, z - 0.46 * depth],
        [east, y + h, z + 0.46 * depth],
        0.2,
        h === 1.71 ? iron : bronze,
      );
    }
  }
}
