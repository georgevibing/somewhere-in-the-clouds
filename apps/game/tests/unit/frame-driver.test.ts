import { afterEach, expect, it, vi } from 'vitest';
import { FixedStepLoop } from '../../src/core/loop';
import { runRealtime } from '../../src/platform/frame-driver';

afterEach(() => {
  vi.unstubAllGlobals();
});

function drive(fixedFps: number | null) {
  let next: FrameRequestCallback | undefined;
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    next = cb;
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {
    next = undefined;
  });
  const loop = new FixedStepLoop(
    () => {},
    () => {},
  );
  const sample = vi.fn();
  const stop = runRealtime(loop, fixedFps, sample);
  return { loop, stop, sample, frame: (t: number) => next?.(t) };
}

it('excludes loading time from the first gameplay tick', () => {
  const { loop, stop, frame } = drive(null);
  const first = performance.now() + 4000;
  frame(first);
  expect(loop.steps).toBe(0);
  frame(first + 20);
  expect(loop.steps).toBe(1);
  stop();
  frame(first + 40);
  expect(loop.steps).toBe(1);
});

it('advances one step per frame from the first fixed 60 Hz frame', () => {
  const { loop, frame, stop, sample } = drive(60);
  frame(4000);
  frame(4500);
  expect(loop.steps).toBe(2);
  expect(sample).not.toHaveBeenCalled();
  stop();
});

it('excludes paused and resume intervals from quality and simulation', () => {
  const { loop, frame, stop, sample } = drive(null);
  frame(20);
  loop.paused = true;
  frame(80);
  frame(4000);
  loop.paused = false;
  frame(4500);
  expect(loop.steps).toBe(0);
  expect(sample).not.toHaveBeenCalled();
  frame(4520);
  expect(sample).toHaveBeenCalledWith(0.02);
  expect(loop.steps).toBe(1);
  stop();
});
