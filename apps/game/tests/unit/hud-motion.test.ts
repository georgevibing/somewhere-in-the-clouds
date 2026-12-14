import { expect, it } from 'vitest';
import { SIM_DT } from '../../src/core/loop';
import { compress, motion, settle } from '../../src/features/hud/motion';

it('keeps inspection shots at rest, staggers the instruments and lands at the exact scale', () => {
  const panel = motion();
  expect(panel.progress(0.315)).toBe(1);
  panel.enter();
  expect(panel.progress(0)).toBe(0);
  for (let i = 0; i < 10; i++) panel.step(SIM_DT);
  expect(panel.progress(0)).toBeGreaterThan(0);
  expect(panel.progress(0.315)).toBe(0);
  expect(settle(0.65)).toBeGreaterThan(1);
  for (let i = 0; i < 40; i++) panel.step(SIM_DT);
  expect(settle(panel.progress(0.315))).toBe(1);
  expect(settle(-2)).toBeCloseTo(0);
});

it('compresses the chosen key and settles even on repeated activation', () => {
  const panel = motion();
  panel.press(2);
  panel.step(0.06);
  expect(compress(panel.keyTime(2))).toBeCloseTo(-0.15);
  expect(Math.abs(compress(panel.keyTime(1)))).toBe(0);
  panel.step(0.1);
  expect(compress(panel.keyTime(2))).toBeGreaterThan(0);
  panel.press(2);
  expect(panel.keyTime(2)).toBe(0);
  panel.step(0.4);
  expect(Math.abs(compress(panel.keyTime(2)))).toBe(0);
});
