import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  MathUtils,
  Mesh,
  type MeshStandardNodeMaterial,
} from 'three/webgpu';

import { randomStream } from './foundry';
import type { Site } from './summit';

const TURN = Math.PI * 2;
const slate = new Color(0x515362);
const sandstone = new Color(0xa98268);
const quartz = new Color(0xe4c597);
const moss = new Color(0x39513a);
const lichen = new Color(0xb8b754);

/** Split beds of shale. Each island shares the cliff's maps and draws in one batch. */
export function outcrops(
  sites: readonly Site[],
  material: MeshStandardNodeMaterial,
  ground: (x: number, z: number) => number | undefined,
) {
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const tint = new Color();

  for (const site of sites) {
    const rand = randomStream(
      Math.imul(Math.round(site.x * 100), 73856093) ^ Math.imul(Math.round(site.z * 100), 19349663),
    );
    // Bedrock and the broken slabs at its feet share a direction, dip and mineral content.
    const axis = rand() * TURN;
    const dip = 0.12 + 0.4 * rand();
    const warmth = rand() * 0.73;
    const damp = rand();
    const ca = Math.cos(axis);
    const sa = Math.sin(axis);

    function stone(dx: number, dz: number, size: number, height: number, sides: number) {
      const x = site.x + site.r * (ca * dx + sa * dz);
      const z = site.z + site.r * (ca * dz - sa * dx);
      const y = dx === 0 && dz === 0 ? site.y : ground(x, z);
      if (y === undefined) return;
      const r = site.r * size;
      const h = site.r * height;
      const angle = axis + (rand() - 0.5) * (size < 0.18 ? 2.8 : 0.63);
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      const depth = 0.57 + rand() * 0.37;
      const lean = 0.03 + rand() * 0.36;
      const rock = slate.clone().lerp(sandstone, warmth + rand() * 0.25);
      const exposure = rand() * TURN;
      const fault = 0.32 + rand() * 0.15;
      const crest = 0.29 + rand() * 0.42;
      const shoulder = 0.66 + crest * 0.29;
      const fracture = rand();
      const base = y;
      const corners = Array.from({ length: sides }, (_, i) => {
        // Pairs of close cuts soften the exposed corners between broad fracture planes.
        const bevel = sides >= 10 ? (i % 2 ? -0.28 : 0.28) : 0;
        const a = ((i + bevel + 0.22 * (rand() - 0.5)) * TURN) / sides;
        const edge = 0.81 + 0.32 * rand();
        return {
          u: Math.sin(a) * edge,
          v: Math.cos(a) * edge * depth,
          chip: rand(),
          split: fault + 0.11 * Math.cos(a - exposure) + 0.042 * rand(),
          seam: fracture * MathUtils.smoothstep(Math.sin(a + exposure), -0.5, 0.8),
          wear: 0.2 * Math.sin(a - exposure) + 0.24 * rand(),
          wet: Math.cos(a + exposure) * 0.37 + 0.3 * rand() + damp * 0.45,
        };
      });

      function vertex(u: number, v: number, level: number, value: number, width = 1) {
        const localX = r * (width * u + lean * level);
        const localZ = r * width * v;
        const rise = h * level + dip * localX;
        positions.push(x + c * localX + s * localZ, base + rise, z + c * localZ - s * localX);
        const light = value * (0.25 + 0.75 * MathUtils.smoothstep(rise / h, -0.02, 0.39));
        colors.push(tint.r * light, tint.g * light, tint.b * light);
        // Unfold the sides away from the crown for continuous veins over the shoulder.
        const scale = (r * crest + (0.81 * r + 0.75 * h) * (1 - level)) / 9;
        uvs.push(x * 0.2 + u * scale, z * 0.2 + v * scale);
        return positions.length / 3 - 1;
      }

      tint.copy(rock);
      const foot = vertex(0, 0, -0.61, 1);
      const ring = (radius: number, rise: number, seam = false) => {
        const start = positions.length / 3;
        for (const [i, corner] of corners.entries()) {
          const { u, v, chip, split, wet, wear } = corner;
          const level = seam ? split + rise : rise - 0.09 * chip;
          // A streak of quartz only breaks the skin on the exposed side of the slab.
          const cut = seam && rise < 0 ? 0.099 * corner.seam : 0;
          const width =
            (radius - cut) * (1 - wear * level + (seam ? 0.019 : 0.08) * (rand() - 0.5));
          const growth = MathUtils.smoothstep(level + wet, 0.93, 1.53);
          tint.copy(rock).lerp(moss, growth);
          tint.lerp(lichen, growth * (0.18 + 0.55 * rand()));
          if (seam && rise === 0) tint.lerp(quartz, corner.seam * (0.18 + 0.74 * chip));
          vertex(u, v, level, 1.12 - 0.22 * chip - cut * 5, width);
          const a = start + i;
          const b = start + ((i + 1) % sides);
          if (start === foot + 1) indices.push(foot, b, a);
          else indices.push(a - sides, b - sides, a, a, b - sides, b);
        }
      };
      ring(1.06, -0.26);
      if (sides >= 8) ring(1.05, 0.13);
      if (sides >= 10 && fracture > 0.36) {
        ring(0.956, -0.033, true);
        ring(0.946, 0, true);
        ring(0.936, 0.038, true);
      }
      ring(shoulder, 0.76 + 0.08 * rand());
      if (sides >= 8) ring(crest, 0.97);
      tint.copy(rock).lerp(lichen, damp * 0.58);
      const tip = vertex(0, 0, 1, 1.15);
      for (let i = 0; i < sides; i++)
        indices.push(tip, tip - sides + i, tip - sides + ((i + 1) % sides));
    }

    const height = 0.55 + 0.4 * rand();
    stone(0, 0, 0.87 - 0.4 * height + 0.08 * rand(), height, 14);
    stone(-0.49, rand() * 0.27 - 0.14, 0.32 + rand() * 0.13, 0.3 + rand() * 0.36, 10);
    // Loose shards collect along one broken face and trail off into the grass.
    const sign = rand() < 0.5 ? -1 : 1;
    const slabs = rand() < 0.58 ? 3 : 2;
    for (let i = 0; i < slabs; i++) {
      const a = i * 1.4 + (rand() - 0.5) * 0.58;
      const width = 0.16 + rand() * 0.14;
      stone(0.57 * Math.cos(a), sign * 0.49 * Math.sin(a), width, width * (0.54 + rand()), 8);
    }
    const chips = 4 + Math.floor(4 * rand());
    for (let i = 0; i < chips; i++) {
      const a = 0.41 + rand() * 3.8;
      const distance = 0.63 + 0.28 * rand();
      const width = 0.047 + rand() * 0.081;
      stone(
        distance * Math.cos(a),
        sign * distance * Math.sin(a),
        width,
        width * (0.4 + 0.66 * rand()),
        5,
      );
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const rocks = new Mesh(geometry, material);
  rocks.name = 'Moss, split shale and scree';
  rocks.castShadow = rocks.receiveShadow = true;
  return rocks;
}
