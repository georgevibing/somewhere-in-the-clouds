# Core

This layer owns the fixed step, action mapping, typed events, warp registry, route log, settings and storage interfaces. Keep it independent of the browser and Three.js so Vitest can exercise it directly. Put physical device and storage access in platform adapters.
