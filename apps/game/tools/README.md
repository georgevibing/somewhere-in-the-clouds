# tools

The game unit's own tooling; run it from `apps/game/` (or from the root as `./dev run game <command>`).
The repository's tooling (`./dev`, the gate, the asset licence registry, the commit helper) is in the
root `tools/`.

- `capture.mjs`: deterministic screenshots (`pnpm capture --warp=<id> --at=1,3 --out=out/shots`).
- `check-dist.mjs`: run by `pnpm build`; fails if the dev harness leaked into `dist/`.
- `browser-args.mjs`: the Chromium flags (WebGPU) shared by the smoke tests and the capture tool.
