# Build and review a playable section

Read `AGENTS.md`, `apps/game/AGENTS.md`, plot and art direction in `docs/design/`, then the
contract `docs/sections/<id>.md`. For a new section copy `TEMPLATE.md`, choose a registry id,
and record the territory, beats, shots and observable criteria for the requested stage.
For a focused edit, preserve existing criteria and capture the starting state first.

## Prove one beat from the player's camera

1. Choose a moment when the player has to read and act. Identify the first read, the next
   action and one detail unique to the game. With a reference, separate what to match
   (for example the negative space around a tiny courier) from what to omit or reinterpret.
   With no reference, derive a provisional target from the brief and label assumptions.
2. Lock framing and the visual budget before populating a whole level. For side views
   record the character's height in pixels, clear space ahead and the value behind the
   silhouette. For 3D record camera height, field of view, horizon, key light and depth
   landmarks. Preserve a clear route when the player turns or effects peak.
3. Register the section, its start state and expected beat. Block in the layout, real input,
   camera and an autopilot that reaches `[route] END`. Compare the blockout at play size
   with the target. Fix scale, occlusion and light direction before detail. A reusable,
   readable blockout can complete a blockout request.
4. For a finished beat, develop one representative asset, its lighting and motion in context.
   Reuse matching project art. Choose authored work for precise silhouettes and animation,
   procedural rules for repeated families and variation, or permitted generation for a
   fitting concept or candidate. Check the result in the game before expanding the set.
   Register provenance with `./dev assets add` and keep references out of player builds.

## Inspect, revise, compare

From the repository root, replace the example id and seconds with those of the beat.

```
./dev run game autopilot --id act1.meadow
./dev run game capture --id act1.meadow --at 0.5,1.25,1.6,1.8,2.1,2.4 --autopilot
```

Choose times before, during and after the action, all before the autopilot exits.
Omit `--autopilot` for a stationary player. Save the first set from `apps/game/out/shots/`
under `out/review/<id>/before/` before recapturing. Open the PNGs at gameplay size and
as thumbnails. Check the key read, contact with the ground, movement and the destination.
Check the real display and HUD separately if the capture renders only the camera.

Use `critic-review-loop` if installed. Otherwise give a fresh reviewer the raw frames,
reference, exclusions and contract without a suggested score. If no reviewer is available,
label a self-review and leave independent sign-off open. Fix the most consequential
visible failure, recapture with the same settings, and check the neighbouring frames for
regressions. A review claim needs a frame and an observable reason.

Run `./dev gate` and apply the contract's exit and stop conditions for the requested stage.
Record the comparison, what remains, and the precise command to reproduce the shot.
