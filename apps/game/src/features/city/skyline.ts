import { Group } from 'three/webgpu';
import { DOCK } from '../player/player';
import { landforms } from './cliffs';
import { dockhand } from './crew';
import { decking, INSET_PITCH } from './decking';
import { standard } from './dock-fittings';
import {
  amber,
  brick,
  bronze,
  type District,
  type Foundry,
  gild,
  iron,
  red,
  tau,
  yellow,
} from './foundry';
import { gardens } from './gardens';
import { barrel, crate } from './harbour';
import { concourse, gearHouse } from './station';
import { tower } from './towers';

function island(
  terrain: ReturnType<typeof landforms>,
  factory: Foundry,
  x: number,
  y: number,
  z: number,
  r: number,
) {
  const { rand, solid } = factory;
  const near = z < -800 && z > -1200 && x > -150 && x < 300;
  terrain.island(x, y, z, r, near);
  // Keep the original route clearances and layout random stream. The sculptor
  // has an independent seed so changing a layer never moves a distant tower.
  const depth = 1.55 * r;
  solid(x, y - r * 0.38, z, r * 1.48, r * 0.76, r * 1.36);
  solid(x, y - r * 1.28, z, r * 1.03, r * 1.06, r * 0.9);
  const sections = r > 99 ? 25 : 20;
  for (let i = 0; i < sections; i++) {
    const angle = (i * tau) / sections,
      xx = x + r * 0.89 * Math.sin(angle),
      zz = z + r * 0.78 * Math.cos(angle);
    const height = depth * (0.32 + rand() * 0.42),
      size = r * (0.15 + rand() * 0.11);
    rand();
    if (i % 2 === 0) solid(xx, y - height * 0.62, zz, size * 1.53, height * 1.2, size * 1.53);
    // The former ring of trees consumed two draws per sapling.
    for (let j = 0; j < 1 + (i % 2); j++) {
      rand();
      rand();
    }
  }
}

function viaduct(
  factory: Foundry,
  site: District,
  terrain: ReturnType<typeof landforms>,
  west: number,
  east: number,
  z: number,
) {
  const { add, bar } = site;
  // Sample the summit at each landing so the deck clears the higher lip.
  function bank(x: number) {
    for (const isle of terrain.isles) {
      const ground = isle.ground(x, z);
      if (ground !== undefined) return ground;
    }
    throw new Error(`Missing viaduct bank at ${x}, ${z}`);
  }
  const left = bank(west),
    right = bank(east);
  const y = Math.max(left, right) + 3.6;
  const span = east - west,
    cx = (west + east) / 2,
    depth = Math.max(10, span * 0.19),
    width = span + depth * 0.6,
    r = span * 0.41;
  const crown = y - depth * 0.5;
  const spring = crown - r;

  // A single arch spans the open air. Its shoulders key into the rock at
  // spring level. Only a bank below that level needs a freestanding pier.
  function abutment(x: number, ground: number, side: number) {
    const px = x + side * depth * 0.21;
    const foot = Math.min(spring, ground - 1.4);
    const height = crown - foot;
    add('box', 0x695856, px, crown - height / 2, z, depth, height, depth, 'brick');
    factory.solid(px, crown - height / 2, z, depth, height, depth);

    // Seat the first stones of the arch on a banded course. A stepped
    // corbel returns into the cliff below it, clear of the flight path.
    const ledge = depth * 1.16;
    add('plank', iron, px, spring, z, ledge, depth * 0.15, ledge, 'metal');
    add(
      'plank',
      bronze,
      px,
      spring + depth * 0.06,
      z,
      ledge + 0.3,
      depth * 0.04,
      ledge + 0.3,
      'metal',
    );
    if (foot === spring) {
      for (let step = 1; step <= 3; step++) {
        const w = depth * (1.1 - step * 0.18);
        const bx = px - side * step * depth * 0.09;
        const by = spring - step * depth * 0.15;
        add('plank', 0x65504a, bx, by, z, w, depth * 0.16, depth, 'brick');
        factory.solid(bx, by, z, w, depth * 0.16, depth);
      }
    } else {
      const sill = ground + depth * 0.4;
      add('plank', iron, px, sill, z, ledge, depth * 0.21, ledge, 'metal');
      add('plank', bronze, px, sill + depth * 0.1, z, ledge, depth * 0.06, ledge, 'metal');
      const opening = spring - sill - depth * 0.72;
      if (opening < depth) return;
      for (const face of [-1, 1]) {
        const pz = z + face * depth * 0.5;
        const py = (sill + spring) / 2;
        const yaw = face < 0 ? Math.PI : 0;
        add('arch', bronze, px, py, pz, depth * 0.62, opening, 1.25, 'metal');
        add(
          'pane',
          0xc56339,
          px,
          py,
          pz + face * 0.66,
          depth * 0.45,
          opening - 2,
          1,
          'glass',
          0,
          yaw,
        );
      }
    }
  }

  abutment(west, left, 1);
  abutment(east, right, -1);
  add('box', 0x684343, cx, (y + crown) / 2, z, width, y - crown, depth, 'brick');
  add('box', bronze, cx, y, z, width, 2.6, depth * 1.09, 'metal');
  for (const lane of [-1, 1]) {
    add('box', iron, cx, crown + r * 0.09, z + lane * depth * 0.524, width, 1.41, 1.54, 'metal');
    for (const up of [1.71, 3.54])
      add('box', iron, cx, y + up, z + lane * depth * 0.46, width, 0.44, 0.67, 'metal');
  }
  factory.solid(cx, (y + 4 + crown) / 2, z, width, y + 4 - crown, depth);
  const angle = Math.PI / 12;
  for (let n = 0; n < 12; n++) {
    const a = (n + 0.5) * angle;
    const bx = cx + r * Math.cos(a),
      by = spring + r * Math.sin(a);
    // Fit the brick infill between adjacent joints. Constant-width blocks
    // poke through the underside where the arch turns almost vertical.
    const x0 = cx + r * Math.cos((n + 1) * angle);
    const x1 = cx + r * Math.cos(n * angle);
    add(
      'box',
      brick,
      (x0 + x1) / 2,
      (by + crown) / 2,
      z,
      x1 - x0,
      crown - by,
      depth * 0.91,
      'brick',
    );
    add(
      'plank',
      n === 5 || n === 6 ? 0xb57443 : 0x715249,
      bx,
      by,
      z,
      r * 0.267,
      r * 0.161,
      depth * 1.11,
      'metal',
      a - Math.PI / 2,
    );
    factory.solid((x0 + x1) / 2, (by + crown) / 2, z, x1 - x0, crown - by + r * 0.16, depth);
  }
  for (const lane of [-1, 1]) {
    const pz = z + depth * 0.46 * lane;
    const intervals = Math.ceil(span / 13);
    for (let i = 0; i <= intervals; i++) {
      const px = west + (i * span) / intervals;
      bar([px, y, pz], [px, y + 5, pz], 0.58, iron);
      add('cap', yellow, px, y + 5, pz, 1.08, 2.42, 1.08, 'glow');
      add('cone', bronze, px, y + 6.78, pz, 1.611, 1.39, 1.611, 'metal');
    }
  }
}

function orrery(factory: Foundry) {
  const wheel = factory.district('Great wheel');
  const { add } = wheel;
  add('ring', gild, 0, 0, 0, 34, 34, 35, 'metal');
  add('ring', 0xffc97e, 0, 0, 3.17, 34, 34, 12, 'metal');
  add('ring', bronze, 0, 0, -2.5, 31, 31, 23, 'metal');
  for (let i = 0; i < 16; i++) {
    const a = (i * tau) / 16,
      dx = Math.cos(a),
      dy = Math.sin(a);
    add('plank', gild, 39 * dx, 39 * dy, 0, 10, 7, 7, 'metal', a);
    add('disc', iron, 34 * dx, 34 * dy, 4, 1.12, 1.12, 2.7, 'metal');
    add('disc', gild, 34 * dx, 34 * dy, 5.31, 0.66, 0.66, 0.46, 'metal');
    if (i % 2 === 0) {
      add('plank', bronze, 19 * dx, 19 * dy, 0, 29, 5.1, 5.5, 'metal', a);
      add('plank', gild, 19 * dx, 19 * dy, 2.12, 28, 4.59, 2.18, 'metal', a);
      add('plank', 0xa26435, 18.4 * dx, 18.4 * dy, 3.02, 16, 1.32, 0.82, 'metal', a);
      add('disc', bronze, 7.8 * dx, 7.8 * dy, 6.56, 1, 1, 1.61, 'metal');
    }
  }
  add('disc', gild, 0, 0, 2, 10, 10, 9, 'metal');
  add('disc', iron, 0, 0, 6, 6, 6, 6, 'metal');
  add('disc', bronze, 0, 0, 9, 4.27, 4.27, 1.88, 'metal');
  add('disc', amber, 0, 0, 10, 3, 3, 1, 'glow');
  add('disc', yellow, 0, 0, 10.43, 1.85, 1.85, 0.77, 'glow');
  const assembly = wheel.finish();
  assembly.position.set(165, -74, -1070);
  return assembly;
}

function flightDeck(site: District) {
  const { add, bar } = site;
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const x = 165 + sign * 28;
      const z = -883 - 9 * i;
      for (let j = 0; j < 6; j++) {
        const rope = (k: number): [number, number, number] => [
          x,
          -132.6 - 1.42 * Math.sin((Math.PI * k) / 6),
          z - k * 1.5,
        ];
        bar(rope(j), rope(j + 1), 0.174, 0xac7243, 'paint');
      }
    }
    const x = 165 + sign * 19;
    crate(site, x, -135.53, -943, 3.56);
    crate(site, x + sign * 3.47, -135.54, -942.81, 3.11);
    crate(site, x + sign * 0.49, -131.91, -943, 2.85);
    barrel(site, x - sign * 3.18, -135.53, -943.62, 2.43);
    barrel(site, x + sign * 1.17, -135.53, -939.71, 2.38);
    barrel(site, x + sign * 5.82, -135.53, -924.24, 2.63);
    standard(site, 165 + sign * 25.17, -136.91, -877.95, 2.96);
  }
  for (const [x, z, c, a, i] of [
    [151, -940.74, 0xc18939, 0, 0],
    [148, -937.249, 0x296571, 0.77, 1],
    [181, -940.398, 0x8d3e2d, -0.73, 3],
    [186, -934.251, 0x5e667c, -0.174, 4],
  ] as const)
    dockhand(site, site, [x, -135.554, z], c, i, a, 1.45);
  // Key every third pair of planks together. Depth in the machined rim
  // leaves just the centre of the glowing torus exposed.
  const { x: cx, z: cz } = DOCK;
  add('berthRim', 0xffffff, cx, -135.55, cz, 1, 1, 1, 'metal');
  for (const row of [-3, 0, 3])
    add('dovetail', 0xffffff, cx, -135.253, cz + row * INSET_PITCH, 0.95, 0.5, 0.83, 'metal');
  add('ring', yellow, cx, -135.335, cz, 9.85, 9.85, 0.68, 'glow', 0, 0, Math.PI / 2);
  for (let i = 0; i < 36; i++) {
    const a = (tau * i) / 36,
      dx = Math.sin(a),
      dz = Math.cos(a);
    add('cap', gild, cx + dx * 11.54, -135.361, cz + dz * 11.54, 0.147, 0.164, 0.147, 'metal');
    if (i % 3 !== 0) continue;
    const x = cx + dx * 12.32,
      z = cz + dz * 12.32;
    add('dovetail', 0xffffff, x, -135.165, z, 1.11, 2.04, 1.83, 'metal', 0, a - Math.PI / 2);
    add('cap', bronze, x, -135.188, z, 0.278, 0.178, 0.278, 'metal', 0, a);
    add(
      'plank',
      gild,
      cx + dx * 8.46,
      -135.221,
      cz + dz * 8.46,
      0.371,
      0.111,
      1.169,
      'metal',
      0,
      a,
    );
  }
}

/** All destinations are authored in metres, so the presentation and collision map agree. */
export function skyline(factory: Foundry) {
  const { solid, rand } = factory,
    core = factory.district('Brasswick'),
    { add } = core;
  const root = new Group();
  const terrain = landforms();
  root.add(terrain.root);
  island(terrain, factory, 165, -125, -1140, 172);
  gearHouse(core);
  concourse(core);
  solid(165, -138, -978, 76, 26, 40);
  solid(165, -116, -1016, 80, 23, 27);
  // Include the toothed wheel and axle in front of the central wall.
  solid(165, -73, -1097, 114, 106, 82);
  tower(factory, core, 165, -50, -1125, 21, 64, 1, true);
  for (const sign of [-1, 1]) {
    tower(factory, core, 165 + sign * 53, -125, -1107, 13, 121, 1, true);
    tower(factory, core, 165 + sign * 81, -125, -1120, 13, 112, 2, true);
    for (let j = 0; j < 3; j++) {
      const px = 165 + sign * (68 + j * 24);
      tower(factory, core, px, -125, -1166, 12, 121 - j * 18, 1, true);
      add('box', red, px, -92, -1152, 8, 42, 1);
    }
  }
  for (let i = 0; i < 58; i++) {
    const theta = i * 2.39996,
      radius = 72 + rand() * 75;
    const px = 165 + radius * Math.sin(theta),
      pz = -1140 + radius * Math.cos(theta) * 0.92;
    if (pz > -1130 && Math.abs(px - 165) < 70) continue;
    tower(
      factory,
      core,
      px,
      -125,
      pz,
      6 + rand() * 7,
      24 + rand() * 67,
      Math.floor(rand() * 3),
      i % 4 === 0,
    );
  }
  island(terrain, factory, 165, -144, -942, 67);
  add('box', 0x523c33, 165, -139, -913, 61, 6, 67);
  add('box', iron, 165, -136.3, -913, 62, 1, 67, 'metal');
  solid(165, -139, -913, 62, 7, 67);
  root.add(decking(core));
  flightDeck(core);
  // Keep the posts in front of the rolled turf. Only the deep timber sill
  // reaches back into the cliff, even at the two overhanging corners.
  const postZ = -880.2;
  const deckBottom = -142;
  const sillTop = -148.8;
  add('plank', 0x534038, 165, -150.7, -885.4, 61.1, 3.8, 11.8, 'timber');
  add('plank', bronze, 165, -149.02, -879.43, 61.66, 0.84, 1.34, 'metal');
  solid(165, -150.7, -885.4, 61.1, 3.8, 11.8);
  solid(165, (deckBottom + sillTop) / 2, postZ, 61, deckBottom - sillTop, 2.4);
  for (let i = 0; i < 11; i++) {
    const x = 135 + i * 6;
    add('box', iron, x, -139, -879, 2.14, 7, 1.4, 'metal');
    for (const level of [-137, -141])
      add('disc', gild, x, level, -878.2, 0.51, 0.51, 0.66, 'metal');
    if (i % 2 !== 0) continue;
    core.bar([x, sillTop, postZ], [x, deckBottom, postZ], 1.12, iron);
    add('collar', bronze, x, sillTop + 0.48, postZ, 2.06, 1.56, 1.38, 'metal');
    add('disc', gild, x, -150.66, -879.44, 0.71, 0.71, 0.5, 'metal');
    for (const side of [-1, 1]) {
      // At the ends turn the outer knee back under the deck instead of past its edge.
      const end = i + side < 0 || i + side > 10;
      const tx = end ? x : x + side * 5.52;
      const tz = end ? postZ - 5.52 : -879.36;
      core.bar([x, sillTop + 0.7, postZ], [tx, deckBottom + 0.48, tz], 0.62, bronze, 'metal', true);
    }
  }
  for (const sign of [-1, 1]) {
    tower(factory, core, 165 + sign * 45, -144, -933, 13, 40, 0, true);
    for (let i = 0; i < 7; i++) {
      const px = 165 + sign * 28,
        pz = -883 - 9 * i;
      add('bell', iron, px, -133, pz, 1.12, 6, 1.12, 'metal');
      add('ball', 0xff9f43, px, -129, pz, 1.167, 1.75, 1.167, 'glow');
      add('rod', bronze, px, -129, pz, 1.218, 0.157, 1.218, 'metal');
      add('rod', iron, px, -127.684, pz, 1.281, 0.466, 1.281, 'metal');
      add('rod', 0x31272a, px, -135.52, pz, 1.94, 0.16, 1.94, 'metal');
      add('rod', bronze, px, -135.18, pz, 1.37, 0.82, 1.37, 'metal');
      add('rod', bronze, px, -130.84, pz, 1.18, 0.46, 1.18, 'metal');
      for (let a = 0; a < 4; a++)
        add(
          'rod',
          iron,
          px + 1.05 * Math.cos(a * 1.571),
          -129,
          pz + 1.05 * Math.sin(a * 1.571),
          0.115,
          3.8,
          0.115,
          'metal',
        );
      add('spire', bronze, px, -127.724, pz, 1.681, 1.931, 1.681, 'metal');
      add('ball', gild, px, -125.814, pz, 0.261, 0.383, 0.261, 'metal');
    }
  }
  island(terrain, factory, 270, -176, -920, 104);
  // The old waterfall consumed two draws per strand here. Preserve the island
  // layout and its collision map when water is animated in the world pass.
  for (let strand = 0; strand < 19; strand++) {
    rand();
    rand();
  }
  tower(factory, core, 279, -176, -909, 28, 58, 0, true);
  tower(factory, core, 313, -176, -941, 17, 105, 1, true);
  tower(factory, core, 228, -176, -915, 15, 37, 2, true);
  island(terrain, factory, -123, -134, -1020, 75);
  viaduct(factory, core, terrain, -58, 58, -1020);
  for (let i = 0; i < 13; i++) {
    const a = (i * tau) / 13;
    tower(
      factory,
      core,
      -123 + Math.sin(a) * 45,
      -134,
      -1020 + Math.cos(a) * 42,
      8 + rand() * 8,
      31 + rand() * 51,
      i % 3,
      i % 4 === 0,
    );
  }
  const suburbs = factory.district('Outlying districts');
  for (const [x, y, z, r] of [
    [-260, -244, -650, 63],
    [610, -152, -1380, 127],
    [-1010, -149, -1710, 129],
    [-900, -55, 90, 153],
    [610, -165, 570, 102],
    [1240, -90, -380, 160],
    [-53, -308, -687, 62],
    [73, -355, -687, 41],
  ] as const) {
    island(terrain, factory, x, y, z, r);
    tower(factory, suburbs, x, y, z, r * 0.175, r * 0.79, 1, false);
    const n = Math.floor(11 + rand() * 9);
    for (let i = 0; i < n; i++) {
      const a = (i * tau) / n,
        s = (0.44 + rand() * 0.31) * r;
      tower(
        factory,
        suburbs,
        x + s * Math.sin(a),
        y,
        z + s * Math.cos(a),
        (0.081 + rand() * 0.07) * r,
        r * (0.176 + rand() * 0.47),
        Math.floor(rand() * 3),
        false,
      );
    }
  }
  viaduct(factory, suburbs, terrain, 4, 40, -687);
  const wheel = orrery(factory);
  const garden = gardens(terrain.isles, factory, terrain.materials);
  root.add(core.finish(), suburbs.finish(), wheel, garden.root);
  return {
    root,
    update(time: number) {
      wheel.rotation.z = time * 0.059;
      garden.update(time);
    },
  };
}
