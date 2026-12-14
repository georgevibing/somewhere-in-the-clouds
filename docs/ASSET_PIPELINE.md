# Somewhere in the Clouds assets

The game builds most of its geometry, surface maps and sound in TypeScript under `apps/game/src`. The close tower trim comes from a local Blender generator and shares the city's instanced metal material. Keep external reference images outside the repository and release builds.

| Source folder or module | Editing entry point |
|---|---|
| features/aircraft | Change the boiler, canopy, aviator, wings and hinged parts separately. The workshop groups indexed geometry by finish and generates the tileable weathering. Keep moving parts in their local pivots. |
| features/city | Edit the district kit, harbour and skyline. Stamp geometry with per-instance transforms and colors. Place collision proxies and smoke outlets along with the structure. |
| features/traffic | Adjust each model's shape, colliders and closed path together. Check the passenger express at time zero. |
| features/world | Steam and impact particles reuse instanced geometry. |
| render/atmosphere.ts | Seeded erosion and a world-space weather volume. Keep the CPU density envelopes aligned with the rendered weather. |
| features/hud | Canvas paths, system serif fonts, markers and instrument scales |
| platform/audio.ts | Seeded noise, oscillators, envelopes and position-dependent Web Audio buses |

## Tower castings

From the repository root, run `blender --background --factory-startup --python-exit-code 1 --python apps/game/tools/dock-ironwork.py` with Blender 5.1. This rebuilds `apps/game/public/assets/dock-ironwork.glb`. Keep the script outside the shipping folder. Use metres, Y up, local +Z out from the wall and a separate mounting pivot for each part. The five indexed patterns share a vertex-colour finish and UVs for the grain. The loader in `features/city/ironwork.ts` resolves the objects by name. The building radius determines the instance scale in `towers.ts`. Check the fit with the workshop and promenade captures in [the approach shots](sections/act1.approach.md). The geometry test reads the exported GLB directly.

## Registration

The runtime generators keep their buffers in memory. Costs are recorded in [the ledger](../licenses/GENERATION_COSTS.json). For future imports keep editable sources outside public, export optimized GLB in metres facing local −Z, and ship only the required textures and license files. Register new files with `./dev assets add` and use `./dev assets check` before delivery. The [registry](../licenses/asset_licenses.json) links generator entry points, required license texts, dates and intended use. The generated credits and Three.js license ship with the game. Review images in this documentation are marked reference-only.
