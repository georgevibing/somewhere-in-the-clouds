import { texture, uv, vec3 } from 'three/tsl';
import {
  DataTexture,
  Float32BufferAttribute,
  LinearFilter,
  LinearMipmapLinearFilter,
  type MeshStandardNodeMaterial,
  RedFormat,
} from 'three/webgpu';
import type { Summit } from './summit';

const SIZE = 512;
const ACROSS = 4;

/** The live shadow map only covers the courier's immediate surroundings.
 * Bake contact into one small monochrome atlas to seat the gardens at flight distance. */
export function groundShade(count: number, moss: MeshStandardNodeMaterial) {
  const width = ACROSS * SIZE;
  const height = Math.ceil(count / ACROSS) * SIZE;
  const data = new Uint8Array(width * height).fill(255);
  const map = new DataTexture(data, width, height, RedFormat);
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = map.needsUpdate = true;
  const light = texture(map, uv(1)).r;
  // Cool the shadows toward the skylight colour.
  if (moss.map)
    moss.colorNode = texture(moss.map).rgb.mul(
      vec3(light.mul(0.78), light.mul(0.83).add(0.04), light.mul(0.73).add(0.28)),
    );

  return (isle: Summit, index: number) => {
    const ox = (index % ACROSS) * SIZE,
      oy = Math.floor(index / ACROSS) * SIZE;
    const scale = SIZE / (isle.r * 2.52);
    const u = (x: number) => SIZE * 0.5 + (x - isle.x) * scale;
    const v = (z: number) => SIZE * 0.5 + (z - isle.z) * scale;
    const pos = isle.surface.getAttribute('position');
    const coords = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      coords[i * 2] = (ox + u(pos.getX(i))) / width;
      coords[i * 2 + 1] = (oy + v(pos.getZ(i))) / height;
    }
    isle.surface.setAttribute('uv1', new Float32BufferAttribute(coords, 2));

    function spot(x: number, z: number, radius: number, depth: number) {
      const cx = u(x) - 0.5,
        cy = v(z) - 0.5;
      const r = Math.max(radius * scale, 1.3);
      for (let j = Math.max(0, Math.ceil(cy - r)); j <= Math.min(SIZE - 1, cy + r); j++) {
        const dy = (j - cy) / r;
        for (let i = Math.max(0, Math.ceil(cx - r)); i <= Math.min(SIZE - 1, cx + r); i++) {
          const dx = (i - cx) / r;
          const weight = 1 - dx * dx - dy * dy;
          if (weight <= 0) continue;
          const k = ox + i + width * (oy + j);
          data[k] = Math.max(46, (data[k] ?? 255) * (1 - depth * weight * weight));
        }
      }
    }
    function sample(x: number, z: number) {
      return (data[ox + Math.floor(u(x)) + width * (oy + Math.floor(v(z)))] ?? 255) / 255;
    }
    return { spot, sample };
  };
}

export type Shade = ReturnType<ReturnType<typeof groundShade>>;
