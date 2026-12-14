# Rendering decisions

## Compositing

The r187 scene pass supplies color and view depth. We used the [Three.js bloom node](https://threejs.org/docs/pages/BloomNode.html) above a brightness threshold to spread light from windows and furnaces. The first pass blew out the foreground window, so we reduced the glow and warmed distant lights. The comparison is in [visual QA](VISUAL_QA.md).

The first smoke pass disappeared where distant clouds covered a nearby plume. Writing transparent particles into scene depth produced hard rims. Steam now renders on a separate layer with a soft comparison against opaque depth sampled at screen UV. Sampling with particle UV caused holes in the distant smoke. The pilot close-up was useful for isolating that error.

## Clouds

[Andrew Schneider and Nathan Vos’s SIGGRAPH 2015 presentation on volumetric clouds](https://advances.realtimerendering.com/s2015/) informed the separation of shape, erosion and lighting. We considered [Three.js VolumeNodeMaterial](https://threejs.org/docs/pages/VolumeNodeMaterial.html) and chose a custom TSL pass to integrate several banks along a single ray up to scene depth. The cloud shader and density fields are generated in this project.

A 256 × 96 × 256 scalar texture stores the authored banks. A 128³ tileable noise volume erodes those envelopes at different scales. The pass marches faster through low coverage, uses near and far density samples along the direction of sunlight, integrates opacity front to back and stops at opaque geometry or near-zero transmittance. Shorter steps near the camera help reduce visible grain inside clouds. Lighting is an approximation, with no fluid solver or persistent aircraft wake.

## Materials and local lighting

The generated half-float environment in `skylight.ts` places a small bright sun, cooler sky lobes, and warm light below the ship. The renderer filters this lighting for different surface roughnesses. The environment is static. It cannot mirror individual passing vehicles. Two local lights pick out the quay and mooring.

On WebGPU the r187 SSGI node samples scene colour and depth to estimate ambient occlusion and light bouncing between visible surfaces. The indirect contribution is limited near bright emitters. Normals are reconstructed from depth, with three slices at High and Ultra. The camera moves quickly past thin rigging, so the sampling pattern stays stable without accumulating past frames. This avoids history trails but retains some noise. Light sources outside the camera view need the environment or an explicit light.

A seeded four-cell relief atlas stores thickness, illuminated slopes, rim and coverage for the boiler plumes. The particle shader colours them from incandescent gas to cool soot. Sorted billboards share the soft-depth pass. The waterfall has a continuous channel, curved lip, multiple independently moving foam layers, ballistic spray and drifting mist. An analytic soft shadow anchors the hovering plane above the mooring.

## Geometry

The courier batches surfaces by finish. Architecture uses instancing per district. Traffic uses merged mesh parts and paths. A single moving shadow frustum prioritizes objects near the pilot. Each island has its own eroded profile and continuous moss cover. The generator bends strata around vertical joints, varies the depth of the overhang, then folds the underside into irregular spurs. A separate arc-length mapping carries the moss texture down the lip. Ivy, ferns and primroses grow from points on the overhang and its crevices. The garden system samples the actual summit mesh when placing the orchard and loose stone. Outlying districts use fewer contours. The [benchmark](PERFORMANCE.md) reports submitted geometry and frame intervals. A hidden arrival view prepares the near foliage, shadow and mooring materials. The render loop then restores the opening camera and lighting at time zero. WebGPU waits for submitted GPU work after each view. Both backends allow each loading view a presentation cycle before the flight clock starts. There is no per-frame GPU wait.
