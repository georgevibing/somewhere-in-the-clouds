import { Raycaster, Vector3 } from 'three/webgpu';
import { expect, it } from 'vitest';
import { decking } from '../../src/features/city/decking';
import { foundry } from '../../src/features/city/foundry';
import { DOCK } from '../../src/features/player/player';

it('keeps the bevels facing up on both halves of the cut timber inset', () => {
  const mesh = decking(foundry().district('Berth'));
  const p = mesh.geometry.getAttribute('position');
  const index = mesh.geometry.getIndex();
  if (!index) throw new Error('Missing deck triangles');
  // The chords at the north and south ends shorten quickly. A bevel wider
  // than the remaining wood folds the face back over itself.
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3();
  let smallest = Infinity;
  for (let i = 0; i < index.count; i += 3) {
    a.fromBufferAttribute(p, index.getX(i));
    b.fromBufferAttribute(p, index.getX(i + 1));
    c.fromBufferAttribute(p, index.getX(i + 2));
    smallest = Math.min(smallest, b.sub(a).cross(c.sub(a)).y);
  }
  expect(smallest).toBeGreaterThan(0);

  // The two wings of the chevron sit above the iron bed and below the
  // courier's shadow. Sample through the actual render mesh from the air.
  const ray = new Raycaster(DOCK.clone(), new Vector3(0, -1, 0));
  for (const x of [-4, 4]) {
    ray.ray.origin.x = DOCK.x + x;
    const surface = ray.intersectObject(mesh)[0]?.point.y;
    expect(surface).toBeGreaterThan(-135.448);
    expect(surface).toBeLessThan(-135.23);
  }
});
