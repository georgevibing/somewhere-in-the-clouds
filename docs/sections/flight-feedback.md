# Flight feedback

Use the standard desktop camera, settings and seed. Compare a 1280 × 720
WebGPU run with forced WebGL2 and check menus at narrower and wider ratios.
The first read at the quay is the pilot and destination. In a collision it
is the point of contact, followed by the choice to recover or retry.

## Timing at 60 Hz

Use [the feedback capture tool](../../apps/game/tools/README.md#flight-feedback).

| Sequence | Input and comparison times in seconds |
|---|---|
| title | Watch a loading milestone, title at 16:9, 4:3 and ultrawide, settings and launch |
| controls | Press W, hover and click the wrench at 1. Compare 1.06, 1.18 and 1.4. Press 2, pause and resume. Toggle H twice and compare the panel positions from 2.2 through 3 |
| boost | Hold W at departure. Hold Space from 1.8 to 3. Compare 1.96, 2.38 and 3.8 |
| traffic | Hold W, A and climb at departure. Release A at 0.35 and climb at 1.75. Listen from 5 to 8. Watch the vent from 8.42 to 8.65 and recovery by 10 |
| deck | Hold W on approach. Descend at 5.75. Compare 7.7, 7.91, 8.08, 8.18 and 8.65 for skid marks, wood chips and lift |
| wall | Hold W on approach. Compare 11.8, 12.15 and 12.75. Release W and repair at 13. Check 13.28, 13.63 and 15 |
| fatal | Hold W on approach and boost from 4. Compare 8.6, 8.8, 9.5 and 9.9. Choose Retry and check the crossfade and restored craft |
| dock | Press E on approach. Check 5, 11 and 13. Watch the badge deploy from 13.15 to 14.45. Press W at 15 and check prop wash over the planks from 16.75 through 17.4 |

For frame pacing, compare assisted departure at 0, 2, 7 and 22 seconds
and approach at 5, 11 and 14 seconds at 1440 × 900. Check the outline
of each wing against the clouds, the illuminated windows, the landing ring
and the rotating chart. In a separate live run at 1728 × 1117 and DPR 2,
open Settings, launch and pause. Once paused, the scene draw count should
stay at zero until a view change or photo export. Check that the first
resume frame continues from the paused pose.

## Camera motion

At cruise speed in open sky, tap D for three simulation ticks (50 ms).
Watch the right wingtip and horizon for the following two seconds. The
camera should turn right throughout and settle about three degrees from
its starting direction. Repeat with A across the ±π heading boundary.
Compare alternating six-tick presses and a sustained one-second turn at
30, 60, 120 and 144 Hz. Repeated renders while paused must hold the pose.

On approach hold W, add D and Space at 1.85 s and compare 2.1, 2.38,
2.4 and 2.7 s. Both trails should join the banked tips. Release all three,
cycle views with C at 2.85, 3.8 and 4.6 s and inspect each transition.
Check the initial departure view and a retry facing the opposite heading.

For clearance, place the courier at (209, −116, −950) facing north and
(215, −112, −915) facing south. At each pose the pilot should be visible
past the tower castings. Move east from (175, −116, −952) to (245, −116,
−952) at 15 m/s with a fixed north heading. Follow the view through both
corners, checking for a clear path to the courier and a gradual return.
The low-roof orbit test checks the switch between available sides of the
tail when the upward path is blocked.

Keep the pilot leaning into the controls. React to acceleration over the first
12 frames, let the scarf follow and ease out as pressure drops. On contact,
light the near side immediately, let the pilot duck over frames 1–6, overshoot
on recoil and settle by frame 38. Leave space for the dust and sparks to fall.
For a fatal hit let the propeller coast to rest and give the impact a second
to read before revealing the lost flight. Hold until the player acts.

## Listening checks

Use the normal flight clock and the default mix for sound. Start audio with a
click or key press. On the wall run, listen from 3 to 11 seconds with the
picture hidden. The low crank should continue after the louder exhaust settles.
The great wheel catches alternately on the left and right, growing closer as
the courier passes over the dock. Its sixteen teeth turn at 0.059 radians per
second with four catches per tooth. If the wheel speed changes in
`city/skyline.ts`, retime the catches in `platform/audio.ts` too.

On the traffic run listen for two notes from the liner before the strike.
Compare the abrupt deck crunch with the ringing of a gear strike. On recovery
check that the pressure leaks stop as the ratchet turns. Pause in flight,
resume and mute the master volume to check for leaks in the mix.

## Interface motion

At loading, the main menu, settings, flight at 1 s, pause, flight loss at 9.9 s and docking at 14.45 s, check the creator link at the bottom of the screen. The handle should stay readable below the flight hints and clear of every button. Enter on the link opens X in a new tab without starting a flight or saving a photo. Photo exports and clean development captures omit the footer.

The courier carries the same wing motif on the title and the delivery seal.
The seal pins in place, opens its wings and catches a glint on the last bell.
The compass, map, portrait, gauges and action keys arrive from their own
edges. Check that the pointer and keyboard give the same button response.
The key should depress in about 60 ms and come to rest within 350 ms.
An interrupted animation must never hold up a flight action. With Reduce
motion enabled, look for a stationary panel, lit button and audible response.

The short response on activation follows [Apple’s motion guidance](https://developer.apple.com/design/human-interface-guidelines/motion)
and [Material’s duration and easing guidance](https://m1.material.io/motion/duration-easing.html).
The world and interface share visual motifs, an approach discussed in
[Bungie’s Game UX Summit talk](https://www.youtube.com/watch?v=r7SLW_C2jmI).
The motion preference follows [Xbox’s guidance on motion settings](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/117).

## Acceptance criteria

| ID | Tier | Beat | Criterion | Frames |
|---|---|---|---|---|
| A1 | A | All | No broken frames, visible particle cards, clipped labels or missing artwork | All |
| MENU-R1 | R | Start | Loading reports progress and changes to a legible title with an obvious flight action | Loading, title |
| MENU-C1 | C | Start | Lettering and controls stay separate from the courier and share the warm brass palette | Title, settings |
| FLY-R1 | R | Flight | Boost visibly changes the wake without covering the flight path | Departure, boost, release |
| FLY-C1 | C | Flight | Wakes taper away, camera and instruments respond to changes in thrust | Boost and coast |
| HIT-R1 | R | Contact | The player can distinguish aircraft, ground and building impacts and read the damage | Contact and first half second |
| HIT-C1 | C | Contact | The burst starts near the collision, falls away and leaves a legible courier | Peak and recovery |
| FIX-R1 | R | Repair | A restored gauge and cooldown distinguish repair from a second hit | Before, during, after repair |
| FIX-C1 | C | Repair | Repair has a distinct color and a visible decay | Repair at 0.2 and 1 s |
| LOSS-R1 | R | Loss | A fatal contact leads to a clear choice to retry with a restored craft | Impact, loss, retry |
| LOSS-C1 | C | Loss | Impact has time to play before the illustrated result settles | Fatal contact through result |
| PORT-R1 | R | Dock | Arrival communicates a successful stop and how to leave | Approach at 11 and 14 s, takeoff |
| PORT-C1 | C | Dock | Approach lights remain legible through the arrival effect | Final approach and stop |
| MIX-R1 | R | Sound | Boost, impact, repair and arrival have distinct audible onsets over the engine | Flight mix |
| MIX-C1 | C | Sound | The recorded mix leaves headroom without clipping and falls away on pause | Recorded mix and peak |

## Review log

| Date | Commit | R | C | S | Overall | Notes |
|---|---|---|---|---|---|---|
| 2026-12-14 | working-p1 | 7/7 | 5/7 | 0/0 | 7 | A 0/1. Fix liner occlusion and title overlap. Recheck coast, flyby, recovery target and repair decay. |
| 2026-12-14 | working-p2 | 6/7 | 7/7 | 0/0 | 8 | Clear chase view, distinct reactions and sound. Match bar to percentage and add pilot flinch. |
| 2026-12-14 | working-p3 | 7/7 | 7/7 | 0/0 | 8 | Loader and pilot fixed. Reframe retry, seat the rivets, animate controls and celebrate the latch. |
| 2026-12-14 | working-p4 | 7/7 | 7/7 | 0/0 | 8 | HUD springs, seal, moving fasteners and retry read well. Distinguish near traffic, misfire and moored engine. |
| 2026-12-14 | working-p5 | 7/7 | 7/7 | 0/0 | 9 | 15/15. Liner warning, sputtering engine and berth idle read well. Vary valve taps and clarify weld glints. |
| 2026-12-14 | working-p6 | 7/7 | 7/7 | 0/0 | 9 | 15/15. Visible repair sweep on grass. Ease the motor at cruise and spatially locate the harbour mechanism. |
| 2026-12-14 | working-p7 | 7/7 | 7/7 | 0/0 | 9 | 15/15. Rivets clear. Quieter cruise, audible wheel. Separate catches from music, camera from denial and chips from lights. |
| 2026-12-14 | working-p8 | 7/7 | 7/7 | 0/0 | 9 | 15/15. UI and VFX 9, sound 8. Distinct denials and audible machinery. Keep the quieter crank for harbour clarity. Horn tones can blend. |
