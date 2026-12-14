import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

export default defineConfig({
  // Relative asset URLs, so dist/ works from any static host path (itch.io, GitHub Pages).
  base: './',
  plugins: [
    {
      name: 'project-license',
      apply: 'build',
      generateBundle() {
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
    target: 'es2023',
    sourcemap: true,
    // three/webgpu is one ~1.5 MB module; splitting it buys nothing. Revisit when the game's own
    // code grows (dynamic import() per section).
    chunkSizeWarningLimit: 2000,
  },
});
