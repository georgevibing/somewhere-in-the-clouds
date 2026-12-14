import {
  BufferGeometry,
  Color,
  ExtrudeGeometry,
  Float32BufferAttribute,
  LatheGeometry,
  Shape,
  Vector2,
  Vector3,
} from 'three/webgpu';
import { bronze, type District, type Foundry, gild, iron, tau, yellow } from './foundry';

// Turn the copper and fold a raised seam over every second joint. Both pieces
// follow the same slightly uneven meridians, including the return at the eave.
function copperwork(profile: [number, number][]) {
  const skin = new LatheGeometry(
    profile.map(([r, y]) => new Vector2(r, y)),
    24,
  );
  const pos = skin.getAttribute('position');
  const normals = skin.getAttribute('normal');
  const tiles = skin.getAttribute('uv');
  const points: number[] = [];
  const uv: number[] = [];
  const faces: number[] = [];
  for (let i = 0; i <= 24; i++) {
    const theta = ((i + 1) * tau) / 24;
    for (const [j, [radius, rise]] of profile.entries()) {
      const k = i * profile.length + j;
      const a = theta + 0.016 * Math.sin(5 * theta + rise * 3);
      const sin = Math.sin(a),
        cos = Math.cos(a);
      const r = radius * (1 + 0.008 * Math.cos(3 * theta + 6 * rise));
      const y = rise + 0.006 * r * Math.sin(3 * theta);
      pos.setXYZ(k, r * sin, y, r * cos);
      // Keep courses broad on the rolled lip and follow the slope near the cap.
      tiles.setY(k, rise * 0.79 + (1 - radius) * 0.21);
      const radial = Math.hypot(normals.getX(k), normals.getZ(k));
      const up = normals.getY(k);
      normals.setXYZ(k, radial * sin, up, radial * cos);
      if (i % 2 || i === 24 || j < 2 || j === profile.length - 1) continue;

      const start = points.length / 3;
      for (const side of [-1, 0, 1]) {
        const width = 0.021 * side * Math.sqrt(r);
        const lift = side || j === 2 || j === profile.length - 2 ? -0.006 : 0.024;
        const ridge = r + radial * lift;
        points.push(ridge * sin + width * cos, y + up * lift, ridge * cos - width * sin);
        uv.push(0.13 * (side + 1), y);
      }
      if (j > 2) {
        for (const v of [start, start + 1]) faces.push(v - 3, v - 2, v, v, v - 2, v + 1);
      }
    }
  }
  const seams = new BufferGeometry();
  seams.setAttribute('position', new Float32BufferAttribute(points, 3));
  seams.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  seams.setIndex(faces);
  seams.computeVertexNormals();
  return { skin, seams };
}

type Profile = [radius: number, rise: number][];
const DOME: Profile = [
  [0, 0],
  [0.94, 0],
  [1, 0.024],
  [1.01, 0.062],
  [0.972, 0.096],
  [0.953, 0.218],
  [0.904, 0.41],
  [0.81, 0.568],
  [0.677, 0.706],
  [0.479, 0.82],
  [0.34, 0.874],
  [0.271, 0.924],
  [0.235, 1],
  [0, 1],
];
const SPIRE: Profile = [
  [0, 0],
  [0.91, 0],
  [1, 0.016],
  [0.99, 0.038],
  [0.847, 0.064],
  [0.668, 0.132],
  [0.53, 0.241],
  [0.398, 0.394],
  [0.25, 0.56],
  [0.177, 0.699],
  [0.196, 0.771],
  [0.167, 0.84],
  [0.081, 0.965],
  [0.076, 1],
  [0, 1],
];

// Rings follow the outer skin back to the glass rebate. A tint at each
// change of slope gives the deep fillets a little soot and the lips a shine.
function casting(count: number) {
  const pos: number[] = [],
    uv: number[] = [],
    color: number[] = [],
    index: number[] = [];
  function ring(tint: number, point: (i: number) => [number, number, number]) {
    const start = pos.length / 3;
    const c = new Color(tint);
    for (let i = 0; i < count; i++) {
      const [x, y, z] = point(i);
      pos.push(x, y, z);
      color.push(c.r, c.g, c.b);
      uv.push(i / count, start / (count * 20));
      if (!start) continue;
      const a = start + i,
        b = start + ((i + 1) % count);
      index.push(a - count, b - count, a, a, b - count, b);
    }
  }
  function finish() {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    geometry.setAttribute('color', new Float32BufferAttribute(color, 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    return geometry;
  }
  return { ring, finish };
}

const DOME_LEVEL = 0.296,
  SPIRE_LEVEL = 0.356;
const DOME_FACE = 1.239,
  SPIRE_FACE = 1.113;
const SPIRE_HEIGHT = 2.15;

// A copper eyebrow flows into the curved roof. Each pair is a point on the
// glass and its matching point on the everted lip, from sill to top centre.
function dormer(dome: boolean, distant = false) {
  const shape = [
    [0, -0.123, 0, -0.198],
    [0.048, -0.123, 0.067, -0.194],
    [0.074, -0.123, 0.112, -0.183],
    [0.088, -0.121, 0.137, -0.164],
    [0.096, -0.097, 0.151, -0.128],
    [0.096, -0.055, 0.143, -0.084],
    [0.096, 0.016, 0.158, -0.014],
    [0.095, 0.033, 0.185, 0.016],
    [0.094, 0.047, 0.189, 0.032],
    [0.088, 0.064, 0.18, 0.048],
    [0.081, 0.078, 0.151, 0.063],
    [0.062, 0.097, 0.085, 0.119],
    [0.031, 0.113, 0.036, 0.199],
    [0.011, 0.12, 0.013, 0.238],
    [0, 0.122, 0, 0.245],
  ] as const;
  const half = distant ? shape.filter((_, i) => [0, 3, 4, 6, 8, 10, 11, 14].includes(i)) : shape;
  const n = 2 * (half.length - 1);
  const mould = casting(n);
  const face = dome ? DOME_FACE : SPIRE_FACE;
  const course = dome ? DOME : SPIRE;
  // Reverse the turned section at this elevation to find the flashing bed.
  // The final few centimetres bury into the roof to absorb its irregularities.
  const bed = (x: number, y: number) => {
    const t = dome ? (DOME_LEVEL + y) / 1.074 : (SPIRE_LEVEL + y) / SPIRE_HEIGHT;
    let r0 = 0,
      h0 = 0;
    for (const [radius, h] of course) {
      if (h >= t && h > h0) {
        const radiusHere = (dome ? 1.195 : 1.32) * (r0 + ((radius - r0) * (t - h0)) / (h - h0));
        return Math.sqrt(Math.max(0, radiusHere * radiusHere - x * x)) - face;
      }
      r0 = radius;
      h0 = h;
    }
    return -face;
  };
  // Starting at the solder joint, cross the flashing, sloped cheeks, rolled
  // brow and architrave, and finish inside the reveal behind the pane.
  const rows = [
    [1.39, 1, -0.067, 0x231c20],
    [1.37, 1, 0.009, 0x403433],
    [1.3, 1, 0.033, 0xb47642],
    [1.25, 1, 0.041, 0xeab376],
    [1.18, 1, 0.035, 0x453132],
    [1.02, 0.77, -0.015, 0x365056],
    [0.92, 0.42, -0.019, 0x486567],
    [0.9, 0.15, -0.025, 0x342630],
    [1.0, 0, 0.007, 0x8e573d],
    [1.01, 0, 0.037, 0xb97844],
    [0.92, 0, 0.051, 0xffcb82],
    [0.82, 0, 0.051, 0xedb168],
    [0.69, 0, 0.029, 0x4a2d2a],
    [0.47, 0, 0.021, 0x674032],
    [0.27, 0, 0.035, 0xd18c52],
    [0.16, 0, 0.035, 0xffce81],
    [0, 0, 0.005, 0x4d3025],
    [-0.03, 0, -0.017, 0x201c24],
  ] as const;
  for (const [j, [spread, curve, z, tint]] of rows.entries()) {
    if (distant && [1, 3, 5, 7, 9, 11, 13, 16].includes(j)) continue;
    mould.ring(tint, (i) => {
      const [u, v, p, q] = half[Math.min(i, n - i)] ?? shape[0];
      const x = (u + spread * (p - u)) * (i < n / 2 ? 1 : -1);
      const y = v + spread * (q - v);
      const overhang = (0.117 * y - 0.97 * x * x) * spread;
      return [x, y, z + curve * bed(x, y) + (1 - curve) * overhang];
    });
  }
  return mould.finish();
}

// Plate colours are in sRGB. Varying the radius at each course draws a
// scalloped cross-section into the neck without adding another cylinder.
type SpunCourse = [radius: number, y: number, tint: number, flute?: number];
function spun(sides: number, flutes: number, rows: SpunCourse[]) {
  const mesh = casting(sides);
  for (const [radius, y, tint, depth = 0] of rows) {
    mesh.ring(tint, (i) => {
      const a = (i * tau) / sides;
      const r = radius + depth * (0.5 - 0.5 * Math.cos(a * flutes)) ** 2;
      return [r * Math.sin(a), y, r * Math.cos(a)];
    });
  }
  return mesh.finish();
}

function lookout() {
  return spun(32, 8, [
    [0, -0.067, 0x211c23],
    [0.293, -0.063, 0x493432],
    [0.313, -0.03, 0x84604b],
    [0.329, 0.003, 0xe3aa64],
    [0.329, 0.025, 0xae6c40],
    [0.304, 0.037, 0x69412e],
    [0.278, 0.037, 0x43312e],
    [0.283, 0.048, 0xc3894c],
    [0.275, 0.065, 0xf6be7c],
    [0.232, 0.064, 0x462e29],
    [0.228, 0.079, 0x594036, 0.044],
    [0.228, 0.108, 0x30222b, 0.021],
    [0.228, 0.209, 0x39242a, 0.016],
    [0.226, 0.246, 0x29202a, 0.043],
    [0.237, 0.269, 0x8d5734, 0.057],
    [0.286, 0.278, 0xc58a4d, 0.019],
    [0.287, 0.29, 0x50342e],
    [0.332, 0.301, 0xad6c3e],
    [0.345, 0.316, 0xf5c684],
    [0.342, 0.334, 0x91553a],
    [0.283, 0.338, 0x362a30],
    [0, 0.338, 0x33262b],
  ]);
}

function acorn() {
  return spun(12, 6, [
    [0, -0.062, 0x211e2c],
    [0.128, -0.059, 0x724033],
    [0.148, -0.037, 0xc3804e],
    [0.151, -0.014, 0xf3b568],
    [0.115, 0.005, 0x644231],
    [0.105, 0.037, 0xa1663f, 0.024],
    [0.072, 0.079, 0x925332, 0.015],
    [0.039, 0.129, 0x563832],
    [0.041, 0.169, 0xffcb77],
    [0.068, 0.177, 0xbc7d44],
    [0.063, 0.195, 0xebad5e],
    [0.035, 0.214, 0x613732],
    [0.073, 0.276, 0xbd6e34, 0.009],
    [0.078, 0.317, 0xffc777, 0.011],
    [0.057, 0.365, 0xe6a45e, 0.008],
    [0.019, 0.418, 0x9c5d35],
    [0, 0.511, 0xffc879],
  ]);
}

function flue() {
  return spun(32, 8, [
    [0, 0, 0x31272e],
    [0.898, 0.01, 0x382b2f],
    [0.932, 0.044, 0x83573b],
    [0.911, 0.071, 0xf0b375],
    [0.793, 0.1, 0x6a483d, 0.048],
    [0.751, 0.141, 0x292126],
    [0.757, 0.162, 0xaf703f],
    [0.791, 0.17, 0xe5ac65],
    [0.791, 0.201, 0x95513a],
    [0.764, 0.213, 0xf3bc80],
    [0.686, 0.222, 0x3f3336],
    [0.638, 0.29, 0x453031, 0.036],
    [0.567, 0.474, 0x42353a, 0.019],
    [0.572, 0.512, 0x1e1a20],
    [0.604, 0.531, 0xb47343],
    [0.604, 0.554, 0x80513b],
    [0.542, 0.565, 0x211c23],
    [0.501, 0.723, 0x38323c, 0.03],
    [0.516, 0.789, 0x28232b, 0.042],
    [0.559, 0.835, 0x583f37, 0.023],
    [0.616, 0.858, 0xe6ad65],
    [0.634, 0.878, 0x683e33],
    [0.658, 0.884, 0x9b5938],
    [0.651, 0.924, 0xb77746],
    [0.616, 0.941, 0x493337],
    [0.669, 0.969, 0xb67342],
    [0.678, 0.983, 0xe7b370],
    [0.662, 1, 0x866044],
    [0.453, 1, 0x50403a],
    [0.427, 0.982, 0x262026],
    [0.421, 0.843, 0x150f16],
    [0, 0.787, 0x0d0a11],
  ]);
}

// The flared stays pull in at the waist of the vent and flatten into a foot
// at each band. They follow the height of the chimney, from foot to neck.
function flueStay() {
  const cast = casting(6);
  for (const [y, z, width, tint] of [
    [0.183, 0.734, 0.056, 0x57372c],
    [0.214, 0.735, 0.078, 0xe1aa6c],
    [0.246, 0.699, 0.045, 0x885032],
    [0.416, 0.611, 0.033, 0x794635],
    [0.525, 0.595, 0.047, 0xe2a55d],
    [0.583, 0.571, 0.038, 0x965736],
    [0.694, 0.548, 0.028, 0xb17a52],
    [0.778, 0.552, 0.039, 0xcf8e50],
    [0.838, 0.585, 0.073, 0xac6747],
    [0.874, 0.612, 0.048, 0x644035],
    [0.893, 0.594, 0.039, 0x402c30],
  ] as const) {
    cast.ring(tint, (i) => {
      const a = (i * tau) / 6;
      return [Math.sin(a) * width, y, z + Math.cos(a) * 0.047];
    });
  }
  return cast.finish();
}

// The swallowtail fin is cut as one chased sheet with a folded rim.
function windVane() {
  const shape = new Shape();
  shape.moveTo(-0.454, 0);
  shape.quadraticCurveTo(-0.317, 0.033, -0.237, 0.103);
  shape.quadraticCurveTo(-0.237, 0.054, -0.281, 0.015);
  shape.lineTo(0.153, 0.015);
  shape.bezierCurveTo(0.218, 0.075, 0.298, 0.117, 0.412, 0.12);
  shape.quadraticCurveTo(0.314, 0.055, 0.268, 0.032);
  shape.quadraticCurveTo(0.403, 0.044, 0.466, 0);
  shape.quadraticCurveTo(0.403, -0.044, 0.268, -0.032);
  shape.quadraticCurveTo(0.314, -0.055, 0.412, -0.12);
  shape.bezierCurveTo(0.298, -0.117, 0.218, -0.075, 0.153, -0.015);
  shape.lineTo(-0.281, -0.015);
  shape.quadraticCurveTo(-0.237, -0.054, -0.237, -0.103);
  shape.quadraticCurveTo(-0.317, -0.033, -0.454, 0);
  return new ExtrudeGeometry(shape, {
    depth: 0.016,
    curveSegments: 5,
    bevelSegments: 2,
    bevelSize: 0.005,
    bevelThickness: 0.006,
  }).translate(0, 0, -0.008);
}

export function roofMoulds() {
  const dome = copperwork(DOME);
  const spire = copperwork(SPIRE);
  return {
    observatory: dome.skin,
    domeSeams: dome.seams,
    steeple: spire.skin,
    spireSeams: spire.seams,
    copperDormer: dormer(true),
    steepleDormer: dormer(false),
    highDormer: dormer(false, true),
    lookout: lookout(),
    acorn: acorn(),
    windVane: windVane(),
    flue: flue(),
    flueStay: flueStay(),
  };
}

function dormers(
  site: District,
  x: number,
  top: number,
  z: number,
  r: number,
  crown: number,
  dome: boolean,
) {
  // Scale height with the roof section so the flashing and copper always meet.
  const h = dome ? r : crown / SPIRE_HEIGHT;
  const w = dome ? r : Math.min(r * 0.871, h);
  const y = top + (dome ? DOME_LEVEL : SPIRE_LEVEL) * h;
  const front = (dome ? DOME_FACE : SPIRE_FACE) * r;
  const mould = dome ? 'copperDormer' : z > -960 ? 'steepleDormer' : 'highDormer';
  for (let i = 0; i < 6; i++) {
    const a = (i * tau) / 6;
    const px = x + Math.sin(a) * front,
      pz = z + Math.cos(a) * front;
    site.add(mould, 0xfff9f2, px, y, pz, w, h, r, 'metal', 0, a);
    site.add('pane', 0xffa645, px, y, pz, 0.207 * w, 0.262 * h, 1, 'glass', 0, a);
  }
}

function lantern(site: District, x: number, y: number, z: number, r: number, patina: number) {
  const { add } = site;
  add('lookout', 0xfff9f1, x, y, z, r, r, r, 'metal');
  add('observatory', patina, x, y + 0.329 * r, z, 0.348 * r, 0.268 * r, 0.348 * r, 'tile');
  add('domeSeams', bronze, x, y + 0.329 * r, z, 0.348 * r, 0.268 * r, 0.348 * r, 'metal');
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8;
    const post = a + tau / 16;
    add(
      'rod',
      0xa4764b,
      x + 0.244 * r * Math.sin(post),
      y + 0.167 * r,
      z + 0.244 * r * Math.cos(post),
      0.019 * r,
      0.212 * r,
      0.019 * r,
      'metal',
    );
    add(
      'pane',
      yellow,
      x + 0.236 * r * Math.sin(a),
      y + 0.167 * r,
      z + 0.236 * r * Math.cos(a),
      r * 0.127,
      r * 0.194,
      1,
      'glass',
      0,
      a,
    );
  }
  add('acorn', 0xfff5ec, x, y + 0.586 * r, z, 0.769 * r, 0.7 * r, 0.769 * r, 'metal');
  if (z !== -933) return;
  // One lookout reads the wind, its partner carries a celestial globe.
  const axis = y + 0.971 * r;
  add('rod', bronze, x, axis + 0.028 * r, z, 0.021 * r, 0.47 * r, 0.021 * r, 'metal');
  add('ball', gild, x, axis + 0.266 * r, z, 0.047 * r, 0.061 * r, 0.047 * r, 'metal');
  if (x < 165) {
    add('windVane', gild, x, axis, z, r, r, r, 'metal');
    add('ball', bronze, x, axis, z, 0.065 * r, 0.067 * r, 0.068 * r, 'metal');
  } else {
    add('ring', gild, x, axis, z, 0.215 * r, 0.215 * r, 0.215 * r, 'metal', 0, 0.25);
    add('ring', bronze, x, axis, z, 0.211 * r, 0.211 * r, 0.211 * r, 'metal', 0, 1.13);
    add('ring', gild, x, axis, z, 0.214 * r, 0.214 * r, 0.214 * r, 'metal', 0, 1.57, 1.08);
    add('ball', gild, x, axis, z, 0.081 * r, 0.081 * r, 0.081 * r, 'metal');
  }
}

function chimney(
  site: District,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  hero: boolean,
) {
  const { add } = site;
  if (!hero) {
    add('stack', 0x3e3739, x, y, z, 0.814 * r, h, 0.814 * r, 'brick');
    for (let i = 0; i < 3; i++) {
      const radius = r * (i === 0 ? 0.771 : 0.612);
      add(
        'rod',
        i === 2 ? bronze : iron,
        x,
        y + h * (0.14 + 0.388 * i),
        z,
        radius,
        0.134 * r,
        radius,
        'metal',
      );
    }
    return;
  }
  add('flue', 0xfff9f8, x, y, z, r, h, r, 'metal');
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8;
    add('flueStay', 0xfffaf4, x, y, z, r, h, r, 'metal', 0, a);
    for (const [t, radius] of [
      [0.186, 0.797],
      [0.538, 0.635],
      [0.907, 0.659],
    ] as const) {
      add(
        'stud',
        gild,
        x + radius * r * Math.sin(a),
        y + t * h,
        z + radius * r * Math.cos(a),
        0.039 * r,
        0.039 * r,
        0.041 * r,
        'metal',
        0,
        a,
      );
    }
  }
}

export function crownRoof(
  factory: Foundry,
  site: District,
  x: number,
  top: number,
  z: number,
  r: number,
  style: number,
  detail: boolean,
  hero: boolean,
  patina: number,
) {
  const { rand, solid, smoke } = factory;
  const { add } = site;
  let crown: number;
  if (style === 2) {
    crown = r * (1.15 + rand());
    chimney(site, x, top, z, r, crown, hero);
    if (smoke.length < 14 && detail) smoke.push(new Vector3(x, top + crown, z));
  } else {
    const dome = style === 0;
    crown = dome ? 1.074 * r : (1.55 + rand() * 1.24) * r;
    const width = (dome ? 1.195 : 1.32) * r;
    const lean = 0.028 * Math.sin(x);
    const peak = x - Math.sin(lean) * crown;
    const cap = top + Math.cos(lean) * crown;
    if (hero) {
      add(dome ? 'observatory' : 'steeple', patina, x, top, z, width, crown, width, 'tile', lean);
      add(
        dome ? 'domeSeams' : 'spireSeams',
        0xad774d,
        x,
        top,
        z,
        width,
        crown,
        width,
        'metal',
        lean,
      );
      dormers(site, x, top, z, r, crown, dome);
      if (!dome) {
        add(
          'drum',
          bronze,
          x + 0.69 * (peak - x),
          top + crown * 0.69,
          z,
          0.267 * r,
          0.067 * r,
          0.267 * r,
          'metal',
          lean,
        );
      }
    } else {
      add(
        dome ? 'cupola' : 'spire',
        patina,
        x,
        top,
        z,
        width,
        crown,
        width,
        'tile',
        lean,
        Math.cos(x),
      );
    }
    if (hero && dome) {
      lantern(site, peak, cap, z, r, patina);
    } else if (hero) {
      add('acorn', 0xfff9f3, peak, cap, z, r, r, r, 'metal');
    } else {
      const cup = (dome ? 0.296 : 0.127) * r;
      add('rod', bronze, peak, cap, z, cup, 0.115 * r, cup, 'metal');
      add('cone', bronze, peak, cap + 0.19 * r, z, cup, 0.405 * r, cup, 'metal');
      add('crag', gild, peak, cap + 0.417 * r, z, 0.062 * r, 0.122 * r, 0.062 * r, 'metal');
    }
  }
  solid(x, top + crown * 0.47, z, r * 1.14, crown, r * 1.14);
}
