import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  type DataTexture,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three/webgpu';

import { clayMaps, furnaceMap } from './clay';

export const TAU = Math.PI * 2;
export type Point = [number, number, number];
export const brass = 0xe9b56b,
  oldGold = 0xbf844d,
  iron = 0x585562,
  coal = 0x282027,
  leather = 0x73402b,
  red = 0xa44236,
  scarlet = 0xe13727,
  cream = 0xf2d6ad,
  bronze = 0xb87351,
  steel = 0xb6aca1;

/** Forge shared finishes once for the frame, undercarriage and animated parts. */
export function finishes() {
  const { colour, relief, cloth, canvas } = clayMaps();
  const coat = (
    metalness: number,
    roughness: number,
    bumpMap: DataTexture,
    bumpScale: number,
    colourMap: DataTexture | null = colour,
  ) =>
    new MeshStandardMaterial({
      vertexColors: true,
      metalness,
      roughness,
      map: colourMap,
      bumpMap,
      roughnessMap: bumpMap,
      bumpScale,
      side: DoubleSide,
    });
  return {
    paint: coat(0.06, 0.87, relief, 1.48),
    metal: coat(0.58, 0.66, relief, 1.35),
    textile: coat(0, 0.98, cloth, 1.1, canvas),
    skin: coat(0.0, 0.82, relief, 0.13, null),
    light: new MeshStandardMaterial({
      vertexColors: true,
      emissive: 0xffffff,
      emissiveMap: furnaceMap(),
      emissiveIntensity: 4.7,
    }),
    glass: new MeshStandardMaterial({
      color: 0x9bd5de,
      roughness: 0.29,
      metalness: 0.26,
      transparent: true,
      opacity: 0.155,
      depthWrite: false,
      side: DoubleSide,
    }),
  };
}
type Finish = keyof ReturnType<typeof finishes>;
type Surface = {
  position: number[];
  normal: number[];
  uv: number[];
  color: number[];
  index: number[];
};

const up = new Vector3(0, 1, 0);

/** Accumulate each finish into one indexed mesh in the moving part's own local space. */
export class Workshop {
  private readonly surfaces = new Map<Finish, Surface>();
  constructor(readonly materials: ReturnType<typeof finishes>) {}
  fork() {
    return new Workshop(this.materials);
  }
  add(geometry: BufferGeometry, tint: number, finish: Finish = 'metal') {
    const surface = this.surfaces.get(finish) ?? {
      position: [],
      normal: [],
      uv: [],
      color: [],
      index: [],
    };
    this.surfaces.set(finish, surface);
    const p = geometry.getAttribute('position'),
      n = geometry.getAttribute('normal');
    const color = new Color(tint);
    // Keep the firebox gradient continuous over the bevel of each separate lamp.
    if (finish === 'light') geometry.computeBoundingBox();
    const box = finish === 'light' ? geometry.boundingBox : null;
    const extent = box?.getSize(new Vector3());
    const shade = geometry.getAttribute('shade');
    const cheek = geometry.getAttribute('blush');
    const scale = finish === 'skin' ? 1.35 : finish === 'textile' ? 0.9 : 0.7;
    // Box-project per triangle so the hammered grain stays round on curved pipework.
    // Split only at chart boundaries, reusing normals to keep the surface smooth.
    const chart = new Uint32Array(p.count * 3);
    const emit = (i: number, axis: number) => {
      const key = i + axis * p.count;
      const found = chart[key];
      if (found) {
        surface.index.push(found - 1);
        return;
      }
      const id = surface.position.length / 3;
      chart[key] = id + 1;
      surface.index.push(id);
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      const nx = n.getX(i),
        ny = n.getY(i),
        nz = n.getZ(i);
      // Warp in assembly space so neighbouring plates share the same thumb dents.
      const squeeze = 0.009 * Math.sin(10 * x + 4 * y + 7 * z) * Math.cos(6 * y - 5 * z);
      const knead = 0.0032 * Math.sin(13 * y + 16 * z + 11 * x);
      surface.position.push(
        x + squeeze + 0.0018 * Math.sin(21 * y + 27 * z),
        y + 0.009 * Math.cos(8 * z + 3 * y) * Math.sin(7 * x + 3 * z) + knead,
        z + 0.009 * Math.sin(5 * x + 8 * y - 5 * z) + 0.0021 * Math.cos(31 * x + 28 * y),
      );
      surface.normal.push(nx, ny, nz);
      const stipple =
        0.044 * Math.sin(x * 17 + y * 19 + z * 13) + 0.043 * Math.cos(x * 31 - y * 29 + z * 7);
      const amount =
        (0.89 +
          0.12 * ny +
          (finish === 'skin' ? stipple * 0.42 : stipple) +
          (finish === 'metal' ? 0.24 + 0.26 * Math.max(0, ny) ** 3 : 0)) *
        (shade?.getX(i) ?? 1);
      const blush = cheek?.getX(i) ?? 0;
      surface.color.push(
        color.r * amount,
        color.g * amount * (1 - blush),
        color.b * amount * (1 - 0.83 * blush),
      );
      if (box && extent) {
        const u = extent.x < extent.z ? (z - box.min.z) / extent.z : (x - box.min.x) / extent.x;
        const v =
          extent.y < Math.min(extent.x, extent.z)
            ? (z - box.min.z) / extent.z
            : (y - box.min.y) / extent.y;
        surface.uv.push(u, v);
      } else surface.uv.push((axis === 0 ? z : x) * scale, (axis === 1 ? z : y) * scale);
    };
    const index = geometry.index?.array;
    for (let i = 0; i < (index?.length ?? p.count); i += 3) {
      const a = index?.[i] ?? i,
        b = index?.[i + 1] ?? i + 1,
        c = index?.[i + 2] ?? i + 2;
      const x = Math.abs(n.getX(a) + n.getX(b) + n.getX(c));
      const y = Math.abs(n.getY(a) + n.getY(b) + n.getY(c));
      const z = Math.abs(n.getZ(a) + n.getZ(b) + n.getZ(c));
      const axis = x >= y && x >= z ? 0 : y >= z ? 1 : 2;
      emit(a, axis);
      emit(b, axis);
      emit(c, axis);
    }
    geometry.dispose();
  }
  bake(name: string) {
    const group = new Group();
    group.name = name;
    for (const [finish, surface] of this.surfaces) {
      const geometry = new BufferGeometry();
      for (const key of ['position', 'normal', 'uv', 'color'] as const)
        geometry.setAttribute(key, new Float32BufferAttribute(surface[key], key === 'uv' ? 2 : 3));
      geometry.setIndex(surface.index);
      const mesh = new Mesh(geometry, this.materials[finish]);
      mesh.name = `${name} ${finish}`;
      mesh.castShadow = mesh.receiveShadow = finish !== 'glass' && finish !== 'light';
      group.add(mesh);
    }
    this.surfaces.clear();
    return group;
  }
  ball(
    pos: Point,
    size: Point,
    tint: number,
    finish: Finish = 'metal',
    rotation: Point = [0, 0, 0],
    segments = 14,
  ) {
    const geo = new SphereGeometry(1, segments, Math.ceil(segments * 0.64));
    this.add(
      geo
        .scale(...size)
        .rotateX(rotation[0])
        .rotateY(rotation[1])
        .rotateZ(rotation[2])
        .translate(...pos),
      tint,
      finish,
    );
  }
  box(
    pos: Point,
    size: Point,
    tint: number,
    finish: Finish = 'metal',
    roundness = 0.02,
    rotation: Point = [0, 0, 0],
  ) {
    const geo = new RoundedBoxGeometry(...size, roundness === 0 ? 0 : 1, roundness);
    this.add(
      geo
        .rotateX(rotation[0])
        .rotateY(rotation[1])
        .rotateZ(rotation[2])
        .translate(...pos),
      tint,
      finish,
    );
  }
  rod(
    start: Point,
    end: Point,
    radius: number,
    tint: number,
    finish: Finish = 'metal',
    endRadius = radius,
    segments = 12,
  ) {
    const a = new Vector3(...start),
      b = new Vector3(...end);
    const geo = new CylinderGeometry(endRadius, radius, a.distanceTo(b), segments);
    const direction = b.clone().sub(a).normalize();
    geo.applyQuaternion(new Quaternion().setFromUnitVectors(up, direction));
    this.add(geo.translate(...a.lerp(b, 0.5).toArray()), tint, finish);
  }
  pipe(
    points: Point[],
    radius: number,
    tint: number,
    finish: Finish = 'metal',
    segments = 20,
    sides = 8,
  ) {
    const curve = new CatmullRomCurve3(points.map((point) => new Vector3(...point)));
    this.add(new TubeGeometry(curve, segments, radius, sides), tint, finish);
  }
  /** Shape the cross section along a swept part for rolled curls, brows and folded sleeves. */
  sweep(
    points: Point[],
    width: (t: number) => number,
    tint: number,
    finish: Finish = 'paint',
    segments = 14,
    sides = 10,
    flatten = 1,
  ) {
    const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)));
    const { normals, binormals } = curve.computeFrenetFrames(segments, false);
    const centres = curve.getSpacedPoints(segments);
    const point = new Vector3();
    this.patch(
      sides,
      segments,
      (u, v) => {
        const index = Math.round(v * segments);
        const n = normals[index] ?? up,
          b = binormals[index] ?? up;
        return point
          .copy(centres[index] ?? up)
          .addScaledVector(n, width(v) * Math.cos(TAU * u))
          .addScaledVector(b, width(v) * flatten * Math.sin(TAU * u))
          .toArray();
      },
      tint,
      finish,
    );
  }
  hoop(
    pos: Point,
    radius: number,
    thickness: number,
    tint: number,
    rotation: Point = [0, 0, 0],
    finish: Finish = 'metal',
    segments = 32,
  ) {
    const geo = new TorusGeometry(
      radius,
      thickness,
      radius < 0.12 ? 6 : 7,
      radius < 0.12 ? Math.min(segments, 15) : segments,
    );
    this.add(
      geo
        .rotateX(rotation[0])
        .rotateY(rotation[1])
        .rotateZ(rotation[2])
        .translate(...pos),
      tint,
      finish,
    );
  }
  /** Revolve a cast profile around an arbitrary axis, including its return lip. */
  turn(
    origin: Point,
    axis: Point,
    profile: [number, number, number?][],
    tint: number,
    sides = 16,
    finish: Finish = 'metal',
  ) {
    const orient = new Quaternion().setFromUnitVectors(up, new Vector3(...axis).normalize());
    const centre = new Vector3(...origin);
    const point = new Vector3();
    const rows = profile.length - 1;
    this.patch(
      sides,
      rows,
      (u, v) => {
        const [h, r] = profile[Math.round(rows * v)] ?? [0, 0];
        const a = u * TAU;
        return point
          .set(r * Math.cos(a), h, -r * Math.sin(a))
          .applyQuaternion(orient)
          .add(centre)
          .toArray();
      },
      tint,
      finish,
      (_, v) => profile[Math.round(rows * v)]?.[2] ?? 1,
    );
  }
  bolt(pos: Point, axis: Point, r: number, tint: number) {
    const t = 0.95 + 0.08 * Math.sin(pos[0] * 12 + pos[1] * 31 + pos[2] * 42);
    // The tiny studs use a single hexagonal crown. Keep the recessed dimple
    // and broader chamfer for exposed hinge pins at the player's shoulder.
    if (r < 0.044) {
      this.turn(
        pos,
        axis,
        [
          [-0.18 * r, 1.075 * r, 0.35],
          [0.25 * r, r, 0.78],
          [0.49 * r * t, 0.74 * r, 1.39],
          [0.56 * r, 0, 0.72],
        ],
        tint,
        6,
      );
      return;
    }
    this.turn(
      pos,
      axis,
      [
        [-0.18 * r, 1.12 * r, 0.39],
        [0.11 * r, 1.04 * r, 0.7],
        [0.52 * r * t, 0.81 * r, 1.4],
        [0.59 * r, 0.18 * r, 0.85],
        [0.51 * r, 0, 0.5],
      ],
      tint,
      7,
    );
  }
  patch(
    along: number,
    across: number,
    locate: (u: number, v: number) => Point,
    tint: number,
    finish: Finish = 'metal',
    shade?: (u: number, v: number) => number,
    blush?: (p: Point) => number,
  ) {
    const shades: number[] = [];
    const blushes: number[] = [];
    const positions: number[] = [],
      indices: number[] = [];
    for (let j = 0; j <= across; j++)
      for (let i = 0; i <= along; i++) {
        const point = locate(i / along, j / across);
        positions.push(...point);
        if (blush) blushes.push(blush(point));
        if (shade) shades.push(shade(i / along, j / across));
      }
    // Turned profiles often meet at the centre of a cap. Keep one triangle per
    // wedge there so zero-area faces don't cost raster work or create zero normals.
    const distinct = (a: number, b: number) =>
      positions[3 * a] !== positions[3 * b] ||
      positions[3 * a + 1] !== positions[3 * b + 1] ||
      positions[3 * a + 2] !== positions[3 * b + 2];
    for (let j = 0; j < across; j++)
      for (let i = 0; i < along; i++) {
        const a = i + j * (along + 1),
          b = a + along + 1;
        if (distinct(a, a + 1)) indices.push(a, a + 1, b);
        if (distinct(b, b + 1)) indices.push(b, a + 1, b + 1);
      }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    if (shade) geo.setAttribute('shade', new Float32BufferAttribute(shades, 1));
    if (blush) geo.setAttribute('blush', new Float32BufferAttribute(blushes, 1));
    geo.computeVertexNormals();
    this.add(geo, tint, finish);
  }
}
