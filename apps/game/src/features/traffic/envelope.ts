import { Mesh } from 'three/webgpu';
import {
  type Assembly,
  BRASS,
  INK,
  IRON,
  type Paintworks,
  RED,
  SIDES,
  skin,
  TAU,
  WOOD,
} from './assembly';

export function girth(x: number) {
  return 16.7 * Math.max(0.001, 1 - (x / 60) ** 2) ** 0.59 * (1 - (0.11 * x) / 60);
}

export function airCells(paint: Paintworks) {
  const geo = skin(90, 80, (i, j, a) => {
    const x = (120 * i) / 90 - 60;
    const angle = a - TAU / 4;
    const r = girth(x);
    // One uninterrupted centre bay for the emblem. Pull each lobe into the
    // girths and pucker the cloth where a stitched gore meets a buckle.
    const rib = Math.abs(x + 6) < 12 ? Math.cos((TAU * (x + 6)) / 24) : Math.cos((TAU * x) / 12);
    const seam = Math.cos(20 * a);
    const dent = Math.sin(x * 0.89 + angle * 11) + Math.sin(x * 0.34 - angle * 7);
    const pressure = 0.034 * Math.sqrt(Math.max(0, (1 + rib) / 2)) + 0.014 * (1 - seam);
    const crumple =
      (0.005 - 0.002 * rib) * dent +
      0.006 * Math.sin(x * 1.6 + a * 27) +
      0.003 * Math.cos(i * 47 + (j % 80) * 7);
    const loft = r * (0.985 + pressure + crumple);
    const shade = 0.78 + 0.21 * Math.sin(angle) + 0.094 * rib - 0.063 * seam + 0.036 * dent;
    return [
      x + 0.15 * Math.sin(6 * a + x * 0.37),
      loft * Math.sin(angle),
      loft * Math.cos(angle),
      shade,
    ];
  });
  const hull = new Mesh(geo, paint.envelope);
  hull.castShadow = hull.receiveShadow = true;
  return hull;
}

export function straps(kit: Assembly) {
  for (let x = -54; x < 60; x += 12) {
    if (x === -6) continue;
    const r = girth(x);
    kit.turn(
      0x51332a,
      x,
      0,
      0,
      [
        [-0.73, girth(x - 0.73) - 0.25, 0.5],
        [-0.74, girth(x - 0.74) + 0.56],
        [-0.58, girth(x - 0.58) + 0.79, 1.35],
        [0.59, girth(x + 0.59) + 0.78],
        [0.76, girth(x + 0.76) + 0.49, 0.8],
        [0.75, girth(x + 0.75) - 0.3, 0.5],
      ],
      32,
      true,
    );
    kit.hoop(0xb37a4d, x - 0.58, 0, 0, girth(x - 0.58) + 0.72, 0.135, 32);
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * TAU;
      const s = Math.sin(angle),
        c = Math.cos(angle);
      kit.box(BRASS, x, (r + 0.65) * s, (r + 0.65) * c, 2.38, 2.14, 1.12, 0, -angle, 0.32);
      kit.beam(
        INK,
        [x, (r + 1.12) * s, (r + 1.12) * c],
        [x, (r + 1.41) * s, (r + 1.41) * c],
        0.68,
        0.48,
        7,
      );
      kit.beam(
        0xac7945,
        [x, (r + 1.35) * s, (r + 1.35) * c],
        [x, (r + 1.56) * s, (r + 1.56) * c],
        0.27,
        0.2,
        6,
      );
    }
  }
  // The roof walk changes pitch with the hull, ending in two red cowls.
  for (const z of SIDES) {
    for (let x = -39; x <= 33; x += 8) {
      const h = girth(x) + 0.68,
        next = girth(x + 8) + 0.68;
      kit.beam(WOOD, [x, h, z * 1.2], [x + 8, next, z * 1.2], 0.5);
      kit.beam(IRON, [x, h, z * 1.2], [x, h + 1.52, z * 1.2], 0.21);
      kit.beam(BRASS, [x, h + 1.52, z * 1.2], [x + 8, next + 1.52, z * 1.2], 0.16);
      if (x === -31 || x === 1 || x === 25) {
        const pitch = Math.atan((next - h) / 8);
        kit.box(RED, x + 4, (h + next) / 2 + 1.1, z * 1.68, 8.5, 2.28, 1.31, pitch, 0, 0.48);
        kit.beam(BRASS, [x, h + 2.18, z * 1.65], [x + 8, next + 2.18, z * 1.65], 0.24);
      }
    }
    kit.beam(IRON, [41, girth(41), z * 1.2], [41, girth(41) + 2.21, z * 1.2], 0.22);
  }
  kit.turn(
    IRON,
    0,
    0,
    0,
    [
      [-62, 0.55],
      [-61.8, 1.7],
      [-59, 4.27],
      [-57, 5.65],
      [-56.3, 5.84],
    ],
    24,
    true,
  );
  kit.hoop(BRASS, -57, 0, 0, 5.63, 0.59);
  kit.hoop(BRASS, -61, 0, 0, 2.73, 0.53);
  for (let j = 0; j < 8; j++) {
    const s = Math.sin((j * TAU) / 8),
      c = Math.cos((j * TAU) / 8);
    kit.beam(BRASS, [-61, 2.71 * s, 2.71 * c], [-57, 5.79 * s, 5.79 * c], 0.26);
  }
}
