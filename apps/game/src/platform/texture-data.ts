import { linenPixels } from '../features/traffic/hull-textures';
import { cloudPixels } from '../render/cloud-volume';

// Keep this module and both generators independent of Three.js. The worker
// needs only the seeded pixel math, even when the game uses WebGL2.
export function textureData() {
  return { clouds: cloudPixels(), linen: linenPixels() };
}

export type TextureData = ReturnType<typeof textureData>;
