# Somewhere in the Clouds agent guide

Read this guide, the relevant row below and the closest nested `AGENTS.md`. This file covers the whole repository. Detailed engine rules live in [the client guide](apps/game/AGENTS.md).

## The project

Somewhere in the Clouds is a single-player, third-person flight simulator. Pilot a steam courier past passenger airships, line up with a floating industrial city and slow down to berth at Brasswick Docks. The world should feel like a handmade miniature seen from inside it.

The playable bootstrap targets modern desktop browsers with **Three.js 0.187.0 (r187), WebGPURenderer, TSL, strict TypeScript and Vite**. Check WebGPU first. Identify the WebGL2 fallback separately. The [plot](docs/design/GAME_PLOT.md) describes the current route and the [art direction](docs/design/GAME_ART_DIRECTION.md) records the opening shot.

## Route the task

Owners below are disciplines. Coordinate changes to the interfaces between areas with the people working on those areas.

| Task | Read first | Code | Owner |
|---|---|---|---|
| Flight, steering, steam, boost, damage, repair | `apps/game/AGENTS.md`, `docs/architecture.md` | `apps/game/src/features/player/`, `apps/game/src/core/input.ts` | Gameplay |
| Old Quay, The Brasswick Run, Brasswick Docks, free flight | `docs/sections/README.md`, `docs/sections/act1.departure.md`, `docs/sections/act1.approach.md` | `apps/game/src/features/sections/` | Mission design |
| Courier, pilot, scarf, cockpit, propeller | `docs/design/GAME_ART_DIRECTION.md`, client asset rules | `apps/game/src/features/aircraft/` | Vehicle art |
| Great gear, viaduct, falls, towers, dockworkers | `docs/design/GAME_ART_DIRECTION.md`, departure contract | `apps/game/src/features/city/` | Environment art |
| Liner, gyro, lift, scouts, traffic lanes | `docs/architecture.md`, departure contract | `apps/game/src/features/traffic/` | Simulation |
| Camera, clouds, light, smoke, frame cost | `docs/design/GAME_ART_DIRECTION.md`, engine ADR | `apps/game/src/features/sections/scenes.ts`, `apps/game/src/render/`, `apps/game/src/features/world/` | Rendering |
| Piston rhythm, wind, music, spatial ambience | Audio in `docs/design/GAME_ART_DIRECTION.md` | `apps/game/src/platform/audio.ts` | Sound |
| Navigation, portrait, gauges, menus, settings | UI in `docs/architecture.md` | `apps/game/src/features/hud/`, `apps/game/src/platform/controls.ts`, `apps/game/index.html` | Interface |
| Engine, unit boundaries, dependencies | `docs/adr/`, `docs/architecture.md` | `apps/game/src/boot/`, `workspace.json` | Technical lead |
| Captures, warp tour, smoke and unit tests | `apps/game/AGENTS.md` | `apps/game/src/dev/`, `apps/game/tools/`, `apps/game/tests/` | QA |
| CI, asset registry, local environment | Commands below, `workspace.json`, `.github/workflows/ci.yml` | `tools/`, `dev`, `dev.cmd` | Build |

## Commands

Run from the root with Python 3.8+, Node 22.12+ and pnpm 12.29.0. On Windows use Git for Windows and `.\dev.cmd` in PowerShell in place of `./dev`. The interactive home opens with no arguments. Use `--plain` for text logs.

```sh
./dev doctor
./dev setup
./dev env
./dev up --open
./dev up -d
./dev status
./dev logs game
./dev down
./dev run game lint
./dev run game test
./dev run game build
./dev run game smoke
./dev gate game --fast
./dev gate
./dev run game autopilot --id act1.departure
./dev run game capture --id act1.departure --at 0
./dev run game capture --id act1.approach --at 0,2,5 --autopilot
./dev assets add --help
./dev assets check
```

Choose foreground `up --open` or detached `up -d`. Use the reported URL for this checkout. `./dev gate` runs lint, tests, build, browser smoke and the asset registry. The fast check skips release verification.

## Units

| Path | Unit | Responsibility | Read first |
|---|---|---|---|
| `apps/game/` | game | Three.js browser client, simulation and presentation | `apps/game/AGENTS.md` |

`workspace.json` supplies commands and checkout-specific ports to `tools/dev.py` and CI. The pnpm workspace has one lockfile. The game has no account server, paid runtime service or multiplayer protocol. If a new unit becomes necessary, register it in the same change and share cross-unit contracts through a package or schema.

## Architecture

- `src/boot/main.ts` wires browser services to a single basin scene. The section registry defines the starting pose for each entry.
- Core owns time, named actions, launch options, persistence and typed events. Keep core independent of the browser and Three.js so Node can test it.
- Treat `features/sections/scenes.ts` as the scene assembly point. Builders return roots, update functions and any collision or smoke data. Keep feature internals local.
- The 60 Hz simulation advances traffic, the pilot and the mission director. Render from simulation time and interpolated positions. Keep scripted waits pause-aware.
- F9, capture and automated route playback enter through a development-only dynamic import. End-to-end tests exercise both development and production.

## Rules

- Use `./dev` and the checkout environment for service commands and ports so parallel worktrees can coexist.
- Record architecture changes in `docs/adr/` before implementation. Pin package versions and keep the lockfile consistent with the manifests.
- Register every playable section with a start pose and an expected beat in `apps/game/src/features/sections/sections.json` so warp, capture and browser tests see the same start.
- Update the section contract with meaningful shot times. Inspect fresh captures at play size. Successful startup alone cannot prove visual quality.
- Register every added asset file, including reference art stored in docs, with `./dev assets add`. Track sources, authors, licences, modifications and generator or prompt when applicable. Use the client asset rules and keep `licenses/asset_licenses.json` current.
- Prefer CC0. Reject unlicensed, NC or ND assets. Ship required licence texts with the game and regenerate attribution and credits through the registry.
- Keep the supplied concept out of the shipping build. Never use it as projected scenery. Build the route as traversable geometry.
- Keep credentials, private URLs and signed links out of the repository, logs, prompts, screenshots, credits and browser bundles. No paid dependency belongs in the runtime.
- Edit generators or source files. Rebuild generated credits, imports and release output using their tools.

## Conventions

Use kebab-case files, named exports, PascalCase types, camelCase functions and SCREAMING_CASE constants. Keep section IDs in `act1.name` form and action names in snake_case. Explain why tricky choices exist. Use imperative commit subjects under 72 characters and one logical change per commit.

## Definition of done

Run `./dev gate` before every commit. Verify the affected sections in the browser, check the reported renderer, inspect matching frames and record any limitations. For visual changes follow `docs/sections/README.md` and use the critic-review-loop skill when available. Keep contracts, asset records, architecture and commands current. Leave unrelated work untouched.

## Working with several agents at once

- Identify owned paths and shared interfaces before editing so two sessions avoid concurrent rewrites.
- Coordinate shared files, including the registry, manifests and this guide. Wait for any gate using a file before editing it.
- Commit only your work when asked. With concurrent edits use `sh tools/agents/commit_own.sh "message" <paths...>` and isolate your hunks in shared files.
- Keep checkout-specific processes separate. Use `./dev down` only for this checkout's stack.

## Standing decisions

- 2026-12-14 — The user asked to bootstrap with their game development skill. The selected client is Three.js r187 with WebGPU and TSL.
- 2026-12-14 — The supplied opening concept sets the target for framing, tactile material detail and atmosphere. Preserve independent movement through the scene and report actual runtime evidence.
