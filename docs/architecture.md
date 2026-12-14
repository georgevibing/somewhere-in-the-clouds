# Somewhere in the Clouds architecture

[ADR 2](adr/0002-engine-and-stack.md) records the Three.js 0.187.0 stack. The root `workspace.json` describes one browser client, `apps/game/`. The `dev` launcher owns services, checkout-specific ports and the verification gate. Vite emits a static site in `apps/game/dist/`.

## Runtime

Paths here are relative to `apps/game/src/`.

During [startup](adr/0006-startup.md), the renderer initializes while the dock model loads. A temporary worker prepares the seeded cloud volumes and airship textures alongside scene construction. The main thread can run the same generators on hosts that block workers. The browser paints the title before building the city and finishes decoding all artwork before enabling flight.

1. `boot/main.ts` parses the URL, resolves a registered section, loads settings, connects devices and creates the scene, renderer, audio, HUD and director.
2. `features/sections/scenes.ts` composes the city, moving aircraft, courier, smoke emitters, camera and lights. Both starts inhabit this same basin.
3. `core/loop.ts` steps at 60 Hz. At each step the input state updates, traffic moves its collision spheres, cloud cover feeds the pilot, the flight model advances and the director evaluates the new position. Simulation time comes from the step count.
4. The render callback interpolates the courier's position, attitude, control surfaces, shadow anchor and [camera](adr/0008-flight-camera.md) across the same pair of samples. Traffic, its exhaust and the sky use the corresponding display time. Audio and instruments read the current flight state.
5. The director emits typed `section.started` and `section.beat` events. The route log records transitions. A docking event outside capture mode records completion locally.

The [flight presentation decision](adr/0005-flight-presentation.md) separates startup and the loss screen from the simulation. The progress bar and number report weighted milestones for image and font decoding, ironwork, scene construction, rendering and presentation. The title holds the simulation at zero. Choosing Start Flight, Scenic Flight or a flight shortcut starts it. Development warps, captures, autopilot, timed runs and fixed frame rates skip the menu.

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
| `features/world/flight-effects.ts` | Impact debris, repair and mooring effects, wing trails and boost |
| `features/sections/director.ts` | Mission beats, including docking and exploration |
| `features/sections/flight-camera.ts` | Chase and orbit framing, angular response, mode changes and field of view |
| `features/sections/camera-clearance.ts` | Obstruction prediction, line of sight and recovery |

Static obstacles use expanded axis-aligned boxes. Traffic supplies spheres at the current simulation time. The pilot substeps long displacements, checks the proxies and deflects on impact. Flight assistance steers toward the target and slows on approach. Its scripted route tests do not establish obstacle avoidance from arbitrary starting points.

The camera tests the path from the courier to the lens against padded building boxes, the wider outer trim of towers and moving hulls. A short prediction lets the view move before a post crosses that path. It can lift or slide along close surfaces, then returns gradually after the path clears. A final check at display time catches corners between simulation poses. Recheck narrow passages and wing clearance after geometry changes. Decorative parts outside the registered volumes can still obscure the view.

The nose, fuselage, tail and banked wings sample the surfaces separately. Contact normal and closing speed drive recoil and damage. A contact ID lets the camera, effects, instruments and audio respond to the same event. The chase camera drops beneath the liner and pitches down for slow approaches high above the ring. A fatal hit has 1.15 seconds to play before the loss screen holds the flight. Retry rechecks clearance at the last safe pose and falls back to the section start or berth if traffic has moved in.

The player's pressure pulse synchronizes a damaged drive's flicker, side vent and missed piston strokes below 70% hull. A repair restores up to 45% of full health and recharges over 12 seconds. It also works while moored. The lower clouds lift a diving courier. Deck and island surfaces can take a physical hit. The shallow scuffs and timber fragments are specific to the wooden landing platform.

## Rendering

The [touch profile](adr/0009-touch-flight.md) chooses WebGL2 on Apple mobile browsers. Other browsers prefer WebGPU and can retry a failed graphics startup once with WebGL2. Touch devices draw the opening view directly, cap 3D rendering at 540,000 pixels, and use 1024-pixel shadows, a smaller foliage atlas and fewer vertices in grass, trees and window arches. Desktop keeps the full warm-up and existing detail. The camera fits the wingspan to portrait screens without moving the collision-tested camera position.

`render/renderer.ts` initializes WebGPURenderer and reports the active backend. A scene pass provides color and view depth. `render/atmosphere.ts` combines authored cloud banks, seeded 3D noise, light attenuation and view depth. The simulation samples the coarse cloud envelopes. The visual erosion field adds smaller detail. The TSL pipeline also applies bloom and a vignette. The renderer handles ACES filmic tone mapping and output color conversion.

The weather texture stores density and distance to occupied cells. The cloud march skips groups of four full steps only when the entire sampled interval lies in clear air above the lower deck. The [particle pass](adr/0004-particle-pass.md) draws steam and spray with the same camera and reads depth from the basin. Foundry batches retain their original instance order. Small bounding boxes let the main and shadow cameras reject empty gaps within a district.

The [flight frame budget](adr/0007-flight-frame-budget.md) caps automatic scene resolution by area. The renderer integrates cloud light and transmission at half width and height, then checks each of four neighbouring rays against the full scene depth before blending them. This preserves outlines at the edges of the wings and buildings. Screen controls and the instrument canvas have independent resolutions. Static menus, pause and photo mode reuse the last scene until a resize, quality change or photo export requires another render.

During startup a hidden dock view warms nearby foliage, tower ironwork and shadows before the opening shot. Each view waits for GPU completion under the loading screen, using the WebGPU submission queue or a WebGL2 fence. The first animation callback starts the real-time clock. A directional shadow follows the player. The distant sun and cloud illumination are artistic approximations. Compare scene exposure, silhouette and smoke at a consistent field of view, time, backend and quality level. Quality settings change render scale, cloud sampling and the resolution and sample count for screen-space lighting. WebGPU reconstructs normals from depth for local indirect light and ambient occlusion. Both backends use the same prefiltered HDR panorama for material reflections. Graphics device loss pauses the game and shows a reload instruction.

## UI, sound and persistence

- `core/input.ts` maps keyboard codes and standard gamepad inputs to actions. `platform/browser-devices.ts` supplies device state. `platform/controls.ts` handles pointer steering, UI actions and pause. On touch screens each held control captures a separate pointer. Taps queue for one simulation step. Rotation, cancellation and pause release held controls.
- `features/hud/instruments.ts` draws a separate 2D canvas using the aircraft state, the dock and the obstacle layout. The portrait uses a local render of the pilot and a matching illustrated flinch. Preserve readable spacing and matching hit areas after scaling or resizing.
- `platform/audio.ts` creates Web Audio on user input. `audio-voices.ts` builds the synth voices and `audio-cues.ts` scores interface and flight events. The engine ducks beneath passing traffic, damage and repairs. Pause fades the flight mix while the loss bell can finish ringing.
- `features/hud/motion.ts` times the individual gauges and buttons in simulation ticks. The platform layer handles menu springs on the presentation clock, including while paused. Reduce motion removes the spring travel while preserving the active highlight. See [interaction timing and capture steps](sections/flight-feedback.md).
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
