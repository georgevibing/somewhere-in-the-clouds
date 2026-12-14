# Somewhere in the Clouds assets

The game builds most of its geometry, surface maps and sound in TypeScript under `apps/game/src`. The close tower trim comes from a local Blender generator and shares the city's instanced metal material. Keep external reference images outside the repository and release builds.

| Source folder or module | Editing entry point |
|---|---|
| features/aircraft | Change the boiler, canopy, aviator, wings and hinged parts separately. The workshop groups indexed geometry by finish and generates the tileable weathering. Keep moving parts in their local pivots. |
| features/city | Edit the district kit, harbour and skyline. Stamp geometry with per-instance transforms and colors. Place collision proxies and smoke outlets along with the structure. |
| features/traffic | Adjust each model's shape, colliders and closed path together. Edit the liner and packet cloth in `hull-textures.ts`. Check the passenger express at time zero. |
| features/world | Steam and impact particles reuse instanced geometry. |
| render/cloud-volume.ts and render/atmosphere.ts | Generate seeded erosion and the weather volume in `cloud-volume.ts`. The simulation and shader share the same cloud banks. |
| features/hud | Canvas paths, Fraunces lettering, pilot portraits, markers and instrument scales |
| platform/audio.ts | Seeded noise, oscillators, envelopes and position-dependent Web Audio buses |

## Licensing

The [MIT license](../LICENSE) covers the game code, documentation and original game assets, including the exported dock model and screenshots. Keep the copyright and license notices with copies. The [asset credits](../licenses/ATTRIBUTION.md) list each source and generator.

- **Three.js r187** ships with its own [MIT notice](../apps/game/public/licenses/three-LICENSE.txt).
- **Earcut 3.0.2** is bundled through Three.js. Keep [Mapbox’s ISC notice](../apps/game/public/licenses/earcut-LICENSE.txt) with the game.
- **Fraunces** stays under the [SIL Open Font License 1.1](../apps/game/public/licenses/fraunces-OFL.txt). Keep that notice with the font. The bundled Latin web font matches Fontsource 5.3.1.
- **Blender tooling** uses [GPL-3.0-or-later](../licenses/GPL-3.0-or-later.txt) for [`dock-ironwork.py`](../apps/game/tools/dock-ironwork.py). The browser loads the exported model. The script runs only when rebuilding it.
- **Illustrations** in [`dispatch/`](../apps/game/public/assets/dispatch) were made with OpenAI image generation. They include the title screen, lettering, pilot reaction and flight loss vignette. The project offers these images under MIT to the extent it holds rights in them. The [registry](../licenses/asset_licenses.json) records the prompts and in-game references.

## Tower castings

The development server uses the original GLB. The [production build](adr/0006-startup.md) packs it into `assets/dock-ironwork.glb.bin` and verifies that decompression restores the source byte for byte. Serve the file as ordinary binary data. The browser decompresses it before the glTF loader reads it.

From the repository root, run `blender --background --factory-startup --python-exit-code 1 --python apps/game/tools/dock-ironwork.py` with Blender 5.1. This rebuilds `apps/game/public/assets/dock-ironwork.glb`. Keep the script outside the shipping folder. Use metres, Y up, local +Z out from the wall and a separate mounting pivot for each part. The five indexed patterns share a vertex-colour finish and UVs for the grain. The loader in `features/city/ironwork.ts` resolves the objects by name. The building radius determines the instance scale in `towers.ts`. Check the fit with the workshop and promenade captures in [the approach shots](sections/act1.approach.md). The geometry test reads the exported GLB directly.

## Registration

Register new files with `./dev assets add`. Run `./dev assets sync` after editing the registry and `./dev assets check` before delivery. The build includes the generated credits, the project license and the notices for Three.js, Earcut and Fraunces.

Keep editable sources and review images outside `public/`. Export optimized GLB in metres facing local −Z. Record generation costs in [the ledger](../licenses/GENERATION_COSTS.json). The game needs no external generation service.
