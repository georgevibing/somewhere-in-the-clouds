# 2. Three.js r187 and the browser stack

Accepted on 2026-12-14.

## Context

Somewhere in the Clouds needs third-person flight through a fully navigable scene on desktop browsers. The opening camera includes a courier a few metres away and a mechanical landmark more than a kilometre away. Surface detail, view depth and performance must survive the transition between them. The brief specifies Three.js and WebGPU.

## Decision

Use Three.js 0.187.0 with WebGPURenderer, TSL node graphs, strict TypeScript and a Vite static build. Prefer WebGPU and expose the WebGL2 fallback. Keep simulation and generation local. One pnpm workspace contains the game unit and a root lockfile.

The bootstrap resolved these packages from the npm registry on 2026-12-14. Consult `apps/game/package.json` and `pnpm-lock.yaml` before updating both Three.js packages together.

| Package | Pin |
|---|---|
| three, @types/three | 0.187.0 |
| typescript | 7.0.2 |
| vite | 8.4.2 |
| vitest | 5.1.2 |
| @playwright/test | 1.66.0 |
| @biomejs/biome | 2.6.11 |
| pnpm | 12.29.0 |

Use Node 22.12 or later. Node 24 is the development baseline. The initial display target is 1920 × 1080 at 60 fps, or 16.7 ms per frame. Profile 2560 × 1440 separately for high-end GPUs. These are engineering targets. Report measured performance by browser, backend, GPU, pixel dimensions and quality setting.

## Consequences

- Keep one TSL pipeline for both backends. Exercise both in Chromium and log backend selection.
- Keep the 60 Hz simulation independent of measured display speed so deterministic routes can be replayed on slower machines.
- Batch architecture and fittings, reuse materials and scale cloud samples and resolution with quality. Check the dock, cloud transit and city in addition to the opening shot.
- Procedural content trades initial CPU and GPU setup work for a self-contained client. Track startup time alongside steady-state frame costs.
- The client owns its camera, collision proxies, state, audio and developer tools. No server, artist workstation or generator key is needed to serve the built game.

## Alternatives considered

| Option | Tradeoff |
|---|---|
| Godot | A scene editor could simplify content placement, but a separate export pipeline would replace the specified Three.js stack. |
| Unity | The editor and asset tools would add a second runtime and build path for this browser-first project. |
| Unreal | A high-end native or streamed client would change the deployment model. |
| Phaser | A 2D game framework would still need a separate renderer for flight and depth-aware weather. |
| PixiJS | Sprite batching alone cannot supply the navigable 3D city and physical camera. |
| WebGL-only Three.js | Would omit the requested WebGPU primary path and split shader authoring. |
