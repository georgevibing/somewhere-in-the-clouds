import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three/webgpu';
import type { Paintworks } from './finishes';

export type { Paintworks } from './finishes';

export const BRASS = 0xd89853,
  INK = 0x362b2b,
  IRON = 0x555155,
  RED = 0xad4034,
  LINEN = 0xf0cd9d,
  BLUE = 0x436784,
  WOOD = 0x9c5e40,
  LIGHT = 0xffb957;
export const TAU = 2 * Math.PI;
export const SIDES = [-1, 1];
export type Point = [number, number, number];

type Sample = [x: number, y: number, z: number, shade: number];
type Profile = [offset: number, radius: number, shade?: number];

/** Rings run along +X. Fold the last normal onto the first for a seamless glaze. */
export function skin(
  steps: number,
  around: number,
  sample: (row: number, j: number, angle: number) => Sample,
) {
  const pos: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    index: number[] = [];
  for (let i = 0; i <= steps; i++) {
    for (let j = 0; j <= around; j++) {
      const [x, y, z, shade] = sample(i, j, (TAU * j) / around);
      pos.push(x, y, z);
      uv.push(i / steps, j / around);
      colors.push(shade, shade, shade);
      const n = i * (around + 1) + j;
      if (i && j) index.push(n - around - 2, n - 1, n, n - around - 2, n, n - around - 1);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const normals = geo.getAttribute('normal');
  const first = new Vector3(),
    last = new Vector3();
  for (let row = 0; row <= steps; row++) {
    const n = row * (around + 1);
    first
      .fromBufferAttribute(normals, n)
      .add(last.fromBufferAttribute(normals, n + around))
      .normalize();
    normals.setXYZ(n, first.x, first.y, first.z);
    normals.setXYZ(n + around, first.x, first.y, first.z);
  }
  return geo;
}

// A wide rolled edge with one bevel facet. Keep the span flat so long plates
// catch narrow highlights without making tiny straps look pillowy.
export function plate(w: number, h: number, d: number, r: number) {
  const hw = w / 2,
    hd = d / 2;
  const radius = Math.min(hw * 0.8, hd * 0.8, h * 0.41, r);
  const corners = [
    [-1, 1],
    [-1, 1],
    [-1, -1],
    [-1, -1],
    [1, -1],
    [1, -1],
    [1, 1],
    [1, 1],
  ] as const;
  const shape = skin(3, 8, (i, j) => {
    const [sx, sz] = corners[j % 8] ?? corners[0];
    const end = i === 0 || i === 3;
    const dx = j % 4 === 0 || j % 4 === 3;
    const inset = end ? radius * 0.75 : 0;
    return [
      sx * (hw - (dx ? radius : inset)),
      (i < 2 ? -1 : 1) * (h / 2 - (end ? 0 : radius)),
      sz * (hd - (dx ? inset : radius)),
      end ? 1.18 : 1,
    ];
  });
  const ends = shape.index;
  const indices = ends ? Array.from(ends.array) : [];
  for (let j = 1; j < 7; j++) indices.push(0, j, j + 1, 27, 28 + j, 27 + j);
  shape.setIndex(indices);
  shape.computeVertexNormals();
  return shape;
}

export class Assembly {
  private solids: BufferGeometry[] = [];
  private lamps: BufferGeometry[] = [];
  private cabins: BufferGeometry[] = [];
  private canvas: BufferGeometry[] = [];
  add(
    shape: BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
    brightness = 1,
    fabric = false,
  ) {
    shape.translate(x, y, z);
    const count = shape.getAttribute('position').count;
    const lamp = color === LIGHT;
    const c = new Color(lamp ? 0xffdda8 : color);
    const uv = shape.getAttribute('uv');
    const data = new Float32Array(count * 3);
    const tint = shape.getAttribute('color');
    const pos = shape.getAttribute('position');
    const seed = x * 11.83 + y * 2.7 + z * 9.39;
    const value = (lamp ? brightness : 1.04) * (0.94 + 0.12 * Math.sin(seed));
    for (let i = 0; i < count; i++) {
      const u = uv.getX(i),
        v = uv.getY(i);
      const strength = (tint?.getX(i) ?? 1) * value;
      const shade = lamp ? strength * (0.6 + 0.54 * Math.sin(Math.PI * v)) : strength;
      data[i * 3] = c.r * shade;
      data[i * 3 + 1] = c.g * shade;
      data[i * 3 + 2] = c.b * shade;
      // A shared three-quarter projection keeps long rails, turned rims and
      // bevel caps at a consistent grain size across each local assembly.
      const size = pos.count < 150 ? 0.23 : 0.12;
      if (fabric || lamp) uv.setXY(i, u + Math.sin(seed) * 0.46, v + Math.sin(seed * 0.31) * 0.49);
      else
        uv.setXY(
          i,
          (pos.getX(i) + 0.62 * pos.getZ(i)) * size,
          (pos.getY(i) - 0.58 * pos.getZ(i)) * size,
        );
    }
    shape.setAttribute('color', new Float32BufferAttribute(data, 3));
    (lamp ? this.lamps : fabric ? this.canvas : this.solids).push(shape);
  }
  // Stretch the cloth continuously over the ribs. Sizes are measured in
  // metres so the weave on a narrow panel doesn't streak across its girth.
  cloth(
    shape: BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
  ) {
    const uv = shape.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
    this.add(shape, color, x, y, z, 1, true);
  }

  // A timber keel is lofted from its cross sections. Each course wraps an
  // elliptical stem at both ends, with the long side left straight for windows.
  hull(
    c: number,
    x: number,
    y: number,
    z: number,
    courses: [number, number, number, number][],
    ends = 6,
  ) {
    const shape = skin(courses.length - 1, 2 * ends + 2, (i, j) => {
      const [rise, length, radius, value] = courses[i] as [number, number, number, number];
      const side = j <= ends ? 1 : -1;
      const t = j === 2 * ends + 2 ? 0 : (j % (ends + 1)) / ends;
      const a = Math.PI * (t - 0.5);
      const stem = Math.min(length, radius * 1.18);
      const dx = side * (length - stem + stem * Math.cos(a));
      const dz = side * radius * Math.sin(a);
      return [j === 2 * ends + 2 ? -dx : dx, rise, j === 2 * ends + 2 ? -dz : dz, value];
    });
    this.add(shape, c, x, y, z);
  }

  // Rounded brass rebate, rounded pane and a deep timber return. Angle zero
  // looks out along local +Z, allowing bays around a curved observation room.
  window(
    x: number,
    y: number,
    z: number,
    angle: number,
    w: number,
    h: number,
    light: number,
    sides = 12,
    scene?: 0 | 1 | 2 | 3,
  ) {
    const edge = (u: number) => Math.sign(u) * Math.abs(u) ** 0.53;
    const frame = skin(3, sides, (i, _j, a) => {
      const r = [1.11, 1.08, 0.96, 0.85][i] ?? 1;
      return [
        (edge(Math.cos(a)) * r * w) / 2,
        (-edge(Math.sin(a)) * r * h) / 2,
        ([-0.23, 0.045, 0.12, 0.03][i] ?? 0) * w,
        [0.24, 0.67, 1.53, 0.49][i] ?? 1,
      ];
    });
    this.add(frame.rotateY(angle), BRASS, x, y, z);
    const pane = new CircleGeometry(1, sides);
    const pos = pane.getAttribute('position'),
      uv = pane.getAttribute('uv'),
      tint = [];
    const address =
      scene === undefined ? Math.abs(Math.sin(x * 5.9 + y * 0.43 - z * 11.4)) : (scene + 0.5) / 4;
    for (let i = 0; i < pos.count; i++) {
      const u = edge(pos.getX(i)),
        v = edge(pos.getY(i));
      pos.setXYZ(i, u * w * 0.5, v * h * 0.5, 0.046 * w);
      uv.setXY(i, 0.5 + u * 0.5, 0.5 + v * 0.5);
      tint.push(light, address, 0);
    }
    pane.setAttribute('color', new Float32BufferAttribute(tint, 3));
    this.cabins.push(pane.rotateY(angle).translate(x, y, z));
  }

  box(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tilt = 0,
    roll = 0,
    bevel = 0,
  ) {
    const block = bevel ? plate(w, h, d, bevel) : new BoxGeometry(w, h, d);
    this.add(block.rotateZ(tilt).rotateX(roll), c, x, y, z);
  }
  globe(
    c: number,
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    sides = 12,
  ) {
    this.add(new SphereGeometry(1, sides, Math.round(sides * 0.65)).scale(rx, ry, rz), c, x, y, z);
  }
  beam(c: number, a: Point, b: Point, r: number, rEnd = r, sides = 8) {
    const from = new Vector3(...a),
      to = new Vector3(...b);
    const rotation = new Quaternion().setFromUnitVectors(
      new Vector3(0, 1, 0),
      to.clone().sub(from).normalize(),
    );
    const tube = new CylinderGeometry(rEnd, r, from.distanceTo(to), sides).applyQuaternion(
      rotation,
    );
    const mid = from.lerp(to, 0.5);
    this.add(tube, c, mid.x, mid.y, mid.z);
  }
  pipe(c: number, points: Point[], r: number, steps = 10, sides = 6) {
    const path = new CatmullRomCurve3(points.map((p) => new Vector3(...p)));
    this.add(new TubeGeometry(path, steps, r, sides, false), c, 0, 0, 0);
  }
  turn(
    c: number,
    x: number,
    y: number,
    z: number,
    profile: Profile[],
    sides = 14,
    horizontal = false,
    shift?: (offset: number) => number,
  ) {
    const shape = skin(profile.length - 1, sides, (i, _j, a) => {
      const [offset, r, shade] = profile[i] ?? [0, 0];
      const cast = r * (1 + 0.012 * Math.sin(5 * a + x) + 0.006 * Math.sin(3 * a + offset));
      return [offset, Math.sin(a) * cast, Math.cos(a) * cast + (shift?.(offset) ?? 0), shade ?? 1];
    });
    if (!horizontal) shape.rotateZ(Math.PI / 2);
    this.add(shape, c, x, y, z);
  }
  hoop(c: number, x: number, y: number, z: number, r: number, wire: number, sides = 20) {
    this.add(new TorusGeometry(r, wire, 6, sides).rotateY(Math.PI * 0.5), c, x, y, z);
  }
  finish(paint: Paintworks) {
    const group = new Group();
    for (const parts of [this.solids, this.lamps, this.cabins, this.canvas]) {
      if (!parts.length) continue;
      const glowing = parts === this.lamps;
      const finish =
        parts === this.canvas
          ? paint.cloth
          : parts === this.cabins
            ? paint.cabin
            : glowing
              ? paint.light
              : paint.metal;
      const mesh = new Mesh(mergeGeometries(parts), finish);
      mesh.castShadow = mesh.receiveShadow = !glowing;
      group.add(mesh);
      for (const part of parts) part.dispose();
      parts.length = 0;
    }
    return group;
  }
}
