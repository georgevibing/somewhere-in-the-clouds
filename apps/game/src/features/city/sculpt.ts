import {
  BoxGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  IcosahedronGeometry,
  LatheGeometry,
  Shape,
  ShapeGeometry,
  Vector2,
  Vector3,
} from 'three/webgpu';
import { berthMoulds } from './berth-moulds';
import { pavingStone } from './forecourt';
import { gearMoulds } from './gear-moulds';
import { hallMoulds } from './hall-moulds';
import { mouldings } from './mouldings';
import { quayMoulds } from './quay-station';
import { roofMoulds } from './roofs';
import { stationMoulds } from './station-moulds';
import { viaductMoulds } from './viaduct-moulds';
import { wheelMoulds } from './wheel';

// Cross sections are drawn from the foot to the crown. The small elliptical
// runout keeps adjacent courses from meeting in a mechanically perfect line.
function turned(profile: [number, number][], sides = 12, flutes = 0) {
  const shape = new LatheGeometry(
    profile.map(([r, y]) => new Vector2(r, y)),
    sides,
  );
  const pos = shape.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const a = (Math.floor(i / profile.length) * Math.PI * 2) / sides;
    const y = pos.getY(i);
    const swelling =
      1 +
      0.013 * Math.sin(3 * a + 4 * y) +
      0.01 * Math.sin(5 * a + 2 * y) +
      flutes * Math.cos((a * sides) / 2);
    pos.setXYZ(
      i,
      pos.getX(i) * swelling + 0.023 * y * y,
      y + 0.006 * Math.sin(3 * a) * pos.getZ(i),
      pos.getZ(i) * swelling,
    );
  }
  if (flutes) {
    shape.computeVertexNormals();
    const n = shape.getAttribute('normal');
    // Match the two normals at the UV seam before instancing the mould.
    for (let i = 0; i < profile.length; i++) {
      const j = pos.count - profile.length + i;
      const v = new Vector3()
        .fromBufferAttribute(n, i)
        .add(new Vector3().fromBufferAttribute(n, j))
        .normalize();
      n.setXYZ(i, v.x, v.y, v.z);
      n.setXYZ(j, v.x, v.y, v.z);
    }
  }
  return shape;
}

function casement(compact: boolean) {
  const arch = new Shape();
  arch.moveTo(0.04, 0);
  arch.lineTo(0.96, 0);
  arch.quadraticCurveTo(1, 0, 1, 0.06);
  arch.lineTo(1, 0.64);
  arch.bezierCurveTo(1, 0.87, 0.73, 0.96, 0.48, 1);
  arch.bezierCurveTo(0.26, 0.96, 0, 0.87, 0, 0.64);
  arch.lineTo(0, 0.06);
  arch.quadraticCurveTo(0, 0, 0.04, 0);
  const frame = new ExtrudeGeometry(arch, { depth: 1, curveSegments: 2, bevelEnabled: false });
  const trim = new Shape();
  trim.moveTo(-0.5, -0.5);
  trim.lineTo(0.5, -0.5);
  trim.lineTo(0.5, 0.2);
  trim.lineTo(0.36, 0.381);
  trim.lineTo(0, 0.5);
  trim.lineTo(-0.36, 0.381);
  trim.lineTo(-0.5, 0.2);
  trim.closePath();
  return {
    ...mouldings(arch, compact),
    trim: new ExtrudeGeometry(trim, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5),
    stud: new CylinderGeometry(0.9, 1, 1, 8).rotateX(Math.PI / 2),
    arch: frame.translate(-0.5, -0.5, -0.5),
    pane: new ShapeGeometry(arch, compact ? 2 : 6).translate(-0.5, -0.5, 0),
  };
}

// A pressed, chipped piece of slate. Squashing and folding the stone in local
// space preserves a rounded crest even when stretched into a tall cliff face.
function slate(detail: number) {
  const shape = new IcosahedronGeometry(1, detail);
  const p = shape.getAttribute('position');
  const n = shape.getAttribute('normal');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const fleck = Math.sin(8 * x + 7 * y + 5 * z) * 0.074 + Math.cos(6 * x - 5 * y) * 0.037;
    const k = 1 + fleck + 0.095 * y;
    const dent = 1 + 0.09 * Math.sin(x * 5 - z * 6);
    p.setXYZ(i, x * k + 0.13 * y * y, y * (1.18 - 0.18 * y * y) * dent, z * k + 0.091 * x * x);
    const v = new Vector3(x + fleck * 1.6, y * 0.8 + fleck * 1.25, z + fleck * 2).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return shape;
}

function bunting() {
  const flag = new BoxGeometry(1.23, 2.28, 0.051, 8, 7, 1);
  const p = flag.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i) - 1.14,
      v = -y / 2.28;
    const swallowtail = Math.abs(x) * v ** 5;
    p.setXYZ(
      i,
      x - 0.154 * v * v,
      y - 0.66 * swallowtail + 0.07 * Math.sin(5 * x) * v,
      p.getZ(i) + 0.085 * Math.cos(x * 14 + y) * v + 0.277 * v ** 3,
    );
  }
  flag.computeVertexNormals();
  return flag;
}

// The island narrows into finger-shaped seams underneath. The broken edges
// follow the layers rather than cutting all the way through at one elevation.
function basalt() {
  const shape = turned(
    [
      [0, -1],
      [0.253, -0.954],
      [0.492, -0.753],
      [0.672, -0.32],
      [0.908, 0.12],
      [0.88, 0.347],
      [1, 0.646],
      [0.941, 0.886],
      [0.628, 0.976],
      [0, 1],
    ],
    11,
  );
  const p = shape.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const ridge = 1 + 0.125 * Math.sin(13 * x - 6 * z + y) + 0.089 * Math.sin(7 * x + y * 14);
    p.setXYZ(
      i,
      x * ridge + 0.238 * y * y,
      y + 0.054 * Math.sin(x * 11 + z * 13) * Math.abs(x),
      z * ridge + 0.291 * y,
    );
  }
  shape.computeVertexNormals();
  return shape;
}

export function sculptedMoulds(compact = false) {
  function keep(sides: number, wraps: number, courses: number) {
    const wall = turned(
      [
        [0, -0.5],
        [1.022, -0.5],
        [1.036, -0.47],
        [1, -0.36],
        [0.967, -0.12],
        [0.998, 0.31],
        [1.04, 0.47],
        [1.01, 0.5],
        [0, 0.5],
      ],
      sides,
    );
    // Lathe UVs allocate equal space to every span, stretching the centre
    // courses into stripes. Lay the mortar by height along the brick drum.
    const uv = wall.getAttribute('uv');
    const pos = wall.getAttribute('position');
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, uv.getX(i) * wraps, (pos.getY(i) + 0.5) * courses);
    return wall;
  }
  return {
    ...casement(compact),
    ...berthMoulds(),
    ...roofMoulds(),
    ...stationMoulds(),
    ...hallMoulds(),
    flagstone: pavingStone(),
    ...gearMoulds(),
    ...viaductMoulds(),
    ...wheelMoulds(),
    ...quayMoulds(),
    flag: bunting(),
    basalt: basalt(),
    rock: slate(1),
    crag: slate(0),
    lowKeep: keep(24, 2, 1.28),
    keep: keep(24, 2, 2.38),
    highKeep: keep(24, 2, 3.98),
    millKeep: keep(24, 2, 6.12),
    cupola: turned(
      [
        [0, 0],
        [0.9, 0],
        [1, 0.035],
        [0.992, 0.11],
        [0.96, 0.14],
        [0.94, 0.33],
        [0.843, 0.54],
        [0.65, 0.74],
        [0.41, 0.855],
        [0.24, 0.91],
        [0.19, 1],
        [0, 1],
      ],
      16,
      0.035,
    ),
    spire: turned(
      [
        [0, 0],
        [0.91, 0],
        [1, 0.025],
        [0.969, 0.056],
        [0.79, 0.108],
        [0.615, 0.21],
        [0.455, 0.39],
        [0.32, 0.575],
        [0.22, 0.68],
        [0.12, 0.845],
        [0.05, 1],
        [0, 1],
      ],
      12,
      0.029,
    ),

    stack: turned([
      [0, 0],
      [0.99, 0],
      [1, 0.045],
      [0.83, 0.115],
      [0.74, 0.29],
      [0.632, 0.84],
      [0.685, 0.902],
      [0.74, 0.94],
      [0.733, 1],
      [0.5, 1],
      [0.485, 0.87],
      [0, 0.82],
    ]),
    collar: turned([
      [0, -0.5],
      [0.77, -0.5],
      [0.82, -0.36],
      [0.855, 0.052],
      [0.981, 0.18],
      [1, 0.42],
      [0.953, 0.5],
      [0, 0.5],
    ]),
    coat: turned(
      [
        [0, 0],
        [0.91, 0],
        [1, 0.072],
        [0.943, 0.194],
        [0.821, 0.42],
        [0.787, 0.79],
        [0.671, 0.95],
        [0.392, 1],
        [0, 1],
      ],
      10,
    ),
    cask: turned([
      [0, -0.5],
      [0.77, -0.5],
      [0.84, -0.427],
      [0.973, -0.216],
      [1, 0],
      [0.967, 0.237],
      [0.811, 0.461],
      [0.75, 0.5],
      [0, 0.5],
    ]),
  };
}
