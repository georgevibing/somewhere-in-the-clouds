import { Color, Group, LOD, MathUtils, type MeshStandardNodeMaterial } from 'three/webgpu';
import { butterflies } from './butterflies';
import type { earthMaterials } from './earth';
import { foliage, sprigs } from './foliage';
import { type Foundry, randomStream, tau } from './foundry';
import { groundShade, type Shade } from './ground-shade';
import { outcrops } from './outcrops';
import { steading } from './steadings';
import type { Site, Summit } from './summit';
import { heartwood, orchard } from './trees';
import { wildlife } from './wildlife';

type Footprint = Foundry['boxes'][number];

// Leave the landing lights, spillway and both viaducts open. Tower collision
// boxes are narrower than their turned footings, so reserve the outer moulding.
function plantingPlan(isle: Summit, boxes: Footprint[]) {
  const { x, y, z, r, ground } = isle;
  const rand = randomStream(371 * x + z * 127);
  const local = boxes.filter(
    (b) =>
      b.y + b.h / 2 > y + 0.2 &&
      b.y - b.h / 2 < y + 19 &&
      Math.abs(b.x - x) < r + b.w / 2 + 12 &&
      Math.abs(b.z - z) < r + b.d / 2 + 12,
  );
  const trees: Site[] = [],
    rocks: Site[] = [],
    clearings: Site[] = [];
  const occupied: Site[] = [];
  const dock = z === -942;
  function open(px: number, pz: number, width: number) {
    if (z === -920 && pz > -884 - width && Math.abs(px - 258) < 35 + width) return false;
    if (dock && Math.abs(px - x) < 33 + width) return false;
    if (z === -1140 && Math.abs(px - x) < 48 + width && pz > -1060 - width) return false;
    if (z === -1020 && Math.abs(pz - z) < 14 + width) return false;
    if (z === -687 && Math.abs(pz - z) < 12 + width && px > -53 - width && px < 73 + width)
      return false;
    for (const b of local) {
      if (b.h > 12 && b.w === b.d) {
        if ((px - b.x) ** 2 + (pz - b.z) ** 2 < (0.66 * b.w + width) ** 2) return false;
      } else if (Math.abs(px - b.x) < b.w / 2 + width && Math.abs(pz - b.z) < b.d / 2 + width)
        return false;
    }
    return true;
  }
  function place(sites: Site[], px: number, pz: number, size: number) {
    const py = ground(px, pz);
    if (py === undefined || !open(px, pz, size)) return;
    if (occupied.some((s) => (px - s.x) ** 2 + (pz - s.z) ** 2 < (size + s.r) ** 2)) return;
    if (sites === clearings) {
      for (let i = 0; i < 8; i++) {
        const a = (tau * i) / 8;
        const h = ground(px + Math.sin(a) * 3.9, pz + Math.cos(a) * 3.9);
        if (h === undefined || Math.abs(h - py) > 0.42) return;
      }
    }
    const site = { x: px, y: py, z: pz, r: size };
    sites.push(site);
    occupied.push(site);
    return site;
  }
  // Give the landing apron a pair of quieter gardens and compose the spring
  // bank around a sunlit work clearing. The rest grows in uneven family groups.
  if (dock) {
    place(trees, 205, -900, 3.55);
    place(trees, 124, -903, 3.25);
    place(rocks, 211, -903, 3.1);
    place(rocks, 117, -906, 3.8);
  }
  if (z === -920) {
    place(clearings, 299, -850, 5.6);
    place(trees, 316, -848, 4.35);
    place(trees, 322, -852, 2.4);
    place(rocks, 320, -843, 3.4);
  }
  if (z === 570) place(clearings, 656, 637, 5.6);
  if (z === -1020) place(clearings, -133, -999, 5.6);
  for (let i = 0; i < 175 && clearings.length < (r > 125 ? 3 : r > 85 ? 2 : 1); i++) {
    const a = rand() * tau,
      d = r * (0.39 + 0.48 * rand());
    const px = x + d * Math.sin(a),
      pz = z + 0.89 * d * Math.cos(a);
    if (clearings.every((s) => (s.x - px) ** 2 + (s.z - pz) ** 2 > (0.87 * r) ** 2))
      place(clearings, px, pz, 5.6);
  }
  const cap = dock ? 3.35 : MathUtils.clamp(r * 0.047, 3.7, 5.65);
  for (let i = 0; i < r * 1.6 && trees.length < 0.37 * r; i++) {
    const a = rand() * tau;
    const d = r * (0.29 + 0.65 * Math.sqrt(rand()));
    const px = x + Math.sin(a) * d,
      pz = z + 0.89 * d * Math.cos(a);
    const size = cap * (0.57 + rand() * 0.43);
    if (!place(trees, px, pz, size)) continue;
    const n = 1 + Math.floor(rand() * 4);
    for (let k = 0; k < n; k++) {
      const b = a + rand() * tau,
        reach = size * (1.55 + rand() * 1.27);
      place(
        trees,
        px + reach * Math.sin(b),
        pz + reach * Math.cos(b),
        size * (0.37 + 0.45 * rand()),
      );
    }
  }
  for (let i = 0; i < r * 1.2 && rocks.length < 0.23 * r; i++) {
    const a = rand() * tau;
    const d = r * (0.32 + 0.67 * Math.sqrt(rand()));
    const size = 1.5 + rand() ** 2 * Math.min(6, r * 0.054);
    place(rocks, x + d * Math.sin(a), z + 0.89 * d * Math.cos(a), size);
  }
  return { trees, rocks, clearings, open, local };
}

function meadow(
  isle: Summit,
  plan: ReturnType<typeof plantingPlan>,
  material: MeshStandardNodeMaterial,
  shade: Shade,
  compact: boolean,
) {
  const { x, z, r, ground } = isle;
  const rand = randomStream(379 * x + z * 1319);
  // Reserve fewer root fans for compact meadows. Scatter scales with area, rim growth with radius.
  const grass = sprigs((compact ? 2 : 12) * (r * r + 20 * r));
  const deep = new Color(0x2d553f),
    straw = new Color(0xb9c559),
    cream = new Color(0xffedbf);
  const turf = new Color();
  function tuft(px: number, pz: number, height: number, tile: number) {
    const y = ground(px, pz);
    if (y === undefined || !plan.open(px, pz, 0)) return;
    const a = rand() * tau;
    // Trampled turf between the workbenches stays low.
    const short = plan.clearings.some((s) => (s.x - px) ** 2 + (s.z - pz) ** 2 < 16);
    const size = height * (0.77 + rand() * 0.42) * (short ? 0.32 : 1);
    const light = 0.36 + 0.64 * shade.sample(px, pz);
    shade.spot(px, pz, size * 1.03, 0.41);
    const tint =
      tile >= 6
        ? cream
        : turf
            .copy(deep)
            .lerp(straw, 0.14 + 0.46 * rand() + 0.13 * Math.sin(px * 0.35 + pz * 0.24));
    // Three narrow, offset root fans keep a long straight seam from showing
    // through the turf at grazing angles. The smallest fan leans out low.
    for (let k = 0; k < (compact ? 2 : 3); k++) {
      const b = a + k * 2.14;
      const s = Math.sin(b),
        c = Math.cos(b);
      const w = size * (k === 2 ? 0.58 : 0.62 + 0.29 * rand());
      const off = (k === 0 ? 0.02 : k === 1 ? 0.13 : 0.19) * size;
      const leaf = k === 2 ? 4 : tile;
      for (let j = -1; j <= 1; j += 2) {
        const dx = c * w * j,
          dz = -s * w * j;
        const x = px + 0.78 * dx + s * off,
          z = pz + 0.78 * dz + c * off;
        const h = ground(x, z);
        const base = (h === undefined ? y : Math.min(y + 0.32, h)) - 0.09 * size;
        const u = (j + 1) / 2;
        const top = size * ((k === 2 ? 0.33 : 0.9) + 0.32 * rand());
        const bow = off + (k === 2 ? 0.22 : 0.08) * size;
        const nx = s * 0.39 + c * j * 0.31,
          nz = c * 0.39 - s * j * 0.31;
        const color = leaf !== tile ? straw : tint;
        grass.point(x, base, z, nx, 0.77, nz, leaf, u, 0, color, 0.46 * light, 0);
        const p = grass.point(
          px + dx + s * bow + 0.17 * size,
          base + top,
          pz + dz + c * bow,
          nx,
          1,
          nz,
          leaf,
          u,
          1,
          color,
          1.42 * light,
          -0.085 * top,
        );
        if (j === 1) grass.indices.push(p - 3, p - 1, p - 2, p - 2, p - 1, p);
      }
    }
  }
  // Islands of seed heads and poppies run along the grain of the wind.
  for (let i = 0; i < r * r * (compact ? 0.028 : 0.15); i++) {
    const a = rand() * tau,
      d = r * Math.sqrt(rand());
    const px = x + Math.sin(a) * d,
      pz = z + Math.cos(a) * d * 0.89;
    const roll = rand(),
      tile = roll < 0.73 ? 4 : roll < 0.9 ? 5 : roll < 0.96 ? 6 : 7;
    // Low, windswept lanes cross the meadow between the taller banks.
    const lane = Math.sin(0.13 * px + 0.3 * pz + 1.3 * Math.sin(px * 0.25));
    const size = (0.56 + rand() * 1.12) * (0.39 + 0.75 * MathUtils.smoothstep(lane, -0.92, 0.41));
    const count = 3 + rand() * 6;
    for (let j = 0; j < count; j++) {
      const b = rand() * tau,
        reach = rand() * (4.7 - 1.53 * lane);
      tuft(
        px + Math.sin(b) * reach,
        pz + Math.cos(b) * reach * 0.48,
        size * (0.44 + rand() * 0.65),
        j % 3 ? tile : 4,
      );
    }
  }
  // Follow the irregular lip rather than stopping at the nominal radius.
  for (let i = 0; i < r * (compact ? 0.94 : 3.1); i++) {
    const a = rand() * tau,
      d = r * (0.89 + 0.16 * rand());
    const px = x + d * Math.sin(a),
      pz = z + 0.89 * d * Math.cos(a);
    const type = rand() < 0.11 ? 6 : 5;
    for (let k = 0; k < 6; k++) {
      tuft(px + rand() * 3 - 1.5, pz + rand() * 3 - 1.5, 0.65 + rand() * 0.76, k % 3 ? 4 : type);
    }
  }
  for (const s of [...plan.trees, ...plan.rocks, ...plan.clearings]) {
    const tile = rand() < 0.5 ? 6 : 7;
    for (let j = 0; j < (compact ? 5 : 20); j++) {
      const a = rand() * tau,
        d = (rand() + 0.25) * s.r;
      tuft(s.x + d * Math.sin(a), s.z + d * Math.cos(a), 0.73 + rand() * 0.87, j % 5 ? 4 : tile);
    }
  }
  return grass.finish('Meadow grasses and wildflowers', material);
}

export function gardens(
  isles: Summit[],
  factory: Foundry,
  materials: ReturnType<typeof earthMaterials>,
) {
  const root = new Group();
  const paint = groundShade(isles.length, materials.moss);
  const leaves = foliage(factory.compact),
    wood = heartwood();
  const flocks = wildlife(isles);
  const farms = factory.district('Orchard keepers', 420);
  const flowerBeds: Site[] = [];
  const buildings = factory.boxes.slice();
  root.add(flocks.root);
  for (const [index, isle] of isles.entries()) {
    const plan = plantingPlan(isle, buildings);
    const { trees, rocks, clearings } = plan;
    flowerBeds.push(...clearings);
    const { x, y, z, r, ground } = isle;
    const shade = paint(isle, index);
    for (const b of plan.local) {
      if (b.h > 12 && b.w === b.d) shade.spot(b.x, b.z, b.w * 1.07, 0.89);
    }
    const grove = new Group();
    grove.name = `Island garden ${x}, ${z}`;
    const { trunks, canopy, farTrunks, farCanopy } = orchard(
      trees,
      wood,
      leaves.material,
      factory.compact,
    );
    const stand = new LOD();
    // LOD measures distance from the island, but geometry uses basin coordinates.
    stand.position.set(x, y, z);
    const close = new Group().add(trunks, canopy);
    const far = new Group().add(farTrunks, farCanopy);
    close.position.set(-x, -y, -z);
    far.position.copy(close.position);
    stand.addLevel(close, 0);
    stand.addLevel(far, r + (factory.compact ? 105 : 285), 0.08);
    grove.add(stand, outcrops(rocks, materials.rock, ground));
    for (const [i, s] of clearings.entries()) {
      const angle = Math.atan2(s.x - x, s.z - z) + (z === -920 ? 0.34 : 0);
      const kind = (Math.abs(x + z) + i) % 3;
      steading(farms, s.x, s.y, s.z, angle, kind, ground);
      shade.spot(s.x, s.z, 3.8, 0.56);
      const side = kind === 0 ? 2.59 : -2.68;
      shade.spot(
        s.x + side * Math.cos(angle) + 0.88 * Math.sin(angle),
        s.z + 0.88 * Math.cos(angle) - side * Math.sin(angle),
        1.18,
        0.68,
      );
    }
    for (const tree of trees) {
      shade.spot(tree.x, tree.z, tree.r * 0.68, 0.85);
      shade.spot(tree.x + 0.32 * tree.r, tree.z + 0.58 * tree.r, tree.r * 2.06, 0.51);
      for (let j = 0; j < 5; j++) {
        const a = tree.x + j * 2.4;
        shade.spot(
          tree.x + tree.r * (0.89 + 0.69 * Math.sin(a)),
          tree.z + tree.r * (1.55 + 0.78 * Math.cos(a)),
          1.12 * tree.r,
          0.47,
        );
      }
      if (tree.r > 2.2)
        factory.solid(
          tree.x,
          tree.y + 0.65 * tree.r,
          tree.z,
          tree.r * 0.32,
          tree.r * 1.3,
          tree.r * 0.32,
        );
    }
    for (const stone of rocks) {
      shade.spot(stone.x, stone.z, 1.35 * stone.r, 0.84);
      shade.spot(stone.x + 0.49 * stone.r, stone.z + 0.74 * stone.r, 1.09 * stone.r, 0.58);
      if (stone.r > 3)
        factory.solid(
          stone.x,
          stone.y + 0.28 * stone.r,
          stone.z,
          stone.r * 0.84,
          stone.r * 0.56,
          stone.r * 0.84,
        );
    }
    const grass = meadow(isle, plan, leaves.material, shade, factory.compact);
    const lod = new LOD();
    lod.position.set(x, y, z);
    grass.position.set(-x, -y, -z);
    lod.addLevel(grass, 0);
    lod.addLevel(new Group(), r + 140, 0.08);
    grove.add(lod);
    root.add(grove);
  }
  const pollinators = butterflies(flowerBeds);
  root.add(farms.finish(), pollinators.root);
  return {
    root,
    update(time: number) {
      leaves.time.value = time;
      flocks.update(time);
      pollinators.update(time);
    },
  };
}
