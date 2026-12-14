/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { InstancedMesh, LOD, Matrix4, Vector3 } from 'three/webgpu';
import { expect, it } from 'vitest';
import { foundry } from '../../src/features/city/foundry';
import { ironworkPatterns } from '../../src/features/city/ironwork';
import { tower } from '../../src/features/city/towers';

it('fits the exported ironwork to the same glazed bays at either detail level', async () => {
  const bytes = readFileSync(new URL('../../public/assets/dock-ironwork.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(new Uint8Array(bytes).buffer, '');
  const patterns = ironworkPatterns(scene);
  for (const shape of Object.values(patterns)) {
    expect(shape.index).toBeTruthy();
    expect(shape.hasAttribute('normal')).toBe(true);
    expect(shape.hasAttribute('uv')).toBe(true);
    shape.computeBoundingSphere();
    expect(Number.isFinite(shape.boundingSphere?.radius)).toBe(true);
  }
  const factory = foundry(patterns);
  const district = factory.district('Gate');
  tower(factory, district, 120, -144, -933, 13, 40, 0, true);
  const gate = district.finish();
  const panes = gate.getObjectByName('pane glass');
  const levels = factory.details.children[0];
  if (!(levels instanceof LOD && panes instanceof InstancedMesh)) throw new Error('Missing gate');
  levels.updateMatrixWorld();
  const local = new Matrix4();
  const world = new Vector3();
  const rooms = panes.geometry.getAttribute('roomLight');
  expect(rooms.count).toBe(panes.count);
  // A displaced pilot would see the frame slide off the window if a detail
  // group applied the tower transform twice. The raised fan sits on the glass.
  const fine = levels.getObjectForDistance(25);
  const far = levels.getObjectForDistance(400);
  const bars = fine?.getObjectByName('sash metal');
  if (!(bars instanceof InstancedMesh)) throw new Error('Missing brass fan');
  // The roof lantern and dormers add glass after the three twelve-bay floors.
  expect(bars.count).toBe(36);
  for (let i = 0; i < bars.count; i++) {
    panes.getMatrixAt(i, local);
    world.setFromMatrixPosition(local);
    bars.getMatrixAt(i, local);
    const pivot = new Vector3().setFromMatrixPosition(local).applyMatrix4(bars.matrixWorld);
    expect(pivot.distanceTo(world)).toBeLessThan(0.001);
  }
  expect(fine?.getObjectByName('bowGallery metal')).toBeTruthy();
  expect(far?.getObjectByName('bowGallery metal')).toBeUndefined();
  expect(far?.getObjectByName('sill metal')).toBeTruthy();
  factory.dispose();
});
