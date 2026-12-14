import { defineConfig } from 'vitest/config';

// Unit tests cover engine-agnostic logic (src/core, pure feature logic) in Node: no browser, no GPU.
// Anything that needs a renderer belongs in the smoke tests (tests/smoke, Playwright).
export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
});
