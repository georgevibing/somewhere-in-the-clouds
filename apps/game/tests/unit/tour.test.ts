import { PerspectiveCamera, Vector3 } from 'three/webgpu';
import { expect, it } from 'vitest';
import { Input } from '../../src/core/input';
import { SIM_DT, SIM_HZ } from '../../src/core/loop';
import { DEFAULT_SETTINGS } from '../../src/core/settings';
import { createCity } from '../../src/features/city';
import { DOCK, Player } from '../../src/features/player/player';
import { TOUR } from '../../src/features/player/tour';
import { FlightCamera } from '../../src/features/sections/flight-camera';
import data from '../../src/features/sections/sections.json';
import { createTraffic } from '../../src/features/traffic';
import { cloudCover } from '../../src/render/atmosphere';

const departure = data.sections.find((s) => s.id === 'act1.departure');
if (!departure) throw new Error('Missing departure');
const start = { ...departure.start, completed: [] };
const controls = () => new Input({ read: () => ({ keys: new Set<string>(), pads: [] }) });

it('tours the basin and launches into free flight without striking traffic or structures', () => {
  const city = createCity(),
    traffic = createTraffic(),
    p = new Player(city.boxes, traffic.bodies),
    input = controls();
  p.placeAt(start);
  const rig = new FlightCamera(city.boxes.concat(city.occluders), traffic.bodies, DEFAULT_SETTINGS);
  const camera = new PerspectiveCamera();
  rig.reset(p);
  rig.render(camera, p.pos, 1);
  const last = camera.quaternion.clone();
  let closestView = Infinity,
    biggestTurn = 0;
  input.hold('tour', true);
  let tick = 0;
  function step() {
    const t = ++tick * SIM_DT;
    input.update();
    traffic.update(t);
    p.cloud = cloudCover(p.pos);
    p.step(SIM_DT, input, t);
    rig.step(p, SIM_DT, 0);
    rig.render(camera, p.pos, 1);
    closestView = Math.min(closestView, camera.position.distanceTo(p.pos));
    biggestTurn = Math.max(biggestTurn, last.angleTo(camera.quaternion));
    last.copy(camera.quaternion);
    if (p.impact > 0) throw new Error(`Impact at ${t}s near ${p.pos.toArray().join(',')}`);
  }
  const legs = new Set<string>();
  const viaduct = new Vector3(-25, -195, -1020);
  const falls = new Vector3(260, -206, -813);
  const sky = new Vector3(-415, 205, -735);
  let archDistance = Infinity,
    fallsDistance = Infinity,
    skyDistance = Infinity;
  while (tick < 360 * SIM_HZ && !p.docked) {
    step();
    input.hold('tour', false);

    legs.add(p.leg);
    archDistance = Math.min(archDistance, p.pos.distanceTo(viaduct));
    fallsDistance = Math.min(fallsDistance, p.pos.distanceTo(falls));
    skyDistance = Math.min(skyDistance, p.pos.distanceTo(sky));
  }

  expect(legs.size).toBe(TOUR.length + 1);
  expect(p.docked).toBe(true);
  expect(p.touring).toBe(false);
  expect(p.distance).toBeLessThan(8);
  expect(tick * SIM_DT).toBeGreaterThan(300);
  expect(archDistance).toBeLessThan(24);
  expect(fallsDistance).toBeLessThan(60);
  expect(skyDistance).toBeLessThan(40);
  input.hold('accelerate', true);
  for (let i = 0; i < 10 * SIM_HZ; i++) step();
  expect(p.docked).toBe(false);
  expect(p.pos.z).toBeGreaterThan(DOCK.z + 180);
  expect(p.health).toBe(1);
  // The tour, underpass and departure from the dock have room for the
  // full aircraft. Guard against the camera diving into the tail or snapping.
  expect(closestView).toBeGreaterThan(10);
  expect(biggestTurn).toBeLessThan(0.06);
});

it('hands steering back immediately and keeps the dock as the range reference', () => {
  const p = new Player(),
    input = controls();
  p.placeAt(start);
  input.hold('tour', true);
  input.update();
  p.step(SIM_DT, input, SIM_DT);
  expect(p.touring).toBe(true);
  expect(p.canTour).toBe(false);
  expect(p.destination).toBe(TOUR[0]?.position);
  expect(p.distance).toBe(p.pos.distanceTo(DOCK));
  input.hold('move_right', true);
  input.update();
  p.step(SIM_DT, input, 2 * SIM_DT);
  expect(p.touring).toBe(false);
  expect(p.assist).toBe(false);
  expect(p.destination).toBe(DOCK);
  input.hold('move_right', false);
  input.hold('interact', true);
  input.update();
  p.step(SIM_DT, input, 3 * SIM_DT);
  expect(p.assist).toBe(true);
  expect(p.touring).toBe(false);
  expect(p.destination).toBe(DOCK);
});
