# The Brasswick Run

Fly from the old quay to Brasswick Docks. The first shot holds until the pilot takes control. Steering brings the camera around to chase view. A safe approach earns free flight.

## Shots

| Shot | Beat | Framing | Action | Command |
|---|---|---|---|---|
| S1 | DEPARTURE | 16:9, 48° vertical FOV, eye at world origin, horizon 42%, amber backlight from left | Read the pilot and port, follow the compass east of north | `./dev run game capture --id act1.departure --at 0` |
| S2 | APPROACH | Chase, city center ahead | Ease down to the dock | `./dev run game capture --id act1.approach --autopilot --at 2,5` |
| S3 | EXPLORE | Spring bank, looking inland | Check the orchard, flowers and cart | `./dev run game capture --id act1.departure --at 0 -- --view=grove --size=1920x1080` |
| S4 | EXPLORE | East island above the cloud | Check the outer groves and open pasture | `./dev run game capture --id act1.departure --at 0 -- --view=uplands --size=1920x1080` |
| S5 | EXPLORE | West of the dock | Follow the passing flock | `./dev run game capture --id act1.departure --at 0,0.3,0.65 -- --view=gulls --size=1920x1080` |
| S6 | DEPARTURE | Old Quay station, facing the door | Inspect the vault, fanlight and turned columns | `./dev run game capture --id act1.departure --at 0 -- --view=quay --size=1920x1080` |
| S7 | APPROACH | Chase, 1672 × 941 | Frame the berth between the waterfall and the viaduct for the [README gallery](../VISUAL_QA.md#readme-gallery) | `./dev run game capture --id act1.departure --at 24 --autopilot -- --clean --size=1672x941` |

S3–S6 use development inspection cameras in the same basin. Repeat S3 with `--view=orchard` for the landing garden, `--view=meadow` for the southern rim, `--view=harvest` for the cart and `--view=apiary` for the hives. Append `--webgl` after the separator to check the fallback.

## Layout and territory

Local axes are east, up and south. Quay, island chain and destination belong to features/city. The flight starts around (-3,-2,-10) looking past the near dock toward the great gear (165,-74,-1070). Features/player and features/sections own the approach and completion state. Runtime mesh generators are source.

The [material and landscape checklist](clay-review.md) adds close inspections of the summit, waterfall, island rim, and airborne and docked views.

## Acceptance

- A1. No missing assets or black frames in S1 or S2.
- R1. Separately readable ship, airliner overhead, industrial island and right quay in S1. Compass and range change in flight.
- C1. Warm ship lights against cool shadow. No flat backdrop substituting for visitable landmarks.
- S1. Boiler steam, motion on the deck and articulated aircraft controls reward inspection.
- In S6 the sunburst spans the arched entrance and the brass trim follows the copper roof. The lower windows show warm rooms behind their frames.
- In S2, the trees frame both sides of the berth without covering the lamps. S3 and S4 show forked trunks under irregular crowns, rock clusters, low grasses and wildflowers. The fruit cart and fence stand clear of the stream. In S5 the gulls move past the arch on separate paths.
