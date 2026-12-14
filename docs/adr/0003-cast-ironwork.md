# 3. Instance Blender castings on the nearest towers

Accepted on 2026-12-14.

## Context

The towers need bowed balconies, turned rails and ornate brackets that hold up at a few metres. Building a full copy for each window would spend most of the architecture budget on distant trim. The flight tests construct the city in Node without a browser or asset server.

## Decision

Author a small kit of indexed meshes in Blender with an editable local Python generator. Export one GLB with Y up, metres and vertex colour. Load it once during browser startup with the Three.js glTF loader. The foundry instances these moulds with its existing metal material. Distance levels retain the simpler silhouette for the skyline. Pure simulation can build the same towers and collision map without the optional detail meshes.

## Consequences

The GLB ships in public/assets and is registered with its generator. Rebuild it when the profiles change. The station, walls and glazing remain editable in TypeScript. Verify the transition in the approach and the mouldings in the moving workshop view. Blender is a local authoring tool only.
