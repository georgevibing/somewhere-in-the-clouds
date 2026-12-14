import { expect, test } from '@playwright/test';
import { checkExpect, type SectionData, SectionRegistry } from '../../src/core/sections';
import data from '../../src/features/sections/sections.json' with { type: 'json' };
import { waitReady, watchErrors } from './harness';

/**
 * The warp tour: every registered section boots from `?warp=<id>`, its director takes the start
 * request and meets `expect`, and nothing logs an error. Then the F9 menu walks the story forward
 * and back. Runs against the dev server (the warp menu is dev-only).
 */
const registry = new SectionRegistry(data as SectionData);
const sections = registry.all;

// Every section on the default backend (WebGPU where available) and on the forced WebGL2 one.
for (const section of sections) {
  for (const webgl of [false, true]) {
    test(`warp ${section.id}${webgl ? ' (webgl2)' : ''}`, async ({ page }) => {
      const errors = watchErrors(page);
      await page.goto(`./?warp=${section.id}&route=1${webgl ? '&webgl=1' : ''}`);
      const state = await waitReady(page, { section: section.id, minTime: 0.25 });
      console.log(`[smoke] ${section.id} backend=${state.backend} beat=${state.beat} x=${state.x}`);
      if (webgl) expect(state.backend).toBe('webgl2');
      expect(state.route[0]?.startsWith(`[route] section=${section.id} beat=`)).toBe(true);
      expect(checkExpect(section.expect, state)).toEqual([]);
      expect(errors).toEqual([]);
    });
  }
}

test('the F9 warp menu visits every section forward, then back', async ({ page }) => {
  const errors = watchErrors(page);
  const order = [...sections, ...[...sections].reverse().slice(1)];
  await page.goto(`./?warp=${order[0]?.id}&route=1`);
  await waitReady(page, { section: order[0]?.id });
  let current = 0;
  for (const section of order.slice(1)) {
    const target = sections.findIndex((s) => s.id === section.id);
    await page.keyboard.press('F9');
    await expect(page.locator('#dev-warp')).toBeVisible();
    const key = target > current ? 'ArrowDown' : 'ArrowUp';
    for (let i = 0; i < Math.abs(target - current); i++) await page.keyboard.press(key);
    await Promise.all([page.waitForURL(`**warp=${section.id}**`), page.keyboard.press('Enter')]);
    const state = await waitReady(page, { section: section.id, minTime: 0.25 });
    expect(checkExpect(section.expect, state)).toEqual([]);
    current = target;
  }
  expect(errors).toEqual([]);
});

test('the autopilot plays the first section to [route] END', async ({ page }) => {
  const errors = watchErrors(page);
  const first = registry.first();
  await page.goto(`./?warp=${first.id}&autopilot=1&route=1&capture=1`);
  await waitReady(page);
  await page.evaluate(() => window.__game?.advanceTo?.(55));
  await page.waitForFunction(() => window.__game?.done === true, null, { timeout: 30_000 });
  const state = await waitReady(page);
  expect(state.route.at(-1)).toBe('[route] END');
  expect(state.x).toBeGreaterThan(5);
  expect(errors).toEqual([]);
});
