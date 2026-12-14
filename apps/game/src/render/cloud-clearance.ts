/**
 * R holds cloud density. Fill G with the Manhattan distance to the nearest
 * occupied texel in 4 m units, saturating at 255. Each axis needs one sweep
 * in each direction. The march converts this to a conservative empty radius.
 */
export function fillClearance(field: Uint8Array, nx: number, ny: number, nz: number) {
  for (let i = 1; i < field.length; i += 2) field[i] = field[i - 1] ? 0 : 255;
  function sweep(stride: number, count: number, cost: number) {
    const span = stride * count;
    for (let base = 1; base < field.length; base += span) {
      for (let i = base + stride; i < base + span; i += 2) {
        field[i] = Math.min(field[i] ?? 255, (field[i - stride] ?? 255) + cost);
      }
      for (let i = base + span - stride - 2; i >= base; i -= 2) {
        field[i] = Math.min(field[i] ?? 255, (field[i + stride] ?? 255) + cost);
      }
    }
  }
  // The weather grid has 16 × 12 × 16 metre voxels, two bytes per texel.
  sweep(2, nx, 4);
  sweep(2 * nx, ny, 3);
  sweep(2 * nx * ny, nz, 4);
}
