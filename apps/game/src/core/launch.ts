/**
 * Launch options from the URL query, named like the engine profiles' CLI flags:
 * ?warp=<id>&autopilot=1&route=1&capture=1&at=1,3&fixed-fps=60&quit-after=10&webgl=1
 */
export interface LaunchOptions {
  /** Section to start at (dev builds only; release builds always start at the first section). */
  warp: string | null;
  autopilot: boolean;
  route: boolean;
  /** Capture mode: the loop does not run by itself; tools/capture.mjs drives it. */
  capture: boolean;
  /** Game seconds to capture at (used by tools/capture.mjs). */
  at: number[];
  fixedFps: number | null;
  quitAfter: number | null;
  /** Force three's WebGL2 backend instead of WebGPU. */
  webgl: boolean;
}

function flag(q: URLSearchParams, name: string): boolean {
  const v = q.get(name);
  return v !== null && v !== '0' && v !== 'false';
}

function num(q: URLSearchParams, name: string): number | null {
  const v = q.get(name);
  if (v === null || v.trim() === '') return null;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function parseLaunch(search: string): LaunchOptions {
  const q = new URLSearchParams(search);
  const at = (q.get('at') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s !== '')
    .map(Number)
    .filter((n) => Number.isFinite(n) && n >= 0);
  return {
    warp: q.get('warp') || null,
    autopilot: flag(q, 'autopilot'),
    route: flag(q, 'route'),
    capture: flag(q, 'capture'),
    at,
    fixedFps: num(q, 'fixed-fps'),
    quitAfter: num(q, 'quit-after'),
    webgl: flag(q, 'webgl'),
  };
}
