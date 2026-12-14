// Capture the real DOM and gameplay layers. Run against the checkout URL from dev env.
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { chromiumArgs } from './browser-args.mjs';

const [url, out, ...flags] = process.argv.slice(2);
if (!url || !out) throw Error('Expected <checkout URL> <output folder> [--webgl] [shot names]');
const browser = await chromium.launch({ channel: 'chromium', args: chromiumArgs });
const size = { width: 1280, height: 720 };
mkdirSync(out, { recursive: true });
try {
  const page = await browser.newPage({ viewport: size, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
    if (m.type() === 'error' || m.text().startsWith('[render]') || m.text().startsWith('[route]'))
      console.log(m.text());
  });
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e);
  });
  const key = page.keyboard;
  const advance = async (t) => page.evaluate((v) => window.__game.advanceTo(v), t);
  const shot = async (label) => {
    await page.screenshot({ path: `${out}/${label}.png` });
    console.log(
      label,
      await page.evaluate(() => [window.__game?.beat, window.__game?.time, window.__game?.health]),
    );
  };
  const series = async (name, ...ts) => {
    for (const t of ts) {
      await advance(t);
      await shot(`${name}-${t}`);
    }
  };
  const selected = flags.filter((x) => !x.startsWith('--'));
  for (const name of selected.length
    ? selected
    : ['title', 'wall', 'fatal', 'deck', 'traffic', 'boost', 'dock', 'controls']) {
    const route = ['traffic', 'boost', 'controls'].includes(name) ? 'departure' : 'approach';
    const target = new URL(url);
    if (flags.includes('--webgl')) target.searchParams.set('webgl', '1');
    if (name !== 'title') {
      target.searchParams.set('capture', '1');
      target.searchParams.set('warp', `act1.${route}`);
    }
    await page.goto(target.href, { waitUntil: 'domcontentloaded' });
    if (name === 'title') {
      await page.waitForFunction(() => document.querySelector('progress').value >= 21);
      await shot('loading');
    }
    await page.waitForFunction(
      () => window.__game?.ready || document.querySelector('#fatal').textContent,
      null,
      { timeout: 60000 },
    );
    if (errors.length) throw Error(errors.join('\n'));
    if (name === 'title') {
      await page.waitForTimeout(900);
      await shot('title');
      await page.setViewportSize({ width: 1024, height: 768 });
      await shot('title-4x3');
      await page.setViewportSize({ width: 1680, height: 720 });
      await shot('title-wide');
      await page.setViewportSize(size);
      await page.click('#settings');
      await page.waitForTimeout(120);
      await shot('opening-settings');
      await page.waitForTimeout(650);
      await shot('settings');
      await key.press('Escape');
      await page.click('#start');
      await page.waitForTimeout(225);
      await shot('takeoff');
      await page.waitForTimeout(820);
      await shot('launch');
      continue;
    }
    if (name === 'dock') {
      await key.press('e');
      await series(name, 5, 11, 13, 13.15, 13.32, 13.45, 13.65, 14, 14.45, 15);
      await key.press('w');
      await series(name, 16.75, 17, 17.4);
      continue;
    }
    if (name === 'controls') {
      await key.press('w');
      await advance(0.7);
      await page.mouse.move(1079, 663);
      await series('keys', 1);
      await page.mouse.click(1079, 663);
      await series('keys', 1.06, 1.18, 1.4);
      await page.mouse.move(640, 350);
      await key.press('2');
      await series('keys', 1.46, 1.64, 2);
      await key.press('Escape');
      await page.waitForTimeout(620);
      await shot('paused');
      await page.click('#resume');
      await page.waitForTimeout(570);
      await key.press('h');
      await advance(2.1);
      await page.waitForTimeout(400);
      await shot('hidden');
      await key.press('h');
      await series('hud', 2.2, 2.34, 2.48, 2.62, 2.82, 3);
      continue;
    }
    await key.down('w');
    if (name === 'wall') {
      await series(name, 11.8, 12, 12.15, 12.4, 12.75, 12.85, 13);
      await key.up('w');
      await key.press('1');
      await series('repair', 13.06, 13.18, 13.28, 13.63, 14.2, 15);
    }
    if (name === 'fatal') {
      await advance(4);
      await key.down('Space');
      await series(name, 8.6, 8.8, 9, 9.5, 9.9);
      await key.up('Space');
      await key.up('w');
      await page.waitForTimeout(900);
      await shot('loss');
      await page.click('#retry');
      await advance(10);
      await page.waitForTimeout(135);
      await shot('restoring');
      await advance(10.24);
      await shot('instruments');
      await page.waitForTimeout(550);
      await advance(10.8);
      await shot('retry');
    }
    if (name === 'deck') {
      await advance(5.75);
      await key.down('ArrowDown');
      await series(name, 7.7, 7.91, 8, 8.08, 8.18, 8.3, 8.65);
      await key.up('ArrowDown');
    }
    if (name === 'traffic') {
      await key.down('a');
      await key.down('ArrowUp');
      await advance(0.35);
      await key.up('a');
      await advance(1.75);
      await key.up('ArrowUp');
      await series(name, 6, 7.3, 8, 8.28, 8.42, 8.54, 8.65, 8.7, 8.85, 9.1, 9.5, 10);
    }
    if (name === 'boost') {
      await series(name, 0, 1.8);
      await key.down('Space');
      await series(name, 1.96, 2.38, 3);
      await key.up('Space');
      await series(name, 3.2, 3.8);
    }
    await key.up('w');
  }
  if (errors.length) throw Error(errors.join('\n'));
} finally {
  await browser.close();
}
