#!/usr/bin/env node
// Deterministic captures: serves the app (Vite dev server, so the dev capture hook exists), opens
// ?warp=<id>&capture=1 in Chromium, steps the simulation to each game time with
// window.__game.advanceTo(t) and saves the canvas.
//
// usage: node tools/capture.mjs --warp=<id> --at=1,3 [--out=out/shots | --capture=out/shot.png]
//                               [--size=1280x720] [--webgl] [--autopilot] [--headed]
//   --view=a,b         capture each fixed camera at the same simulation time
//   --out=DIR          writes DIR/<id>_<t>.png
//   --capture=FILE.png writes FILE_<t>.png
// Exit code: 0 on success, 1 on any page error or a missing section.
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { chromiumArgs } from './browser-args.mjs';

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, ...v] = a.replace(/^--/, '').split('=');
    return [k, v.length ? v.join('=') : true];
  }),
);
if (!args.warp || !args.at) {
  console.error(
    'usage: node tools/capture.mjs --warp=<id> --at=1,3 [--out=DIR | --capture=FILE.png]',
  );
  process.exit(2);
}
const times = String(args.at)
  .split(',')
  .map((s) => Number(s.trim()))
  .filter((n) => Number.isFinite(n) && n >= 0);
const [width, height] = String(args.size ?? '1280x720')
  .split('x')
  .map(Number);
// A list of fixed views shares one renderer and one instant of simulation.
const views = args.view ? String(args.view).split(',') : [args.warp];
if (views.length > 1 && args.capture) throw new Error('Use --out with multiple views');
const pathFor = (t, view) =>
  args.capture
    ? `${String(args.capture).replace(/\.png$/i, '')}_${t}.png`
    : join(String(args.out ?? 'out/shots'), `${view}_${t}.png`);

const server = await createServer({
  logLevel: 'warn',
  server: { host: '127.0.0.1', port: 0, strictPort: false, hmr: false },
});
await server.listen();
const base = server.resolvedUrls?.local[0];
const browser = await chromium.launch({
  channel: 'chromium',
  headless: !args.headed,
  args: chromiumArgs,
});
let failed = false;
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  page.on('console', (m) => {
    const text = m.text();
    if (m.type() === 'error') {
      failed = true;
      console.error(`[page] ${text}`);
    } else if (text.startsWith('[render]') || text.startsWith('[route]')) console.log(text);
  });
  page.on('pageerror', (e) => {
    failed = true;
    console.error(`[page] uncaught: ${e.message}`);
  });
  const q = new URLSearchParams({ warp: String(args.warp), capture: '1', route: '1' });
  if (args.view) {
    q.set('view', String(args.view));
    q.set('clean', '1');
  }
  if (args.clean) q.set('clean', '1');
  if (args.tour) q.set('tour', '1');
  if (args.webgl) q.set('webgl', '1');
  if (args.autopilot) q.set('autopilot', '1'); // the autopilot plays while the times are stepped
  await page.goto(`${base}?${q}`);
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60_000 });
  if (args.impact) await page.keyboard.down('w');
  for (const t of times) {
    for (const [index, view] of views.entries()) {
      if (views.length > 1)
        await page.evaluate((i) => {
          location.hash = String(i);
        }, index);
      await page.evaluate((time) => window.__game.advanceTo(time), t);
      if (args.impact)
        console.info(
          '[flight]',
          await page.evaluate(() => ({ time: window.__game.time, health: window.__game.health })),
        );
      const file = pathFor(t, view);
      mkdirSync(dirname(file), { recursive: true });
      await page.locator('#game').screenshot({ path: file });
      console.log(`[capture] ${file}`);
    }
  }
  if (
    args['expect-end'] &&
    !(await page.evaluate(() => window.__game.done && window.__game.route.at(-1) === '[route] END'))
  )
    throw new Error('Assisted flight did not reach the berth');
} catch (e) {
  failed = true;
  console.error(e);
} finally {
  await browser.close();
  await server.close();
}
process.exit(failed ? 1 : 0);
