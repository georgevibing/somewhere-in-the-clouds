// Measure a built site, including network, pipeline warmup and the opening frame.
import { chromium } from '@playwright/test';
import { preview } from 'vite';
import { chromiumArgs } from './browser-args.mjs';

const option = (name, fallback) =>
  process.argv.find((arg) => arg.startsWith(`--${name}=`))?.split('=')[1] ?? fallback;
const runs = Number(option('runs', 3));
const mbps = Number(option('mbps', 0));
const webgl = process.argv.includes('--webgl');
if (!Number.isInteger(runs) || runs < 1 || !Number.isFinite(mbps) || mbps < 0)
  throw Error('Use a positive integer for --runs and a nonnegative number for --mbps');
const server = await preview({
  logLevel: 'error',
  build: { outDir: option('dir', 'dist') },
  preview: { host: '127.0.0.1', port: 0 },
});
const times = [];
try {
  for (let run = 0; run < runs; run++) {
    // A fresh browser per run avoids sharing the HTTP and compiled shader caches.
    const browser = await chromium.launch({ channel: 'chromium', args: chromiumArgs });
    try {
      const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
      page.on('pageerror', (err) => console.error(err.message));
      if (mbps) {
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Network.enable');
        await cdp.send('Network.emulateNetworkConditions', {
          offline: false,
          latency: 60,
          downloadThroughput: (mbps * 1e6) / 8,
          uploadThroughput: -1,
        });
      }
      await page.addInitScript(() => {
        const observer = new MutationObserver(() => {
          const progress = document.querySelector('#load-meter');
          if (progress?.value) performance.mark(`progress-${progress.value}`);
          if (window.__game?.ready) {
            performance.mark('ready');
            observer.disconnect();
          }
        });
        observer.observe(document, {
          subtree: true,
          attributes: true,
          attributeFilter: ['value', 'hidden'],
        });
      });
      await page.goto(server.resolvedUrls.local[0] + (webgl ? '?webgl=1' : ''), {
        waitUntil: 'commit',
      });
      await page.waitForFunction(() => window.__game?.ready, null, { timeout: 90000 });
      const sample = await page.evaluate(() => {
        const ready = performance.getEntriesByName('ready')[0].startTime;
        const milestones = Object.fromEntries(
          performance
            .getEntriesByType('mark')
            .filter((m) => m.name.startsWith('progress-'))
            .map((m) => [m.name.slice(9), Math.round(m.startTime)]),
        );
        // A revalidated favicon can have the portrait's full encodedBodySize
        // even on a 304. Count transfers, including headers and the document.
        const resources = [
          ...performance.getEntriesByType('navigation'),
          ...performance.getEntriesByType('resource'),
        ].filter((r) => r.responseEnd <= ready);
        return {
          backend: window.__game.backend,
          ready: Math.round(ready),
          milestones,
          transferredBytes: resources.reduce((sum, r) => sum + r.transferSize, 0),
        };
      });
      times.push(sample.ready);
      console.log(JSON.stringify(sample));
    } finally {
      await browser.close();
    }
  }
} finally {
  await server.close();
}
times.sort((a, b) => a - b);
const median = (times[Math.floor((runs - 1) / 2)] + times[Math.floor(runs / 2)]) / 2;
console.log(
  `Median time to ready: ${median} ms (${runs} launches, ${mbps ? `${mbps} Mbps` : 'local'})`,
);
