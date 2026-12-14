# Somewhere in the Clouds art direction

## 1. Visual pillars **(skills read this)**

- Model the city, traffic and courier as objects the pilot can fly around.
- Show how each assembly works. Give canvas seams a frame, gears a hub, pipes a destination and lamps a mounting.
- Keep the pilot, illuminated windows and landing deck readable through cool atmospheric layers.
- Give the port a different rhythm at each depth. The scarf flicks, the crane swings slowly and the gear turns almost imperceptibly.

## 2. Style band **(skills read this)**

**stylized-appeal**. Use the [opening capture](../qa/departure.png) as the visual benchmark. Aim for a handcrafted stop-motion miniature with substantial mechanical parts, worn finishes and clear poses. The following dials are working authoring choices.

## 3. Motion and animation rules **(skills read this)**

| Dial | Direction |
|---|---|
| Exaggeration | 4/10. Enlarge readable gestures and fittings without rubbery mechanics. |
| Responsiveness | 7/10. Start steering promptly and let the bank build with inertia. |
| Squash and stretch | Keep rigid parts rigid. Allow cloth to bend. |
| Holds and secondary motion | Moving holds. Preserve propeller, steam, scarf and breathing motion while waiting. |
| Physical plausibility | 8/10. Spin about hubs, articulate flaps at hinges, keep suspended loads attached. |
| Frame stepping and smears | Continuous animation with no stepped camera or painted smears. |
| Readability | 9/10. Preserve the course, silhouette and approach lights during boost. |
| Facial register and capture | Express the pilot through head angle and body pose. Author motion procedurally. |
| Timing | Author at 60 Hz. Let presentation interpolate. Keep pause still. |
| Camera | Rear three-quarter departure, then a stable chase horizon. Inspect in orbit as well. |

## 4. Proportions and rigs **(skills read this)**

Use metres with +Y up, +X right and the courier nose toward local −Z. The airframe is roughly six metres long with an eleven-metre wingspan. Frame the pilot between the two wings and ahead of the twin stacks. Keep the pilot's oversized goggles and scarf distinct in silhouette. Parts use local pivots. There is no shared skeletal rig specification. Model moving parts separately from the static skin.

## 5. Shape language, colour and materials **(skills read this)**

| Surface | Colour and response |
|---|---|
| Canvas | Muted red and oatmeal panels with woven relief, reinforced seams and fine wear near the edge |
| Iron and brass | Deep charcoal, dull copper and narrow gold highlights on worn bolt heads. Keep soot near the boiler. |
| Stone and timber | Cool broken silhouettes against cloud, warm planks beside the lamps, moss on exposed ledges |
| Copper roofs | Blue-green weathering with irregular vertical seams and warm caps |
| Pilot | Brown leather, dark hair, bright scarf and a warm face against the cockpit rim |
| Navigation | Gold diamond and ivory type against dark enamel. Keep health red and steam blue. |

Working dials out of ten are 4 exaggeration, 7 chunkiness, 8 detail density, 7 edge rounding, 2 shading flatness, 5 palette breadth, 5 saturation, 4 asymmetry, 6 proportion realism and 6 surface wear. Use centimetre-scale rivets on the courier, metre-scale planks and lamps on the distant approach and broad roof masses on the skyline. Review on desktop at 1080p. Initial planning allowances are 220k triangles for the courier and pilot, 240k for moving traffic and 650k for architecture. Check actual draw counts, frame times and silhouettes before extending these allowances.

## 6. Environment and scale

Create depth in three bands. The courier sits roughly 10 m away, with the working quay just beyond the right wing. The passenger liner crosses about 250 m ahead. The great gear lies roughly 1.1 km away. Keep gaps beneath the arches open and leave a clear descending approach over the southern edge of the destination. A warmer glow in the foreground should give way to blue-grey haze at the distant walls.

## 7. VFX and UI feel

Let boiler exhaust broaden and fade away from its source. Use rough cotton-like edges for cloud silhouettes and soft light in the gaps. Preserve the view through denser weather by checking entry and exit. Give the waterfall a bright crest and a broken edge. Keep bloom local enough to separate the lamp cage from its light.

Place the portrait and bars upper left, route across the top, circular chart upper right, speed and altitude lower left and actions lower right. Brass rims, dark enamel, inset screws and a serif face should read as cockpit instruments. Base numbers and marker directions on the simulation.

### Audio

Layer low piston rhythm, propeller, gear harmonics and pressure hiss. Wind rises with speed. Muffle the engine in dense cloud and leave space for the liner horn, port machinery and falls. Keep music sparse and quieter than the machinery. Check pause, boost, impact and repair by ear after a user gesture activates audio.

## 8. Camera and composition

Capture at 1672 × 941 for a 16:9 comparison. The camera starts at world origin, roughly 2.4 m above the courier center, with 48° vertical FOV, pitch −0.07 radians and horizon at 42% of image height. The sun appears low left behind the aircraft. A higher warm key from the left defines the silhouette. Preserve a clear line from the pilot to the dock beneath the great gear.

| View | Composition | Action | Check |
|---|---|---|---|
| Old Quay | Courier filling the lower left, oversized liner above, occupied quay at right, falls below a mechanical skyline | Show the actual starting distance, speed and available flight actions. | [Departure S1](../sections/act1.departure.md) at 0 s |
| Same world from the chase view | Warm berth lights against cool islands | Follow the aircraft and show the actual approach angle | [Approach A2](../sections/act1.approach.md) at 2 and 5 s |

Run `./dev run game capture --id act1.departure --at 0` for the opening benchmark. Compare the same camera, exposure, seed and output size between revisions.

## 9. Do-not list **(skills read this)**

- Keep reference images out of the game. Build traversable scenery and render the sky in real time.
- Avoid plastic highlights, uniform noise, floating attachments and duplicated wear patterns.
- Keep bloom off broad surfaces and leave enough contrast in shadows to read the pilot.
- Avoid sharp roll or camera shake that obscures the flight path.
- Never add a decorative gauge with invented flight data.
