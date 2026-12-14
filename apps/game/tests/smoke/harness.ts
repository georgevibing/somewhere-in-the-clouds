import type { Page } from '@playwright/test';
import type { GameHook } from '../../src/boot/game-hook';

/**
 * Collects console errors, uncaught exceptions and three.js warnings (they announce removed or
 * deprecated APIs one release before they break); a smoke test fails on any of them.
 */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
    else if (
      m.type() === 'warning' &&
      m.text().startsWith('THREE.') &&
      // the fallback notice on machines without WebGPU is expected (the backend= line records it)
      !m.text().includes('WebGPU is not available, running under WebGL2 backend')
    )
      errors.push(`three warning: ${m.text()}`);
  });
  page.on('pageerror', (e) => errors.push(`uncaught: ${e.message}`));
  return errors;
}

/** Waits until the game reports ready (optionally a given section and sim time), returns its state. */
export async function waitReady(
  page: Page,
  opts: { section?: string; minTime?: number } = {},
): Promise<Omit<GameHook, 'advanceTo'> & { hasAdvanceTo: boolean }> {
  await page.waitForFunction(({ section, minTime }) => {
    const fatal = document.getElementById('fatal')?.textContent;
    if (fatal) throw new Error(fatal);
    const g = window.__game;
    return (
      g?.ready === true &&
      (section === undefined || g.section === section) &&
      g.time >= (minTime ?? 0)
    );
  }, opts);
  return page.evaluate(() => {
    const g = window.__game as GameHook;
    const { advanceTo, ...state } = g;
    return { ...state, route: [...g.route], hasAdvanceTo: typeof advanceTo === 'function' };
  });
}
