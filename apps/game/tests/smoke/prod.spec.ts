import { expect, test } from '@playwright/test';
import { waitReady, watchErrors } from './harness';

/** The production bundle (vite build + preview) boots cleanly and carries no dev harness. */
test('the production build boots without the dev harness', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./');
  const state = await waitReady(page, { minTime: 0.25 });
  await expect(page).toHaveTitle('Somewhere in the Clouds');
  await expect(page.locator('#loading h1')).toHaveText('Somewhere in the Clouds');
  const license = await page.request.get('./LICENSE.txt');
  expect(await license.text()).toContain('MIT License');
  console.log(`[smoke] prod backend=${state.backend} section=${state.section}`);
  expect(state.hasAdvanceTo).toBe(false);
  await page.keyboard.press('F9');
  await expect(page.locator('#dev-warp')).toHaveCount(0);
  expect(errors).toEqual([]);
});
