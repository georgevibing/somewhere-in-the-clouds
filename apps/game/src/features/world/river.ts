import { MathUtils } from 'three/webgpu';

// Local metres around the spill. The terrain and flow use the same waterline.
export const ORIGIN = { x: 258, y: -174.55, z: -827 };

export function bankX(side: number, z: number) {
  const upstream = MathUtils.smoothstep(-z, 6, 54);
  const bend = 2.4 * Math.sin(z * 0.13) - 2 * upstream;
  const inlet = Math.sin(z * 0.32 + side) + 0.46 * Math.sin(z * 0.69 - side * 2);
  return side * (23.2 - 9 * upstream) + (bend + inlet) * MathUtils.smoothstep(-z, 6, 15);
}

export function lipZ(x: number) {
  // Follow the curved south face of the spring island. Small notches split the flow.
  return (
    0.89 * Math.sqrt(107 ** 2 - (x - 12) ** 2) -
    94 +
    Math.sin(x * 0.34) * 1.16 +
    Math.cos(x * 0.79) * 0.44
  );
}

// Prominent stones that split the current. Radii describe the wet footprint.
export const STONES = [
  { x: -9.4, z: -44, rx: 3.2, rz: 2.7, h: 2.5 },
  { x: -5.7, z: -43.2, rx: 1.45, rz: 1.4, h: 0.92 },
  { x: 8.7, z: -37.5, rx: 2.1, rz: 1.7, h: 1.23 },
  { x: 11.4, z: -36, rx: 1.28, rz: 1.23, h: 0.8 },
  { x: -16.9, z: -24, rx: 3.5, rz: 2.45, h: 1.9 },
  { x: -13.1, z: -25.1, rx: 1.29, rz: 1.1, h: 0.85 },
  { x: 14.8, z: -13.6, rx: 2.6, rz: 2.3, h: 1.94 },
  { x: 12.2, z: -11.7, rx: 1.37, rz: 1.6, h: 0.99 },
  { x: 16.8, z: -10, rx: 1.2, rz: 1.1, h: 0.67 },
  { x: -18.3, z: -6.2, rx: 2.1, rz: 2.6, h: 1.46 },
  { x: -20.6, z: -7.5, rx: 1.6, rz: 1.6, h: 0.77 },
];
