# Somewhere in the Clouds client

Start with `boot/main.ts` for startup and `features/sections/scenes.ts` for basin assembly. Core runs without a browser. Platform adapters connect input, storage, frames and audio. Rendering uses Three.js WebGPU and TSL. Development hooks load only in a development build. See [architecture](../../../docs/architecture.md) for runtime order and coordinate conventions.
