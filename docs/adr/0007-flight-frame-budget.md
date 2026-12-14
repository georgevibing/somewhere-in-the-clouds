# 7. Budget the flight separately from the interface

Accepted on 2026-12-14.

## Context

At 1728 × 1117 CSS pixels on a 2× display the previous default drew a
3024 × 1954 scene, including volumetric weather and indirect light. Opening
the pause panel kept submitting the entire scene with a stationary camera.

## Decision

Keep the 60 Hz simulation and the independent interface. In the default
graphics mode, budget the 3D buffer by area and adapt it and the lighting
and cloud work to sustained frame times. React quickly to missed frames and
require a longer steady interval to try a more expensive level. Exclude
pauses and deterministic capture from the timing signal. The temporary
level belongs to the renderer and never overwrites player preferences.

Keep the previous composition on pause. Continue handling controls, audio
and menus, rendering a fresh view for changes to the view or photo export.
Preserve the aircraft, navigation lights, silhouettes and collision volumes
while omitting distant fittings too small to read. Distant hills reuse
the original terrain vertices with a coarser triangle index. Cache static
instrument art separately from moving markings.

Render the cloud volume on a half-width, half-height grid. Store scattered
light and transmission separately from the opaque scene. Reconstruct the
weather at scene resolution using nearby samples of similar depth. Only
cloud detail softens near a silhouette.

Prepare the inert settings panel, instrument art and a silent audio context
during loading. A user gesture still unlocks sound. This trades a little
startup time for less first-use work when opening Settings or flying.

## Consequences

The interface stays legible when the scene scales down. Measure actual
drawing buffer dimensions and frame intervals on both backends. Compare
matching route times in addition to the live flight. A desktop measurement
cannot establish the frame rate on a particular laptop.
