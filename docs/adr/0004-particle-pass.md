# 4. Isolate the steam and mist render pass

Accepted on 2026-12-14.

## Context

Steam and waterfall mist composite over the clouds and fade against the depth
of the basin. Selecting their layer on the basin scene made Three.js update
and traverse the entire hierarchy a second time for two instanced draws.

## Decision

Keep the existing pass and give it a small scene containing only the two
particle systems. The section builder places both in the same world coordinates
as the basin. Use the same camera and simulation time for both passes. Read
opaque depth from the basin and omit the unused particle depth attachment.

## Consequences

New particles in this pass must supply their own world transform and depth
fade. Solid geometry and shadow casters stay in the basin. Verify steam and
spray against the courier and cliffs on WebGPU and WebGL2.
