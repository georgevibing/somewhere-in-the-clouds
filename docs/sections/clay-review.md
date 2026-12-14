# Somewhere in the Clouds material and lighting review

## Acceptance criteria

| ID | Tier | Beat | Criterion (observable) | Frames |
|---|---|---|---|---|
| A1 | A | all | No exposed gaps, clipping between unrelated objects, broken surfaces, quad edges or obvious primitive stand-ins. Deliberate close crops and the lower fin leaving the opening frame match the framing brief. | All |
| B1-R1 | R | DEPARTURE | The courier, the cog on the liner and the destination tower can be picked out in that order. The objective stays legible. | departure 0 |
| B1-C1 | C | DEPARTURE | The red airframe and canvas show uneven handwork and the metal bands have separate highlights and contact shadows. | departure 0 |
| B1-C2 | C | DEPARTURE | The pilot reads as a sculpted character with distinct skin, cap, hair, scarf and clothes. Both the HUD and close-up suggest the same pilot. | pilot and departure 0 |
| B1-S1 | S | DEPARTURE | There is a warm light transition through the exhaust into a visibly shaded turbulent plume. | departure 0, 1.8 |
| B1-S2 | S | DEPARTURE | At least two overlapping cloud lobes beside the sun show warm edges and cool undersides. | departure 0 |
| B2-R1 | R | CROSSING | The city remains a clear destination once the chase camera has pulled back. Vapour leaves the plane outline and steering cues readable. | departure 1.8, 12 |
| B2-C1 | C | CROSSING | The liner has worked seams and architectural detailing at close range. At chase distance its envelope, machinery and lit windows separate. | airship, departure 1.8 |
| B2-S1 | S | CROSSING | Clouds have both sunlit edges and cool pockets with small-scale breakup. No abrupt hard outline around cloud volumes. | departure 1.8, 12 |
| B2-S2 | S | CROSSING | The pilot cap or scarf is visible above the fuselage in chase. | departure 1.8, 12 |
| B3-R1 | R | ARRIVAL | The approach leads into a recognizable berth and the final objective text makes the next move clear. | departure 24, 36.5 |
| B3-C1 | C | ARRIVAL | Timber, patinated metal and warm glazing remain distinct near the berth. The city has a varied rooftop silhouette. | departure 24, 36.5 |
| B3-S1 | S | ARRIVAL | The cascade visibly bends over the edge with foam, broken strands and spray dissolving into cloud. | falls |
| B3-S2 | S | ARRIVAL | The docked plane casts a visible pool of shadow on the platform. | departure 36.5 |
| B4-R1 | R | TERRAIN | The near and far cliffs read as eroded landforms with varied ridges and ledges. No row of repeated capsule shapes along the skyline. | cliff, falls, basalt |
| B4-C1 | C | TERRAIN | A continuous uneven moss blanket hangs over the rim with visible fine relief, plants, and patches of bare stone. | rim, outcrop |
| B4-S1 | S | TERRAIN | Coloured flowers or leaves and dangling growth are visibly rooted and distinct from the moss at close range. | rim, cliff, outcrop |
| B4-S2 | S | TERRAIN | Outer streams taper into distinct droplets close to the lip. | rim, outcrop |

## Review log

| Date | Commit | R | C | S | Overall | Top items / decisions |
|---|---|---|---|---|---|---|
| 2026-12-14 | clay-pass-1 | 3/3 | 4/4 | 3/3 | 8 | A1 failed on the interrupted stream at 24 s. Accepted B1-S2 for the sunset lobes and B2-S2 for pilot visibility in chase. |
| 2026-12-14 | clay-pass2 | 3/3 | 4/4 | 4/5 | 8 | A1 fixed with a continuous feeder. Pilot visible again. Accepted B3-S2 for the landing shadow. Added a dedicated terrain inspection for the marked ledges. |
| 2026-12-14 | clay-final | 4/4 | 5/5 | 6/7 | 8 | A1 regression at the abutments. The new cliff, moss, foliage and shadow passed. Accepted B4-S2 for tapered spray. |
| 2026-12-14 | clay-locked | 4/4 | 5/5 | 7/8 | 8 | Sill and waterfall breakup verified. Keep dense mist and reduce visible grain. A second distinct cloud near the sunset remains an optional refinement. |
| 2026-12-14 | clay-portfolio | 4/4 | 5/5 | 7/8 | 8 | Terrain and support fixes verified with the combined city. Sunset clouds still blend in the halo. At 12 s prioritize the legibility of navigation over distant individual braces. |
