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
  const stop = runRealtime(loop, fixedFps);
  return { loop, stop, frame: (t: number) => next?.(t) };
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
  const { loop, frame, stop } = drive(60);
  frame(4000);
  frame(4500);
  expect(loop.steps).toBe(2);
  stop();
});
