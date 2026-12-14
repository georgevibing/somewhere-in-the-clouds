# Somewhere in the Clouds browser client

Read the root guide first. All paths below are relative to `apps/game/`. The client uses Three.js **0.187.0 (r187)** and matching types, TypeScript 7.0.2 and Vite 8.4.2. The exact toolchain and rationale live in [ADR 2](../../docs/adr/0002-engine-and-stack.md).

## Commands

Use the repository root for these commands. On Windows replace `./dev` with `.\dev.cmd`.

```sh
./dev setup
./dev up --open
./dev run game lint
./dev run game test
./dev run game build
./dev run game startup -- --runs=3
./dev run game smoke
./dev run game autopilot --id act1.departure
./dev run game capture --id act1.departure --at 0
./dev run game capture --id act1.approach --at 0,2,5 --autopilot
./dev gate
```

Within the client, `pnpm format` applies Biome fixes. Review the diff before gating. `pnpm build` checks both TypeScript projects, runs Vite and checks the production bundle for debug markers.

## Layout

| Area | Start with | What to keep in sync |
|---|---|---|
| Startup | `src/boot/main.ts` | Browser adapters, fixed loop, runtime hook |
| Flight | `src/features/player/player.ts`, `src/core/input.ts` | Tuning, named actions, collision tests, controls and gauges |
| Missions | `src/features/sections/sections.json`, `src/features/sections/director.ts` | Start pose, expected beat, route log, section contracts |
| World | `src/features/sections/scenes.ts` | Aircraft, city, traffic, steam, light and camera in one coordinate system |
| Renderer | `src/render/renderer.ts`, `src/render/atmosphere.ts` | Quality, depth, bloom, weather envelopes and simulation sample |
| Interface | `index.html`, `src/features/hud/`, `src/platform/controls.ts` | Visible labels, hit areas, keyboard and settings |
| Sound | `src/platform/audio.ts` | User gesture, load, damage, environment and pause |
| Verification | `src/dev/`, `tests/unit/`, `tests/smoke/`, `tools/capture.mjs` | Warp tour, automated arrival, production boot and captures |

## Engine rules

- Import from `three/webgpu` and `three/tsl`. Avoid `WebGLRenderer`, raw GLSL, `ShaderMaterial` and `onBeforeCompile` because those create incompatible shader paths.
- Check normal startup and `?webgl=1`. Record the runtime `[render] backend=` result with evidence. A selected backend alone does not establish hardware acceleration.
- Keep the Biome layer restrictions intact. Core has no DOM, Three.js or parent imports. Features and core use seeded randomness and simulation time for reproducibility.
- Only `src/boot/main.ts` loads `src/dev/` under `import.meta.env.DEV`. Keep automated route controls separate from the player's flight assistance.
- Read gameplay actions through `Input`. Update `DEFAULT_BINDINGS` and keyboard and gamepad tests when changing an action. Put physical key handling for browser UI in the platform adapter.
- Use metres, Y up, north along −Z and clockwise headings in radians. Keep geometry and collision proxies aligned when moving a structure or traffic lane.
- Advance gameplay on `SIM_DT` and keep timed gameplay transitions in the simulation. Pause stops the simulation while rendering may continue.
- Dispose GPU resources, observers and audio nodes when replacing their owners. Avoid allocations in per-frame loops where possible.

## Assets

The client generates most meshes, surface maps and audio. Keep these functions editable, seeded and independent of external generation services. See [asset licensing](../../docs/ASSET_PIPELINE.md#licensing) for the dock model, Blender script, font and illustrations. For future imported binary assets, store only optimized files in `public/assets/`. Prefer meshopt-compressed GLB and KTX2 where supported by the loader. Keep editable originals and reference art outside `public/`. The build packs the dock GLB and ships the remaining assets verbatim.

- From the root register files with `./dev assets add <files> --license ... --used-for ...`. Run `./dev assets add --help` for all options.
- Include `--source` and `--author` for downloads, `--tool` and `--prompt` for AI outputs, `--generator` for script outputs, `--author` for handmade work and `--reference` for non-shipping art. Describe modifications via `--changes`.
- Prefer CC0 or verified commercial-use licences. Include required licence texts in `public/licenses/` and pass `--license-file`. Never use NC or ND assets.
- Rebuild credits with `./dev assets sync` and validate with `./dev assets check`. The menu reads `public/credits.json`. Check required credit lines when adding licensed content.
- Keep secrets out of the source tree, exposed Vite variables, generated metadata and logs. Inspect the built site before sharing.

## Launch options and review

See [architecture](../../docs/architecture.md) for launch flags. F9 opens the development warp menu. Check the opening at t=0 before comparing motion. Capture changes at the same resolution, renderer and route times. Keep comparison frames in `out/` and inspect the arrival from the chase view. A passing gate and clean captures are both needed.
