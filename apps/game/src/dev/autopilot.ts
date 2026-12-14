import type { DevContext } from './index';
/** Fly the same assistance system the player can engage, stop only at the destination. */
export function startAutopilot(ctx: DevContext) {
  const action = new URLSearchParams(location.search).has('tour') ? 'tour' : 'interact';
  ctx.onStep((t) => {
    if (ctx.game.done) return;
    ctx.input.hold(action, t < 0.15);
    if (ctx.game.beat === 'DOCKED') {
      ctx.route.end();
      ctx.quit();
    }
  });
}
