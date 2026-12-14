# Development harness

F9 opens the section picker. Capture mode advances the simulation through `window.__game.advanceTo(t)`. Automated playback invokes the player's assist action and emits END on arrival. The Vite development branch in boot owns the import. Keep all debug-only controls here so the production bundle check stays clean.
