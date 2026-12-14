# The Brasswick Run

Fly from the old quay to Brasswick Docks. The title holds at time zero. Starting a flight eases the camera into chase view. A safe approach earns free flight. Check the [flight feedback shots](flight-feedback.md) for loading, takeoff, boost and the crossing liner.

## Shots

For touch review, also capture S1 and S2 at 390 × 664 and 844 × 318 CSS pixels with an iPhone user agent and touch enabled. At 0, 2 and 5 seconds check both wingtips, the bearing marker and separation between the instruments and the controls. Rotate during pause, resume, steer with one thumb and adjust thrust with the other.

| Shot | Beat | Framing | Action | Command |
|---|---|---|---|---|
| S1 | DEPARTURE | 16:9, 48° vertical FOV, eye at world origin, horizon 42%, amber backlight from left | Read the pilot and port, follow the compass east of north | `./dev run game capture --id act1.departure --at 0` |
| S2 | APPROACH | Chase, city center ahead | Ease down to the dock | `./dev run game capture --id act1.approach --autopilot --at 2,5` |
| S3 | EXPLORE | Spring bank, looking inland | Check the orchard, flowers and cart | `./dev run game capture --id act1.departure --at 0 -- --view=grove --size=1920x1080` |
| S4 | EXPLORE | East island above the cloud | Check the outer groves and open pasture | `./dev run game capture --id act1.departure --at 0 -- --view=uplands --size=1920x1080` |
| S5 | EXPLORE | West of the dock | Follow the passing flock | `./dev run game capture --id act1.departure --at 0,0.3,0.65 -- --view=gulls --size=1920x1080` |
| S6 | DEPARTURE | Old Quay station, facing the door | Inspect the vault, fanlight and turned columns | `./dev run game capture --id act1.departure --at 0 -- --view=quay --size=1920x1080` |
| S7 | APPROACH | Chase, 1672 × 941 | Frame the berth between the waterfall and the viaduct for the [README gallery](../VISUAL_QA.md#readme-gallery) | `./dev run game capture --id act1.departure --at 24 --autopilot -- --clean --size=1672x941` |
| S8 | DEPARTURE | Courier, above and below | Check wing binding, cockpit, propeller and undercarriage | `./dev run game capture --id act1.departure --at 0 -- --view=aircraft,belly,overhead,pilot --size=1920x1080` |
| S9 | DEPARTURE | Passenger and freight airships | Check the salon glazing, braces, engines and freight handling | `./dev run game capture --id act1.departure --at 0 -- --view=airship,keel,stern,packet --size=1920x1080` |
| S10 | DEPARTURE | Small traffic and quay | Inspect the lift, rotor, biplane and rear freight gate | `./dev run game capture --id act1.departure --at 0 -- --view=lift,gyro,scout,quayback --size=1920x1080` |

S3–S6 use development inspection cameras in the same basin. Repeat S3 with `--view=orchard` for the landing garden, `--view=meadow` for the southern rim, `--view=harvest` for the cart and `--view=apiary` for the hives. Append `--webgl` after the separator to check the fallback.

## Layout and territory

Local axes are east, up and south. Quay, island chain and destination belong to features/city. The flight starts around (-3,-2,-10) looking past the near dock toward the great gear (165,-74,-1070). Features/player and features/sections own the approach and completion state. Runtime mesh generators are source.

The [material and landscape checklist](clay-review.md) adds close inspections of the summit, waterfall, island rim, and airborne and docked views.

Use the [spring and waterfall checklist](water-review.md) to compare the stream in S7 with its source, rocky banks, rolling crest and dispersal below the island.

## Acceptance

- A1. No missing assets or black frames in S1 or S2.
- R1. Separately readable ship, airliner overhead, industrial island and right quay in S1. Compass and range change in flight.
- C1. Warm ship lights against cool shadow. No flat backdrop substituting for visitable landmarks.
- S1. Boiler steam, motion on the deck and articulated aircraft controls reward inspection.
- In S6 the sunburst spans the arched entrance and the brass trim follows the copper roof. The lower windows show warm rooms behind their frames.
- S8 shows hardware holding the fabric, cockpit rim and control surfaces. In S9 the salon, cargo cabin and engine mountings read clearly in silhouette. In S10 check sling attachment, skid joints, wheel hubs, wing bindings and the quay hoist.
- In S2, the trees frame both sides of the berth without covering the lamps. S3 and S4 show forked trunks under irregular crowns, rock clusters, low grasses and wildflowers. The fruit cart and fence stand clear of the stream. In S5 the gulls move past the arch on separate paths.
