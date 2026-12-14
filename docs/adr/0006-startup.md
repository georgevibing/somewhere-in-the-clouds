# 6. Prepare texture data alongside the scene

Accepted on 2026-12-14.

## Context

The opening flight needs a detailed city, two airship fabrics, a cloud volume
and two warmed camera views. The fabric and cloud generators use fixed seeds
and produce plain pixel buffers. Neither needs the scene or a graphics device.

## Decision

Start a single short-lived module worker for the airship and cloud pixels while
the main thread loads the dock castings, initializes the renderer and builds the
courier and city. Transfer ownership of the buffers back before constructing the
traffic materials. If workers are unavailable, run the same functions locally.
Keep Three.js object construction on the main thread.

Fetch the dock model alongside the entry module. Keep the original GLB in
the public source folder for development and authoring. In production deliver
its bytes as a DEFLATE stream in a binary file. Restore the original GLB
with the browser's DecompressionStream before parsing it with GLTFLoader.
Verify the decompressed bytes against the original on every build. This works
on static hosts without custom content encoding rules.

Start decoding the title art and font immediately. Request the hidden loss
illustration once the entry module runs. Finish
decoding all artwork before enabling flight. Keep both camera warmups, GPU
completion and presentation waits, with the simulation held at zero.

## Consequences

The static site includes a worker script and requires a modern browser with
DecompressionStream. Deploy the full output directory.
The worker needs no shared memory or cross-origin isolation. Source maps are
available on demand for debugging. They add distribution size but normally
do not contribute to page transfer.
