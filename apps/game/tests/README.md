# tests

`unit/`: Vitest tests of engine-agnostic logic (registry, input mapping, loop, events, storage),
run in Node with no browser. `smoke/`: Playwright tests in Chromium: the warp tour (every
registered section boots and meets its `expect`, the F9 menu forward and back), the autopilot, and
the production bundle booting without the dev harness. Test fixtures go next to their tests;
screenshots and reports go to ignored folders (`test-results/`, `out/`), never into the repository.
