import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { chromiumArgs } from './browser-args.mjs';

const route = process.argv.includes('--route');
const webgl = process.argv.includes('--webgl');
const flight = process.argv.includes('--flight');
const profile = process.argv.includes('--profile');
const retina = process.argv.includes('--retina');
if (route && flight) throw Error('Choose either --route or --flight');
const server = await createServer({
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 0, hmr: false },
});
await server.listen();
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: chromiumArgs });
try {
  const page = await browser.newPage({ deviceScaleFactor: retina ? 2 : 1 });
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (m) => {
    if (['warning', 'error'].includes(m.type())) errors.push(m.text());
  });
  const cdp = await browser.newBrowserCDPSession();
  const info = await cdp.send('SystemInfo.getInfo');
  console.log(`Chromium ${browser.version()}`);
  console.log(info.gpu.devices.map((d) => d.deviceString));
  // Keep the sampler out of ordinary FPS measurements. Load the output in
  // DevTools' Performance panel to inspect call stacks during play.
  const sampler = profile ? await page.context().newCDPSession(page) : null;
  if (sampler) {
    mkdirSync('out/profiles', { recursive: true });
    await sampler.send('Profiler.enable');
  }
  const views = retina
    ? [[1728, 1117, 2]]
    : [
        [1920, 1080, 2],
        [2560, 1440, 3],
      ];
  for (const [width, height, quality] of views) {
    await page.setViewportSize({ width, height });
    const preset = await page.addInitScript((q) => {
      localStorage.setItem(
        'somewhere-in-the-clouds:settings',
        JSON.stringify({ v: 1, data: { quality: q } }),
      );
    }, quality);
    await page.goto(
      `${server.resolvedUrls.local[0]}?autopilot=1${route ? '&capture=1&tour=1' : ''}${webgl ? '&webgl=1' : ''}`,
    );
    await page.waitForFunction(() => window.__game?.ready);
    if (sampler) await sampler.send('Profiler.start');
    const shots = route
      ? [
          ['early flight', 7],
          ['low cloud', 22],
          ['viaduct', 32],
          ['high cloud', 118],
          ['falls', 295],
          ['berth', 334],
        ]
      : [[flight ? 'direct flight' : 'departure', null]];
    for (const [view, startTime] of shots) {
      const summary = await page.evaluate(
        async ({ quality, startTime, flight }) => {
          const game = window.__game;
          const startup = performance.now();
          if (+document.querySelector('#quality').value !== quality) {
            const select = document.querySelector('#quality');
            select.value = String(quality);
            select.dispatchEvent(new Event('change'));
          }
          const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
          const limit = startTime === null ? 240 : 120;
          // Seek before warm-up. During each interval submit exactly one new
          // frame. The capture hook's two presentation waits are only for PNGs.
          if (startTime !== null) await game.advanceTo(startTime - 0.55);
          const submit = (i) => {
            if (startTime !== null) void game.advanceTo(startTime + i / 60);
          };
          for (let i = flight ? 0 : -30; i < 0; i++) {
            submit(i);
            await frame();
          }
          const intervals = [];
          const stalls = [];
          const sizes = new Set();
          const canvas = document.querySelector('#game');
          let last = await frame();
          const start = last;
          let longest = 0,
            slowestFrame = 0,
            slowestAt = 0;
          let draws = 0,
            triangles = 0;
          for (let i = 0; flight ? game.beat !== 'DOCKED' : i < limit; i++) {
            if (last - start > 60_000) throw Error('Timed out during direct flight');
            submit(i);
            const now = await frame();
            sizes.add(`${canvas.width}x${canvas.height}`);
            if (now - last > longest) {
              longest = now - last;
              slowestFrame = i;
              slowestAt = game.time;
            }
            if (now - last > 1000 / 30 && stalls.length < 20) {
              stalls.push({
                at: +game.time.toFixed(2),
                ms: +(now - last).toFixed(1),
                draws: game.draws,
              });
            }
            intervals.push(now - last);
            last = now;
            draws = Math.max(draws, game.draws);
            triangles = Math.max(triangles, game.triangles);
          }
          const count = intervals.length;
          if (!count) throw Error('Missing frame intervals');
          intervals.sort((a, b) => a - b);
          const ms = (x) => Math.round(x * 100) / 100;
          const adapter = game.backend === 'webgpu' ? await navigator.gpu?.requestAdapter() : null;
          const gl = game.backend === 'webgl2' ? canvas.getContext('webgl2') : null;
          const debug = gl?.getExtension('WEBGL_debug_renderer_info');
          return {
            backend: game.backend,
            architecture: adapter?.info.architecture,
            vendor: adapter?.info.vendor,
            webglRenderer: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : undefined,
            buffer: canvas.width,
            bufferHeight: canvas.height,
            dpr: devicePixelRatio,
            buffers: [...sizes],
            startup: startTime === null ? ms(startup) : undefined,
            frames: count,
            elapsed: ms(last - start),
            arrival: flight ? { time: ms(game.time), health: game.health } : undefined,
            fps: ms((count * 1000) / (last - start)),
            median: ms(intervals[Math.floor(count / 2)]),
            p95: ms(intervals[Math.ceil(count * 0.95) - 1]),
            p99: ms(intervals[Math.ceil(count * 0.99) - 1]),
            over33ms: intervals.filter((d) => d > 1000 / 30).length,
            worst: ms(longest),
            slowestFrame,
            slowestAt: ms(slowestAt),
            stalls,
            draws,
            triangles,
          };
        },
        { quality, startTime, flight },
      );
      console.log(JSON.stringify({ view, width, height, quality, ...summary }));
      if (webgl && summary.backend !== 'webgl2') throw Error('Expected the WebGL2 backend');
      if (flight && summary.arrival?.health !== 1) throw Error('The direct flight took damage');
    }
    if (sampler) {
      const { profile } = await sampler.send('Profiler.stop');
      const backend = await page.evaluate(() => window.__game.backend);
      const run = route ? 'route' : flight ? 'flight' : 'departure';
      const path = `out/profiles/${backend}-${height}p-${run}.cpuprofile`;
      writeFileSync(path, JSON.stringify(profile));
      console.log(`CPU profile saved to ${path}`);
    }
    await preset.dispose();
  }
  if (errors.length) {
    console.warn(errors);
    process.exitCode = 1;
  }
} finally {
  await browser.close();
  await server.close();
}
