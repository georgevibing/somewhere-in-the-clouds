# Frame pacing · 14 December 2026

Windows desktop, NVIDIA GeForce RTX 4090, full headless Chromium 160 through Playwright, device pixel ratio 1. The WebGPU adapter reported NVIDIA Lovelace. The game and HUD ran throughout. These are browser animation-frame intervals. They include other work on the test machine and cannot isolate GPU time or measure physical display presentation. City and garden changes continued in the shared checkout during testing.

## Continuous flight

The real-time direct flight runs from the first animation callback after readiness to docking. It does not skip the early frames, fast-forward, or use the capture driver. The trip lasts about 36.42 simulated seconds. The route ended with full hull integrity in all four runs. Ready time includes navigation, startup and the initial render. All interval columns are milliseconds.

| Run | WebGPU preset | Ready | Frames | Mean fps | p95 | p99 | Over 33.3 ms | Worst | Flight time at worst |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Before preloading | 1080p High | 4.39 s | 4094 | 112.43 | 13.9 | 14 | 3 | 62.4 | 7.7 s |
| Before preloading | 1440p Ultra | 4.26 s | 3884 | 106.67 | 14 | 20.8 | 2 | 62.5 | 7.7 s |
| With preloading | 1080p High | 4.06 s | 4995 | 137.18 | 7.2 | 14 | 0 | 20.9 | 13.38 s |
| With preloading | 1440p Ultra | 4.24 s | 4016 | 110.29 | 14 | 14 | 0 | 21 | 3.47 s |

The first timing pass revealed a 1,403 ms interval at High and 986 ms at Ultra. A startup trace reproduced the delay on the second measured animation frame. The first render now completes under the loading screen. WebGPU waits for each of the two loading renders to finish. Both backends allow a presentation cycle for each view. The first requestAnimationFrame timestamp starts the real-time clock. No GPU wait occurs during flight. A second test found a recurring delay around flight time 7.7 s as closer island materials first entered view. A single hidden render of the approach now prepares nearby foliage and shadows before presenting the quay. The camera and light transforms reset to the actual starting pose and physics stays at time zero.

## Short comparisons

Each sample records 240 intervals after 30 warm-up frames during the assisted departure. The prototype was measured before the material, terrain, geometry, effects and lighting changes. The other short runs include the combined city and landscape. They preceded the change to startup timing.

| Renderer | High 1920 × 1080 | p95 | Ultra 2560 × 1440 | p95 |
|---|---:|---:|---:|---:|
| Prototype WebGPU | 143.99 fps | 7.0 ms | 110.76 fps | 13.9 ms |
| Revised WebGPU | 126.12 fps | 13.9 ms | 88.15 fps | 14.0 ms |
| Revised WebGL2 | 112.57 fps | 13.9 ms | 86.39 fps | 14.0 ms |

The prototype submitted up to 204 calls and 823,997 triangles. The revised WebGPU departure submitted up to 342 calls and 3,077,150 triangles, counting renderer passes. Much of the extra geometry is visible near Brasswick. High uses six indirect lighting steps per slice. Ultra uses eight.

## Scenic route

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
```
