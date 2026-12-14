import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Mesh,
  MeshStandardNodeMaterial,
} from 'three/webgpu';
import { DOCK } from '../player/player';
import { deckGrain } from './deck-grain';
import { type District, gild, randomStream } from './foundry';

const DECK_Y = -135.555;
export const INSET_PITCH = 1.54;
const MITRE = 0.28;
const CEDAR = [0x9a5334, 0xab673d, 0x894732, 0xad6847, 0x965132, 0xb57449];
// From the crown to the foot of the bevel, pick out the rubbed edge and
// darken the timber where the light cannot reach the bottom of the seam.
const PROFILE = [
  { drop: 0, light: 1 },
  { drop: 0.009, light: 1.22 },
  { drop: 0.062, light: 0.64 },
  { drop: 0.285, light: 0.18 },
] as const;

// Intersect the mitre line with the circular rebate. The sawn ends of
// each pair of boards tuck just under the inner lip of the brass rim.
function chordEnd(z: number) {
  const k = 1 + MITRE ** 2;
  return (Math.sqrt(k * 8.73 ** 2 - z ** 2) - MITRE * z) / k;
}

type Cut = { left: number; right: number } | { side: -1 | 1 };

/** Shape the upper courses down into the existing iron bed. All the planks
 * share one mesh, but each has its own end cuts, bevels and grain direction. */
export function decking(site: District) {
  const rand = randomStream(72993);
  const position: number[] = [],
    color: number[] = [],
    uv: number[] = [],
    index: number[] = [];

  function board(z: number, width: number, cut: Cut) {
    const inset = 'side' in cut;
    const left = inset ? 0.035 : cut.left;
    const side = inset ? cut.side : 1;
    const top = (inset ? -135.302 : DECK_Y) + (rand() - 0.5) * 0.032;
    const tint = new Color(CEDAR[Math.floor(rand() * CEDAR.length)]);
    const offsetU = rand(),
      offsetV = rand();
    const scale = (rand() < 0.5 ? -1 : 1) * (0.87 + rand() * 0.26);
    const crown = 0.012 + rand() * 0.018;
    const bevel = 0.12 + rand() * 0.075;
    const chip = rand() < 0.52 ? 0 : rand() < 0.5 ? -1 : 1;
    const chipAt = 0.24 + rand() * 0.52;
    const start = position.length / 3;
    const across = width / 2 - 0.03;
    const rows = [
      -across,
      -across + 0.06,
      -across + bevel,
      0,
      across - bevel,
      across - 0.06,
      across,
    ];
    for (const [j, dz] of rows.entries()) {
      const edge = Math.abs(j - 3);
      const line = z + dz;
      const span = (inset ? chordEnd(line) : cut.right) - left;
      // Keep short chords at the very ends of the turntable in order.
      const notch = 0.2 + (span - 0.4) * chipAt;
      const cols = [
        0,
        0.055,
        0.2,
        notch - 0.13 * (span - 0.4),
        notch,
        notch + 0.052 * (span - 0.4),
        span - 0.2,
        span - 0.055,
        span,
      ];
      for (const [i, dx] of cols.entries()) {
        const end = Math.abs(i - 4) - 1;
        // The circular cut already falls away steeply under the rim. Only
        // clip square corners and keep the short end chords intact.
        const corner = inset && i > 4 ? 0 : Math.max(0, edge + end - 4);
        const lip = Math.max(edge, end);
        const nick = i === 4 && Math.sign(dz) === chip && edge > 0 && (!inset || Math.abs(z) < 7);
        const x = left + dx + Math.sign(4 - i) * corner * 0.024;
        const { drop, light } = PROFILE[lip] ?? PROFILE[0];
        const y = top - drop - (nick ? 0.12 : 0) - (edge / 3) ** 2 * crown;
        const depth = line - Math.sign(dz) * (corner * 0.024 + (nick ? 0.18 : 0));
        position.push(DOCK.x + side * x, y, DOCK.z + depth + (inset ? MITRE * x : 0));
        uv.push(offsetU + (scale * x) / 24, offsetV + dz / 12);
        const value = nick && lip === 1 ? 1.96 : light;
        color.push(tint.r * value, tint.g * value, tint.b * value);
        if (j === 0 || i === 0) continue;
        const b = start + j * cols.length + i;
        const a = b - cols.length;
        if (side < 0) index.push(a - 1, a, b - 1, b - 1, a, b);
        else index.push(a - 1, b - 1, a, b - 1, b, a);
      }
    }
    return top;
  }

  for (let i = 0; i < 32; i++) {
    const z = 27.9 - i * 2.08;
    // Alternate long beams with shorter repairs. Across four courses there
    // are still sixteen boards, preserving the foundry's tint sequence.
    const count = i % 2 === 0 ? 4 : i % 4 === 1 ? 3 : 5;
    let left = -30.9;
    for (let j = 1; j <= count; j++) {
      const right = j === count ? 30.9 : -30.9 + (61.8 * j) / count + 5.2 * (rand() - 0.5);
      const y = board(z, 2.08, { left: left + 0.035, right: right - 0.035 });
      for (const x of [left + 0.52, right - 0.52]) {
        if (Math.abs(x) > 30) continue;
        const px = DOCK.x + x,
          pz = DOCK.z + z + (rand() - 0.5) * 0.25;
        const worn = rand() < 0.35;
        site.add(
          'rod',
          worn ? 0x6a4635 : 0x462e2a,
          px,
          y - 0.014,
          pz,
          0.216,
          0.074,
          0.216,
          'metal',
        );
        site.add('rod', worn ? 0x916148 : 0xbb8252, px, y + 0.034, pz, 0.13, 0.065, 0.13, 'metal');
      }
      left = right;
    }
    if (i % 3 === 0)
      for (const side of [-1, 1]) {
        site.add(
          'plank',
          gild,
          DOCK.x + side * 23,
          -135.54,
          DOCK.z + z - 0.96,
          1.18,
          0.155,
          3.32,
          'metal',
        );
      }
  }
  for (let i = -5; i <= 5; i++)
    for (const side of [-1, 1] as const) board(i * INSET_PITCH, INSET_PITCH, { side });

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(color, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const wood = new MeshStandardNodeMaterial({
    vertexColors: true,
    roughness: 0.77,
    ...deckGrain(),
  });
  const mesh = new Mesh(geometry, wood);
  mesh.name = 'Berth timbers';
  mesh.receiveShadow = mesh.castShadow = true;
  return mesh;
}
