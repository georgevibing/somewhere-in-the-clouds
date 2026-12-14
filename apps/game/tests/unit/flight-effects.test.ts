import {
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  Texture,
  Vector3,
} from 'three/webgpu';
import { expect, it } from 'vitest';
import { SIM_DT } from '../../src/core/loop';
import { DOCK, Player } from '../../src/features/player/player';
import { flightEffects } from '../../src/features/world/flight-effects';
import { steam } from '../../src/features/world/steam';

const camera = new PerspectiveCamera(48, 16 / 9, 0.16, 5100);
camera.position.set(6, 5, 16);
camera.lookAt(0, 0, 0);
camera.updateMatrixWorld();

it('keeps the two fading scrape marks on timber and emits metal chips without marks in flight', () => {
  const ship = new Group();
  const p = new Player();
  const atlas = new Texture();
  const fx = flightEffects(atlas);
  const tracks = fx.mesh.getObjectByName('Deck scuffs');
  const chips = fx.mesh.getObjectByName('Contact fragments');
  if (!(tracks instanceof InstancedMesh) || !(chips instanceof InstancedMesh))
    throw new Error('Missing contact batches');
  p.forward.set(0, -0.6, -0.8);
  p.contactSpeed = 34;
  const strike = (kind: Player['contactKind'], x: number) => {
    p.contactPoint.set(x, -135.5, DOCK.z);
    p.contactNormal.set(0, 1, 0);
    p.hitId++;
    p.contactKind = kind;
    p.impact = 1;
    for (let i = 0; i < 15; i++) fx.step(p, SIM_DT);
    fx.draw(p, ship, 0.25, camera, 1);
  };
  strike('ground', DOCK.x);
  expect(tracks.count).toBe(2);
  expect(chips.count).toBeGreaterThan(0);
  expect(chips.instanceMatrix.array.every(Number.isFinite)).toBe(true);
  for (let i = 0; i < 121; i++) fx.step(p, SIM_DT);
  fx.draw(p, ship, 2.26, camera, 1);
  expect(tracks.count).toBe(0);
  expect(chips.count).toBe(0);
  strike('ground', DOCK.x + 9.85);
  expect(tracks.count).toBe(0);
  expect(chips.count).toBe(0);
  strike('aircraft', DOCK.x);
  expect(tracks.count).toBe(0);
  expect(chips.count).toBeGreaterThan(0);
  fx.dispose();
  atlas.dispose();
});

it('seats a moving rivet on the spar even while banked and clears the weld', () => {
  const ship = new Group();
  ship.position.set(1, 2, -7);
  ship.rotation.set(0.16, 0.3, -0.48);
  ship.updateMatrixWorld();
  const player = new Player();
  const atlas = new Texture();
  const fx = flightEffects(atlas);
  const rivets = fx.mesh.getObjectByName('Replacement fasteners');
  if (!(rivets instanceof InstancedMesh)) throw new Error('Missing fasteners');
  const first = (t: number) => {
    player.repair = 12 - t;
    fx.draw(player, ship, t, camera, 1);
    expect(rivets.count).toBeGreaterThan(0);
    const matrix = new Matrix4();
    rivets.getMatrixAt(0, matrix);
    return ship.worldToLocal(new Vector3().setFromMatrixPosition(matrix));
  };
  expect(first(0.165).y).toBeGreaterThan(1);
  expect(first(0.31).distanceTo(new Vector3(-1.44, 0.313, -1.942))).toBeLessThan(0.005);
  expect(fx.haze.count).toBeGreaterThan(0);
  player.repair = 10.5;
  fx.draw(player, ship, 1.5, camera, 1);
  expect(rivets.count).toBe(0);
  expect(fx.haze.count).toBe(0);
  fx.dispose();
  atlas.dispose();
});

it('fires the deck catches only once at mooring, then leaves the ring clear', () => {
  const ship = new Group();
  ship.position.copy(DOCK);
  const player = new Player();
  player.pos.copy(DOCK);
  const eye = camera.clone();
  eye.position.add(DOCK);
  eye.updateMatrixWorld();
  const atlas = new Texture();
  const fx = flightEffects(atlas);
  fx.draw(player, ship, 0, eye, 1);
  expect(fx.haze.count).toBe(0);
  player.docked = true;
  for (let i = 1; i <= 180; i++) {
    fx.step(player, SIM_DT);
    fx.draw(player, ship, i * SIM_DT, eye, 1);
    if (i === 48) expect(fx.haze.count).toBeGreaterThan(12);
    for (const mesh of fx.mesh.children) {
      if (mesh instanceof InstancedMesh && mesh.count >= mesh.instanceMatrix.count)
        throw new Error('Exhausted particle pool');
    }
  }
  expect(fx.haze.count).toBe(0);
  fx.dispose();
  atlas.dispose();
});

it('holds the impact between simulation ticks and clears the wreck on retry', () => {
  const ship = new Group();
  const player = new Player();
  const atlas = new Texture();
  const fx = flightEffects(atlas);
  fx.draw(player, ship, 0, camera, 0);
  for (const mesh of fx.mesh.children) {
    if (mesh instanceof InstancedMesh) {
      expect(mesh.instanceMatrix.array.every(Number.isFinite)).toBe(true);
    }
  }
  player.hitId++;
  player.impact = 1;
  player.contactKind = 'aircraft';
  player.contactNormal.set(0, 0, 1);
  player.contactSpeed = 54;
  player.health = 0;
  for (let i = 0; i < 12; i++) {
    fx.step(player, SIM_DT);
    player.deathTime += SIM_DT;
    player.impact -= SIM_DT * 1.6;
  }
  fx.draw(player, ship, 0.2, camera, 1);
  expect(fx.haze.count).toBeGreaterThan(0);
  const held = fx.haze.instanceMatrix.array.slice();
  fx.draw(player, ship, 0.2, camera, 1);
  expect(fx.haze.instanceMatrix.array).toEqual(held);
  player.retry();
  fx.reset();
  fx.draw(player, ship, 0.2, camera, 1);
  expect(fx.haze.count).toBe(0);
  fx.dispose();
  atlas.dispose();
});

it('leaves the wake behind in world space, fading after boost release', () => {
  const ship = new Group();
  const player = new Player();
  const atlas = new Texture();
  const fx = flightEffects(atlas);
  const wake = fx.haze.getObjectByName('Wingtip vortices');
  if (!(wake instanceof Mesh)) throw new Error('Missing wing wake');
  player.boosting = true;
  for (let i = 0; i < 40; i++) {
    player.pos.z -= 1;
    fx.step(player, SIM_DT);
  }
  player.boosting = false;
  fx.step(player, SIM_DT);
  ship.position.copy(player.pos);
  fx.draw(player, ship, 41 * SIM_DT, camera, 1);
  expect(wake.visible).toBe(true);
  const path = wake.geometry.getAttribute('position');
  expect(path.getZ(20) - path.getZ(0)).toBeGreaterThan(8);
  for (let i = 0; i < 90; i++) fx.step(player, SIM_DT);
  fx.draw(player, ship, 131 * SIM_DT, camera, 1);
  expect(wake.visible).toBe(false);
  fx.dispose();
  atlas.dispose();
});

it('changes boiler speed without resetting the existing trail and cools after a crash', () => {
  const ship = new Group();
  const player = new Player();
  const plume = steam(ship, [], []);
  plume.step(player, SIM_DT);
  plume.update(92, camera, player);
  const before = plume.mesh.instanceMatrix.array.slice();
  player.throttle = 1;
  plume.update(92, camera, player);
  expect(plume.mesh.instanceMatrix.array).toEqual(before);
  const heat = plume.mesh.geometry.getAttribute('billow');
  const hottest = () =>
    Math.max(...Array.from({ length: plume.mesh.count }, (_, i) => heat.getW(i)));
  expect(hottest()).toBeGreaterThan(0);
  player.health = 0;
  player.deathTime = 1;
  plume.step(player, SIM_DT);
  plume.update(93, camera, player);
  expect(hottest()).toBe(0);
  plume.mesh.dispose();
  plume.mesh.geometry.dispose();
  plume.material.dispose();
  plume.atlas.dispose();
});
