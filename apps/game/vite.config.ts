import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import { defineConfig } from 'vite';

const publicDir = fileURLToPath(new URL('./public/', import.meta.url));
const model = 'assets/dock-ironwork.glb';

export default defineConfig({
  // Relative asset URLs, so dist/ works from any static host path (itch.io, GitHub Pages).
  base: './',
  plugins: [
    {
      name: 'release-assets',
      apply: 'build',
      transformIndexHtml(html) {
        return html.replace(`href="${model}"`, `href="${model}.bin"`);
      },
      generateBundle() {
        // Emit a single, losslessly packed copy of the GLB. Static hosts serve
        // .bin as plain bytes, independent of HTTP compression settings.
        for (const entry of readdirSync(publicDir, { recursive: true, withFileTypes: true })) {
          if (!entry.isFile() || entry.name === '.gitkeep') continue;
          const path = join(entry.parentPath, entry.name);
          const name = relative(publicDir, path).split(sep).join('/');
          const bytes = readFileSync(path);
          this.emitFile({
            type: 'asset',
            fileName: name === model ? `${name}.bin` : name,
            source: name === model ? deflateSync(bytes, { level: 9 }) : bytes,
          });
        }
        this.emitFile({
          type: 'asset',
          fileName: 'LICENSE.txt',
          source: readFileSync(new URL('../../LICENSE', import.meta.url), 'utf8'),
        });
      },
    },
  ],
  // ./dev up passes this checkout's GAME_PORT (workspace.json), so parallel checkouts never collide.
  server: process.env.GAME_PORT
    ? { host: '127.0.0.1', port: Number(process.env.GAME_PORT), strictPort: true }
    : {},
  build: {
    copyPublicDir: false,
    // Production has one entry and no module preloads.
    modulePreload: { polyfill: false },
    target: 'es2023',
    // Keep the debug map out of static distributions unless profiling a build.
    sourcemap: process.env.SOURCE_MAPS === '1',
    // three/webgpu is one ~1.5 MB module; splitting it buys nothing. Revisit when the game's own
    // code grows (dynamic import() per section).
    chunkSizeWarningLimit: 2000,
  },
});
