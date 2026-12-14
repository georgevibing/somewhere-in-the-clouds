// Chromium flags shared by the smoke tests (playwright.config.ts) and tools/capture.mjs.
// Playwright's headless shell needs --enable-unsafe-webgpu for a WebGPU adapter. Where there is no
// usable adapter, three's WebGPURenderer falls back to its WebGL2 backend and the logs say
// `[render] backend=webgl2`. Both backends must pass.
// GPU-less Linux (GitHub's runners): Chrome's software WebGPU adapter loses its device mid-test
// ("Instance dropped in popErrorScope"), and Vulkan / ANGLE-default break the software WebGL
// fallback, so there WebGPU stays off and tests run on WebGL2 (SwiftShader). GPU=1 (a self-hosted
// GPU runner, a Linux desktop) turns the WebGPU path back on.
const common = ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'];
const gpu = ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=default'];

// GPU=0 reproduces the software smoke suite on a developer machine.
export const softwareRendering =
  process.env.GPU === '0' || (process.platform === 'linux' && process.env.GPU !== '1');
export const chromiumArgs = softwareRendering
  ? [...common, '--use-angle=swiftshader']
  : [...common, ...gpu];
