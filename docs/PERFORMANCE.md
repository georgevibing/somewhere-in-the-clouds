# Frame pacing · 14 December 2026

## High-density displays and menus

The [adaptive profile](adr/0007-flight-frame-budget.md) replaces the old
default High setting. At 1728 × 1117 CSS pixels and DPR 2, the initial
3D buffer fell from 3024 × 1954 to 1791 × 1157. The cloud pass draws
895 × 578 rays. The independent instrument canvas uses 2388 × 1543 pixels.

On Windows, Chromium 160.0.8195.19 and an RTX 4090, a four-second
assisted departure sample starting 2.4 seconds into flight gave these
results. The original build was served from Pages and the optimized build
from local Vite. Timings exclude loading and use browser frame callbacks.
This models the viewport and pixel density of a laptop. Its GPU and
operating system will have different performance.

| Backend | Original fps | Auto fps | Original p95 | Auto p95 |
|---|---:|---:|---:|---:|
| WebGPU | 77.6 | 143.8 | 14.9 ms | 8.3 ms |
| WebGL2 | 96.6 | 144.0 | 12.7 ms | 8.1 ms |

During a 1.4 second pause the old WebGPU build made 1,853 queue
submissions. The new one made zero. In a separate forced slowdown
the renderer dropped to 913 × 590, then climbed back to 1166 × 754
after five seconds of steady frames. The saved setting stayed on Auto.

Use the following commands for a full assisted flight with the same
viewport and density. Each run reports the actual drawing buffer sizes.

```sh
./dev run game benchmark -- --retina --flight
./dev run game benchmark -- --retina --flight --webgl
```

## Camera motion

The [camera update](adr/0008-flight-camera.md) keeps the 60 Hz simulation
and samples presentation between ticks. To compare it with the previous camera,
start at (−220, 170, −310) heading north at 33 m/s. Set full throttle,
settle for two seconds and apply right steering. Sample the scene twice
per tick at 1600 × 900. These are trajectory samples at 120 Hz, independent
of the screen's refresh rate.

| Steering held | Peak camera yaw rate before | After | Final turn in both |
|---|---:|---:|---:|
| 1 tick | 171.1°/s | 3.1°/s | 0.99° |
| 3 ticks (50 ms) | 171.1°/s | 9.1°/s | 2.98° |
| 6 ticks | 171.1°/s | 17.9°/s | 5.96° |
| 60 ticks | 290.0°/s | 59.4°/s | 59.57° |

On the three-tick tap the view initially swung 3.53° left in the original
run. The new view turned right throughout. Project the right wingtip
(5.61, −0.18, 0.55) into screen pixels and compare the displacement vector
for each pair of successive frame intervals. The largest change in that
vector fell from 7.06 to 0.85 pixels. This measures uneven movement.
Inspect raster edges and wake attachment separately using the
[flight feedback shots](sections/flight-feedback.md#camera-motion).

The full assisted flight results below use the laptop viewport, host and
commands above. Both runs arrived with full health at 36.42 s, holding the
1791 × 1157 buffer throughout. These are local results on Windows.

| Backend | Average FPS | p95 | Longest frame | Frames over 33 ms |
|---|---:|---:|---:|---:|
| WebGPU | 143.99 | 7.1 ms | 7.2 ms | 0 |
| WebGL2 | 143.96 | 7.1 ms | 13.8 ms | 0 |

Two earlier WebGL2 runs each stalled at launch and again on approach.
The GPU was still processing the opening shot when play began. On approach
the driver spent about 90 ms preparing the close ironwork shader. WebGL2
now checks a GPU fence during loading and the hidden dock view includes
both towers' castings. This trades some startup time for smoother flight.

The sections below record earlier builds and their original fixed presets.

## Loading the production build

Time from navigation to an interactive menu, including both warmup views and the opening frame. Each result is the median of three fresh Chromium 160.0.8195.19 launches at 1920 × 1080, High, DPR 1, on Windows with an RTX 4090. The limited connection used Chromium network emulation with 60 ms latency. These are local comparisons. Other graphics drivers, devices and hosts will have different startup costs.

| Connection and renderer | Before | After | Time saved |
|---|---:|---:|---:|
| Local WebGPU | 4.637 s | 3.732 s | 19.5% |
| 10 Mbps WebGPU | 6.357 s | 5.097 s | 19.8% |
| Local WebGL2 | 5.635 s | 4.797 s | 14.9% |

Chromium reported **2.63 MB → 2.41 MB** transferred by readiness on Vite preview, including the document and resource headers. DEFLATE reduced the dock model from 444,428 to 219,237 bytes. The entire static folder went from **10.81 MB to 3.33 MB**, mostly because source maps are now opt-in. The browser normally skips the maps during play. The main JavaScript file grew by about 1.8 kB and the new worker is 5.3 kB before HTTP compression.

[Parallel startup](adr/0006-startup.md) overlaps renderer initialization, model loading, image decoding and procedural generation. Foliage uses preallocated typed arrays. A conservative projection test skips distant terrain triangles during planting. The full city still renders at its original detail levels.

The six cloud and fabric buffers matched the earlier generators byte for byte (24 MiB). A city comparison matched geometry data for 570 meshes. At 1672 × 941, matched assisted departure frames at 0, 7 and 24 seconds on WebGPU and approach frames at 0 and 10 seconds on WebGL2 differed by at most two levels per 8-bit channel, affecting at most 83 pixels in a frame. The build checks that inflating the dock model restores the exact source GLB.

To reproduce, build once and run each measurement separately. Use `--dir=out/before` to compare with a saved production folder in `apps/game/out/before/`.

```sh
./dev run game build
./dev run game startup -- --runs=3
./dev run game startup -- --runs=3 --mbps=10
./dev run game startup -- --runs=3 --webgl
```

## Full-quality optimization pass

Two local copies of the same in-progress scene held the courier, city, traffic, waterfall and route fixed while work continued in the shared checkout. These measurements used full headless Chromium 160.0.8195.19 on Windows with an RTX 4090, device scale factor 1 and the HUD enabled. The browser delivered up to 144 animation callbacks per second. Each pair is one run per version. Small differences near that ceiling can reflect scheduling.

The direct flight measures real-time callbacks from readiness to docking. Both presets retain their existing render resolution, MSAA policy, cloud steps, indirect lighting, bloom, shadows and level-of-detail thresholds. Peak WebGPU submissions fell from 500 to 465 draws and from 8,106,287 to 6,098,997 triangles, counting all passes.

| Backend and preset | Mean FPS before → after | p95 ms | p99 ms | Ready time (s) | Frames over 33.3 ms |
|---|---:|---:|---:|---:|---:|
| WebGPU 1080p High | 131.30 → 143.55 | 13.9 → 7.0 | 14.0 → 7.1 | 4.70 → 4.49 | 0 → 0 |
| WebGPU 1440p Ultra | 105.90 → 114.05 | 14.0 → 14.0 | 20.8 → 14.0 | 4.02 → 3.92 | 0 → 1 |
| WebGL2 1080p High | 110.04 → 143.55 | 14.0 → 7.0 | 14.0 → 7.1 | 6.72 → 5.35 | 1 → 0 |
| WebGL2 1440p Ultra | 102.87 → 131.49 | 14.0 → 13.9 | 14.0 → 14.0 | 3.07 → 2.60 | 2 → 0 |

All eight direct flights docked at 36.42–36.43 simulated seconds with full health. The slowest frame on the optimized WebGPU Ultra flight was 62.5 ms at 15.5 s. A repeat averaged 113.64 FPS with no measured intervals above 22 ms. Startup includes navigation, asset generation, shader preparation and an initial view of the docks. Browser and driver caches can influence it.

The scenic test warms up for 30 frames and times 120 steady frames in each view. Each callback advances the route by 1/60 s. The last row divides the total 720 frames by elapsed time across the six views.

| Scene and time | WebGPU High FPS | WebGPU Ultra FPS | WebGL2 High FPS | WebGL2 Ultra FPS |
|---|---:|---:|---:|---:|
| Early flight, 7 s | 144.0 → 141.6 | 82.7 → 89.5 | 116.8 → 144.0 | 81.9 → 125.2 |
| Low cloud, 22 s | 137.1 → 144.0 | 89.1 → 102.2 | 112.2 → 144.0 | 84.3 → 129.9 |
| Viaduct, 32 s | 144.0 → 144.0 | 136.0 → 144.0 | 112.2 → 144.0 | 91.4 → 144.0 |
| High cloud, 118 s | 129.9 → 144.0 | 131.9 → 144.0 | 112.2 → 144.0 | 100.5 → 144.0 |
| Falls, 295 s | 144.0 → 142.8 | 98.2 → 115.2 | 122.6 → 144.0 | 89.1 → 144.0 |
| Berth, 334 s | 140.5 → 144.0 | 112.9 → 144.0 | 133.9 → 144.0 | 111.5 → 144.0 |
| Combined | 139.7 → 143.4 | 104.7 → 118.9 | 117.8 → 144.0 | 92.1 → 138.0 |

### What changed

Separate WebGPU Ultra profiles sampled the opening and six scenic views. Each had 24 warm-up frames followed by 32 measured frames. CPU frame submission fell from 5.33 to 3.84 ms, averaging the seven medians. HUD work averaged 1.21 ms before and 0.42 ms after. For the GPU, summing median render-pass timestamps and averaging across views gave 6.97 and 6.60 ms. The full-screen composite with volumetric clouds still dominated the open-sky views. CPU and GPU work can overlap. The FPS tables exclude profiling overhead.

- The main and shadow cameras can reject an entire batch when only the gap between islands is visible. No instances are removed from the models.
- Steam and spray use a [separate particle pass](adr/0004-particle-pass.md) with the basin depth texture. The renderer avoids storing unused multisample color and depth data. The waterfall regenerates visible spray from simulation time and the courier sorts only visible puffs.
- The weather map uses an extra 6 MiB for conservative distances to cloud banks. Rays skip four steps only in verified clear air, retaining the original sequence of sample positions. Seeded erosion generation avoids interpolating a lattice with itself.
- Six instrument panels cache their artwork on whole device pixels. Live readings update in the same frame and a resize or scale change regenerates the artwork.
- A repeated resize notification no longer clears a freshly rendered frame.

### Follow-up checks

The final WebGPU flights on the shared checkout averaged **143.88 FPS at 1080p High** and **116.69 FPS at 1440p Ultra**. Both docked at 36.42 s with full health and a worst interval of 27.8 ms. These runs include later art changes, with a peak of 6,292,299 submitted triangles. Use the fixed-scene table above to compare performance gains.

After the timed comparison, a WebGL2 Ultra trace caught a 34.7 ms interval at 1.93 s. The maintenance aircraft entered the shadow camera for the first time, triggering shader compilation on both backends. The existing hidden dock render now includes that aircraft and restores its starting transform before presenting the quay. A follow-up flight on the updated scene averaged 130.01 FPS on WebGL2 Ultra with full health, no shader compilation during flight and no measured intervals above 22 ms.

The visual comparison covered the opening, six scenic views, and six approach times from 0 to 14 s. Of 25 matched pairs with the HUD hidden across the four presets and both renderers, 21 were pixel-identical. Across the other four pairs, one pixel differed by more than eight levels in any 8-bit channel, with a maximum difference of nine. With the HUD enabled, 26 matched 1080p pairs showed small rasterization differences around the gauges and minimap. At most 119 pixels per frame (under 0.006%) differed by more than eight levels. An independent review found no visible loss of detail, readability or effects in the sampled WebGPU frames. Still images cannot rule out differences between checkpoints.

## Earlier builds

Windows desktop, NVIDIA GeForce RTX 4090, full headless Chromium 160 through Playwright, device pixel ratio 1. The WebGPU adapter reported NVIDIA Lovelace. The game and HUD ran throughout. These are browser animation-frame intervals. They include other work on the test machine and cannot isolate GPU time or measure physical display presentation. City and garden changes continued in the shared checkout during testing.

### Continuous flight

The real-time direct flight runs from the first animation callback after readiness to docking. It does not skip the early frames, fast-forward, or use the capture driver. The trip lasts about 36.42 simulated seconds. The route ended with full hull integrity in all four runs. Ready time includes navigation, startup and the initial render. All interval columns are milliseconds.

| Run | WebGPU preset | Ready | Frames | Mean fps | p95 | p99 | Over 33.3 ms | Worst | Flight time at worst |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Before preloading | 1080p High | 4.39 s | 4094 | 112.43 | 13.9 | 14 | 3 | 62.4 | 7.7 s |
| Before preloading | 1440p Ultra | 4.26 s | 3884 | 106.67 | 14 | 20.8 | 2 | 62.5 | 7.7 s |
| With preloading | 1080p High | 4.06 s | 4995 | 137.18 | 7.2 | 14 | 0 | 20.9 | 13.38 s |
| With preloading | 1440p Ultra | 4.24 s | 4016 | 110.29 | 14 | 14 | 0 | 21 | 3.47 s |

The first timing pass revealed a 1,403 ms interval at High and 986 ms at Ultra. A startup trace reproduced the delay on the second measured animation frame. The first render now completes under the loading screen. WebGPU waits for each of the two loading renders to finish. Both backends allow a presentation cycle for each view. The first requestAnimationFrame timestamp starts the real-time clock. No GPU wait occurs during flight. A second test found a recurring delay around flight time 7.7 s as closer island materials first entered view. A single hidden render of the approach now prepares nearby foliage and shadows before presenting the quay. The camera and light transforms reset to the actual starting pose and physics stays at time zero.

### Short comparisons

Each sample records 240 intervals after 30 warm-up frames during the assisted departure. The prototype was measured before the material, terrain, geometry, effects and lighting changes. The other short runs include the combined city and landscape. They preceded the change to startup timing.

| Renderer | High 1920 × 1080 | p95 | Ultra 2560 × 1440 | p95 |
|---|---:|---:|---:|---:|
| Prototype WebGPU | 143.99 fps | 7.0 ms | 110.76 fps | 13.9 ms |
| Revised WebGPU | 126.12 fps | 13.9 ms | 88.15 fps | 14.0 ms |
| Revised WebGL2 | 112.57 fps | 13.9 ms | 86.39 fps | 14.0 ms |

The prototype submitted up to 204 calls and 823,997 triangles. The revised WebGPU departure submitted up to 342 calls and 3,077,150 triangles, counting renderer passes. Much of the extra geometry is visible near Brasswick. High uses six indirect lighting steps per slice. Ultra uses eight.

### Scenic route

Each test seeks to a point on the longer flight, warms up for 30 frames and measures 120 consecutive intervals. The simulation advances 1/60 s per callback in these segments. Their results describe the render load of the sampled scenes. The smoke test visits the entire scenic route using accelerated simulation.

| View | Time | High fps | Ultra fps |
|---|---:|---:|---:|
| Early flight | 7 s | 133.94 | 83.88 |
| Low cloud | 22 s | 141.63 | 88.61 |
| Viaduct | 32 s | 142.81 | 137.14 |
| High cloud | 118 s | 141.63 | 127.04 |
| Falls | 295 s | 143.99 | 98.18 |
| Berth | 334 s | 128.00 | 144.01 |

## Quality settings

| Preset | Render scale | WebGPU base cloud steps | WebGL2 base cloud steps | WebGPU indirect light scale |
|---|---:|---:|---:|---:|
| Low | 0.58 | 32 | 18 | 0.25 |
| Medium | 0.78 | 56 | 26 | 0.36 |
| High | 1 | 92 | 39 | 0.50 |
| Ultra | 1 | 126 | 54 | 0.50 |

Display density is capped at 1.75 before scaling. The adaptive march can use up to three times the base count in dense banks. Both backends use an HDR environment and bloom. WebGL2 omits the screen-space indirect light and multisampling on the scene pass. The HUD uses its own canvas.

## Reproduce

Run one command at a time from the root. Use `.\dev.cmd` for PowerShell. Other GPUs, mobile hardware and sustained manual play remain unmeasured.

```sh
./dev run game benchmark -- --flight
./dev run game benchmark
./dev run game benchmark -- --route
./dev run game benchmark -- --webgl
./dev run game benchmark -- --webgl --flight
./dev run game benchmark -- --webgl --route
./dev run game benchmark -- --route --profile
```

The optional CPU sampler writes a DevTools profile for each resolution under `apps/game/out/profiles/`. Run it separately because sampling adds overhead. Use the uninstrumented runs for FPS comparisons.
