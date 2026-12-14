import { CatmullRomCurve3, Group, Vector3 } from 'three/webgpu';
import type { Point } from './assembly';
import { paintworks } from './finishes';
import type { LinenPixels } from './hull-textures';
import { freighter, liner, STACKS } from './liner';
import { balloon } from './parcel-lift';
import { gyro, scout } from './small-craft';

type Volume = [number, number, number, number];
const LIGHT_PLANE: Volume[] = [
  [0, 0, 0, 2.1],
  [-3, 0, 0, 1.28],
  [3, 0, 0, 1.07],
  [-1, 0.3, 3.8, 1.6],
  [-1, 0.3, -3.8, 1.6],
];
const BALLOON: Volume[] = [
  [-3, 0, 0, 2.8],
  [0, 0.8, 0, 2.87],
  [3, 0, 0, 2.8],
  [0, -7.2, 0, 2.74],
];
const GYRO: Volume[] = [[0, 0, 0, 2.03]];
const LINER: Volume[] = [
  [-50, 0, 0, 9.3],
  [-37, 0, 0, 13],
  [-22, 0, 0, 15.7],
  [-6, 0, 0, 16.9],
  [10, 0, 0, 16.6],
  [26, 0, 0, 14.4],
  [40, 0, 0, 11.3],
  [52, 0, 0, 7.2],
  [65, 0, 0, 5],
  [-15, -20, 0, 9],
  [0, -21, 0, 6.6],
  [13, -20, 0, 7],
  [25, -19, 0, 6],
  [30, 15, 11, 4],
  [43, 11, 9, 4],
  // The starboard flues and service platform hang well outside the hull.
  // Cover their lower elbows so a wing catches before it enters the pipes.
  [12, -20, 17.4, 2.45],
  [17, -20, 17.4, 2.45],
  [22, -20, 17.4, 2.45],
  [30, -18.4, 17.93, 3.64],
  [37, -20, 16, 1.65],
  [43, -18.4, 14.57, 3.6],
  [30, -10, 17.93, 3.4],
  [43, -10, 14.57, 3.4],
  [13, -12, 19.35, 2.2],
  [19, -12, 18.73, 2.2],
  [16, -23, 11, 1.4],
  [21.5, -23, 11, 1.4],
];
const FREIGHT: Volume[] = [
  [-33, 0, 0, 7.9],
  [-18, 0, 0, 11],
  [0, 0, 0, 12.5],
  [18, 0, 0, 11],
  [33, 0, 0, 8],
  [0, -14, 0, 4],
];

/** Spatially separated approach lanes with deterministic, distance-parametrized traffic. */
export function createTraffic(cloth?: LinenPixels) {
  const paint = paintworks(cloth);
  const root = new Group();
  root.name = 'Shipping lanes';
  const movers: ((time: number, animation: number, visualOnly: boolean) => void)[] = [];
  const smoke: Vector3[] = [];
  const bodies: { center: Vector3; radius: number }[] = [];
  function lane(
    name: string,
    craft: Group,
    speed: number,
    points: Point[],
    volumes: Volume[],
    stacks: Point[] = [],
  ) {
    const path = new CatmullRomCurve3(
      points.map((point) => new Vector3(...point)),
      true,
    );
    path.arcLengthDivisions = 512;
    const length = path.getLength();
    const phase = movers.length * 1.76;
    const spin = craft.getObjectByName('rotor') ?? craft.getObjectByName('propeller');
    const proxies = volumes.map(([x, y, z, radius]) => {
      const center = new Vector3();
      bodies.push({ center, radius });
      return { local: new Vector3(x, y, z), world: center };
    });
    const outlets = stacks.map((point) => {
      const world = new Vector3();
      smoke.push(world);
      return { local: new Vector3(...point), world };
    });
    const tangent = new Vector3(),
      next = new Vector3();
    craft.name = name;
    root.add(craft);
    movers.push((time, animation, visualOnly) => {
      const phaseAlongLane = (time * speed) / length;
      const distance = phaseAlongLane - Math.floor(phaseAlongLane);
      path.getPointAt(distance, craft.position);
      craft.position.y += Math.sin(animation * 0.49 + phase) * 0.71;
      path.getTangentAt(distance, tangent);
      path.getTangentAt((distance + (speed * 0.48) / length) % 1, next);
      const turn = next.x * tangent.z - next.z * tangent.x;
      const bank =
        Math.sin(animation * 0.55 + phase) * 0.038 +
        Math.min(0.44, Math.max(-0.44, turn * speed * 0.065));
      // Cargo floats hang broadside to the breeze, with a damped gondola.
      const yaw = Math.atan2(tangent.z, -tangent.x);
      if (volumes === BALLOON)
        craft.rotation.set(bank, yaw + Math.PI * 0.5, -Math.asin(tangent.y) * 0.45, 'YZX');
      else craft.rotation.set(bank, yaw, -Math.asin(tangent.y), 'YZX');
      if (spin) {
        if (spin.name === 'rotor') spin.rotation.y = animation * 22 + phase;
        else spin.rotation.x = animation * 29 + phase;
      }
      if (visualOnly && !outlets.length) return;
      craft.updateMatrix();
      for (const { world, local } of outlets) world.copy(local).applyMatrix4(craft.matrix);
      if (!visualOnly)
        for (const { world, local } of proxies) world.copy(local).applyMatrix4(craft.matrix);
    });
  }
  const express = liner(paint),
    shortHaul = freighter(paint),
    crane = balloon(paint),
    tender = gyro(paint),
    plane = scout(paint);
  lane(
    'Brasswick passenger express',
    express,
    7.2,
    [
      [33, 48, -252],
      [-166, 25, -338],
      [-390, 45, -590],
      [-310, 88, -1050],
      [210, 164, -1300],
      [570, 126, -850],
      [560, 105, -260],
      [281, 70, -142],
    ],
    LINER,
    STACKS,
  );
  lane(
    'Western packet',
    shortHaul,
    9.4,
    [
      [-82, 47, -643],
      [-365, 112, -430],
      [-710, 146, -634],
      [-585, 130, -1200],
      [-140, 143, -1550],
      [435, 138, -940],
      [249, 49, -695],
    ],
    FREIGHT,
  );
  lane(
    'Upper freight corridor',
    shortHaul.clone(),
    12.4,
    [
      [427, 194, -1490],
      [830, 185, -1050],
      [962, 170, -212],
      [615, 156, 217],
      [55, 187, 331],
      [-195, 183, -340],
      [87, 185, -1276],
    ],
    FREIGHT,
  );
  lane(
    'Harbour parcel lift',
    crane,
    1.65,
    [
      [34, 10.1, -62],
      [59, 10, -87],
      [106, 12, -86],
      [131, 27, -54],
      [83, 31, -44],
      [42, 12, -48],
    ],
    BALLOON,
  );
  lane(
    'East lift',
    crane.clone(),
    2.4,
    [
      [152, -34, -372],
      [119, -45, -474],
      [137, -65, -628],
      [258, -68, -652],
      [194, -47, -450],
    ],
    BALLOON,
  );
  lane(
    'Launch maintenance',
    tender,
    3.12,
    [
      // Keep the crossing just above the straight launch corridor.
      [24, 4.7, -69],
      [2, 4.1, -58],
      [-39, 4, -111],
      [0, 9, -151],
      [37, 8, -119],
      [32, 4, -93],
    ],
    GYRO,
  );
  lane(
    'Survey',
    tender.clone(),
    8.2,
    [
      [-6, 5, -187],
      [112, 6, -275],
      [260, 9, -237],
      [284, 32, -136],
      [47, 34, -101],
      [-87, 19, -115],
    ],
    GYRO,
  );
  lane(
    'Signal inspection',
    tender.clone(),
    6.36,
    [
      [68, 25, -175],
      [159, 17, -217],
      [249, 26, -368],
      [161, 51, -421],
      [56, 4, -282],
      [-14, 17, -151],
    ],
    GYRO,
  );
  lane(
    'Airmail',
    plane,
    25,
    [
      [-21, 7.68, -61],
      [64, 5, -17],
      [178, 20, 121],
      [193, 76, 281],
      [-66, 81, 418],
      [-273, 46, 213],
      [-202, 24, -70],
      [-92, 14, -89],
    ],
    LIGHT_PLANE,
  );
  lane(
    'Overnight post',
    plane.clone(),
    31,
    [
      [-7, 36, -131],
      [104, 187, -393],
      [-135, 134, -728],
      [-478, 189, -492],
      [-423, 72, 48],
      [-237, 37, 96],
      [-154, 31, -14],
    ],
    LIGHT_PLANE,
  );
  lane(
    'Viaduct patrol',
    plane.clone(),
    39,
    [
      [164, -24, -315],
      [336, -33, -505],
      [478, 33, -771],
      [357, 91, -1182],
      [63, 116, -816],
      [-153, 44, -455],
      [4, -33, -304],
    ],
    LIGHT_PLANE,
  );
  let laneTime = 0,
    laneDelta = 0,
    spinTime = 0,
    spinDelta = 0;
  function update(time: number, animation = time) {
    laneDelta = time === 0 ? 0 : time - laneTime;
    spinDelta = animation === 0 ? 0 : animation - spinTime;
    laneTime = time;
    spinTime = animation;
    for (const move of movers) move(time, animation, false);
  }
  // Sample the same analytic paths as the simulation, leaving the collision
  // proxies at their fixed tick so render frequency cannot affect a contact.
  function render(alpha: number) {
    const time = laneTime - (1 - alpha) * laneDelta;
    const animation = spinTime - (1 - alpha) * spinDelta;
    for (const move of movers) move(time, animation, true);
  }
  update(0);
  return { root, update, render, smoke, bodies, tender, liner: express };
}
