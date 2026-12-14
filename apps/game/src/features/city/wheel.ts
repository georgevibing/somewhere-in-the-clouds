import { Vector2 } from 'three/webgpu';
import { casting } from './station-moulds';

const shadow = 0x33262b,
  iron = 0x59423c,
  jade = 0x20515a,
  gold = 0xffc478,
  brass = 0xd28949,
  copper = 0x8e4829;
type Bevel = [radius: number, depth: number, pigment: number];

// A wheel revolves around local Z. Lay the machining marks by arc length
// rather than stretching one copy around both the shaft and the rim.
function race(profile: Bevel[], steps: number) {
  const mesh = casting();
  mesh.grid(steps, profile.length - 1, (u, _v, j) => {
    const [r, z, c] = profile[j] as Bevel;
    const a = 2 * Math.PI * u;
    return [r * Math.cos(a), r * Math.sin(a), z, c, 1, r * u * 0.49, (z - r) / 11];
  });
  return mesh.finish();
}

// Sweep a rounded perimeter around a tapered web. A second bevel on the
// front of the spoke rolls back into a recessed central channel.
function web(tooth: boolean) {
  const mesh = casting();
  const edge = tooth
    ? [
        [34, -5.7],
        [36.4, -5.05],
        [37.45, -4.32],
        [38.28, -3.82],
        [40.4, -3.59],
        [42.75, -2.89],
        [43.86, -2.43],
        [44, -1.92],
      ]
    : [
        [6, -4.29],
        [9.63, -3.73],
        [11.3, -2.91],
        [14.5, -2.24],
        [21, -1.88],
        [26.5, -2.17],
        [28.8, -2.98],
        [31.7, -5.17],
      ];
  const outline = edge.map(([x, y]) => new Vector2(x, y));
  outline.push(
    ...outline
      .slice()
      .reverse()
      .map((v) => new Vector2(v.x, -v.y)),
    outline[0]?.clone() ?? new Vector2(),
  );
  const sections: Bevel[] = tooth
    ? [
        [0, -3.23, iron],
        [0.92, -3.23, brass],
        [1, -2.76, brass],
        [1, 2.77, brass],
        [0.95, 3.21, gold],
        [0.89, 3.38, brass],
        [0, 3.4, brass],
      ]
    : [
        [0, -2.38, shadow],
        [0.87, -2.38, brass],
        [1, -1.91, copper],
        [1, 2.24, iron],
        [0.93, 2.84, brass],
        [0.81, 3.13, gold],
        [0.61, 3.13, brass],
        [0.48, 2.85, copper],
        [0.45, 2.56, shadow],
        [0.34, 2.57, jade],
        [0, 2.58, jade],
      ];
  mesh.grid(outline.length - 1, sections.length - 1, (u, _v, j) => {
    const p = outline[Math.round(u * (outline.length - 1))] as Vector2;
    const [scale, z, c] = sections[j] as Bevel;
    const x = (tooth ? 39 : 19) * (1 - scale) + p.x * scale;
    return [x, p.y * scale, z, c, 1, x / 8, (p.y * scale + z) / 10];
  });
  return mesh.finish();
}

export function wheelMoulds() {
  return {
    gearTooth: web(true),
    gearSpoke: web(false),
    greatRim: race(
      [
        [29, -3, iron],
        [29.24, -3.93, copper],
        [30, -4.21, gold],
        [37.47, -4.17, brass],
        [38.06, -3.66, brass],
        [38.22, -2.71, shadow],
        [38, -2.29, copper],
        [37.9, 1.67, copper],
        [38.26, 2.04, iron],
        [38.21, 3.13, brass],
        [37.89, 3.75, gold],
        [37.15, 4.14, brass],
        [36.93, 4.23, gold],
        [36.33, 4.23, brass],
        [36, 3.85, copper],
        [35.8, 3.63, iron],
        [35.52, 3.74, brass],
        [32.43, 3.81, brass],
        [32.18, 3.58, copper],
        [31.75, 3.58, iron],
        [31.47, 3.91, gold],
        [30.03, 4.16, brass],
        [29.34, 4.07, gold],
        [28.86, 3.33, brass],
        [28.78, 1.71, iron],
        [28.97, -3.01, copper],
      ],
      128,
    ),
    greatHub: race(
      [
        [0, -4, iron],
        [9.38, -4, copper],
        [10.13, -3.6, brass],
        [10.47, -2.6, gold],
        [10.45, -1.8, iron],
        [10.14, 2.41, copper],
        [10.94, 3.52, gold],
        [10.79, 4.46, brass],
        [10.06, 5.08, copper],
        [9.74, 5.91, brass],
        [9.47, 6.51, gold],
        [8.93, 6.63, brass],
        [8.7, 6.31, iron],
        [6.79, 6.29, jade],
        [6.44, 6.73, shadow],
        [6.26, 7.19, brass],
        [5.94, 7.19, gold],
        [5.72, 7.03, iron],
        [5.26, 7.53, shadow],
        [5.06, 8.52, jade],
        [5.13, 8.93, iron],
        [4.71, 9.33, gold],
        [4.1, 9.41, brass],
        [3.82, 9.66, copper],
        [3.4, 10.03, gold],
        [3, 10.11, iron],
        [2.67, 9.65, shadow],
        [0, 9.67, shadow],
      ],
      64,
    ),
    oilPort: race(
      [
        [0, -0.6, iron],
        [1.13, -0.6, shadow],
        [1.25, -0.21, iron],
        [1.24, 0.12, copper],
        [1.07, 0.24, gold],
        [0.91, 0.16, brass],
        [0.78, 0, shadow],
        [0.74, 0.33, iron],
        [0.57, 0.48, gold],
        [0, 0.49, brass],
      ],
      12,
    ),
  };
}
