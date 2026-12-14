# Somewhere in the Clouds architecture

[ADR 2](adr/0002-engine-and-stack.md) records the Three.js 0.187.0 stack. The root `workspace.json` describes one browser client, `apps/game/`. The `dev` launcher owns services, checkout-specific ports and the verification gate. Vite emits a static site in `apps/game/dist/`.

## Runtime

Paths here are relative to `apps/game/src/`.

1. `boot/main.ts` parses the URL, resolves a registered section, loads settings, connects devices and creates the scene, renderer, audio, HUD and director.
2. `features/sections/scenes.ts` composes the city, moving aircraft, courier, smoke emitters, camera and lights. Both starts inhabit this same basin.
3. `core/loop.ts` steps at 60 Hz. At each step the input state updates, traffic moves its collision spheres, cloud cover feeds the pilot, the flight model advances and the director evaluates the new position. Simulation time comes from the step count.
4. The render callback interpolates the courier's position between physics samples, animates scenery, updates the camera and renders the scene. The audio graph and instruments read the current flight state.
5. The director emits typed `section.started` and `section.beat` events. The route log records transitions. A docking event outside capture mode records completion locally.

Core has no DOM, engine or feature dependency. Browser access lives in platform adapters. Features expose state and builder functions. Assemble world objects in the scene builder and connect services in boot. Keep production functionality independent of `dev/`.

## Coordinates and flight

The world uses metres, seconds and radians. X points east, Y up and Z south. Heading zero faces north along −Z. Positive heading turns east. The local aircraft nose points along −Z. HUD speed uses kilometres per hour. Altitude uses a display datum above the lower cloud layer.

| Source | Responsibility |
|---|---|
| `features/sections/sections.json` | Ordered entries, spawn coordinates and expected initial beats |
| `features/player/tour.ts` | Ordered scenic waypoints, labels and turn radii. Press T while waiting at the opening quay. |
| `features/player/player.ts` | Dock position, tuning, velocity, bank, pitch, boost, repair, boundary guidance, damage and recovery |
| `features/city/` | Harbour, skyline, lights, static collision boxes, moving water and mechanical details |
| `features/traffic/` | Closed flight paths, moving collision spheres and liner stack positions |
| `features/aircraft/` | Local courier geometry, finishes and moving assemblies |
| `features/world/steam.ts` | Instanced exhaust and steam near the courier and distant stacks |
| `features/sections/director.ts` | Mission beats, including docking and exploration |

Static obstacles use expanded axis-aligned boxes. Traffic supplies spheres at the current simulation time. The pilot substeps long displacements, checks the proxies and deflects on impact. The camera checks the line back from the aircraft against static boxes. These are approximations. Recheck narrow passages and wing clearance after any geometry change. Flight assistance steers toward the target and slows on approach. Its scripted route tests do not establish obstacle avoidance from arbitrary starting points.

## Rendering

`render/renderer.ts` initializes WebGPURenderer and reports the active backend. A scene pass provides color and view depth. `render/atmosphere.ts` combines authored cloud banks, seeded 3D noise, light attenuation and view depth. The simulation samples the coarse cloud envelopes. The visual erosion field adds smaller detail. The TSL pipeline also applies bloom and a vignette. The renderer handles ACES filmic tone mapping and output color conversion.

During startup the first rendered frame stays under the loading screen while the graphics backend finishes initialization. The first animation callback starts the real-time clock. A directional shadow follows the player. The distant sun and cloud illumination are artistic approximations. Compare scene exposure, silhouette and smoke at a consistent field of view, time, backend and quality level. Quality settings change render scale, cloud sampling and the resolution and sample count for screen-space lighting. WebGPU reconstructs normals from depth for local indirect light and ambient occlusion. Both backends use the same prefiltered HDR panorama for material reflections. Graphics device loss pauses the game and shows a reload instruction.

## UI, sound and persistence

- `core/input.ts` maps keyboard codes and standard gamepad inputs to actions. `platform/browser-devices.ts` supplies device state. `platform/controls.ts` handles pointer steering, UI actions and pause.
- `features/hud/instruments.ts` draws a separate 2D canvas using the aircraft state, the dock and the obstacle layout. The HUD portrait is a locally rendered still of the actual 3D pilot. Preserve readable spacing and matching hit areas after scaling or resizing.
- `platform/audio.ts` creates Web Audio on user input, mixes engine load, wind, cloud, impact, repair and spatial sources, and schedules notes from simulation time. Pause fades the flight mix.
- `core/settings.ts` defines defaults. Versioned JSON slots use the `somewhere-in-the-clouds:` storage prefix and a memory fallback. Capture mode starts from default preferences. Persistent route completion and resuming a precise in-flight pose are separate concerns.

## Launch options

Use `./dev env` for the local URL and append query parameters. F9 opens the development warp menu, which reloads at a registered start. The public assist action is available without the development harness.

| Query | Effect |
|---|---|
| `?warp=act1.approach` | Start near the landing deck in development |
| `?autopilot=1&route=1` | In development, engage flight assistance and end the automated route at docking |
| `?tour=1&autopilot=1` | Fly the entire scenic route in development |
| `?route=1` | Print transitions in the form `[route] section=<id> beat=<NAME> t=<s> x=<m>` |
| `?capture=1` | Let the development capture tool drive `window.__game.advanceTo(t)` |
| `?fixed-fps=60` | Advance by one fixed interval per displayed frame in development |
| `?quit-after=10` | Stop the development loop after ten simulated seconds |
| `?webgl=1` | Force the WebGL2 backend for comparison |
| `?view=rim&clean=1` | Inspect the live moss and waterfall close-up without the HUD in development |

Run these from the root to compare the stationary benchmark and assisted route.

```sh
./dev run game capture --id act1.departure --at 0
./dev run game capture --id act1.departure --at 2,12,24 --autopilot
./dev run game autopilot --id act1.approach
```

Check the route for `DOCKED` followed by `[route] END`. Inspect the PNGs in `apps/game/out/shots/`. The production build excludes the development warp and capture module. Unit tests cover simulation and core contracts. Browser tests exercise the running client, section starts, warp menu, assisted arrival and production entry.
