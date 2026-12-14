import { Group, Vector3 } from 'three/webgpu';
import { dockhand } from './crew';
import { badge, lantern, standard } from './dock-fittings';
import { bronze, type District, type Foundry, gild, iron, type Point, wood } from './foundry';
import { quayStation } from './quay-station';

export function crate(site: District, x: number, y: number, z: number, size: number) {
  const { add } = site,
    s = size;
  add('plank', wood, x, y + s * 0.5, z, s, s, s, 'timber');
  for (let i = 1; i < 4; i++) {
    add(
      'box',
      0x563326,
      x + s * (i / 4 - 0.5),
      y + s * 0.5,
      z + s * 0.503,
      s * 0.017,
      s * 0.878,
      s * 0.014,
      'timber',
    );
    add(
      'box',
      0x563326,
      x + s * (i / 4 - 0.5),
      y + s * 0.506,
      z,
      s * 0.017,
      s * 1.003,
      s * 0.851,
      'timber',
    );
  }
  for (const side of [-1, 1]) {
    for (const level of [0.09, 0.91]) {
      add(
        'box',
        0xc98a59,
        x,
        y + s * level,
        z + side * s * 0.51,
        s,
        0.105 * s,
        0.073 * s,
        'timber',
      );
      add('box', 0xaf7044, x + side * s * 0.51, y + s * level, z, 0.08 * s, s * 0.116, s, 'timber');
    }
    add(
      'box',
      0xbf8556,
      x,
      y + s * 0.5,
      z + side * s * 0.514,
      s * 1.213,
      s * 0.09,
      s * 0.056,
      'timber',
      0.69,
    );
    add(
      'plank',
      iron,
      x + side * s * 0.36,
      y + s * 0.51,
      z,
      0.062 * s,
      s * 1.04,
      s * 1.12,
      'metal',
    );
    for (const level of [0.09, 0.91])
      add(
        'ball',
        gild,
        x + side * s * 0.36,
        y + level * s,
        z + s * 0.563,
        0.037 * s,
        0.037 * s,
        0.022 * s,
        'metal',
      );
  }
}

export function barrel(site: District, x: number, y: number, z: number, s: number) {
  site.add('cask', 0x9a6037, x, y + s * 0.62, z, s * 0.491, s * 1.24, s * 0.491, 'timber');
  for (const yy of [-0.454, -0.241, 0.241, 0.454]) {
    const r = Math.abs(yy) > 0.34 ? 0.432 : 0.494;
    site.add('rod', iron, x, y + s * (0.62 + yy * 1.24), z, s * r, 0.069 * s, s * r, 'metal');
  }
  site.add(
    'rod',
    bronze,
    x + s * 0.212,
    y + s * 1.24,
    z + s * 0.072,
    0.081 * s,
    0.041 * s,
    0.081 * s,
    'metal',
  );
}

function derrick(factory: Foundry, site: District) {
  const { add, bar } = site;
  const [x, y, z] = [7.65, 5.39, -5.9];
  add('bell', iron, x, y * 0.5, z, 0.86, y, 0.86, 'metal');
  for (const level of [0.31, 1.24, 4.2, 5.08])
    add('rod', bronze, x, level, z, 0.84, 0.249, 0.84, 'metal');
  const end: Point = [2.26, 8.86, -3.06];
  for (const side of [-1, 1]) {
    const [ex, ey, ez] = end;
    const from: Point = [x, y + 0.39 * side, z],
      to: Point = [ex, ey + 0.27 * side, ez];
    bar(from, to, 0.149, iron, 'metal', true);
    for (let i = 0; i < 6; i++) {
      const a = i / 6,
        b = (i + 1) / 6;
      bar(
        [x + (ex - x) * a, y + (ey - y) * a + 0.39 * side, z + (ez - z) * a],
        [x + (ex - x) * b, y + (ey - y) * b - 0.39 * side, z + (ez - z) * b],
        0.045,
        bronze,
      );
    }
  }
  for (const [px, py, pz, radius] of [
    [x, y, z, 0.971],
    [...end, 0.411],
  ] as const) {
    add('disc', iron, px, py, pz, radius, radius, 0.92, 'metal');
    badge(site, px, py, pz + 0.49, radius * 0.683);
  }
  const ropes = factory.district('Hoist');
  ropes.bar([0, 0, 0], [0, -3.73, 0], 0.039, iron);
  ropes.add('ring', bronze, 0, -3.86, 0, 0.165, 0.165, 0.189, 'metal');
  for (const sign of [-1, 1]) ropes.bar([0, -3.92, 0], [0.87 * sign, -5.05, 0], 0.038, iron);
  crate(ropes, 0, -6.63, 0, 1.56);
  const hoist = ropes.finish();
  hoist.position.set(...end);
  return hoist;
}

/** Construct a signal cabin on an angled pier. The swinging hoist has its own local pivot. */
export function harbour(factory: Foundry) {
  const dock = factory.district('Launch pier'),
    { add, bar } = dock;
  const root = new Group();
  root.position.set(12.6, -10, -35);
  root.rotation.y = -0.644;
  root.updateMatrix();
  function place(x: number, y: number, z: number) {
    return new Vector3(x, y, z).applyMatrix4(root.matrix);
  }
  for (let i = 0; i < 3; i++)
    factory.smoke.push(place(7.09 + i * 1.58, 10 + i * 1.53, -14.9 - i * 1.9));
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      const { x, y, z } = place(2.5 + i * 5, -1, -2.5 - 5 * j);
      factory.solid(x, y, z, 5.53, 2, 5.53);
      if (i > 0 && i < 3 && j > 1) factory.solid(x, y + 5, z, 6, 9, 6);
    }
  const crane = place(7.65, 3, -5.9);
  factory.solid(crane.x, crane.y, crane.z, 2.12, 6, 2.12);
  add('plank', iron, 10, -0.784, -10, 20, 1.08, 20, 'metal');
  for (let i = 0; i < 38; i++) {
    const offset = (i * 20) / 38;
    for (let section = 0; section < 4; section++) {
      add(
        i < 12 ? 'plank' : 'box',
        i % 3 ? wood : 0xb47449,
        section * 5 + 2.5,
        -0.137 - factory.rand() * 0.039,
        -offset - 0.256,
        4.975,
        0.292,
        0.526,
        'timber',
      );
    }
    add('ball', bronze, offset + 0.244, 0.012, -0.24, 0.058, 0.018, 0.058, 'metal');
  }
  for (let i = 0; i < 10; i++) {
    add('plank', wood, i * 2 + 1, -0.48, 0.025, 1.952, 0.733, 0.261, 'timber');
    add('plank', iron, i * 2 + 1, -0.98, 0.025, 1.958, 0.317, 0.297, 'metal');
    add('plank', iron, i * 2 + 0.16, -0.51, 0.169, 0.33, 0.93, 0.191, 'metal');
    for (const yy of [-0.227, -0.782])
      add('disc', gild, i * 2 + 0.16, yy, 0.29, 0.098, 0.098, 0.085, 'metal');
  }
  for (let i = 0; i < 7; i++) {
    const px = i * 3;
    add('rod', iron, px, 0.427, -0.369, 0.194, 1, 0.194, 'metal');
    add('ball', gild, px, 0.956, -0.369, 0.234, 0.21, 0.234, 'metal');
    for (const yy of [0.06, 0.653])
      add('rod', bronze, px, yy, -0.369, 0.254, 0.123, 0.254, 'metal');
    if (i !== 6) {
      for (let j = 0; j < 7; j++) {
        const rope = (k: number): Point => [
          px + (3 * k) / 7,
          0.689 - 0.293 * Math.sin((Math.PI * k) / 7),
          -0.369,
        ];
        bar(rope(j), rope(j + 1), 0.041, 0xbe8f5a, 'paint');
      }
    }
    if (i % 3 === 0) lantern(dock, px + 0.33, 0, -1.34, 1.125);
  }
  for (const px of [1.5, 9.7, 18.3]) {
    for (const pz of [-1.6, -10, -18.4]) {
      add('rod', iron, px, -14, pz, 0.721, 26, 0.721, 'metal');
      for (const sign of [-1, 1])
        bar(
          [px, -6, pz],
          [Math.min(19.51, Math.max(0.49, px + sign * 5)), -1, pz],
          0.333,
          wood,
          'paint',
          true,
        );
      for (const level of [-2, -5.81, -7.2, -11.65, -19.11])
        add('rod', bronze, px, level, pz, 0.858, 0.457, 0.858, 'metal');
      const support = place(px, -14, pz);
      factory.solid(support.x, support.y, support.z, 1.55, 26, 1.55);
    }
  }
  standard(dock, 4.58, -0.631, 0.486, 1.61);
  standard(dock, 13.4, -0.631, 0.486, 1.61);
  for (let j = 0; j < 7; j++) {
    const px = j % 3,
      pz = Math.floor(j / 3);
    crate(dock, 2.25 + px * 1.454, 0, -6.5 - 1.33 * pz, 1.244);
    if (j % 2 === 0) crate(dock, 2.28 + px * 1.454, 1.27, -6.45 - 1.33 * pz, 1.204);
  }
  crate(dock, 10.45, 0, -2.91, 1.487);
  crate(dock, 11.98, 0, -3.19, 1.298);
  for (const px of [0.61, 1.682, 2.77]) barrel(dock, px, 0, -5.27, 0.979);
  for (const px of [8.44, 9.52]) barrel(dock, px, 0, -3.82, 1.07);
  const hoist = derrick(factory, dock);
  quayStation(dock);
  const figures = factory.district('Dock crew');
  dockhand(dock, figures, [1.78, 0, -1.47], 0xd18c3d, 0, 0.26, 1.08);
  dockhand(dock, figures, [6.94, 0, -2.61], 0xc18639, 1, -1.19, 1.16);
  dockhand(dock, figures, [10.54, 0, -1.24], 0x835379, 2, -0.68, 1.27);
  dockhand(dock, figures, [4.27, 0, -3.86], 0x586677, 4, 0.87, 1.06);
  const crew = figures.finish();
  root.add(dock.finish(), hoist, crew);
  return {
    root,
    update(time: number) {
      hoist.rotation.z = 0.068 * Math.sin(time * 0.95);
      hoist.rotation.x = 0.021 * Math.cos(time * 0.44);
      crew.position.y = 0.019 * Math.sin(time * 2.28);
    },
  };
}
