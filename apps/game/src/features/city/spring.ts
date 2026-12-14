import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  MathUtils,
  Mesh,
  type MeshStandardNodeMaterial,
} from 'three/webgpu';
import { bankX, lipZ, ORIGIN, STONES } from '../world/river';
import { randomStream, tau } from './foundry';

const slate = new Color(0x42404b);
const ironstone = new Color(0x956958);
const wet = new Color(0x20363c);
const moss = new Color(0x4d612d);
const lichen = new Color(0xa6aa51);

/** The dark tide line and ledges share the water's footprint, even where the
 * stream splits round a boulder. Bake all scales of stone into one draw. */
export function springStones(material: MeshStandardNodeMaterial) {
  const rand = randomStream(71934);
  const positions: number[] = [],
    colors: number[] = [],
    uvs: number[] = [],
    indices: number[] = [];
  const tint = new Color(),
    stone = new Color();

  function slab(x: number, z: number, rx: number, rz: number, h: number) {
    const large = h > 1.1;
    const sides = large ? 14 : 8;
    const slope = 0.69 * (rand() - 0.5);
    const tilt = rand() * 0.36 - 0.18;
    const erosion = 0.13 + rand() * 0.23;
    const cap = 0.31 + 0.41 * rand();
    const direction = rand() * tau;
    const lean = 0.21 * Math.sin(direction);
    const patina = 0.49 + 0.49 * Math.cos(3 * direction);
    const brink = MathUtils.smoothstep(z - lipZ(x), -6, -1);
    stone.copy(slate).lerp(ironstone, rand() * 0.63 + 0.1);
    const corners = Array.from({ length: sides }, (_, i) => {
      // Round the corners between broad fracture planes.
      const a = direction + ((i + (i % 2 ? -0.22 : 0.22)) * tau) / sides;
      const edge = 1 + 0.13 * Math.sin(2 * a) ** 2;
      const dx = Math.sin(a) * edge * (0.87 + rand() * 0.22);
      const dz = Math.cos(a) * edge * (0.87 + rand() * 0.22);
      return { dx, dz, dip: slope * dx + tilt * dz, chip: rand(), stain: rand() };
    });

    function point(dx: number, dz: number, y: number, level: number) {
      colors.push(tint.r, tint.g, tint.b);
      // Follow each shoulder over the side rather than pinching the whole
      // texture into a star at its centre. Tuck the foot behind the cliff.
      const run = (1 - level) * h * 0.76;
      uvs.push((x + dx * (rx + run)) / 9, (z + dz * (rz + run)) / 9);
      const tuck = brink * Math.max(0, -y - 0.28);
      return positions.push(x + rx * (dx + lean * level), y, z + rz * dz - tuck) / 3 - 1;
    }

    // Sink each foot under the riverbed. Retain the full radius at the water
    // surface, then wear away the exposed shoulder on the downstream side.
    tint.copy(wet);
    const foot = point(0, 0, -6, 0);
    function ring(width: number, level: number, light: number) {
      const start = positions.length / 3;
      for (const [i, corner] of corners.entries()) {
        const { dx, dz, dip, chip, stain } = corner;
        const y = level < 0 ? -3.4 : h * (level + dip * width - 0.11 * chip);
        const r = width * (1 - erosion * chip * Math.max(level, 0));
        const growth = patina * MathUtils.smoothstep(y / h + stain * 0.6 - 0.14 * dx, 0.67, 1.29);
        tint.copy(wet).lerp(stone, MathUtils.smoothstep(y, -0.05, 0.83));
        tint.lerp(moss, growth).lerp(lichen, growth * stain * 0.48);
        tint.multiplyScalar(light * (1 - chip * 0.24));
        const a = point(r * dx, r * dz, y, Math.max(level, 0));
        const b = start + ((i + 1) % sides);
        if (start === foot + 1) indices.push(foot, b, a);
        else indices.push(a - sides, b - sides, a, a, b - sides, b);
      }
    }
    ring(1.15, -1, 0.47);
    ring(1, 0.13, 0.77);
    if (large) {
      const seam = 0.37 + 0.24 * rand();
      ring(0.96, seam - 0.046, 0.87);
      ring(0.88, seam, 0.48);
      ring(0.92, seam + 0.045, 1.08);
    }
    ring(cap + 0.29, 0.8, 1.09);
    ring(cap, 0.98, 1.12);
    tint
      .copy(stone)
      .lerp(moss, patina)
      .lerp(lichen, 0.35 * patina);
    const top = point(0.06, 0, h, 1);
    for (let i = 0; i < sides; i++)
      indices.push(top, top - sides + i, top - sides + ((i + 1) % sides));
  }

  // The spring wells up in a cleft beneath the tower. Step the rock down
  // toward its plinth and leave a low opening between the two spurs.
  slab(-15.6, -52.9, 6.1, 4.5, 6.2);
  slab(-9.1, -54.4, 5.2, 4.4, 4.1);
  slab(-5.3, -51.4, 2.8, 2.5, 1.95);
  slab(-1.3, -53.6, 3.4, 2.1, 1.1);
  slab(4.5, -52.4, 4.3, 3.7, 3.5);
  slab(10.2, -50.7, 4.9, 4.2, 2.65);
  for (const { x, z, rx, rz, h } of STONES) slab(x, z, rx, rz, h);

  // Alternate shelves of exposed bedrock with low pocket beaches of scree.
  function beach(side: number, z: number, rx: number, rz: number, h: number) {
    const x = bankX(side, z);
    slab(x + 0.38 * side * rx, z, rx, rz, h);
    for (let j = 0; j < 8; j++) {
      const a = rand() * tau;
      const width = 0.23 + rand() ** 2 * 1.26;
      slab(
        x + rx * Math.cos(a),
        z + rz * Math.sin(a),
        width,
        width * (0.66 + rand()),
        width * (0.41 + rand()),
      );
    }
  }

  beach(-1, -45, 3.3, 5.6, 3.7);
  beach(-1, -37, 2.9, 2.8, 1.65);
  beach(-1, -32, 2.2, 1.6, 2.86);
  beach(-1, -23.9, 3.7, 2.2, 2.64);
  beach(-1, -17.9, 1.9, 1.6, 1.04);
  beach(-1, -11.2, 2.3, 3.8, 2.37);
  beach(1, -43.2, 1.8, 2.8, 1.64);
  beach(1, -36.1, 4.2, 2.9, 3.6);
  beach(1, -28.8, 1.6, 2.2, 2.18);
  beach(1, -20.1, 3.5, 5.2, 4.4);
  beach(1, -14.5, 2.43, 3.1, 1.9);
  beach(1, -6.2, 1.8, 3.7, 0.89);
  for (const side of [-1, 1]) {
    const edge = bankX(side, 0);
    const lip = lipZ(edge);
    slab(edge + side * 2.1, lip - 2.2, 4.45, 4.8, side < 0 ? 3.56 : 4.18);
    slab(edge - side * 0.81, lip - 0.71, 2.36, 2.51, 1.88);
    slab(edge + side * 5.9, lip - 3.34, 2.41, 2.8, 3.15);
  }

  const rock = new BufferGeometry();
  rock.setAttribute('position', new Float32BufferAttribute(positions, 3));
  rock.setAttribute('color', new Float32BufferAttribute(colors, 3));
  rock.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  rock.setIndex(indices);
  rock.computeVertexNormals();
  const mesh = new Mesh(rock, material);
  mesh.name = 'Spring shale and wet scree';
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.position.set(ORIGIN.x, ORIGIN.y, ORIGIN.z);
  return mesh;
}
