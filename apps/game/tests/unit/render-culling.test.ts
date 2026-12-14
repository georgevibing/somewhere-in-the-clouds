import { Frustum, InstancedMesh, Matrix4, OrthographicCamera } from 'three/webgpu';
import { expect, it } from 'vitest';
import { foundry } from '../../src/features/city/foundry';
import { fillClearance } from '../../src/render/cloud-clearance';

it('rejects empty gaps between islands but retains transformed and edge-on castings', () => {
  const factory = foundry();
  const district = factory.district('Test islands');
  for (const x of [-200, 200]) district.add('box', 0xffffff, x, 0, 0, 12, 4, 4);
  const group = district.finish();
  const batch = group.children[0];
  if (!(batch instanceof InstancedMesh)) throw new Error('Missing casting');
  const camera = new OrthographicCamera(-24, 24, 24, -24, 1, 170);
  camera.position.z = 80;
  camera.updateMatrixWorld();
  const view = new Frustum().setFromProjectionMatrix(
    new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
  );
  group.updateMatrixWorld();
  expect(view.intersectsObject(batch)).toBe(true);
  expect(batch.intersectsFrustum(view)).toBe(false);
  group.position.x = 229;
  group.updateMatrixWorld();
  expect(batch.intersectsFrustum(view)).toBe(true);
  group.position.set(0, 229, 0);
  group.rotation.z = Math.PI / 2;
  group.updateMatrixWorld();
  expect(batch.intersectsFrustum(view)).toBe(true);
  group.position.y = 231;
  group.updateMatrixWorld();
  expect(batch.intersectsFrustum(view)).toBe(false);
  factory.dispose();
});

it('preserves every density byte and measures clearance from even the faintest cloud', () => {
  const nx = 9,
    ny = 4,
    nz = 7;
  const field = new Uint8Array(2 * nx * ny * nz);
  const offset = (x: number, y: number, z: number) => 2 * (x + nx * (y + ny * z));
  field[offset(0, 1, 6)] = 1;
  field[offset(7, 3, 2)] = 234;
  const original = field.slice();
  fillClearance(field, nx, ny, nz);
  for (let x = 0; x < nx; x++) {
    for (let y = 0; y < ny; y++) {
      for (let z = 0; z < nz; z++) {
        const i = offset(x, y, z);
        const a = 4 * x + 3 * Math.abs(y - 1) + 4 * Math.abs(z - 6);
        const b = 4 * Math.abs(x - 7) + 3 * Math.abs(y - 3) + 4 * Math.abs(z - 2);
        expect(field[i]).toBe(original[i]);
        expect(field[i + 1]).toBe(Math.min(a, b));
      }
    }
  }
  const line = new Uint8Array(200);
  line[0] = 100;
  fillClearance(line, 100, 1, 1);
  expect(line[199]).toBe(255);
});
