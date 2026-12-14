# Brasswick Docks

This section starts on final approach. It is also a short, reproducible way to inspect the end of the flight from [Old Quay](act1.departure.md). The player should read the landing deck beneath the gear, reduce speed and arrive between the lamps.

Use the [flight feedback shots](flight-feedback.md) to check a deck scrape, a gear strike, repair, loss, retry and departure after a successful stop.

## Layout and territory

`apps/game/src/features/sections/sections.json` places the courier at (165, −98, −690) facing north. Follow the negative Z axis, descending toward the illuminated ring. The target lives in `features/player/player.ts` as `DOCK`. Keep it aligned with the ring in `features/city/skyline.ts`. The waterfall lies east of the route. The western viaduct offers a separate passage in free flight.

The section owns its registry entry and the arrival conditions in `features/sections/director.ts`. Coordinate deck or collision changes with environment and flight owners.

## Beats

| Beat | Trigger | Player read |
|---|---|---|
| APPROACH | Start here or fly within 240 m of the berth | Line up on the lit deck and ease below 50 km/h. E engages assistance. |
| DOCKED | Reach the berth at low speed | The craft stops and the HUD confirms arrival. |
| EXPLORE | Take off after docking | Fly freely around the islands. Steering remains available. |

## Shots

Repeat A1 and A2 on a touch viewport in both orientations. Check that the speed, target distance and slowdown instruction remain legible above the approach. At the ring, the delivery prompt should offer takeoff without a keyboard.

Use the default chase camera, High preset, 16:9 crop and the same lighting as departure. Traffic and cloud phase restart on warp, so compare a direct warp to another direct warp.

| ID | Time | Command from the repository root |
|---|---|---|
| A1 | 0 s | `./dev run game capture --id act1.approach --at 0` |
| A2 | 2 s and 5 s | `./dev run game capture --id act1.approach --at 2,5 --autopilot` |
| A3 | Assisted route end | `./dev run game autopilot --id act1.approach` |
| A4 | 4–6 s, passing 100 m | `./dev run game capture --id act1.approach --at 4,5,6 --autopilot` |
| A5 | 0 s, below the berth | `./dev run game capture --id act1.approach --at 0 -- --view=brackets` |
| A6 | 8 s at the leading edge, 11 s over the planks, 14 s docked | `./dev run game capture --id act1.approach --at 8,11,14 --autopilot -- --size=1920x1080` |
| A7 | 0 s, grazing view across the landing ring | `./dev run game capture --id act1.approach --at 0 -- --view=decking --size=1920x1080` |
| A8 | 0, 1.5 and 3.5 s, fixed workshop | `./dev run game capture --id act1.approach --at 0,1.5,3.5 -- --view=workshop --size=1920x1080` |
| A9 | 0–6 s, balcony flyby | `./dev run game capture --id act1.approach --at 0,1.5,3,4.5,6 --autopilot -- --view=promenade --size=1920x1080` |
| A10 | 0 s, station entrance | `./dev run game capture --id act1.approach --at 0 -- --view=arcade --size=1920x1080` |
| A11 | 0 s, station roof and all elevations | `./dev run game capture --id act1.approach --at 0 -- --view=backside,service,roofs,eastwall,train,concourse --size=1920x1080` |
| A12 | 0–6 s, pass behind the station | `./dev run game capture --id act1.approach --at 0,1.5,3,4.5,6 --autopilot -- --view=roundhouse --size=1920x1080` |
| A13 | 0 s, industrial district and western crossing | `./dev run game capture --id act1.approach --at 0 -- --view=forge,gears,machined,mills,arch,westbank --size=1920x1080` |
| A14 | 0 s, residential islands | `./dev run game capture --id act1.approach --at 0 -- --view=outpost,courtyard --size=1920x1080` |
| A15 | 0 s, freight yard, passenger stairs and terrace returns | `./dev run game capture --id act1.approach --at 0 -- --view=yard,terrace,apron --size=1920x1080` |

Repeat A10 with `--view=gatehouse` for the tower cornice, `--view=city` for the clock and gear house and `--view=foundry` for the dormers, flues and roof lanterns. Use `--webgl` after the separator to check the fallback renderer.

For the western viaduct repeat A5 with `--view=abutments`, `--view=arch` and `--view=westarch`.
Use `--view=lowbridge` and `--view=causeway` to check the smaller crossing and its lower bank.

## Acceptance

- A. No black frame or broken deck. The direct approach clears the towers and lamps without impact.
- A. At A4 and A5 all six posts end on the timber sill. The outer braces return beneath the deck. Neither viaduct has exposed pier ends below the rock, and the western arch stays open for flight.
- R. At A1 the destination is ahead. By A2 the range has fallen and the deck occupies more of the view.
- C. At A3 the aircraft has stopped near the lit target. The ring and approach lamps remain distinct against the planks.
- C. At A6 the guide plates stop inside the timber edge. Rounded board edges catch light beside recessed seams. Paired boards form a chevron inside the ring beneath the aircraft shadow.
- C. At A7 knots and wear vary between boards. The bronze fasteners and dovetail plates sit against the timber, with a continuous backing visible through the joints.
- C. At A8 the figure crosses behind the stationary window bars and a workbench. A9 shows the sky reflection moving across the glass. The balcony rails return to the wall, and the supports meet the curved ledge.
- S. At A10 the adjoining workshops have different furnishings. Turned railings, banner seams and raised door scrollwork stay readable from the deck.
- C. At A11 and A12 curved standing seams follow each wing up to the cupolas. The enamel clock, arched window and loading doors stay seated as the camera passes the rear wall.
- C. At A13 roof glazing ends at the lantern collar. Both sides of the mill have workshops. The wheel has machined teeth and recessed spokes, and the crossing has a continuous vaulted underside.
- C. A14 shows the service entrances, framed vents, storey ledges and roof details on the smaller towers.
- C. A15 shows a continuous path over the grassy bank, with both stair rails connected to the landing and a paved platform below each rear door.
- S. The moving gear and waterfall establish the port's scale during approach.

Confirm `APPROACH`, `DOCKED` and `[route] END` in the automated route. In manual play, take off after docking and check the transition to `EXPLORE`. Run the full gate before accepting a change. These criteria describe the review to perform.
