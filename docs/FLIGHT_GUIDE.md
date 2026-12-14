# Flight and development guide

[Play on GitHub Pages](https://georgevibing.github.io/somewhere-in-the-clouds/) on a phone or computer. For local development, follow the setup below.

## On a phone

Tap **Start Flight**. Drag anywhere over the world or use the left stick to turn, climb or dive. Hold **Faster** or **Slow** to set your throttle. Release to keep that setting. Hold **Boost** for a burst of speed.

Tap **Scenic Flight** on the title screen for the guided circuit. **Auto** flies straight to the docks during manual flight. Steer or change speed to take over. **View** cycles cameras. **Pause** opens settings and photo mode. Turn your phone sideways for a wider view.

If a social app stops the game from loading, open the link directly in Safari or Chrome. iPhone and iPad start in WebGL2. On other devices you can [try WebGL2 directly](https://georgevibing.github.io/somewhere-in-the-clouds/?webgl=1).

## Start a flight

Install Git with Git LFS, Python 3.8+, Node.js 22.12+ and pnpm 12.29.0. Run `git lfs install` before cloning. If you already cloned without LFS, install it and run `git lfs pull` from the repository root.

On Windows, use Git for Windows and run these commands in PowerShell from the repository root. On macOS and Linux, use `./dev` in place of `.\dev.cmd`. Setup installs the pinned dependencies and Playwright's browser. Skip setup on subsequent launches.

```powershell
.\dev.cmd doctor
.\dev.cmd setup
.\dev.cmd up --open
```

Use Ctrl+C to stop the foreground service. For a background server use `.\dev.cmd up -d`, `.\dev.cmd status` and `.\dev.cmd down`. The launcher selects ports for this checkout.

Use a browser with hardware acceleration. WebGPU runs on localhost or HTTPS. The pause menu identifies the active renderer. No account or generation key is needed. The first gesture enables audio.

**Graphics** defaults to **Auto**. It targets 60 fps by adjusting scene resolution, clouds and lighting during flight. Instruments and menus stay sharp independently. Press **Esc** to select a fixed preset. Low uses the fewest pixels, while Ultra can be demanding on a Retina display.

## Flight controls

| Control | Action |
|---|---|
| T at Old Quay | Start the scenic circuit, about 5 min 33 s |
| E or 2 | Toggle direct assistance. During a tour, press once to disengage and again to go directly to the docks. |
| W / S | Launch, raise throttle or ease off |
| A / D or left / right | Bank and turn |
| Up / down | Climb or dive |
| Drag on the scene | Steer in two axes. Release to level out. |
| Space | Spend steam for a short boost |
| 1 | Repair when damaged, with a 12 s cooldown |
| 3 or C | Switch among chase, orbit and close chase |
| Esc | Pause, change graphics, audio, HUD, sensitivity, camera and motion options |
| F / H | Toggle fullscreen or instruments |
| P | Freeze in photo mode. Click or press Enter to save a PNG. Press P or Esc to return. |
| F9 in development | Jump between Old Quay and the dock approach |

Follow the top compass and gold marker. The chart rotates with the aircraft. Slow below 50 km/h and cross the glowing ring about 5 m above the platform. Press W after docking to turn on the mooring and launch into free flight. Manual steering or throttle takes over from assistance. The direct guidance aims straight toward the dock, so line up with a clear approach when re-engaging it from elsewhere.

## Development

```powershell
.\dev.cmd gate
.\dev.cmd run game build
.\dev.cmd run game benchmark
.\dev.cmd run game benchmark -- --flight
.\dev.cmd run game benchmark -- --retina --flight
.\dev.cmd run game benchmark -- --route
.\dev.cmd run game benchmark -- --webgl
.\dev.cmd run game autopilot --id act1.departure
.\dev.cmd run game capture --id act1.departure --at 0 -- --size=1672x941
.\dev.cmd run game capture --id act1.departure --at 7,22,32,118,295,334 --autopilot -- --tour
```

Serve the full contents of `apps/game/dist/` over HTTPS, including `LICENSE.txt`, `credits.json` and `licenses/`. Relative URLs support a subdirectory. The build includes [the project and third-party notices](ASSET_PIPELINE.md#licensing) and strips development tools.

To publish a new version, push the reviewed changes to `main` and run `gh workflow run pages.yml --ref main`. The [Pages workflow](../.github/workflows/pages.yml) downloads Git LFS assets and publishes only the production build. It runs on demand, independently of CI.

Run `./dev gate` locally to check lint, unit tests, the production build, browser smoke tests and asset registration. The [CI job](../.github/workflows/ci.yml) runs only in public repositories with the workflow enabled.

On Linux the browser tests default to SwiftShader. Set `GPU=1` for a Linux machine with graphics hardware or `GPU=0` to reproduce the software run on another platform. Software tests use one worker and a smaller viewport. The manual flight test advances 15 simulation ticks per rendered frame. The game still simulates at 60 Hz.

- [Agent guide](../AGENTS.md) and [client guide](../apps/game/AGENTS.md)
- [Design](design/GAME_PLOT.md) and [art direction](design/GAME_ART_DIRECTION.md)
- [Architecture](architecture.md), [stack and pins](adr/0002-engine-and-stack.md) and [rendering decisions](RENDERING_RESEARCH.md)
- [Asset workflow](ASSET_PIPELINE.md), [registry](../licenses/asset_licenses.json), [credits](../licenses/ATTRIBUTION.md) and [generation costs](../licenses/GENERATION_COSTS.json)
- [Performance](PERFORMANCE.md), [visual review](VISUAL_QA.md) and [remaining work](NEXT_STEPS.md)

This playable bootstrap uses modeled geometry and procedural materials. The small art kit, approximate collision shapes and finite travel region leave room for further production work.
