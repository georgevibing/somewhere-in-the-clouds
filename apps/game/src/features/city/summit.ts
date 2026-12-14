import type { BufferGeometry } from 'three/webgpu';
import { tau } from './foundry';

export type Site = { x: number; y: number; z: number; r: number };
export type Summit = Site & {
  surface: BufferGeometry;
  ground: (x: number, z: number) => number | undefined;
};

const EDGE_TOLERANCE = 0.0001;

/** The turf is a fan of concentric, irregular rings. Locate the wedge first,
 * then interpolate the same two triangles as the render mesh, excluding the rolled lip. */
export function summit(site: Site, surface: BufferGeometry, columns: number, rows: number): Summit {
  const pos = surface.getAttribute('position');
  const stride = columns + 1;
  // Planting samples each wedge thousands of times. Project the four corners
  // of each quad onto the wedge axis to reject distant rows cheaply. The lip
  // can fold back on itself, so keep testing candidates from outside in.
  const lower = new Float64Array(columns * rows);
  const upper = new Float64Array(columns * rows);
  const axes = Array.from({ length: columns }, (_, column) => {
    const angle = ((column + 0.5) * tau) / columns;
    const dx = Math.sin(angle),
      dz = Math.cos(angle);
    const project = (i: number) => (pos.getX(i) - site.x) * dx + (pos.getZ(i) - site.z) * dz;
    let left = project(column),
      right = project(column + 1);
    for (let row = 0; row < rows; row++) {
      const i = (row + 1) * stride + column;
      const a = project(i),
        b = project(i + 1);
      const lo = Math.min(left, right, a, b),
        hi = Math.max(left, right, a, b);
      // Two barycentric weights can each reach -EDGE_TOLERANCE.
      const pad = 2 * EDGE_TOLERANCE * (hi - lo) + 1e-8;
      lower[column * rows + row] = lo - pad;
      upper[column * rows + row] = hi + pad;
      left = a;
      right = b;
    }
    return { dx, dz };
  });
  function ground(x: number, z: number) {
    const angle = Math.atan2(x - site.x, (z - site.z) / 0.89);
    const column = Math.floor(columns * ((angle + tau) / tau)) % columns;
    const axis = axes[column];
    if (!axis) return;
    const projection = (x - site.x) * axis.dx + (z - site.z) * axis.dz;
    for (let row = rows - 1; row >= 0; row--) {
      const k = column * rows + row;
      if (projection < (lower[k] ?? -Infinity) || projection > (upper[k] ?? Infinity)) continue;
      // The diagonal of each quad runs from outer left to inner right.
      const j = row * stride + column;
      const i = j + stride;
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
    if (u < -EDGE_TOLERANCE || v < -EDGE_TOLERANCE || u + v > 1 + EDGE_TOLERANCE) return;
    return pos.getY(a) * (1 - u - v) + pos.getY(b) * u + pos.getY(c) * v;
  }
  return { ...site, surface, ground };
}
