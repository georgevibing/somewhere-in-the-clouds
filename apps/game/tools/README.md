# tools

The game unit's own tooling; run it from `apps/game/` (or from the root as `./dev run game <command>`).
The repository's tooling (`./dev`, the gate, the asset licence registry, the commit helper) is in the
root `tools/`.

- `capture.mjs`: deterministic screenshots (`pnpm capture --warp=<id> --at=1,3 --out=out/shots`).
- `check-dist.mjs` runs during `pnpm build`. It checks the packed model, credits and licenses and rejects Git LFS pointers and development code in `dist/`.
- `startup.mjs` measures navigation through the first playable frame under the title. Run `./dev run game build`, then `./dev run game startup -- --runs=3`. Use `--mbps=10` for a 10 Mbps connection with 60 ms latency, `--webgl` for the fallback or `--dir=out/before` to measure an earlier build saved under `apps/game/`. Set `SOURCE_MAPS=1` when building for source-level profiling.
- `browser-args.mjs`: the Chromium flags (WebGPU) shared by the smoke tests and the capture tool.
- `benchmark.mjs` measures departure, a continuous assisted flight (`--flight`) or six scenic views (`--route`). Add `--retina` for a 1728 × 1117 viewport at 2× density with automatic graphics. It reports each drawing buffer size used during the run. Add `--webgl` for the fallback. Add `--profile` in a separate run to save CPU profiles under `out/profiles/` for Chromium DevTools.

## Flight feedback

Start the checkout with `./dev up -d` from the root and use its reported URL.
From `apps/game/`, run `node tools/feedback.mjs <checkout-url> out/review/flight`.
Append `--webgl` for WebGL2 and use a separate output directory. To capture a subset,
append one or more of `title boost traffic deck wall fatal dock controls`. These are browser
screenshots including the HUD and real menu layers. The title sequence uses wall
time. Flight input uses the development capture clock and the times in the
[flight feedback contract](../../../docs/sections/flight-feedback.md).
