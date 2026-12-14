import { describe, expect, it } from 'vitest';
import { FixedStepLoop, MAX_FRAME, SIM_DT, SIM_HZ } from '../../src/core/loop';

function counting() {
  const seen = { steps: 0, alphas: [] as number[] };
  const loop = new FixedStepLoop(
    () => {
      seen.steps++;
    },
    (alpha) => {
      seen.alphas.push(alpha);
    },
  );
  return { loop, seen };
}

describe('the fixed-step loop', () => {
  it('steps at SIM_HZ whatever the frame rate, and interpolates the remainder', () => {
    const { loop, seen } = counting();
    for (let i = 0; i < 144; i++) loop.frame(1 / 144); // one second at 144 Hz
    expect(Math.abs(seen.steps - SIM_HZ)).toBeLessThanOrEqual(1);
    for (const a of seen.alphas) expect(a).toBeGreaterThanOrEqual(0);
    for (const a of seen.alphas) expect(a).toBeLessThan(1);
  });

  it('clamps long frames instead of fast-forwarding', () => {
    const { loop, seen } = counting();
    loop.frame(5);
    expect(seen.steps).toBe(Math.floor(MAX_FRAME / SIM_DT));
  });

  it('advances deterministically to a game time', () => {
    const { loop } = counting();
    loop.advanceTo(2.5);
    expect(loop.steps).toBe(150);
    expect(loop.time).toBeCloseTo(2.5, 10);
    loop.advanceTo(1); // never goes back
    expect(loop.steps).toBe(150);
  });

  it('does not step while paused', () => {
    const { loop, seen } = counting();
    loop.paused = true;
    loop.frame(0.1);
    expect(seen.steps).toBe(0);
    expect(seen.alphas).toHaveLength(1);
  });
});
