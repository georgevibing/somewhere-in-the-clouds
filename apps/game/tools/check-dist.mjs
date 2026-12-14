#!/usr/bin/env node
// Check the files that will actually be published, including Vite's public/ copies.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';

function checkCopy(source, target) {
  const contents = readFileSync(source);
  if (!contents.length || !readFileSync(join('dist', target)).equals(contents)) {
    throw new Error(`dist/${target} must contain a complete copy of ${source}`);
  }
}

checkCopy('../../LICENSE', 'LICENSE.txt');
checkCopy('public/credits.json', 'credits.json');
const model = 'assets/dock-ironwork.glb';
const original = readFileSync(join('public', model));
if (
  original.toString('ascii', 0, 4) !== 'glTF' ||
  !inflateSync(readFileSync(join('dist', `${model}.bin`))).equals(original)
) {
  throw new Error('Expected the original dock model. Check Git LFS and the packed GLB.');
}
const credits = JSON.parse(readFileSync('public/credits.json', 'utf8'));
for (const { license_file: file } of [...credits.required, ...credits.third_party]) {
  if (file) checkCopy(join('public', file), file);
}

// Strings that exist only in src/dev/ (main.ts's own source mentions the folder, so not its name).
const MARKERS = ['dev-harness:installed', 'dev-warp', 'startAutopilot', 'installCapture'];
const files = [];
const walk = (d) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    const stat = statSync(p);
    if (stat.isDirectory()) {
      walk(p);
      continue;
    }
    // A clone without Git LFS can produce a successful build full of text pointers.
    if (
      stat.size <= 1024 &&
      readFileSync(p, 'utf8').startsWith('version https://git-lfs.github.com/spec/v1')
    ) {
      throw new Error(`${p} is a Git LFS pointer. Run git lfs pull and rebuild.`);
    }
    if (/\.(js|mjs|map|html)$/.test(f)) files.push(p);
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
console.log('check-dist: model, credits and licenses verified, no LFS pointers or dev harness');
