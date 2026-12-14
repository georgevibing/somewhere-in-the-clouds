# Section contract: <id> - <title>

Copy this file to `docs/sections/<id>.md` before writing the section's code. It is the plan every
later step and every review checks against. Keep it current: a contract that disagrees with the
game is worse than none.

## Essence

<3-5 sentences: what the player does here, what they must feel, how it connects to the sections
before and after. From GAME_PLOT.md; take the essence, not the letter.>

## Layout

All positions in one layout file (<path>), read by the builders, the controller, the autopilot
and the capture flags. Never a magic number in two places.

| Place / spot | Position (x range or point) | Notes |
|---|---|---|
| <start> | | where a warp to this section starts |

## Beats

The section controller's beats, in order. No cutscenes unless GAME_PLOT.md says otherwise: every
story moment plays while the player plays, staged where the game camera sees it.

| Beat | Trigger | What happens (world, characters, sound) | Player control |
|---|---|---|---|
| <NAME> | | | full / slowed / taken (why) |

## Shots

Choose a representative gameplay moment first. Record the reference or provisional target,
what to keep and exclude, camera and crop, resolution, lighting and seed. Record times from
the route and replace the example values below. Use the same settings for each comparison.

| Shot | Beat | Framing | What the player must notice and do | Capture command from root |
|---|---|---|---|---|
| <S1> | | | | `./dev run game capture --id <id> --at 0.5,1.25,1.6,1.8,2.1,2.4 --autopilot` |

## Assets

| Asset | Made how (generator / tool / source) | Registered in licenses/ |
|---|---|---|

## Territory

Files this section owns (agents working on it may edit these; anything else is someone else's):

- <paths>

## Acceptance criteria

Write observable criteria with frame references before review. Include **A** artifacts
and **R** readability at every stage. Fit **C** craft to the request (camera and scale
for a blockout, lighting or acting for a finished beat). Add **S** showcase details
where useful. Replace the examples.

| ID | Tier | Beat | Criterion (observable) | Frames |
|---|---|---|---|---|
| A1 | A | all | No unintended clipping, floating props, missing materials or cropped subjects | every frame |
| B1-R1 | R | ARRIVE | The player separates visibly from the ground on ascent and returns to contact on landing | S1 @ 1.25, 1.6, 1.8, 2.4 |
| B1-C1 | C | ARRIVE | The jump arc reads against the background without the silhouette merging into a vertical edge | S1 @ 1.6, 1.8, 2.1 |

## Exit conditions

For a blockout check traversal and the scoped A, R and C criteria. For a finished section require a passing gate, all
A, R and C criteria passing in a fresh review, at least 70% of S when present, an overall
score >= 8/10, characters >= 7 when applicable, no beat below 6 and no unresolved artifact.
Stop and report instead on: the lead says stop; two passes in a row with no new PASS and the
remaining FAILs need a design decision; the same fix failed three times; blocked on another
owner's files. (Override these here if the lead set a different bar.)

## Review log

| Date | Commit | R | C | S | Overall | Top items / decisions (accepted and rejected criteria) |
|---|---|---|---|---|---|---|
