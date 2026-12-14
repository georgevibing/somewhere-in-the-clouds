import { InstancedMesh, Matrix4, Vector3 } from 'three/webgpu';
import { expect, it } from 'vitest';
import { foundry } from '../../src/features/city/foundry';
import { hallMoulds } from '../../src/features/city/hall-moulds';
import { tower } from '../../src/features/city/towers';

it('keeps roof glass on the vault and gives the rear face a separate arched opening', () => {
  const moulds = hallMoulds();
  const surface = moulds.shedGlazing;
  const p = surface.getAttribute('position');
  const normal = surface.getAttribute('normal');
  const radial = new Vector3();
  const face = new Vector3();
  let shortest = Infinity,
    longest = 0,
    facing = 1,
    minHeight = Infinity;
  for (let i = 0; i < p.count; i++) {
    radial.set(p.getX(i), p.getY(i), 0);
    minHeight = Math.min(minHeight, radial.y);
    shortest = Math.min(shortest, radial.length());
    longest = Math.max(longest, radial.length());
    facing = Math.min(facing, radial.normalize().dot(face.fromBufferAttribute(normal, i)));
  }
  expect(minHeight).toBeGreaterThanOrEqual(-0.001);
  expect(facing).toBeGreaterThan(0.94);
  // Individual sheets bow outward slightly. A filled end cap would pull
  // the radius to zero and stretch the roof UVs across the clock.
  expect(longest - shortest).toBeGreaterThan(0.05);
  expect(longest - shortest).toBeLessThan(0.12);
  const end = moulds.shedFan;
  end.computeBoundingBox();
  expect(end.boundingBox?.min.y).toBeGreaterThanOrEqual(-0.001);
  expect(end.boundingBox?.max.y).toBeGreaterThan(8);
  expect(end.boundingBox?.max.y).toBeLessThan(shortest);
  for (const geometry of Object.values(moulds)) geometry.dispose();
});

it('retains the lower rooms of a small workshop when street trim drops out', () => {
  const factory = foundry();
  const far = factory.district('Island');
  const near = factory.district('Shop trim');
  tower(factory, far, 0, 0, 0, 9, 48, 0, false, near);
  const rooms = far.finish().getObjectByName('pane glass');
  if (!(rooms instanceof InstancedMesh)) throw new Error('No glazing');
  const light = rooms.geometry.getAttribute('roomLight');
  const matrix = new Matrix4();
  const heights = new Set<number>();
  for (let i = 0; i < rooms.count; i++) {
    rooms.getMatrixAt(i, matrix);
    if (light.getW(i) >= 0) heights.add(Math.round(matrix.elements[13]));
  }
  expect(heights.size).toBeGreaterThanOrEqual(4);
  expect(Math.min(...heights)).toBeLessThan(12);
  expect(Math.max(...heights)).toBeGreaterThan(36);
  const shop = near.finish();
  expect(shop.getObjectByName('serviceDoor metal')).toBeTruthy();
  expect(shop.getObjectByName('shopBlind metal')).toBeTruthy();
  factory.dispose();
});
