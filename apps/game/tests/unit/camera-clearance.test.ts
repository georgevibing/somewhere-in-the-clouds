import { Box3, Ray, Vector3 } from 'three/webgpu';
import { expect, it } from 'vitest';
import { SIM_DT } from '../../src/core/loop';
import type { Obstacle } from '../../src/features/player/player';
import { CameraClearance } from '../../src/features/sections/camera-clearance';

const origin = new Vector3();
const wall = { x: 0, y: 0, z: 12, w: 12, h: 16, d: 1 };
const desired = () => new Vector3(0, 0, 18);

function unobstructed(eye: Vector3, obstacles: Obstacle[]) {
  const ray = new Ray(origin, eye.clone().normalize());
  for (const { x, y, z, w, h, d } of obstacles) {
    const box = new Box3()
      .setFromCenterAndSize(new Vector3(x, y, z), new Vector3(w, h, d))
      .expandByScalar(0.64);
    const hit = ray.intersectBox(box, new Vector3());
    if (hit) expect(hit.length()).toBeGreaterThan(eye.length());
  }
}

it('holds the opening composition and resolves the nearest padded obstacle in either order', () => {
  const eye = new Vector3();
  const start = new Vector3(-2.9, -2.37, -10.3);
  const edge = { ...wall, x: 1.5, w: 2, z: 10.5 };
  for (const boxes of [
    [wall, edge],
    [edge, wall],
  ]) {
    const clearance = new CameraClearance(boxes);
    clearance.solve(start, eye.setScalar(0), 0);
    expect(eye.equals(origin)).toBe(true);
    clearance.solve(origin, eye.copy(desired()), SIM_DT);
    expect(eye.z).toBeGreaterThan(9);
    expect(eye.z).toBeLessThan(9.4);
    unobstructed(eye, boxes);
  }
});

it('keeps the courier in view within three metres of a wall, under a roof and in a corner', () => {
  const close = { ...wall, z: 2.8 };
  const roof = { ...wall, y: 3, z: 0, h: 1, d: 16 };
  const side = { ...wall, x: 3, z: 0, w: 1, d: 18 };
  for (const boxes of [[close], [close, roof], [close, roof, side]]) {
    const clearance = new CameraClearance(boxes);
    const eye = desired();
    clearance.solve(origin, eye, SIM_DT);
    expect(eye.z).toBeLessThan(2);
    expect(eye.length()).toBeGreaterThan(6);
    if (boxes.length === 1) expect(eye.y).toBeGreaterThan(6);
    unobstructed(eye, boxes);
    const first = eye.clone();
    for (let i = 0; i < 10; i++) clearance.solve(origin, eye.copy(desired()), SIM_DT);
    expect(eye.distanceTo(first)).toBeLessThan(0.001);
  }
});

it('holds briefly after clearing a corner, releases smoothly, and forgets history on reset', () => {
  const clearance = new CameraClearance([wall]);
  const eye = desired();
  clearance.solve(origin, eye, 0);
  const shortest = eye.z;
  const moved = new Vector3(15, 0, 0);
  for (let i = 0; i < 4; i++) {
    clearance.solve(moved, eye.set(15, 0, 18), SIM_DT);
    expect(eye.z).toBeCloseTo(shortest);
  }
  for (let i = 0; i < 120; i++) {
    const last = eye.z;
    clearance.solve(moved, eye.set(15, 0, 18), SIM_DT);
    expect(eye.z).toBeGreaterThanOrEqual(last);
    expect(eye.z - last).toBeLessThan(1);
  }
  expect(eye.z).toBe(18);
  clearance.solve(origin, eye.copy(desired()), SIM_DT);
  clearance.reset();
  clearance.solve(moved, eye.set(15, 0, 18), 0);
  expect(eye.z).toBe(18);
});

it('guards interpolated eyes at thin corners without advancing recovery', () => {
  const pillar = { ...wall, w: 0.1, d: 0.05 };
  const clearance = new CameraClearance([pillar]);
  const eye = new Vector3();
  for (let i = -10; i <= 10; i++) {
    eye.set(i * 0.3, 0, 18);
    clearance.clip(origin, eye);
    unobstructed(eye, [pillar]);
  }
  clearance.solve(origin, eye.set(4, 0, 18), SIM_DT);
  expect(eye.toArray()).toEqual([4, 0, 18]);
});

it('anticipates a pole crossing from the side instead of jumping to the wall in one tick', () => {
  const pole = { ...wall, w: 0.1 };
  const clearance = new CameraClearance([pole]);
  const eye = new Vector3();
  const focus = new Vector3();
  const previous = new Vector3(0, 6, 18);
  for (let i = -30; i <= 80; i++) {
    focus.x = i * 0.25;
    eye.set(focus.x, 6, 18);
    clearance.solve(focus, eye, SIM_DT);
    if (i === -7) expect(eye.z).toBeLessThan(17);
    if (i === 0) unobstructed(eye, [pole]);
    eye.sub(focus);
    expect(eye.distanceTo(previous)).toBeLessThan(1);
    previous.copy(eye);
  }
});

it('keeps the same side of the tail when the boom pitches across the horizon', () => {
  const close = { ...wall, z: 3 };
  const clearance = new CameraClearance([close]);
  const eye = desired();
  for (let i = 5; i >= -5; i--) {
    eye.set(0, i * 0.02, 18);
    clearance.solve(origin, eye, SIM_DT);
    expect(eye.y).toBeGreaterThan(6);
    unobstructed(eye, [close]);
  }
});

it('tracks moving traffic volumes and lets a passing liner clear the camera', () => {
  const center = new Vector3(60, 0, 15);
  const clearance = new CameraClearance([], [{ center, radius: 4 }]);
  const eye = desired();
  clearance.solve(origin, eye, SIM_DT);
  expect(eye.z).toBe(18);
  center.x = 0;
  clearance.solve(origin, eye, SIM_DT);
  expect(eye.z).toBeGreaterThan(10);
  expect(center.distanceTo(eye)).toBeGreaterThan(4.65);
  center.x = -60;
  for (let i = 0; i < 100; i++) clearance.solve(origin, eye.copy(desired()), SIM_DT);
  expect(eye.z).toBe(18);
});

it('guards the rendered hull position between simulation samples', () => {
  const center = new Vector3(2.4, 0, 14);
  const clearance = new CameraClearance([], [{ center, radius: 2 }]);
  clearance.solve(origin, desired(), 0);
  center.x += 0.5;
  clearance.solve(origin, desired(), SIM_DT);
  const eye = desired();
  clearance.clip(origin, eye, 0.2);
  expect(eye.z).toBeLessThan(14);
  clearance.clip(origin, eye.copy(desired()), 0.8);
  expect(eye.z).toBe(18);
});
