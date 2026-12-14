import type { BufferGeometry } from 'three/webgpu';
import { tau } from './foundry';

export type Site = { x: number; y: number; z: number; r: number };
export type Summit = Site & {
  surface: BufferGeometry;
  ground: (x: number, z: number) => number | undefined;
};

/** The turf is a fan of concentric, irregular rings. Locate the wedge first,
 * then interpolate the same two triangles as the render mesh, excluding the rolled lip. */
export function summit(site: Site, surface: BufferGeometry, columns: number, rows: number): Summit {
  const pos = surface.getAttribute('position');
  const stride = columns + 1;
  function ground(x: number, z: number) {
    const angle = Math.atan2(x - site.x, (z - site.z) / 0.89);
    const column = Math.floor(columns * ((angle + tau) / tau)) % columns;
    for (let i = rows * stride + column; i >= stride; i -= stride) {
      // The diagonal of each quad runs from outer left to inner right.
      const j = i - stride;
      const h = triangle(i, j + 1, i + 1, x, z) ?? triangle(i, j + 1, j, x, z);
      if (h !== undefined) return h;
    }
    return undefined;
  }
  function triangle(a: number, b: number, c: number, x: number, z: number) {
    const ax = pos.getX(a),
      az = pos.getZ(a);
    const bx = pos.getX(b) - ax,
      bz = pos.getZ(b) - az;
    const cx = pos.getX(c) - ax,
      cz = pos.getZ(c) - az;
    const det = bx * cz - bz * cx;
    if (Math.abs(det) < 1e-8) return;
    const u = ((x - ax) * cz - (z - az) * cx) / det;
    const v = ((z - az) * bx - (x - ax) * bz) / det;
    if (u < -0.0001 || v < -0.0001 || u + v > 1.0001) return;
    return pos.getY(a) * (1 - u - v) + pos.getY(b) * u + pos.getY(c) * v;
  }
  return { ...site, surface, ground };
}
