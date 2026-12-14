import { defineConfig, devices } from '@playwright/test';
import { chromiumArgs, softwareRendering } from './tools/browser-args.mjs';

// One port pair per checkout (hash of its path): parallel checkouts / agents never share a server.
// Override with SMOKE_PORT.
function checkoutPort(): number {
  let h = 0;
  for (const c of process.cwd()) h = (h * 31 + (c.codePointAt(0) ?? 0)) >>> 0;
  return 20000 + (h % 20000);
}
const DEV_PORT = Number(process.env.SMOKE_PORT) || checkoutPort();
const PROD_PORT = DEV_PORT + 1;

export default defineConfig({
  testDir: 'tests/smoke',
  fullyParallel: true,
  // SwiftShader shares the runner's CPUs with the simulation and shader compiler.
  workers: softwareRendering ? 1 : 2,
  metadata: { softwareRendering },
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? 'github' : 'list',
  timeout: softwareRendering ? 300_000 : 60_000,
  expect: { timeout: softwareRendering ? 30_000 : 5_000 },
  use: {
    ...devices['Desktop Chrome'],
    viewport: softwareRendering ? { width: 512, height: 288 } : { width: 1280, height: 720 },
    actionTimeout: softwareRendering ? 120_000 : 30_000,
    deviceScaleFactor: 1,
    // The full Chromium build in new headless mode (as close to Chrome as headless gets). Measured
    // 2026-10: it exposes the GPU adapter; the default headless shell returns a null adapter
    // unless --enable-unsafe-webgpu is passed.
    channel: 'chromium',
    launchOptions: { args: chromiumArgs },
  },
  projects: [
    // The warp tour and autopilot run against the dev server: the warp menu, autopilot and capture
    // hooks are dev-only and not in the production bundle.
    { name: 'dev', testIgnore: /prod\.spec/, use: { baseURL: `http://127.0.0.1:${DEV_PORT}/` } },
    // The production bundle must boot cleanly and must not contain the dev harness.
    { name: 'prod', testMatch: /prod\.spec/, use: { baseURL: `http://127.0.0.1:${PROD_PORT}/` } },
  ],
  webServer: [
    {
      // The interactive game can stay open. Smoke owns its own strict port pair.
      command: `pnpm exec vite --host 127.0.0.1 --port ${DEV_PORT} --strictPort --bypass-lock`,
      url: `http://127.0.0.1:${DEV_PORT}/`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      // Builds first so a standalone `pnpm smoke` never tests a stale dist/.
      command: `pnpm exec vite build --logLevel error && pnpm exec vite preview --host 127.0.0.1 --port ${PROD_PORT} --strictPort`,
      url: `http://127.0.0.1:${PROD_PORT}/`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
