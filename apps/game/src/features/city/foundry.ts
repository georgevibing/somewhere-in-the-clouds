import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  Box3,
  BoxGeometry,
  Color,
  CylinderGeometry,
  DataTexture,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearFilter,
  LinearMipMapLinearFilter,
  Matrix4,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  Object3D,
  RepeatWrapping,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three/webgpu';
import { cedar, firedBrick, shale, verdigris } from './glazes';
import type { Ironwork } from './ironwork';
import { sculptedMoulds } from './sculpt';
import { windows } from './windows';

export const iron = 0x323137,
  bronze = 0x93603c,
  gild = 0xe6a45e,
  roof = 0x346065,
  brick = 0x75463b,
  wood = 0x985e3e,
  red = 0x922f2e,
  amber = 0xff6916,
  yellow = 0xffa53e;
export const tau = Math.PI * 2;
export type Point = [number, number, number];
type Coat = 'glow' | 'glass' | 'paint' | 'metal' | 'rock' | 'brick' | 'tile' | 'timber';
type Shape = keyof ReturnType<typeof moulds>;
type Batch = { shape: Shape; coat: Coat; instances: { tint: Color; matrix: Matrix4 }[] };

// Drop relief once its profile projects to roughly a pixel. Stagger the
// distances so the whole skyline doesn't change at a single threshold.
// The walls, lit windows, roof silhouettes and navigable spans stay in place.
const TRIM_RANGE: Partial<Record<Shape, number>> = {
  stud: 185,
  wedge: 210,
  sash: 220,
  key: 240,
  baluster: 255,
  dovetail: 270,
  ledge: 305,
  corbel: 320,
  flueStay: 335,
  flagstone: 350,
  ventRing: 375,
  wingedSun: 395,
  rebate: 425,
  sill: 450,
  domeSeams: 465,
  spireSeams: 485,
  surround: 510,
  wingFold: 530,
  stringCourse: 575,
};

// A single batch can cover several islands. Its sphere intersects the courier's
// small shadow camera even over empty sky. Test clusters without breaking the
// draw into more calls or changing instance order (notably for lit windows).
function boundCastings(mesh: InstancedMesh, eye: Vector3 | undefined, range: number) {
  const { geometry } = mesh;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const mould = geometry.boundingBox;
  if (!mould) return;
  const cells = new Map<string, Box3>();
  const matrix = new Matrix4();
  const box = new Box3();
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, matrix);
    box.copy(mould).applyMatrix4(matrix);
    const key = `${Math.floor(matrix.elements[12] / 32)},${Math.floor(matrix.elements[13] / 32)},${Math.floor(matrix.elements[14] / 32)}`;
    const cell = cells.get(key);
    if (cell) cell.union(box);
    else cells.set(key, box.clone());
  }
  const clusters = Array.from(cells.values(), (cell) => cell.expandByScalar(0.01));
  matrix.identity();
  mesh.intersectsFrustum = (frustum) => {
    if (!frustum.intersectsObject(mesh)) return false;
    // Most districts are stamped in world coordinates. Moving machinery and
    // the rotated quay still inherit their parent transforms on every pass.
    const world = mesh.matrixWorld;
    const fixed = world.equals(matrix);
    for (const cell of clusters) {
      const bounds = fixed ? cell : box.copy(cell).applyMatrix4(world);
      if (!frustum.intersectsBox(bounds)) continue;
      if (!eye || range === Infinity || bounds.distanceToPoint(eye) <= range) return true;
    }
    return false;
  };
}

export function randomStream(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function moulds(ironwork: Ironwork | undefined, compact: boolean) {
  return {
    ...ironwork,
    box: new BoxGeometry(),
    plank: new RoundedBoxGeometry(1, 1, 1, 1, 0.065),
    rod: new CylinderGeometry(1, 1, 1, 10),
    drum: new CylinderGeometry(1, 1, 1, 16),
    bell: new CylinderGeometry(0.66, 1, 1, 12),
    cap: new CylinderGeometry(1, 0.72, 1, 10),
    cone: new CylinderGeometry(0.045, 1, 1, 10),
    dome: new SphereGeometry(1, 14, 6, 0, tau, 0, Math.PI / 2),
    ball: new SphereGeometry(1, 10, 6),
    ring: new TorusGeometry(1, 0.12, 7, 28),
    disc: new CylinderGeometry(1, 1, 1, 20).rotateX(Math.PI / 2),
    ...sculptedMoulds(compact),
  };
}

// The same pits interrupt the pigment and the relief.
function grain(seed: number) {
  const rand = randomStream(seed);
  const size = 256;
  const pixels = new Uint8Array(size * size * 4);
  const values = Float32Array.from({ length: size * size }, rand);
  function sample(x: number, y: number, stride: number) {
    const i = Math.floor(x / stride),
      j = Math.floor(y / stride),
      dx = x / stride - i,
      dy = y / stride - j;
    const at = (u: number, v: number) =>
      values[((u * stride) % size) + ((v * stride) % size) * size] ?? 0;
    return (
      (at(i, j) * (1 - dx) + at(i + 1, j) * dx) * (1 - dy) +
      (at(i, j + 1) * (1 - dx) + at(i + 1, j + 1) * dx) * dy
    );
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n =
        0.34 * sample(x, y, 32) + 0.3 * sample(x, y, 8) + 0.15 * sample(x, y, 2) + 0.21 * rand();
      const grey = Math.min(255, Math.max(28, 35 + 350 * n - (rand() < 0.023 ? 80 : 0)));
      const start = (x + y * size) * 4;
      pixels.fill(grey, start, start + 3);
      pixels[start + 3] = 255;
    }
  }
  const map = new DataTexture(pixels, size, size);
  map.needsUpdate = true;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = LinearMipMapLinearFilter;
  map.magFilter = LinearFilter;
  map.repeat.set(3, 3);
  return map;
}

export function foundry(ironwork?: Ironwork, eye?: Vector3, compact = false) {
  const details = new Group();
  details.name = 'Cast ironwork';
  const shapes = moulds(ironwork, compact),
    map = grain(7431);
  const glazing = windows();
  const stone = shale(),
    boards = cedar(),
    clay = firedBrick(),
    copper = verdigris();
  const materials = {
    brick: new MeshStandardNodeMaterial({
      map: clay,
      bumpMap: clay,
      bumpScale: 0.29,
      roughness: 0.92,
    }),
    tile: new MeshStandardNodeMaterial({
      map: copper,
      bumpMap: copper,
      bumpScale: 0.24,
      roughness: 0.63,
      metalness: 0.29,
    }),
    timber: new MeshStandardNodeMaterial({
      map: boards,
      bumpMap: boards,
      bumpScale: 0.079,
      roughness: 0.845,
    }),
    glass: glazing.material,
    paint: new MeshStandardNodeMaterial({
      vertexColors: true,
      map,
      bumpMap: map,
      bumpScale: 0.054,
      roughness: 0.88,
    }),
    metal: new MeshStandardNodeMaterial({
      vertexColors: true,
      map,
      bumpMap: map,
      bumpScale: 0.04,
      metalness: 0.47,
      roughness: 0.49,
    }),
    glow: new MeshBasicNodeMaterial(),
    rock: new MeshStandardNodeMaterial({
      map: stone,
      bumpMap: stone,
      bumpScale: 2.8,
      roughness: 0.99,
    }),
  };
  const rand = randomStream(31898),
    tintRand = randomStream(892);
  const scratch = new Object3D();
  const axis = new Vector3(0, 1, 0);
  const boxes: { x: number; y: number; z: number; w: number; h: number; d: number }[] = [];
  const occluders: typeof boxes = [];
  const smoke: Vector3[] = [];
  const solid = (x: number, y: number, z: number, w: number, h: number, d: number) =>
    boxes.push({ x, y, z, w, h, d });
  function district(name: string, range = Infinity) {
    const batches = new Map<string, Batch>();
    function stamp(shape: Shape, coat: Coat, color: number) {
      const key = shape + coat;
      const batch = batches.get(key) ?? { shape, coat, instances: [] };
      scratch.updateMatrix();
      const tint = new Color(color).multiplyScalar(
        coat === 'glow' || coat === 'glass' ? 2.8 + tintRand() * 1.8 : 0.76 + 0.46 * tintRand(),
      );
      if (coat === 'glass' && shape === 'pane') {
        const { x, y, z } = scratch.position;
        const light = Math.sin(x * 5.31 + y * 11.87 + z * 2.85);
        tint.multiplyScalar(0.73 + light * 0.31);
        if (light < -0.75) tint.g *= 0.69;
      }
      batch.instances.push({ tint, matrix: scratch.matrix.clone() });
      batches.set(key, batch);
    }
    function add(
      shape: Shape,
      color: number,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      coat: Coat = 'paint',
      rz = 0,
      ry = 0,
      rx = 0,
    ) {
      scratch.position.set(x, y, z);
      scratch.rotation.set(rx, ry, rz, 'YXZ');
      scratch.scale.set(w, h, d);
      stamp(shape, coat, color);
    }
    function bar(
      a: Point,
      b: Point,
      r: number,
      color: number,
      coat: Coat = 'metal',
      square = false,
    ) {
      const start = new Vector3(...a),
        end = new Vector3(...b);
      scratch.position.lerpVectors(start, end, 0.5);
      scratch.scale.set(square ? r * 2 : r, start.distanceTo(end), square ? r * 2 : r);
      scratch.quaternion.setFromUnitVectors(axis, end.sub(start).normalize());
      stamp(square ? 'box' : 'rod', coat, color);
    }
    function finish() {
      const group = new Group();
      group.name = name;
      for (const { instances, shape, coat } of batches.values()) {
        // Keep the room light independent of the reflective surface colour.
        // Broad fanlights have their own metal tracery. Seed occupied rooms
        // by address, so adding a tower doesn't reshuffle the whole district.
        const glazingData =
          coat === 'glass'
            ? new InstancedBufferAttribute(new Float32Array(instances.length * 4), 4)
            : null;
        const source = shapes[shape];
        if (!source) throw new Error(`Missing foundry mould: ${shape}`);
        const geometry = glazingData ? source.clone() : source;
        if (glazingData) geometry.setAttribute('roomLight', glazingData);
        const mesh = new InstancedMesh(geometry, materials[coat], instances.length);
        mesh.name = `${shape} ${coat}`;
        const detail = coat === 'metal' || coat === 'paint' ? TRIM_RANGE[shape] : undefined;
        mesh.receiveShadow = coat !== 'glow' && coat !== 'glass';
        // Fine relief sits against a solid wall or roof that already casts.
        mesh.castShadow = mesh.receiveShadow && !detail;
        // Bays in each storey are stamped in order. Alternate layouts when
        // two neighbours hash to the same set of furnishings.
        let previousRoom = -1;
        const previous = new Vector3();
        for (const [index, entry] of instances.entries()) {
          mesh.setMatrixAt(index, entry.matrix);
          if (glazingData) {
            const { r, g, b } = entry.tint;
            scratch.scale.setFromMatrixScale(entry.matrix);
            const { x, y, z } = scratch.position.setFromMatrixPosition(entry.matrix);
            const address =
              (Math.round(x * 10) * 73856093) ^
              (Math.round(y * 10) * 19349663) ^
              (Math.round(z * 10) * 83492791);
            const aspect = scratch.scale.x / scratch.scale.y;
            let seed = aspect > 0.8 || aspect < 0.17 ? -1 : randomStream(address)();
            if (
              seed >= 0 &&
              Math.floor(seed * 8) === previousRoom &&
              y === previous.y &&
              previous.distanceTo(scratch.position) < 2.5 * scratch.scale.x
            )
              seed = (seed + 0.375) % 1;
            previousRoom = Math.floor(seed * 8);
            previous.copy(scratch.position);
            glazingData.setXYZW(index, r, g, b, seed);
          } else mesh.setColorAt(index, entry.tint);
        }
        mesh.matrixAutoUpdate = false;
        const trimRange = detail === undefined ? Infinity : detail * (compact ? 0.55 : 1);
        boundCastings(mesh, eye, Math.min(range, trimRange));
        group.add(mesh);
      }
      batches.clear();
      return group;
    }
    return { add, bar, finish };
  }
  return {
    district,
    compact,
    details,
    hasIronwork: Boolean(ironwork),
    rand,
    solid,
    smoke,
    boxes,
    occluders,
    dispose() {
      glazing.dispose();
      for (const texture of [stone, boards, clay, copper, map]) texture.dispose();
      for (const material of Object.values(materials)) material.dispose();
    },
    update: glazing.update,
  };
}

export type Foundry = ReturnType<typeof foundry>;
export type District = ReturnType<Foundry['district']>;
