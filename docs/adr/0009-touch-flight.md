# 9. Start a lighter flight on touch devices

Accepted on 2026-12-14.

## Context

An iPhone inside X reported a range error at 70% startup. This milestone draws the hidden arrival view and uploads close-range geometry before the first playable frame. The report lacks a stack trace. The desktop field of view also loses a wing on vertical screens, and the canvas shortcuts require precise taps.

## Decision

Choose the device profile before claiming the canvas. Start iPhone and iPad on the existing Three.js WebGL2 backend to avoid WebGPU mapped uploads. Prefer WebGPU elsewhere. If WebGPU initialization or first presentation fails, navigate once with the existing WebGL2 flag. A fresh document releases the previous device, listeners and scene. Never loop on a WebGL2 error.

On touch-first devices, skip the hidden arrival, bound render resolution and shadow allocation, and omit multisampling and screen-space indirect lighting. Preserve the same world, weather, flight rules and fixed simulation. Fit the camera to the wings on narrow screens. Place touch controls inside the safe area, use the existing steering axes and send button actions through Input. Keep orders and instruments readable independently of the 3D resolution.

## Consequences

The first approach may incur shader compilation. Check portrait and landscape, rotation, touch cancellation, pause, assisted flight and a normal desktop run. A WebKit desktop test can exercise this code path but cannot establish an iPhone's memory headroom.
