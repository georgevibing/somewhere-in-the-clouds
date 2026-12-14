import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Mesh,
  MeshStandardNodeMaterial,
  Vector3,
} from 'three/webgpu';
import { sprigs } from './foliage';
import { randomStream, tau } from './foundry';
import { bark } from './glazes';
import type { Site } from './summit';

const radial = (a: number, radius: number, height: number) =>
  new Vector3(Math.sin(a) * radius, height, Math.cos(a) * radius);

export function heartwood() {
  const grain = bark();
  return new MeshStandardNodeMaterial({
    vertexColors: true,
    roughness: 0.96,
    map: grain,
    bumpMap: grain,
    bumpScale: 0.17,
  });
}

/** Branches and leaf sprays are batched separately so each island can be culled. */
export function orchard(
  sites: Site[],
  wood: MeshStandardNodeMaterial,
  foliage: MeshStandardNodeMaterial,
  compact = false,
) {
  const positions: number[] = [],
    colors: number[] = [],
    coords: number[] = [],
    indices: number[] = [];
  // Reserve nine vertices per spray, about ten sprays on each of up to 19 clusters.
  const leaves = sprigs((compact ? 4 * 7 : 9 * 10) * 19 * sites.length);
  // On phones generate the four corners directly. Keeping only a distant
  // index buffer would still retain every intermediate vertex in memory.
  const stride = compact ? 2 : 1;
  const farWood: number[] = [],
    farLeaves: number[] = [];

  for (const { x, y, z, r } of sites) {
    const rand = randomStream(
      Math.imul(Math.round(x * 100), 73856093) ^ Math.imul(Math.round(z * 100), 19349663),
    );
    const sweep = 0.63 + 1.8 * rand();
    const lean = 0.12 + 0.38 * rand();
    const columnar = rand() < 0.33;
    const spread = columnar ? 0.68 : 1 + 0.23 * rand();
    const height = r * (columnar ? 1.17 : 0.81 + 0.2 * rand());
    const autumn = rand() < 0.21;
    const warmth = rand();
    const low = autumn
      ? new Color(0x9e3024)
      : new Color(0x103530).lerp(new Color(0x424e21), warmth);
    const high = autumn
      ? new Color(0xef4914).lerp(new Color(0xffad29), warmth)
      : new Color(0x58ab75).lerp(new Color(0xbecd49), warmth);
    const timber = new Color(0x53332d).lerp(new Color(0x886043), rand());

    // Transport the cross-section with the limb so even near-horizontal forks
    // have real thickness. Buttress flutes travel up into the first crotch.
    function limb(joints: [Vector3, number][], sides: number) {
      let along = rand();
      const around = rand();
      const edge = radial(sweep, 1, 0);
      const tangent = new Vector3(),
        cross = new Vector3(),
        p = new Vector3();
      for (const [j, [center, width]] of joints.entries()) {
        const previous = joints[j - 1]?.[0] ?? center;
        tangent.subVectors(joints[j + 1]?.[0] ?? center, previous).normalize();
        cross.crossVectors(tangent, edge).normalize();
        edge.crossVectors(cross, tangent);
        along += (previous.distanceTo(center) * r) / 2.5;
        const start = positions.length / 3;
        for (let k = 0; k <= sides; k++) {
          const u = k / sides;
          const a = u * tau + center.y * 0.49;
          const grain = Math.cos(3 * a + sweep) + 0.44 * Math.cos(5 * a);
          const radius = width * (1 + 0.13 * grain);
          p.copy(center)
            .addScaledVector(edge, radius * Math.cos(a))
            .addScaledVector(cross, radius * Math.sin(a));
          positions.push(x + r * p.x, y + height * p.y, z + r * p.z);
          const light = (0.96 + 0.22 * grain) * Math.min(1, 0.61 + 2 * Math.max(0, p.y));
          colors.push(timber.r * light, timber.g * light, timber.b * light);
          coords.push(around + u, along);
          if (j && k) {
            const b = start + k;
            const a = b - sides - 1;
            indices.push(a - 1, a, b - 1, b - 1, a, b);
            // Only the trunk and primary forks read beyond half a kilometre.
            if (sides >= 6 && k % 2 === 0) farWood.push(a - 2, a, b - 2, b - 2, a, b);
          }
        }
      }
    }

    // Fan folded leaf-bearing twigs out from a real branch tip. Each fan has
    // a darker, cupped heart and a ragged, light-catching outer edge.
    function cluster(center: Vector3, direction: number, size: number, lift: number) {
      const hue = 0.027 + 0.25 * rand() + (0.42 * center.y) / 2.3;
      const count = (compact ? 5 : 8) + Math.floor(4 * rand());
      const phase = tau * rand();
      for (let i = 0; i < count; i++) {
        const a = phase + 2.39996 * i;
        const t = (i + rand()) / count;
        const length = size * (0.68 + 0.52 * rand());
        const axis = radial(
          a,
          Math.sqrt(1 - t * t) * length,
          (t * 1.78 - 0.51 + lift) * length,
        ).add(radial(direction, size * 0.28, 0));
        const half = radial(
          a + Math.PI / 2,
          length * (0.73 + 0.27 * rand()),
          (rand() - 0.5) * size * 1.16,
        );
        // Twist along each stem and cup the sides in its local frame.
        const roll = 0.74 * Math.sin(3 * a + center.y * 3);
        const stem = axis.clone().normalize();
        const edge = new Vector3();
        const fold = new Vector3();
        const tile = columnar ? (rand() < 0.6 ? 2 : 0) : Math.floor(rand() * 4);
        const tint = low.clone().lerp(high, Math.min(1, hue + 0.45 * t - 0.25));
        const p = new Vector3(),
          n = new Vector3();
        for (let j = 0; j <= 2; j += stride) {
          const v = j / 2;
          edge.copy(half).applyAxisAngle(stem, roll * (0.25 + 1.13 * v));
          fold
            .crossVectors(edge, stem)
            .normalize()
            .multiplyScalar(length * (0.19 + t * 0.14));
          for (let k = -1; k <= 1; k += stride) {
            p.copy(center)
              .addScaledVector(axis, v)
              .addScaledVector(edge, k * (0.59 + 0.28 * v))
              .addScaledVector(
                fold,
                Math.abs(k) * (0.5 + 0.87 * v) + (1.43 + roll) * v * (v - 0.89),
              );
            n.subVectors(p, center);
            n.y += size * 0.42;
            n.normalize();
            const light = (0.38 + v) * (0.72 + 0.33 * t) * (1 - 0.08 * Math.abs(k));
            const b = leaves.point(
              x + r * p.x,
              y + height * p.y,
              z + r * p.z,
              n.x,
              n.y,
              n.z,
              tile,
              (k + 1) / 2,
              v,
              tint,
              light,
              v * 0.018 * r,
            );
            if (compact) {
              if (j && k === 1) {
                leaves.indices.push(b - 3, b - 2, b - 1, b - 1, b - 2, b);
                if (i % 2 === 0) farLeaves.push(b - 3, b - 2, b - 1, b - 1, b - 2, b);
              }
              continue;
            }
            if (j && k > -1) leaves.indices.push(b - 4, b - 3, b - 1, b - 1, b - 3, b);
            if (j === 2 && k === 1) farLeaves.push(b - 8, b - 6, b - 2, b - 2, b - 6, b);
          }
        }
      }
    }

    const base = new Vector3(0, 0.06, 0);
    const fork = radial(sweep, -0.09, 0.58);
    const elbow = radial(sweep, lean * 0.22, 1.08);
    const shoulder = radial(sweep, lean * 0.76, 1.63);
    const leader = radial(sweep, lean, 2.13);
    limb(
      [
        [new Vector3(0, -0.38, 0), 0.19],
        [base, 0.175],
        [radial(sweep, -0.045, 0.26), 0.126],
        [fork, 0.103],
        [elbow, 0.084],
        [shoulder, 0.063],
        [leader, 0.012],
      ],
      10,
    );
    for (let i = 0; i < 5; i++) {
      const a = sweep + (i * tau) / 5 + rand() * 0.49;
      limb(
        [
          [new Vector3(-0.02, 0.29, 0), 0.075],
          [radial(a, 0.168, 0.065), 0.087],
          [radial(a, 0.31, -0.023), 0.047],
          [radial(a, 0.49, -0.24), 0.008],
        ],
        5,
      );
    }
    const branches = columnar ? 9 : 7;
    for (let i = 0; i < branches; i++) {
      const a = sweep + Math.PI + 2.39996 * i + rand() * 0.48;
      const t = i / branches;
      const start =
        t < 0.5 ? fork.clone().lerp(elbow, 2 * t) : elbow.clone().lerp(shoulder, 2 * t - 1);
      const growth = (0.61 + rand() * 0.32) * (1 - t * 0.44) * spread;
      const end = start
        .clone()
        .add(radial(a, growth, 0.61 + 0.35 * rand()))
        .add(radial(sweep, 0.17 * lean, 0));
      const bend = start
        .clone()
        .lerp(end, 0.43)
        .add(radial(a - 0.7, 0.13, -0.16));
      const crotch = bend
        .clone()
        .lerp(end, 0.37)
        .add(radial(a + 1.6, 0.054, 0));
      const spur = crotch
        .clone()
        .add(radial(a + (i % 2 ? 1.41 : -1.41), growth * 0.51, 0.28 + rand() * 0.29));
      limb(
        [
          [start, 0.059],
          [
            start
              .clone()
              .lerp(bend, 0.28)
              .add(radial(a, 0.034, -0.02)),
            0.052,
          ],
          [bend.clone().lerp(start, 0.19), 0.047],
          [bend.clone().lerp(crotch, 0.23), 0.044],
          [crotch, 0.037],
          [end, 0.011],
        ],
        6,
      );
      limb(
        [
          [crotch, 0.034],
          [
            crotch
              .clone()
              .lerp(spur, 0.5)
              .add(radial(a, 0.046, -0.066)),
            0.026,
          ],
          [spur, 0.008],
        ],
        4,
      );
      const size = (0.56 + rand() * 0.26) * Math.sqrt(spread);
      cluster(end, a, size, columnar ? 0.19 : 0.02);
      cluster(spur, a + 0.74, size * 0.73, 0.16);
    }
    cluster(leader, sweep, 0.84 * Math.sqrt(spread), 0.18);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(coords, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const trunks = new Mesh(geometry, wood);
  trunks.name = 'Twisted trunks and roots';
  const canopy = leaves.finish('Windblown crowns', foliage);
  canopy.castShadow = trunks.castShadow = trunks.receiveShadow = true;
  // A second index buffer shares the same branch positions, colours and wind.
  function distant(mesh: Mesh, index: number[]) {
    const coarse = new BufferGeometry();
    for (const [key, buffer] of Object.entries(mesh.geometry.attributes))
      coarse.setAttribute(key, buffer);
    coarse.setIndex(index);
    const proxy = new Mesh(coarse, mesh.material);
    proxy.name = `${mesh.name} (distant)`;
    return proxy;
  }
  return {
    trunks,
    canopy,
    farTrunks: distant(trunks, farWood),
    farCanopy: distant(canopy, farLeaves),
  };
}
