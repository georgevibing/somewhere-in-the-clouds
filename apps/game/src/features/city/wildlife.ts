import {
  BufferGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  MathUtils,
  Matrix4,
  MeshStandardNodeMaterial,
  Object3D,
} from 'three/webgpu';

import type { Site as Island } from './summit';

const TAU = Math.PI * 2;
const IVORY = 0xfff3d9,
  MANTLE = 0x7e919c,
  SLATE = 0x404c60,
  INK = 0x242337;
const ARM = 0.56;

// Each part is modelled in metres from its hinge. Reverse the winding of the
// left wing here, since instance matrices need a positive determinant.
function plumage(side = 1) {
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const tint = new Color();
  function point(x: number, y: number, z: number, pigment: number) {
    tint.setHex(pigment);
    colors.push(tint.r, tint.g, tint.b);
    return positions.push(side * x, y, z) / 3 - 1;
  }
  function face(a: number, b: number, c: number) {
    if (side > 0) indices.push(a, b, c);
    else indices.push(a, c, b);
  }
  function join(start: number, sides: number) {
    for (let i = 0; i < sides; i++) {
      const a = start + i,
        b = start + ((i + 1) % sides);
      face(a, b, a + sides);
      face(a + sides, b, b + sides);
    }
  }
  function cap(end: number, sides: number) {
    for (let i = 1; i < sides - 1; i++) {
      face(0, i + 1, i);
      face(end, end + i, end + i + 1);
    }
  }
  function finish() {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }
  return { point, face, join, cap, finish };
}

function gull() {
  const { point, face, join, cap, finish } = plumage();
  // Hooked bill, rounded crown, narrow throat, deep breast and slate saddle.
  let start = 0;
  for (const [z, y, w, h, back, belly] of [
    [-0.59, 0.041, 0.003, 0.003, 0xba492a, 0xc35723],
    [-0.56, 0.061, 0.023, 0.023, 0xf5a534, 0xc35723],
    [-0.458, 0.064, 0.036, 0.035, 0xffcb49, 0xdd7625],
    [-0.45, 0.069, 0.06, 0.063, IVORY, IVORY],
    [-0.38, 0.081, 0.089, 0.091, IVORY, IVORY],
    [-0.31, 0.071, 0.084, 0.09, IVORY, IVORY],
    [-0.234, 0.024, 0.078, 0.078, IVORY, IVORY],
    [-0.13, -0.006, 0.119, 0.12, IVORY, IVORY],
    [0.006, -0.016, 0.14, 0.14, MANTLE, IVORY],
    [0.179, -0.012, 0.12, 0.113, MANTLE, IVORY],
    [0.34, 0.018, 0.08, 0.053, SLATE, IVORY],
    [0.443, 0.024, 0.008, 0.007, IVORY, IVORY],
  ] as const) {
    for (let i = 0; i < 10; i++) {
      const a = (TAU * i) / 10;
      point(w * Math.cos(a), y + h * Math.sin(a), z, i > 0 && i < 5 ? back : belly);
    }
    if (start > 0) join(start - 10, 10);
    start += 10;
  }
  cap(start - 10, 10);
  for (const side of [-1, 1]) {
    const eye = point(side * 0.094, 0.088, -0.398, 0x0d0e17);
    for (let i = 0; i < 8; i++) {
      const a = (side * (TAU * i)) / 8;
      point(side * 0.087, 0.088 + 0.017 * Math.cos(a), -0.398 + 0.017 * Math.sin(a), INK);
      face(eye, eye + 1 + i, eye + 1 + ((i + 1) % 8));
    }
  }
  // Splayed tail fan with a scalloped edge.
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.047;
    const y = 0.053 - x * x;
    const z = 0.62 - 1.8 * x * x;
    const base = point(x * 0.3, 0.014, 0.259, SLATE);
    const a = point(x - 0.044, y, z, IVORY);
    const b = point(x + 0.044, y, z, IVORY);
    const tip = point(x, y + 0.006, z + 0.024, IVORY);
    face(base, a, b);
    face(a, tip, b);
  }
  return finish();
}

function wing(side: number, outer: boolean) {
  const { point, face, join, cap, finish } = plumage(side);
  // Roll the leading edge and narrow the chord towards the wrist. Overlapping
  // coverts at the joint keep the wing closed through the recovery stroke.
  const sections = outer
    ? ([
        [-0.033, 0, -0.199, 0.086, 0.031, MANTLE],
        [0.016, 0.001, -0.224, 0.098, 0.04, MANTLE],
        [0.099, 0.009, -0.206, 0.123, 0.037, MANTLE],
        [0.246, 0.016, -0.139, 0.15, 0.027, SLATE],
        [0.426, 0.041, -0.023, 0.17, 0.019, INK],
        [0.606, 0.088, 0.167, 0.179, 0.003, INK],
      ] as const)
    : ([
        [-0.034, 0, -0.116, 0.209, 0.059, MANTLE],
        [0.137, -0.029, -0.095, 0.26, 0.063, MANTLE],
        [0.26, -0.044, -0.107, 0.24, 0.052, MANTLE],
        [0.425, -0.026, -0.183, 0.143, 0.043, MANTLE],
        [ARM, 0, -0.218, 0.094, 0.039, MANTLE],
        [ARM + 0.036, 0, -0.188, 0.065, 0.016, MANTLE],
      ] as const);
  let start = 0;
  for (const [x, y, front, rear, h, color] of sections) {
    const chord = rear - front;
    point(x, y, front, color);
    point(x, y + h, front + 0.23 * chord, color);
    point(x, y + 0.59 * h, front + 0.69 * chord, color);
    point(x, y, rear, outer ? SLATE : IVORY);
    point(x, y - 0.54 * h, front + 0.4 * chord, x > 0.3 && outer ? SLATE : IVORY);
    if (start > 0) join(start - 5, 5);
    start += 5;
  }
  cap(start - 5, 5);
  if (outer) {
    // Ink-dipped primaries with pale mirrors at the longest tips. Tuck each
    // quill into the palm and rake the vanes further aft toward the inside.
    for (let i = 0; i < 7; i++) {
      const t = i / 6,
        x = 0.165 + t * 0.51,
        z = 0.191 + 0.062 * Math.sin(Math.PI * t) + 0.009 * t;
      const y = 0.006 + 0.095 * t * t;
      const root = point(0.06 + t * 0.26, 0.01 + 0.018 * t, -0.079 + t * 0.07, SLATE);
      const a = point(x - 0.131, y - 0.025 * t, z - 0.044, INK);
      const b = point(x - 0.033 * t, y - 0.009 * t, z - 0.091, INK);
      const tip = point(x, y, z, i >= 5 ? IVORY : INK);
      face(root, a, b);
      face(a, tip, b);
    }
  }
  return finish();
}

function thermal({ x, y, z, r }: Island) {
  // Use the exposed side of the interlocking port islands, then the
  // basin-facing rim of each outlying island. Leave the dock centreline clear.
  let angle = Math.atan2(-x, -550 - z);
  if (z === -942) angle = -0.76;
  if (z === -920) angle = 0.4;
  if (z === -1140) angle = Math.PI;
  if (z === -1020) angle = 0;
  const nx = Math.sin(angle),
    nz = Math.cos(angle);
  const span = 17 + r * 0.12;
  const distance = r + Math.max(19, 0.21 * r);
  const rate = ((x < 0 ? -1 : 1) * 10.8) / span;
  const count = 2 + (Math.abs(x + z) % 3);
  return Array.from({ length: count }, (_, i) => {
    const seed = x * 0.53 + z * 0.23 + i * 2.39;
    return {
      x: x + nx * distance,
      z: z + nz * distance,
      // The trailing dock gull sweeps lower beneath the arch.
      y: y + 23 + i * (z === -942 ? -0.55 : 2.4) + 3 * Math.sin(seed),
      nx,
      nz,
      rate,
      seed,
      phase: r * 0.18 - i * 0.54,
      along: span + 2 * Math.cos(seed),
      across: span * 0.63 + 1.2 * Math.sin(seed),
      size: 0.93 + 0.13 * Math.cos(seed * 2),
    };
  });
}

/** Non-colliding port gulls. Five batches serve every island in the basin. */
export function wildlife(islands: readonly Island[]) {
  const birds = islands.flatMap(thermal);
  const root = new Group();
  root.name = 'Cliff gulls';
  const material = new MeshStandardNodeMaterial({
    vertexColors: true,
    roughness: 0.91,
    side: DoubleSide,
  });
  const batches: InstancedMesh[] = [];
  function batch(geometry: BufferGeometry, name: string) {
    const mesh = new InstancedMesh(geometry, material, birds.length);
    mesh.name = name;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    // A single flock bounds all islands. Its starting pose isn't a safe cull bound.
    mesh.frustumCulled = false;
    root.add(mesh);
    batches.push(mesh);
    return mesh;
  }
  const body = batch(gull(), 'Gulls');
  const wings = [-1, 1].map((side) => ({
    side,
    arm: batch(wing(side, false), 'Coverts'),
    hand: batch(wing(side, true), 'Primaries'),
  }));
  const pose = new Object3D(),
    joint = new Matrix4(),
    turn = new Matrix4();
  function update(time: number) {
    for (let i = 0; i < birds.length; i++) {
      const bird = birds[i];
      if (!bird) continue;
      const { x, y, z, nx, nz, rate, phase, seed, along, across, size } = bird;
      const a = time * rate + phase;
      const s = Math.sin(a),
        c = Math.cos(a);
      const dx = rate * (nz * along * c - nx * across * s),
        dz = rate * (-nx * along * c - nz * across * s);
      const climb = a * 2 + seed;
      const speed = Math.hypot(dx, dz);
      const bank = Math.atan((rate ** 3 * along * across) / (9.81 * speed));
      // Short bursts of 2.5 Hz strokes interrupt a long, softly flexing glide.
      // The wrist trails the shoulder by three frames at 60 Hz.
      const effort = MathUtils.smoothstep(Math.sin(time * 1.17 + seed), 0.21, 0.8);
      const beat = time * (15.7 + Math.sin(seed)) + seed;
      pose.scale.setScalar(size);
      pose.position.set(
        x + nz * along * s + nx * across * c,
        y + 2.25 * Math.sin(climb) - 0.039 * effort * Math.sin(beat),
        z - nx * along * s + nz * across * c,
      );
      pose.rotation.set(
        Math.atan2(4.5 * rate * Math.cos(climb), speed),
        Math.atan2(-dx, -dz),
        bank,
        'YXZ',
      );
      pose.updateMatrix();
      body.setMatrixAt(i, pose.matrix);
      for (const { side, arm, hand } of wings) {
        const lift =
          0.21 + 0.036 * Math.sin(time * 2.3 + seed + side) + effort * 0.62 * Math.sin(beat);
        const flex = -0.42 + effort * (0.14 + 0.74 * Math.sin(beat - 0.79) - 0.62 * Math.sin(beat));
        joint.makeTranslation(side * 0.077, 0.023, 0).premultiply(pose.matrix);
        joint.multiply(turn.makeRotationZ(side * lift));
        arm.setMatrixAt(i, joint);
        joint.multiply(turn.makeTranslation(side * ARM, 0, 0));
        joint.multiply(turn.makeRotationZ(side * flex));
        hand.setMatrixAt(i, joint);
      }
    }
    for (const mesh of batches) mesh.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return { root, update };
}
