#!/usr/bin/env node
// Fails the build if the production bundle contains the dev harness (warp menu, capture hook,
// autopilot). They are loaded through `if (import.meta.env.DEV) await import('../dev/index')`,
// which Vite removes from production builds; this proves it stayed that way.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// Strings that exist only in src/dev/ (main.ts's own source mentions the folder, so not its name).
const MARKERS = ['dev-harness:installed', 'dev-warp', 'startAutopilot', 'installCapture'];
const files = [];
const walk = (d) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(js|mjs|map|html)$/.test(f)) files.push(p);
  }
};
walk('dist');
const hits = [];
for (const f of files) {
  const text = readFileSync(f, 'utf8');
  for (const m of MARKERS) if (text.includes(m)) hits.push(`${f}: ${m}`);
}
if (hits.length) {
  console.error(`dev-only code found in dist/:\n  ${hits.join('\n  ')}`);
  process.exit(1);
}
console.log(`check-dist: ${files.length} files, no dev harness`);
