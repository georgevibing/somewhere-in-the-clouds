import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

// Compare raw captures in memory. Pixel error is a change detector, never an art score.
const baseline = process.argv[2] ?? '../../docs/qa/departure.png';
const current = process.argv[3] ?? 'out/shots/act1.departure_0.png';
const pair = [baseline, current].map(
  (file) => `data:image/png;base64,${readFileSync(file).toString('base64')}`,
);
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const stats = await page.evaluate(async (src) => {
    const images = await Promise.all(
      src.map(async (url) => {
        const img = new Image();
        img.src = url;
        await img.decode();
        return img;
      }),
    );
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    canvas.width = images[0].width;
    canvas.height = images[0].height;
    const [a, b] = images.map((image) => {
      if (image.width !== canvas.width || image.height !== canvas.height)
        throw Error('Mismatched capture sizes');
      ctx.drawImage(image, 0, 0);
      return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    });
    let changed = 0,
      large = 0,
      worst = 0,
      total = 0;
    for (let i = 0; i < a.length; i += 4) {
      const diff = Math.max(
        Math.abs(a[i] - b[i]),
        Math.abs(a[i + 1] - b[i + 1]),
        Math.abs(a[i + 2] - b[i + 2]),
      );
      changed += Number(diff > 0);
      large += Number(diff > 8);
      worst = Math.max(worst, diff);
      total += diff;
    }
    const pixels = a.length / 4;
    return { pixels, changed, large, worst, mean: total / pixels };
  }, pair);
  console.log({ baseline, current, ...stats });
  if (stats.large / stats.pixels > 0.005) {
    console.error('More than 0.5% of pixels differ by over 8 levels. Inspect both captures.');
    process.exitCode = 1;
  }
} finally {
  await browser.close();
}
