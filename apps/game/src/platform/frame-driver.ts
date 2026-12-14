import type { FixedStepLoop } from '../core/loop';

/**
 * Drives a loop from requestAnimationFrame. `fixedFps` (launch option fixed-fps) makes every
 * frame advance exactly 1 / fps regardless of the wall clock. Returns a stop function.
 */
export function runRealtime(loop: FixedStepLoop, fixedFps: number | null): () => void {
  let last: number | undefined;
  let id = 0;
  let stopped = false;
  const onFrame = (now: number) => {
    const elapsed = fixedFps ? 1 / fixedFps : (now - (last ?? now)) / 1000;
    last = now;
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
