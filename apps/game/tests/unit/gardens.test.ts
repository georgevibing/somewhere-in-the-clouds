import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  InstancedMesh,
  Mesh,
  MeshStandardNodeMaterial,
  type Object3D,
} from 'three/webgpu';
import { expect, it } from 'vitest';
import { createCity } from '../../src/features/city';
import { landforms } from '../../src/features/city/cliffs';
import { sprigs } from '../../src/features/city/foliage';
import { summit } from '../../src/features/city/summit';

it('keeps the outermost folded row and the triangle tolerance at the rim', () => {
  const surface = new BufferGeometry();
  const ring = (r: number, y: number) => [0, y, r, r, y, 0, 0, y, -r, -r, y, 0, 0, y, r];
  const positions = [...ring(0, 0), ...ring(2, 0), ...ring(1, 2)];
  surface.setAttribute('position', new Float32BufferAttribute(positions, 3));
  const { ground } = summit({ x: 0, y: 0, z: 0, r: 2 }, surface, 4, 2);
  expect(ground(0.75, 0.75)).toBeCloseTo(1);
  expect(ground(1, 1.00005)).toBeDefined();
  expect(ground(1, 1.001)).toBeUndefined();
  surface.dispose();
});

it('grows sprig buffers and excludes unused capacity from the finished geometry', () => {
  const leaves = sprigs(1);
  const white = new Color(0xffffff);
  for (let i = 1; i <= 3; i++)
    expect(leaves.point(i, 2, 3, 0, 1, 0, 0, 0, 0, white, i, 0.5)).toBe(i - 1);
  leaves.indices.push(0, 1, 2);
  const material = new MeshStandardNodeMaterial();
  const { geometry } = leaves.finish('Test leaves', material);
  for (const attr of Object.values(geometry.attributes)) expect(attr.count).toBe(3);
  expect(Array.from(geometry.getAttribute('position').array)).toEqual([1, 2, 3, 2, 2, 3, 3, 2, 3]);
  expect(Array.from(geometry.getAttribute('color').array)).toEqual([1, 1, 1, 2, 2, 2, 3, 3, 3]);
  geometry.dispose();
  material.dispose();
});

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
