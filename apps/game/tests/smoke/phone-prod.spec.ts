import { devices, expect, test } from '@playwright/test';
import { waitReady, watchErrors } from './harness';

// Keep the Chromium runner so we can send two simultaneous touch contacts.
test.use({
  userAgent: devices['iPhone 13']?.userAgent,
  hasTouch: true,
  isMobile: true,
  viewport: { width: 390, height: 664 },
});

test('phone flight starts, accepts two thumbs and resumes after rotation', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./');
  const initial = await waitReady(page);
  expect(initial.backend).toBe('webgl2');
  expect(initial.time).toBe(0);
  await page.locator('#scenic').tap();
  await expect(page.locator('#loading')).toBeHidden();
  const deck = page.locator('#touch-flight');
  const auto = page.locator('#touch-auto');
  await expect(deck).toBeVisible();
  await expect(auto).toBeVisible();
  await expect(auto).toHaveAttribute('aria-pressed', 'true');
  await page.waitForFunction(() => Number(window.__game?.speed) > 5);

  const center = async (selector: string, id: number) => {
    const box = await page.locator(selector).boundingBox();
    if (!box) throw new Error(`Missing touch control ${selector}`);
    return { id, x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const stick = await center('#steer', 1);
  const thrust = await center('#accelerate', 2);
  const cdp = await page.context().newCDPSession(page);
  const heading = await page.evaluate(() => Number(window.__game?.heading));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [stick, thrust] });
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ ...stick, x: stick.x + 48 }, thrust],
  });
  const faster = page.locator('#accelerate');
  await expect(faster).toHaveClass(/held/);
  await expect(auto).toHaveAttribute('aria-pressed', 'false');
  await page.waitForFunction((start) => Number(window.__game?.heading) > start + 0.05, heading);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(faster).not.toHaveClass(/held/);
  await expect(page.locator('#stick')).toHaveCSS('transform', 'none');

  await page.locator('#touch-pause').tap();
  await expect(page.locator('#pause')).toBeVisible();
  await expect(deck).toBeHidden();
  const paused = await waitReady(page);
  await page.setViewportSize({ width: 844, height: 318 });
  await expect(page.locator('#resume')).toBeInViewport();
  expect((await waitReady(page)).time).toBe(paused.time);
  await page.locator('#resume').tap();
  await expect(deck).toBeVisible();
  await waitReady(page, { minTime: paused.time + 0.1 });
  expect(errors).toEqual([]);
});
