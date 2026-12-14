import { InstancedMesh, Matrix4, Vector3 } from 'three/webgpu';
import { expect, it } from 'vitest';
import { wildlife } from '../../src/features/city/wildlife';

const dock = { x: 165, y: -144, z: -942, r: 67 };

it('replays the gulls and both wing joints from simulation time alone', () => {
  const { root, update } = wildlife([dock]);
  const poses = () =>
    root.children.map((mesh) => {
      if (!(mesh instanceof InstancedMesh)) throw new Error('Expected batched gulls');
      return mesh.instanceMatrix.array.slice();
    });
  update(3.83);
  const raised = poses();
  update(4.03);
  expect(poses()).not.toEqual(raised);
  update(3.83);
  expect(poses()).toEqual(raised);
});

it('keeps the dock flock above the rim and west of the approach lights', () => {
  const { root, update } = wildlife([dock]);
  const gulls = root.getObjectByName('Gulls');
  if (!(gulls instanceof InstancedMesh)) throw new Error('Missing dock flock');
  expect(gulls.count).toBeGreaterThan(1);
  const matrix = new Matrix4(),
    bird = new Vector3();
  let clearance = Infinity;
  for (let frame = 0; frame < 20 * 60; frame += 3) {
    update(frame / 60);
    for (let i = 0; i < gulls.count; i++) {
      gulls.getMatrixAt(i, matrix);
      bird.setFromMatrixPosition(matrix);
      clearance = Math.min(clearance, bird.y - dock.y, dock.x - 28 - bird.x);
    }
  }
  expect(clearance).toBeGreaterThan(3);
});
