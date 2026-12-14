import { Mesh, MeshBasicNodeMaterial, Raycaster } from 'three/webgpu';
import { expect, it } from 'vitest';
import { landforms } from '../../src/features/city/cliffs';
import { randomStream } from '../../src/features/city/foundry';
import { bankX, ORIGIN } from '../../src/features/world/river';
import { spillway } from '../../src/features/world/spillway';

it('keeps the river above its bed and contained by both banks', () => {
  const terrain = landforms();
  terrain.island(270, -176, -920, 104, true);
  const island = terrain.isles[0];
  if (!island) throw new Error('Missing spring island');
  const water = new Mesh(spillway(randomStream(17)), new MeshBasicNodeMaterial());
  const ray = new Raycaster();
  ray.ray.direction.set(0, -1, 0);
  // Sample the actual triangles in the centre and on either side of the
  // channel. The last few metres curve away from the top of the island.
  for (let z = -49; z <= -7; z += 3) {
    for (const x of [-6, 0, 6]) {
      ray.ray.origin.set(x, 8, z);
      const hit = ray.intersectObject(water)[0];
      if (!hit) throw new Error(`Open river surface at ${x}, ${z}`);
      const bed = island.ground(ORIGIN.x + x, ORIGIN.z + z);
      expect(bed).toBeLessThan(ORIGIN.y + hit.point.y);
    }
    for (const side of [-1, 1]) {
      const x = bankX(side, z) + side * 4;
      expect(island.ground(ORIGIN.x + x, ORIGIN.z + z)).toBeGreaterThan(ORIGIN.y);
    }
  }
  water.material.dispose();
  water.geometry.dispose();
});

it('has both a front and back surface as the water leaves the cliff', () => {
  const water = new Mesh(spillway(randomStream(17)), new MeshBasicNodeMaterial());
  const ray = new Raycaster();
  for (const y of [-5, -12, -24, -45]) {
    for (const x of [-10, 0, 10]) {
      ray.ray.origin.set(x, y, 50);
      ray.ray.direction.set(0, 0, -1);
      const front = ray.intersectObject(water)[0];
      ray.ray.origin.z = -10;
      ray.ray.direction.z = 1;
      const back = ray.intersectObject(water)[0];
      if (!front || !back) throw new Error(`Open waterfall at ${x}, ${y}`);
      expect(front.point.z - back.point.z).toBeGreaterThan(1);
    }
  }
  water.material.dispose();
  water.geometry.dispose();
});
