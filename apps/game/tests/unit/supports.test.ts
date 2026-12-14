import { Box3, InstancedMesh, Matrix4, Raycaster, Vector3 } from 'three/webgpu';
import { expect, it } from 'vitest';
import { createCity } from '../../src/features/city';

it('keeps dock and viaduct hardware above the exposed cliff faces', () => {
  const { root } = createCity();
  const transform = new Matrix4();
  const bounds = new Box3();
  const posts: Box3[] = [];
  // Inspect the actual instances, including the old pier sites inside the
  // islands. Collision boxes alone would miss exposed remnants of the posts.
  for (const [site, district, west, east, north, south, floor] of [
    ['Dock', 'Brasswick', 133, 197, -890, -876, -153], // bottom of the landing sill
    ['West arch', 'Brasswick', -170, 170, -1034, -1006, -195], // fly-through
    ['Lower bridge', 'Outlying districts', -65, 85, -697, -677, -357], // bank at -355
  ] as const) {
    const area = new Box3(new Vector3(west, -Infinity, north), new Vector3(east, Infinity, south));
    const group = root.getObjectByName(district);
    if (!group) throw new Error(`Missing ${district}`);
    const extent = new Box3();
    for (const mesh of group.children) {
      if (!(mesh instanceof InstancedMesh)) continue;
      const local = new Box3().setFromBufferAttribute(mesh.geometry.getAttribute('position'));
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, transform);
        bounds.copy(local).applyMatrix4(transform);
        if (!area.intersectsBox(bounds)) continue;
        extent.union(bounds);
        if (site === 'Dock' && mesh.name === 'rod metal' && bounds.min.y < -142) {
          posts.push(bounds.clone());
        }
      }
    }
    expect(extent.isEmpty(), site).toBe(false);
    expect(extent.min.y, site).toBeGreaterThanOrEqual(floor);
  }

  // A short shaft can still disappear into the rolled moss halfway down.
  // Trace from the approach toward the back edge of each post.
  expect(posts).toHaveLength(6);
  const rim = [
    ...root.getObjectsByProperty('name', 'Moss edge 165'),
    ...root.getObjectsByProperty('name', 'Folded cliff 165'),
  ];
  const ray = new Raycaster(new Vector3(), new Vector3(0, 0, -1));
  for (const post of posts) {
    post.getCenter(ray.ray.origin);
    ray.ray.origin.z = -860;
    let closest = -Infinity;
    for (let y = post.min.y; y < post.max.y; y += 0.5) {
      ray.ray.origin.y = y;
      const hit = ray.intersectObjects(rim, false)[0];
      if (hit) closest = Math.max(closest, hit.point.z);
    }
    expect(Number.isFinite(closest)).toBe(true);
    expect(closest).toBeLessThan(post.min.z);
  }
});
