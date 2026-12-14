import type { FixedStepLoop } from '../core/loop';

/**
 * Drives a loop from requestAnimationFrame. `fixedFps` (launch option fixed-fps) makes every
 * frame advance exactly 1 / fps regardless of the wall clock. Returns a stop function.
 */
export function runRealtime(
  loop: FixedStepLoop,
  fixedFps: number | null,
  sample: (seconds: number) => void,
): () => void {
  let last: number | undefined;
  let id = 0;
  let stopped = false;
  const onFrame = (now: number) => {
    const elapsed = fixedFps ? 1 / fixedFps : (now - (last ?? now)) / 1000;
    // Paused time and synthetic capture clocks say nothing about GPU load.
    if (!fixedFps && !loop.paused && last !== undefined) sample(elapsed);
    last = loop.paused ? undefined : now;
    loop.frame(elapsed);
    if (stopped) return;
    id = requestAnimationFrame(onFrame);
  };
  id = requestAnimationFrame(onFrame);
  return () => {
    stopped = true;
    cancelAnimationFrame(id);
  };
}
