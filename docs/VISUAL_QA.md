# Somewhere in the Clouds visual review · 14 December 2026

These images are Chromium WebGPU captures of the game. The close-ups move the camera inside the same scene.

[Drag to compare the moss, cliff and opening](qa/compare.html). Open the local HTML file in a browser with the PNGs beside it.

## Waterfall island

| Before the terrain pass | Rebuilt rim, same camera |
|---|---|
| ![Repeated shapes along the water](qa/rim-before.png) | ![Eroded stone, moss, ivy and a planted bank](qa/rim.png) |

Twelve islands now have individual indexed cliff and moss meshes. Vertical joints cross the sloping beds. The moss wraps around the overhang with a separate mapping for the turn. Different colour, roughness and height patterns pick out cracks, lichen and moist recesses. Check the [marked angle](qa/cliff.png), [opposite bank](qa/outcrop.png), [distant cliff](qa/basalt.png), [grove](qa/grove.png) and [waterfall](qa/falls.png). The outer foam narrows as it leaves the lip. Mist and falling spray overlap the eroded rock.

## Flight

| First composition study | Current flight |
|---|---|
| ![First departure study](qa/first-pass.png) | ![Opening](qa/departure.png) |

The pilot holds at the quay at 0 km/h, 923 m from the berth. The HUD portrait comes from the same pilot model. The slight shoulder offset in chase keeps the target clear of the plume.

| Pilot | Liner | Crossing |
|---|---|---|
| ![Pilot](qa/pilot.png) | ![Liner](qa/airship.png) | ![Crossing](qa/crossing.png) |

| Approach | West viaduct | Berthed |
|---|---|---|
| ![Braces and waterfall](qa/approach.png) | ![Arch](qa/viaduct.png) | ![Mooring shadow](qa/berth.png) |

The [missed approach](qa/impact.png) shows the deflection beside the wheel. The repair action restores hull integrity. The direct flight docked at 36.42 s and the scenic circuit at 332.87 s. The browser tests also exercise takeoff, bank, boost, pause, resize, photo mode, both backends and production startup. See [measurements](PERFORMANCE.md) and [review log](sections/clay-review.md).

## Reproduce

Run from the root with the default Auto preset. Deterministic capture holds the initial High level at the requested size. In PowerShell use `.\dev.cmd`. The development URL accepts `?view=rim&clean=1` for the live close-up. The view names in `apps/game/src/dev/views.ts` work with the capture command. Append `--webgl` after the separator to check the fallback.

```sh
./dev run game capture --id act1.departure --at 0 -- --size=1672x941
./dev run game compare
./dev run game capture --id act1.departure --at 0,2 -- --view=rim --size=1672x941
./dev run game capture --id act1.departure --at 0,1.8,12,24,36.5 --autopilot -- --size=1672x941 --out=out/review/direct
./dev run game capture --id act1.departure --at 7,22,32,35,118,295,334 --autopilot -- --tour --size=1440x810 --out=out/review/scenic
./dev run game capture --id act1.approach --at 11.6,11.8,12,12.25,12.5,13 -- --impact --size=1280x720 --out=out/review/impact
```

The comparison checks the opening against the 1672 × 941 baseline. It flags a change if over 0.5% of pixels differ by more than eight channel levels. GPU and system fonts can affect pixel values.

## README gallery

The [opening](screenshots/old-quay.webp), [cockpit](screenshots/pilot.webp) and [arrival](screenshots/brasswick.webp) show the same flight without instruments. To reproduce them, run the following from the root, then encode the resulting PNGs with FFmpeg using `-c:v libwebp -quality 91 -compression_level 6`. The unmodified screenshots stay outside the game build.

```sh
./dev run game capture --id act1.departure --at 0 -- --clean --size=1672x941 --out=out/gallery
./dev run game capture --id act1.departure --at 0 -- --view=pilot --size=1672x941 --out=out/gallery
./dev run game capture --id act1.departure --at 24 --autopilot -- --clean --size=1672x941 --out=out/gallery
```

## Remaining limits

The sun halo still softens the boundary between two nearby cloud lobes. Thin weather can show some sampling grain over the distant platform. The close view of the stream reveals the regularity of its edge. Collision boxes approximate the eroded faces. Review camera clearance from both directions after moving the landscape.
