import type { DevContext } from './index';

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/**
 * Capture mode (?capture=1): the loop is not driven by requestAnimationFrame; tools/capture.mjs
 * calls `window.__game.advanceTo(t)`, which steps the simulation deterministically to game time
 * t, renders once and resolves after the frame has been presented.
 */
export function installCapture(ctx: DevContext): void {
  ctx.game.advanceTo = async (t: number) => {
    ctx.loop.advanceTo(t);
    // Two frames: the submitted GPU work is done and the canvas has been composited.
    await nextFrame();
    await nextFrame();
  };
}
