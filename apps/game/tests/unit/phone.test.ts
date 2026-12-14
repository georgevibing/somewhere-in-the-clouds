import { PerspectiveCamera, Vector3 } from 'three/webgpu';
import { expect, it } from 'vitest';
import { Input } from '../../src/core/input';
import { DEFAULT_SETTINGS } from '../../src/core/settings';
import { Player } from '../../src/features/player/player';
import { FlightCamera } from '../../src/features/sections/flight-camera';
import data from '../../src/features/sections/sections.json';
import { displayProfile, fallbackUrl } from '../../src/platform/display-profile';
import { AUTO, drawingRatio, FrameBudget } from '../../src/render/frame-budget';

it('uses WebGL2 on Apple touch devices and retains WebGPU preference elsewhere', () => {
  const ios = { touch: true, preferWebGL: true };
  expect(displayProfile('Mozilla (iPhone) Mobile Twitter', 'iPhone', 5, true)).toEqual(ios);
  expect(displayProfile('Mozilla (Macintosh)', 'MacIntel', 5, false)).toEqual(ios);
  expect(displayProfile('Mozilla (Macintosh)', 'MacIntel', 0, false)).toEqual({
    touch: false,
    preferWebGL: false,
  });
  expect(displayProfile('Mozilla (Android)', 'Linux', 5, true)).toEqual({
    touch: true,
    preferWebGL: false,
  });
  expect(displayProfile('Mozilla', 'Win32', 10, false).touch).toBe(false);
});

it('retries a failed WebGPU boot only once and keeps the host path and launch options', () => {
  const url = 'https://example.org/game/?route=1&webgl=0#flight';
  const retry = fallbackUrl(url);
  expect(retry).toBe('https://example.org/game/?route=1&webgl=1#flight');
  expect(fallbackUrl(retry ?? '')).toBeNull();
});

it('does not drop a short tap or release a second finger holding another control', () => {
  const input = new Input({ read: () => ({ keys: new Set<string>(), pads: [] }) });
  input.hold('accelerate', true);
  input.tap('camera');
  input.tap('repair');
  input.update();
  expect(input.justPressed('camera')).toBe(true);
  expect(input.justPressed('repair')).toBe(true);
  input.update();
  expect(input.isDown('camera')).toBe(false);
  expect(input.isDown('accelerate')).toBe(true);
  input.tap('interact');
  input.clearVirtual();
  input.update();
  expect(input.isDown('accelerate')).toBe(false);
  expect(input.isDown('interact')).toBe(false);
});

it('keeps touch targets within the pixel cap even on a tablet and after recovery', () => {
  const budget = new FrameBudget(true);
  budget.select(AUTO);
  expect(drawingRatio(budget.level, 390, 844, 3)).toBe(1);
  for (let i = 0; i < 120; i++) budget.sample(1 / 28);
  expect(budget.level.ratio).toBeLessThan(1);
  for (let i = 0; i < 1200; i++) budget.sample(1 / 60);
  expect(budget.level.ratio).toBe(1);
  budget.select(3);
  const ratio = drawingRatio(budget.level, 1366, 1024, 3);
  expect(Math.floor(1366 * ratio) * Math.floor(1024 * ratio)).toBeLessThanOrEqual(540000);
});

it('frames the opening wingtips in portrait and restores the wide camera on rotation', () => {
  const player = new Player();
  player.placeAt({ ...data.sections[0]?.start, completed: [] });
  const rig = new FlightCamera([], [], DEFAULT_SETTINGS, true);
  const camera = new PerspectiveCamera();
  rig.reset(player);
  for (const aspect of [390 / 844, 390 / 664, 3 / 4, 844 / 390]) {
    camera.aspect = aspect;
    rig.render(camera, player.pos, 1);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    for (const span of [-5.77, 5.77]) {
      const tip = new Vector3(Math.cos(player.heading) * span, 0, Math.sin(player.heading) * span);
      tip.add(player.pos).project(camera);
      expect(Math.abs(tip.x)).toBeLessThan(1);
    }
  }
  expect(camera.fov).toBe(DEFAULT_SETTINGS.fov);
  expect(camera.rotation.y).toBeCloseTo(0);
});
