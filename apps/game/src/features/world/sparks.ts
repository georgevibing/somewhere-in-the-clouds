import { attribute, mix, smoothstep, texture, uv, vec3, vec4 } from 'three/tsl';
import {
  BoxGeometry,
  type BufferGeometry,
  Color,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  LatheGeometry,
  MathUtils,
  MeshBasicNodeMaterial,
  Object3D,
  OctahedronGeometry,
  type PerspectiveCamera,
  PlaneGeometry,
  type Quaternion,
  type Texture,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three/webgpu';

function solids(shape: BufferGeometry, count: number) {
  const mesh = new InstancedMesh(shape, new MeshBasicNodeMaterial({ vertexColors: true }), count);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.setColorAt(0, new Color());
  mesh.instanceColor?.setUsage(DynamicDrawUsage);
  return mesh;
}

/** Opaque batches for velocity-aligned cinders and mechanical parts. Dust and
 * the hot cores of the bursts share a depth-faded pass with the boiler smoke. */
export function sparks(atlas: Texture) {
  const mesh = new Group();
  const shape = new OctahedronGeometry(1);
  const position = shape.getAttribute('position');
  const stops: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    if (y < 0) stops.push(0.23, 0.14, 0.11);
    else if (y > 0) stops.push(1, 1, 1);
    else stops.push(1, 0.83, 0.65);
    position.setY(i, y < 0 ? -1.35 : y * 0.52);
  }
  shape.setAttribute('color', new Float32BufferAttribute(stops, 3));
  const streaks = solids(shape, 512);
  const washer = new TorusGeometry(0.72, 0.28, 5, 9);
  const n = washer.getAttribute('normal');
  const brass: number[] = [];
  for (let i = 0; i < n.count; i++) {
    const k = 0.63 + 0.45 * n.getY(i) + 0.22 * n.getZ(i);
    brass.push(k * 1.63, k * k, k * 0.39);
  }
  washer.setAttribute('color', new Float32BufferAttribute(brass, 3));
  // Up to three showers can still have tumbling fittings in flight.
  const fittings = solids(washer, 54);
  // A steel shank, a rolled brass washer and a bevelled hexagonal cap.
  const bolt = new LatheGeometry(
    [
      new Vector2(0, -1.23),
      new Vector2(0.31, -1.23),
      new Vector2(0.31, -0.17),
      new Vector2(0.93, -0.17),
      new Vector2(1, -0.08),
      new Vector2(0.97, 0.07),
      new Vector2(0.64, 0.07),
      new Vector2(0.69, 0.18),
      new Vector2(0.69, 0.51),
      new Vector2(0.55, 0.67),
      new Vector2(0, 0.67),
    ],
    6,
  );
  const profile = [0.09, 0.27, 0.18, 0.23, 1.04, 1.84, 0.26, 0.57, 0.71, 2.4, 1.21];
  const metal: number[] = [];
  for (let i = 0; i < bolt.getAttribute('position').count; i++) {
    const row = i % profile.length;
    const k =
      (profile[row] ?? 1) * (1 + 0.53 * Math.cos((Math.floor(i / profile.length) * Math.PI) / 3));
    if (row < 3) metal.push(k * 0.63, k * 0.79, k);
    else metal.push(k, k * 0.56, k * 0.13);
  }
  bolt.setAttribute('color', new Float32BufferAttribute(metal, 3));
  const rivets = solids(bolt, 16);
  rivets.name = 'Replacement fasteners';
  // Shear the broken edges, leaving the fresh cut brighter than the bark.
  const sliver = new BoxGeometry();
  const points = sliver.getAttribute('position');
  const faces = sliver.getAttribute('normal');
  const facets: number[] = [];
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      y = points.getY(i),
      z = points.getZ(i);
    points.setXYZ(i, x * (1.17 - 0.82 * z), y + x * 0.13, z + x * 0.57 + y * 0.15);
    // Keep a strip of dark bark at the leading end against the deck lights.
    const face = 0.72 + faces.getY(i) * 0.52 + faces.getX(i) * 0.31;
    const value = z > 0 ? Math.max(0.06, face * 0.25) : face + 0.31;
    facets.push(value, value, value);
  }
  sliver.setAttribute('color', new Float32BufferAttribute(facets, 3));
  const fragments = solids(sliver, 72);
  fragments.name = 'Contact fragments';
  const stain = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  const strip = new PlaneGeometry().rotateX(-Math.PI / 2);
  const fade = new InstancedBufferAttribute(new Float32Array(8), 1);
  strip.setAttribute('scuff', fade.setUsage(DynamicDrawUsage));
  const progress = uv().y;
  const width = progress.mul(Math.PI).sin().max(0).sqrt();
  const fibre = uv().x.sub(0.5).mul(2).add(progress.mul(23).sin().mul(0.07));
  const edge = smoothstep(0.17, 0.82, fibre.abs().add(width.oneMinus())).oneMinus();
  const grain = fibre
    .mul(41)
    .add(progress.mul(6))
    .sin()
    .mul(0.19)
    .add(progress.mul(61).sin().mul(0.08))
    .add(0.75);
  stain.colorNode = vec4(
    vec3(0.032, 0.009, 0.006),
    edge.mul(grain).mul(attribute('scuff', 'float')),
  );
  const tracks = new InstancedMesh(strip, stain, 8);
  tracks.name = 'Deck scuffs';
  tracks.frustumCulled = false;
  tracks.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.add(streaks, fittings, rivets, fragments, tracks);

  const up = new Vector3(0, 1, 0),
    normal = new Vector3(),
    bit = new Object3D();
  function write(batch: InstancedMesh, color: Color) {
    if (batch.count >= batch.instanceMatrix.count) return;
    bit.updateMatrix();
    batch.setMatrixAt(batch.count, bit.matrix);
    batch.setColorAt(batch.count++, color);
  }
  function streak(p: Vector3, direction: Vector3, color: Color, width: number, extent: number) {
    bit.position.copy(p);
    bit.quaternion.setFromUnitVectors(up, normal.copy(direction).normalize());
    bit.scale.set(width, extent, width);
    write(streaks, color);
  }
  function fitting(p: Vector3, color: Color, size: number, spin: number) {
    bit.position.copy(p);
    bit.rotation.set(spin, spin * 1.32, spin * 0.62);
    bit.scale.set(size, size, size * 0.65);
    write(fittings, color);
  }
  function shard(
    p: Vector3,
    color: Color,
    width: number,
    length: number,
    spin: number,
    tilt: number,
  ) {
    bit.position.copy(p);
    bit.rotation.set(tilt, spin, tilt * 0.73, 'YXZ');
    bit.scale.set(width, 0.39 * width, length);
    write(fragments, color);
  }
  function scuff(p: Vector3, angle: number, length: number, opacity: number) {
    if (length < 0.01 || opacity < 0.005 || tracks.count >= 8) return;
    bit.position.copy(p);
    bit.rotation.set(0, angle, 0);
    bit.scale.set(0.83, 1, length);
    bit.updateMatrix();
    fade.setX(tracks.count, opacity);
    fade.needsUpdate = true;
    tracks.setMatrixAt(tracks.count++, bit.matrix);
  }
  function rivet(p: Vector3, attitude: Quaternion, color: Color, size: number, twist: number) {
    bit.position.copy(p);
    bit.rotation.set(twist * 0.24, twist, twist * 0.37);
    bit.quaternion.premultiply(attitude);
    bit.scale.setScalar(size);
    write(rivets, color);
  }

  const capacity = 192;
  const geometry = new PlaneGeometry();
  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  const haze = new InstancedMesh(geometry, material, capacity);
  haze.frustumCulled = false;
  haze.instanceMatrix.setUsage(DynamicDrawUsage);
  haze.setColorAt(0, new Color());
  haze.instanceColor?.setUsage(DynamicDrawUsage);
  const detail = new InstancedBufferAttribute(new Float32Array(4 * capacity), 4);
  geometry.setAttribute('vapor', detail.setUsage(DynamicDrawUsage));
  const a = attribute('vapor', 'vec4');
  const relief = texture(atlas, uv().mul(0.47).add(0.015).add(a.xy));
  const slope = relief.g.mul(0.82).add(relief.b.mul(0.24));
  const soot = mix(vec3(0.29, 0.28, 0.32), vec3(1.48, 1.39, 1.24), slope);
  const flame = vec3(8, 1.8, 0.21).mul(a.w.max(0)).mul(relief.r);
  const halo = smoothstep(0, 0.49, uv().sub(0.5).length()).oneMinus().pow(3);
  const plume = vec4(soot.add(flame), relief.a.mul(a.z));
  const glow = vec4(vec3(1), halo.mul(a.z));
  material.colorNode = mix(plume, glow, a.w.negate().saturate());

  const pool = Array.from({ length: capacity }, () => ({
    at: new Vector3(),
    color: new Color(),
    z: 0,
    angle: 0,
    size: 0,
    alpha: 0,
    heat: 0,
    tile: 0,
  }));
  const sorted = pool.slice();
  const axis = new Vector3(0, 0, 1),
    view = new Vector3();
  let eye = 0,
    distance = 0;
  function begin(camera: PerspectiveCamera, ship: Vector3) {
    streaks.count =
      fittings.count =
      rivets.count =
      fragments.count =
      tracks.count =
      sorted.length =
        0;
    camera.getWorldDirection(view);
    eye = view.dot(camera.position);
    distance = view.dot(ship) - eye;
  }
  function puff(
    at: Vector3,
    color: Color,
    size: number,
    alpha: number,
    angle: number,
    seed: number,
    heat = 0,
  ) {
    const part = pool[sorted.length];
    const z = at.dot(view) - eye;
    // Let the camera pass through a burst without a single billboard
    // blanketing the pilot. Fade by projected diameter and eye distance.
    if (heat >= 0) {
      alpha *= MathUtils.smoothstep(z, size * 1.15, size * 3.18);
      alpha *= 0.21 + 0.79 * MathUtils.smoothstep(z, distance * 0.54, distance * 0.92);
    }
    if (!part || alpha < 0.002) return;
    part.at.copy(at);
    part.color.copy(color);
    part.z = z;
    part.size = size;
    part.alpha = alpha;
    part.angle = angle;
    part.heat = heat;
    part.tile = seed % 4;
    sorted.push(part);
  }
  function glowAt(at: Vector3, color: Color, size: number, alpha: number) {
    puff(at, color, size, alpha, 0, 0, -1);
  }
  const batches = [streaks, fittings, rivets, haze, fragments, tracks];
  function finish(camera: PerspectiveCamera) {
    sorted.sort((a, b) => b.z - a.z);
    haze.count = 0;
    for (const { at, color, tile, angle, size, alpha, heat } of sorted) {
      bit.position.copy(at);
      bit.quaternion.setFromAxisAngle(axis, angle).premultiply(camera.quaternion);
      bit.scale.setScalar(size);
      detail.setXYZW(haze.count, (tile % 2) * 0.5, (tile >> 1) * 0.5, alpha, heat);
      write(haze, color);
    }
    if (haze.count) detail.needsUpdate = true;
    for (const batch of batches) {
      if (!batch.count) continue;
      batch.instanceMatrix.needsUpdate = true;
      if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
    }
  }
  function dispose() {
    for (const batch of batches) {
      batch.dispose();
      batch.geometry.dispose();
      batch.material.dispose();
    }
  }
  return { mesh, haze, begin, streak, fitting, rivet, shard, scuff, puff, glowAt, finish, dispose };
}
