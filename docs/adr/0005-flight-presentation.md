# 5. Separate the flight clock from the front end

Accepted on 2026-12-14.

## Context

Building a basin and warming its pipelines takes several browser frames. A pilot
needs to see progress, choose how to fly and decide when to resume after a crash.
Automated captures still need the exact opening shot.

## Decision

Show the title art directly from HTML. Report completed loading stages and yield
to the compositor between expensive tasks. The title and settings use the platform
adapter and the pause flag. Start the existing simulation only after a selection.
Development section starts and capture sessions enter the scene directly.

Keep damage, contact geometry, cooldowns and elapsed time since the fatal impact
on the player. Step reactions and emitters at 60 Hz. Share contact data with
camera, instruments and audio. Translucent billows use the existing particle
pass. The retry action restores the safe pose and clears transients under cover
of the result screen. No new renderer, server or save format is needed.

## Consequences

Menu transitions run on presentation time and respond while flight is paused.
The Web Audio title cue can start only on a user gesture. Verify real keyboard
and pointer input as well as deterministic captures and production startup.
