import { Vector3 } from 'three/webgpu';
import { expect, it } from 'vitest';
import { Input } from '../../src/core/input';
import { SIM_DT } from '../../src/core/loop';
import { Player } from '../../src/features/player/player';
import data from '../../src/features/sections/sections.json';

const controls = () => new Input({ read: () => ({ keys: new Set<string>(), pads: [] }) });
for (const s of data.sections)
  it(`can dock from ${s.id}`, () => {
    const p = new Player(),
      i = controls();
    p.placeAt({ ...s.start, completed: [] });
    i.hold('interact', true);
    for (let tick = 0; tick < 3600 && !p.docked; tick++) {
      i.update();
      p.step(1 / 60, i, tick / 60);
    }
    expect(p.distance).toBeLessThan(17);
    expect(p.docked).toBe(true);
    for (let tick = 0; tick < 240; tick++) {
      i.update();
      p.step(SIM_DT, i, 60 + tick * SIM_DT);
    }
    expect(p.distance).toBeLessThan(0.1);
    expect(p.docked).toBe(true);
    p.health = 0.4;
    i.hold('repair', true);
    i.update();
    p.step(SIM_DT, i, 64);
    expect(p.health).toBeCloseTo(0.85);
    expect(p.repair).toBe(12);
    expect(p.docked).toBe(true);
    expect(p.speed).toBe(0);
  });
it('prevents a boosted ship tunneling through a thin wall', () => {
  const p = new Player([{ x: 0, y: 0, z: -25, w: 15, h: 40, d: 0.05 }]),
    i = controls();
  p.placeAt({ x: 0, y: 0, z: 0, heading: 0, completed: [] });
  i.hold('boost', true);
  for (let tick = 0; tick < 100; tick++) {
    i.update();
    p.step(1 / 60, i, tick / 60);
    expect(p.pos.z).toBeGreaterThan(-25);
  }
  expect(p.health).toBeLessThan(1);
  expect(p.steam).toBeLessThan(1);
});

const origin = { x: 0, y: 0, z: 0, heading: 0, completed: [] };
function flight(player: Player) {
  const input = controls();
  player.placeAt(origin);
  input.hold('accelerate', true);
  let t = 0;
  return {
    input,
    step() {
      input.update();
      t += SIM_DT;
      player.step(SIM_DT, input, t);
    },
  };
}

it('skips up off a deck without reversing course, then allows a repair', () => {
  const p = new Player([{ x: 0, y: -14, z: -45, w: 60, h: 2, d: 90 }]);
  const { step, input } = flight(p);
  input.hold('move_down', true);
  for (let tick = 0; tick < 180 && !p.hitId; tick++) step();
  expect(p.contactKind).toBe('ground');
  expect(p.contactPoint.y).toBeCloseTo(-13);
  expect(p.contactNormal.toArray()).toEqual([0, 1, 0]);
  expect(p.velocity.y).toBeGreaterThan(0);
  expect(p.velocity.z).toBeLessThan(0);
  const health = p.health;
  expect(health).toBeGreaterThan(0);
  expect(health).toBeLessThan(1);
  input.hold('move_down', false);
  for (let tick = 0; tick < 40; tick++) step();
  expect(p.pitch).toBeGreaterThan(0);
  expect(p.hitId).toBe(1);
  expect(p.impact).toBe(0);
  expect(p.heading).toBeCloseTo(0);
  input.hold('repair', true);
  step();
  expect(p.health).toBeGreaterThan(health);
  expect(p.repair).toBe(12);
});

it('gives a damaged joint two uneven pressure drops and seals it on repair', () => {
  const p = new Player();
  const { step, input } = flight(p);
  p.health = 0.4;
  for (let i = 0; i < 26; i++) step();
  expect(p.misfire).toBeGreaterThan(0.95);
  for (let i = 0; i < 14; i++) step();
  expect(p.misfire).toBeLessThan(0.06);
  for (let i = 0; i < 13; i++) step();
  expect(p.misfire).toBeGreaterThan(0.7);
  input.hold('repair', true);
  for (let i = 0; i < 90; i++) {
    step();
    expect(p.misfire).toBe(0);
  }
});

it('catches a wingtip on a post but clears it banked', () => {
  const p = new Player([{ x: 5.2, y: 0, z: -0.5, w: 0.8, h: 2, d: 0.8 }]);
  expect(p.collides(new Vector3())).toBe(true);
  p.bank = -0.7;
  expect(p.collides(new Vector3())).toBe(false);
  expect(p.hitId).toBe(0);
});

it('slews away from a wall over multiple ticks without repeating the hit', () => {
  const p = new Player([{ x: 0, y: 0, z: -80, w: 120, h: 40, d: 1 }]);
  const { step } = flight(p);
  for (let tick = 0; tick < 300; tick++) {
    const previous = p.heading;
    step();
    expect(Math.abs(p.heading - previous)).toBeLessThan(0.06);
  }
  expect(p.hitId).toBe(1);
  expect(p.contactKind).toBe('structure');
  expect(p.contactSpeed).toBeGreaterThan(30);
  expect(p.contactPoint.z).toBeCloseTo(-79.5);
  expect(Math.abs(p.heading)).toBeGreaterThan(Math.PI / 2);
  expect(p.velocity.z).toBeGreaterThan(0);
  expect(p.dead).toBe(false);
});

it('uses the closing speed of moving traffic for damage', () => {
  function intercept(speed: number) {
    const body = { center: new Vector3(0, 0, -104), radius: 5 };
    const p = new Player([], [body]);
    const { step } = flight(p);
    for (let tick = 0; tick < 300 && !p.hitId; tick++) {
      body.center.z += speed * SIM_DT;
      step();
    }
    expect(p.contactKind).toBe('aircraft');
    expect(p.contactPoint.distanceTo(body.center)).toBeCloseTo(body.radius);
    expect(p.contactNormal.z).toBeGreaterThan(0.95);
    return p;
  }
  expect(intercept(0).dead).toBe(false);
  expect(intercept(30).dead).toBe(true);
});

it('holds a fatal crash through input and only relaunches on explicit retry', () => {
  const p = new Player([{ x: 0, y: 0, z: -198, w: 100, h: 30, d: 1 }]);
  const { step, input } = flight(p);
  input.hold('boost', true);
  for (let tick = 0; tick < 540; tick++) step();
  input.hold('repair', true);
  step();
  expect(p.deathTime).toBeGreaterThan(3);
  expect(p.dead).toBe(true);
  expect(p.speed).toBeLessThan(0.01);
  expect(p.boosting).toBe(false);
  expect(p.hitId).toBe(1);
  p.retry();
  expect(p.dead).toBe(false);
  expect(p.health).toBe(1);
  expect(p.steam).toBe(1);
  expect(p.deathTime).toBe(0);
  expect(p.active).toBe(false);
  expect(p.pos.z).toBeLessThan(-90);
  expect(p.pos.z).toBeGreaterThan(-160);
  expect(p.previous.equals(p.pos)).toBe(true);
  step();
  expect(p.active).toBe(true);
});

it('abandons a checkpoint that traffic entered during recovery', () => {
  const crossing = { center: new Vector3(150, 0, -130), radius: 16 };
  const p = new Player([{ x: 0, y: 0, z: -198, w: 100, h: 30, d: 1 }], [crossing]);
  const { step, input } = flight(p);
  input.hold('boost', true);
  for (let tick = 0; tick < 300; tick++) step();
  expect(p.dead).toBe(true);
  crossing.center.x = 0;
  p.retry();
  expect(p.pos.length()).toBe(0);
  expect(p.collides(p.pos)).toBe(false);
});

it('lifts the courier smoothly in the lower clouds without a phantom impact', () => {
  const p = new Player();
  const { step, input } = flight(p);
  input.hold('move_down', true);
  for (let tick = 0; tick < 2400; tick++) step();
  expect(p.outside).toBe(true);
  expect(p.pos.y).toBeGreaterThan(-585);
  expect(p.hitId).toBe(0);
  input.hold('move_down', false);
  for (let tick = 0; tick < 60; tick++) step();
  expect(p.velocity.y).toBeGreaterThan(0);
});
