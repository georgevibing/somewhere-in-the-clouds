# Brasswick spring and waterfall

The pilot should read the lit berth first, then see a river gather speed and spill into the cloud to its right. Keep the chase camera, flight corridor, lighting and island positions fixed.

## Shots

Use the High preset at 1672 × 941. Run from the repository root.

| Beat | Command |
|---|---|
| B1 Flight | `./dev run game capture --id act1.departure --at 0,24,36.5 --autopilot -- --size=1672x941 --clean` |
| B1 Flight | `./dev run game capture --id act1.approach --at 0,2,5 --autopilot -- --size=1672x941 --clean` |
| B2 Channel and B3 Drop | `./dev run game capture --id act1.departure --at 0 -- --view=cascade,spring,brink,plunge,falls,rim,grove --size=1672x941` |
| Moving crest and plume | `./dev run game capture --id act1.departure --at 0,0.1,0.2,0.5,1,1.5,2,2.5,2.9 -- --view=cascade,falls --size=1280x720` |
| Scenic dive and recovery | `./dev run game capture --id act1.departure --at 291,293,294,295,296,297,299,342 --autopilot -- --tour --clean --size=1920x1080` |

Repeat the inspection with `--webgl` after the separator. Check the moving crest from the cascade view across the first three seconds.

## What to look for

The water follows a shaped channel with an underside. The spring, shore and wet rock placements share the same waterline. The foam should bend around each stone as the current speeds up. Look for an unbroken roll over the uneven cliff, short arcs of spray and a gradual transition into drifting mist. In the scenic dive, check the lower right at 295 seconds for dark streaks against the cloud.

The current uses layered distortion informed by [Valve’s flow presentation](https://cdn.cloudflare.steamstatic.com/apps/valve/2010/siggraph2010_vlachos_waterflow.pdf). The rounded cross section and bow waves draw on [Moritz Grauer’s stylized water breakdown](https://vexury.dev/posts/013_URPWaterV2/). Separate layers for falling water, spray and mist follow the approach described in the [waterfall breakdown by Kalomnia](https://realtimevfx.com/t/23420). The river, stones and wave texture are generated locally. Window highlights approximate the two lit bays facing the spring.

## Verification

The final working copy reached the berth on both the direct route and the scenic tour. The normal renderer reported `backend=webgpu` and the forced fallback reported `backend=webgl2`. Both showed a clear landing path and no exposed bottom edge. At inspection distance a few narrow side streams and fine spray grain remain visible. The fallback shows more cloud dithering.

Local evidence is under `out/review/falls/pass11/`. The `compare_*.png` pairs use matching cameras and times from `before/`. Parallel work changed some buildings, traffic and aircraft detail between captures. The six-second `waterfall.mp4` has 90 simulation samples per view at 30 frames per second, first the crest and then the full drop. This records changes over simulation time and does not measure live frame rate.

## Acceptance criteria

| ID | Tier | Beat | Criterion (observable) | Frames |
|---|---|---|---|---|
| A1 | A | all | No floating water, exposed mesh ends, visible seams, card edges, or straight cuts across the flow. | All water views |
| B1-R1 | R | Flight | The falls read as a bright drop beside the port while the illuminated landing path stays clear. | Departure 0, 24 and approach 0, 2 |
| B1-C1 | C | Flight | Cool water picks up light from the scene and has distinct dark and light groups at chase distance. | Departure 24 and approach 0 |
| B2-R1 | R | Channel | A continuous watercourse can be traced from the spring between banks over the rock. | Spring and cascade 0 |
| B2-C1 | C | Channel | Broken shorelines show wet transitional material and localized foam or ripples at obstacles. | Spring and rim 0 |
| B2-C2 | C | Channel | The spill rolls over an uneven crest with visible thickness in profile. | Cascade and brink 0 |
| B3-R1 | R | Drop | The lower fall disperses into the atmosphere without an identifiable bottom edge. | Plunge 0 |
| B3-C1 | C | Drop | Overlapping tongues of different widths and lengths break up both silhouettes. | Falls, cascade and brink 0 |
| B3-C2 | C | Drop | Spray separates into fine drops near the crest and soft drifting mist further down. | Brink, falls and plunge 0 |
| B1-S1 | S | Flight | A wake behind a bank rock stays distinct from the main flow in chase. | Approach 2 |
| B2-S1 | S | Channel | White water wells up between the rear boulders. | Spring 0 |
| B2-S2 | S | Channel | Pale streaks in the current lead into the rolling crest without blunt white tips. | Spring and cascade 0 |
| B3-S1 | S | Drop | The lower spray has irregular texture without a conspicuous repeated screen pattern. | Falls and rim 0 |

## Review log

| Date | Commit | R | C | S | Overall | Top items / decisions |
|---|---|---|---|---|---|---|
| 2026-12-14 | working-before | 1/3 | 0/5 | 0/0 | 5 | The source and lip float above grass. The fall ends in squared strips. Include playback and fallback in final review. |
| 2026-12-14 | working-pass1 | 2/3 | 5/5 | 0/0 | 7 | Shoreline, crest and flight read improved. Soften the exposed tips and vary the waves. Take the proposed spring upwelling and approach wakes into the next pass. |
| 2026-12-14 | working-pass2 | 2/3 | 5/5 | 0/0 | 7 | Warm reflections help. Fading strips still obscure cloud. A depth-free tail in experiment 3 cleared the lower cloud but introduced a seam at the transition. Discard that variant. |
| 2026-12-14 | working-pass4 | 3/3 | 5/5 | 0/0 | 8 | Cloud and lip clear, spring upwelling visible. Accept showcase checks for wakes, crest transition and screen grain. Experiment 5 reduced grain at the crest but darkened the tail. |
| 2026-12-14 | working-pass7 | 3/3 | 5/5 | 3/4 | 8 | Moving spray and softer crest tips confirmed. Mist now shares the steam layer. Replace visible screen pattern at the bottom with breakup that moves with the water. |
| 2026-12-14 | working-pass9 | 3/3 | 5/5 | 4/4 | 9 | Both renderers show irregular spray breakup and anchored wakes. The scenic dive at 295 s reveals thin dark tips at the edge of frame. Test softer edges and stagger the breakup further. |
| 2026-12-14 | working-pass11 | 3/3 | 5/5 | 4/4 | 9 | Outer strands now leave cloud depth intact during the dive. Dense folds carry farther. The reviewer found no exposed ends or cuts. Fine strands and granular spray remain visible in close views. |
