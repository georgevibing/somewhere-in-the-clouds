# 2026-12-14

- Scaffolded the empty checkout with the game-project-bootstrap Three.js profile. Resolved dependency pins from the registry.
- Replaced the platformer with a courier, Old Quay, a dock approach and flight-specific tests.
- Modeled the skyline, quay, pilot, steam courier and air traffic. Added procedural material finishes, spatial sound and live instruments.
- Compared multiple WebGPU passes, then changed the composition, cloud sampling, plume depth, airship and lamp brightness. [Review frames](VISUAL_QA.md) preserve the comparison.
- Added a scenic circuit, improved departure after docking, separated crossing traffic routes and adjusted the collision camera after a missed approach.
- Verified native WebGPU and WebGL2 startup, production boot, two route starts, screenshot export, settings and the asset registry. [Measurements](PERFORMANCE.md) document the tested hardware.

## Clay and landscape pass

- Reworked the pilot, airframe, traffic, materials, brass instruments, depth shading and exhaust. Added a prefiltered sunset environment on both backends and screen-space indirect light on WebGPU.
- Built twelve indexed landforms with weathered strata, rolled moss, separate granular surface maps and planted crevices. The two riverbanks now meet the summit. Recorded [the old rim](qa/rim-before.png) and [the new rim](qa/rim.png) from the same camera.
- Broke the waterfall into a continuous core, narrow streams, foam, mist and ballistic droplets. Brought the deck supports forward to keep them clear of the cliff undercut. Reviewed approach, collision, repair and docking.
- Extended the benchmark to measure continuous flight and six scenic segments. Moved preparation of the near landscape and mooring into loading. Added tests for mesh seams and the start of the real-time clock.
