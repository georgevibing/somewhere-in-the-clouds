import { Mesh, Vector3 } from 'three/webgpu';
import { expect, it } from 'vitest';
import { landforms } from '../../src/features/city/cliffs';

it('wraps the waterfall island without gaps at its UV cuts', () => {
  const terrain = landforms();
  terrain.island(270, -176, -920, 104, true);
  const a = new Vector3(),
    b = new Vector3();
  for (const name of ['Moss edge 270', 'Folded cliff 270']) {
    const mesh = terrain.root.getObjectByName(name);
    if (!(mesh instanceof Mesh)) throw new Error(`Missing ${name}`);
    const pos = mesh.geometry.getAttribute('position');
    const normals = mesh.geometry.getAttribute('normal');
    // Read the first cross-row edge, without tying the test to a
    // specific polygon budget. Every column has a matching seam vertex.
    const indices = mesh.geometry.getIndex();
    if (!indices) throw new Error('Contours need indexed geometry');
    const stride = indices.getX(1);
    expect(stride).toBeGreaterThan(3);
    expect(pos.count % stride).toBe(0);
    for (let i = 0; i < pos.count; i += stride) {
      for (const field of [pos, normals]) {
        a.fromBufferAttribute(field, i);
        b.fromBufferAttribute(field, i + stride - 1);
        expect(a.distanceTo(b)).toBeLessThan(0.0001);
      }
    }
  }
  for (const obj of terrain.root.children) {
    if (!(obj instanceof Mesh)) continue;
    const geo = obj.geometry;
    geo.computeBoundingSphere();
    expect(Number.isFinite(geo.boundingSphere?.radius)).toBe(true);
    for (const key of ['position', 'normal', 'color', 'uv']) {
      const attr = geo.getAttribute(key);
      if (attr) expect(attr.array.every(Number.isFinite)).toBe(true);
    }
  }
});
