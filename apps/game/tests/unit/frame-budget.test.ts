import { expect, it } from 'vitest';
import { AUTO, drawingRatio, FrameBudget } from '../../src/render/frame-budget';

function run(budget: FrameBudget, fps: number, seconds: number) {
  let changes = 0;
  for (let i = 0; i < seconds * fps; i++) if (budget.sample(1 / fps)) changes++;
  return changes;
}

it('keeps the automatic scene within a 1080p pixel budget on Retina displays', () => {
  const budget = new FrameBudget();
  const ratio = drawingRatio(budget.level, 1728, 1117, 2);
  expect(ratio).toBeGreaterThan(1);
  expect(Math.floor(1728 * ratio) * Math.floor(1117 * ratio)).toBeLessThanOrEqual(1920 * 1080);
  expect(drawingRatio(budget.level, 1280, 720, 1)).toBe(1);
  budget.select(3);
  expect(drawingRatio(budget.level, 1728, 1117, 2)).toBe(1.75);
  expect(run(budget, 24, 2)).toBe(0);
  budget.select(4);
  expect(drawingRatio(budget.level, 1728, 1117, 2)).toBe(ratio);
  expect(run(budget, 24, 2)).toBe(0);
});

it('ignores a single stall but sheds load promptly over a run of missed frames', () => {
  const budget = new FrameBudget();
  const initial = budget.level;
  budget.sample(0.1);
  budget.sample(3);
  expect(run(budget, 60, 2)).toBe(0);
  expect(run(budget, 40, 0.75)).toBe(1);
  expect(budget.level.pixels).toBeLessThan(initial.pixels);
  expect(budget.level.sky).toBeLessThan(initial.sky);
  expect(run(budget, 25, 2)).toBe(1);
  expect(run(budget, 20, 1)).toBe(0);
  expect(run(budget, 60, 4)).toBe(0);
  expect(run(budget, 60, 2)).toBe(1);
  // An unsuccessful promotion should not repeat every few seconds.
  expect(run(budget, 30, 1)).toBe(1);
  expect(run(budget, 60, 8)).toBe(0);
  budget.select(AUTO);
  expect(budget.level).toBe(initial);
  expect(run(budget, 120, 10)).toBe(0);
});
