import { InstancedMesh, Mesh, type Object3D } from 'three/webgpu';
import { expect, it } from 'vitest';
import { createCity } from '../../src/features/city';
import { landforms } from '../../src/features/city/cliffs';

it('seats plants on the actual terrain triangles on both sides of the UV cut', () => {
  const terrain = landforms();
  terrain.island(610, -165, 570, 102, false);
  const isle = terrain.isles[0];
  if (!isle) throw new Error('Missing south island');
  const mesh = isle.surface;
  const pos = mesh.getAttribute('position');
  const index = mesh.getIndex();
  if (!index) throw new Error('Missing summit triangles');
  const stride = index.getX(1);
  // Check both triangle orientations in a radial strip near each edge of the seam.
  for (const column of [0, 1, stride - 3, stride - 2]) {
    for (const row of [3, 9, 15]) {
      const cell = 6 * (row * (stride - 1) + column);
      for (const first of [cell, cell + 3]) {
        const face = [index.getX(first), index.getX(first + 1), index.getX(first + 2)];
        const x = face.reduce((s, i) => s + pos.getX(i), 0) / 3;
        const y = face.reduce((s, i) => s + pos.getY(i), 0) / 3;
        const z = face.reduce((s, i) => s + pos.getZ(i), 0) / 3;
        expect(isle.ground(x, z)).toBeCloseTo(y, 4);
      }
    }
  }
  expect(isle.ground(isle.x, isle.z)).toBeCloseTo(isle.y);
  expect(isle.ground(isle.x + isle.r * 1.5, isle.z)).toBeUndefined();
});

it('dresses every island and keeps the lower-detail trees aligned with the full meshes', () => {
  const city = createCity();
  const gardens: Object3D[] = [];
  city.root.traverse((obj) => {
    if (obj.name.startsWith('Island garden ')) gardens.push(obj);
  });
  expect(gardens).toHaveLength(12);
  for (const garden of gardens) {
    for (const name of [
      'Twisted trunks and roots',
      'Windblown crowns',
      'Meadow grasses and wildflowers',
      'Moss, split shale and scree',
    ]) {
      const mesh = garden.getObjectByName(name);
      if (!(mesh instanceof Mesh)) throw new Error(`Missing ${name} in ${garden.name}`);
      const pos = mesh.geometry.getAttribute('position');
      expect(pos.count).toBeGreaterThan(0);
      mesh.geometry.computeBoundingSphere();
      expect(Number.isFinite(mesh.geometry.boundingSphere?.radius)).toBe(true);
      const proxy = garden.getObjectByName(`${name} (distant)`);
      if (name === 'Twisted trunks and roots' || name === 'Windblown crowns') {
        if (!(proxy instanceof Mesh)) throw new Error('Missing distant trees');
        expect(proxy.geometry.getAttribute('position')).toBe(pos);
        expect(proxy.geometry.index.count).toBeLessThan(mesh.geometry.index.count);
      }
    }
  }
  for (const flock of ['Cliff gulls', 'Orchard blues']) {
    const wing = city.root.getObjectByName(flock)?.children[1];
    if (!(wing instanceof InstancedMesh)) throw new Error(`Missing ${flock}`);
    expect(wing.count).toBeGreaterThanOrEqual(2 * gardens.length);
    city.update(1.25);
    const before = wing.instanceMatrix.array.slice();
    city.update(1.32);
    expect(wing.instanceMatrix.array).not.toEqual(before);
    city.update(1.25);
    expect(wing.instanceMatrix.array).toEqual(before);
  }
});
