import { Group, PerspectiveCamera, Vector3 } from 'three/webgpu';
import { assert, expect, it } from 'vitest';
import { SIM_DT } from '../../src/core/loop';
import { Player } from '../../src/features/player/player';
import { wingWake } from '../../src/features/world/wing-wake';

function flight(steps = 41) {
  const wake = wingWake();
  const ship = new Group();
  const camera = new PerspectiveCamera(48, 16 / 9, 0.16, 5100);
  const player = new Player();
  player.boosting = true;
  player.pos.set(0, 0, 0);
  const step = () => {
    player.pos.z -= 0.6;
    wake.step(player, SIM_DT);
  };
  for (let i = 0; i < steps; i++) step();
  ship.position.copy(player.pos);
  camera.position.copy(ship.position).add(new Vector3(0, 5, 16));
  camera.lookAt(ship.position);
  const positions = wake.mesh.geometry.getAttribute('position');
  const profile = wake.mesh.geometry.getAttribute('vortex');
  const knots = positions.count / 8;
  const draw = (alpha: number) => {
    wake.draw(ship, camera, steps * SIM_DT, alpha);
    return Array.from({ length: 4 * knots }, (_, i) => {
      const a = new Vector3().fromBufferAttribute(positions, 2 * i);
      const b = new Vector3().fromBufferAttribute(positions, 2 * i + 1);
      return { centre: a.clone().lerp(b, 0.5), width: b.sub(a) };
    });
  };
  return { ship, camera, draw, step, knots, positions, profile };
}

it('keeps both filaments on the displayed tips and their curls still in world space while orbiting', () => {
  const { ship, camera, draw, knots } = flight();
  ship.position.add(new Vector3(0, 0.12, 0.39));
  ship.rotation.set(0.06, 0.15, -0.28, 'YXZ');
  const before = draw(0.35);
  camera.position.copy(ship.position).add(new Vector3(-8, -5, 18));
  camera.lookAt(ship.position);
  const after = draw(0.35);
  for (const [i, { centre }] of before.entries()) {
    const sample = after[i];
    assert(sample);
    expect(centre.distanceTo(sample.centre)).toBeLessThan(0.00001);
    if (i % knots !== 0) continue;
    const tip = new Vector3(i < 2 * knots ? -5.61 : 5.61, -0.18, 0.55);
    tip.applyQuaternion(ship.quaternion).add(ship.position);
    expect(centre.distanceTo(tip)).toBeLessThan(0.00001);
  }
});

it('keeps the strip open through end-on views and the first stationary samples', () => {
  for (const steps of [1, 41]) {
    const { ship, camera, draw, knots } = flight(steps);
    for (const offset of [-0.00001, 0, 0.00001]) {
      camera.position.set(-5.61 + offset, -0.18, ship.position.z + 18);
      camera.lookAt(ship.position);
      const path = draw(1);
      for (const [i, { width }] of path.entries()) {
        expect(width.length()).toBeGreaterThan(0.07);
        const previous = path[i - 1];
        if (previous && i % knots) expect(width.dot(previous.width)).toBeGreaterThan(-0.00001);
      }
    }
  }
});

it('renders the same wake either side of a fixed-step boundary after history wraps', () => {
  const { draw, step, positions, profile } = flight();
  draw(1);
  const previous = positions.array.slice();
  const previousProfile = profile.array.slice();
  step();
  draw(0);
  expect(positions.array).toEqual(previous);
  expect(profile.array).toEqual(previousProfile);
});
