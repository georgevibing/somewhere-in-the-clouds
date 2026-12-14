import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  MathUtils,
  Mesh,
  type MeshStandardNodeMaterial,
  Vector3,
} from 'three/webgpu';
import { earthMaterials } from './earth';
import { rimGarden } from './ferns';
import { type Summit, summit } from './summit';

const tau = Math.PI * 2;
const { smoothstep, lerp, clamp } = MathUtils;

// A circular lattice keeps both the pigment and the displacement continuous at the UV cut.
function strata(seed: number) {
  function hash(x: number, y: number) {
    let n = seed ^ Math.imul(x, 37741) ^ Math.imul(y, 81157);
    n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
    n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
    return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1;
  }
  return (turn: number, cells: number, level: number) => {
    const u = (turn - Math.floor(turn)) * cells,
      i = Math.floor(u),
      j = Math.floor(level);
    const k = (i + 1) % cells,
      f = smoothstep(u - i, 0, 1),
      g = smoothstep(level - j, 0, 1);
    return lerp(lerp(hash(i, j), hash(k, j), f), lerp(hash(i, j + 1), hash(k, j + 1), f), g);
  };
}

// Join successive hand-shaped contours into one surface. Duplicate only the UV
// seam there, and average its normals before uploading the indexed mesh.
function contours(columns: number) {
  const pos: number[] = [],
    colour: number[] = [],
    coords: number[] = [],
    index: number[] = [];
  function point(x: number, y: number, z: number, u: number, v: number, pigment: Color) {
    const i = pos.length / 3,
      prev = i - columns - 1;
    if (prev >= 0 && i % (columns + 1) > 0) index.push(prev - 1, i - 1, prev, prev, i - 1, i);
    pos.push(x, y, z);
    colour.push(pigment.r, pigment.g, pigment.b);
    coords.push(u, v);
  }
  function finish(name: string, material: MeshStandardNodeMaterial, sealed = true) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(colour, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(coords, 2));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    const normals = geometry.getAttribute('normal');
    const left = new Vector3(),
      right = new Vector3();
    for (let i = 0; sealed && i < normals.count; i += columns + 1) {
      left.fromBufferAttribute(normals, i);
      right.fromBufferAttribute(normals, i + columns);
      left.add(right).normalize();
      normals.setXYZ(i, left.x, left.y, left.z);
      normals.setXYZ(i + columns, left.x, left.y, left.z);
    }
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
  return { point, finish };
}

const slate = new Color(0x47404a),
  sandstone = new Color(0xa58262),
  wet = new Color(0x263442);
const juniper = new Color(0x244439),
  meadow = new Color(0x758238),
  lichen = new Color(0xb6ac52);

export function landforms() {
  const materials = earthMaterials();
  const isles: Summit[] = [];
  const root = new Group();
  root.name = 'Hanging gardens';
  function island(x: number, y: number, z: number, r: number, detail: boolean) {
    const seed = Math.floor(x * 3187 + z * 8737);
    const field = strata(seed);
    const count = detail
      ? Math.round(clamp(2.94 * r, 236, 362))
      : Math.max(108, Math.round(r * 1.52));
    const depth = detail ? 67 : 32;
    const wall = contours(count),
      turf = contours(count);
    const pigment = new Color();
    const garden: { x: number; y: number; z: number; angle: number; length: number }[] = [];
    const span = Math.round((tau * r) / 34);
    const scale = clamp(r / 92, 0.65, 1.3);
    const waterfall = z === -920;
    const outline = Array.from({ length: count + 1 }, (_, i) => {
      const u = (i % count) / count,
        angle = tau * u;
      const dx = Math.sin(angle),
        dz = Math.cos(angle) * 0.89;
      // Blend the viaduct clearance over several columns. An abrupt change
      // stretches one strip of rock across the back of the arch support.
      const passage =
        z === -1140 ? smoothstep(-dx, 0.57, 0.75) : z === -1020 ? smoothstep(dx, 0.53, 0.71) : 0;
      const stream =
        waterfall && dz > 0.51 ? 1 - smoothstep(Math.abs(x + dx * r - 260), 27, 47) : 0;
      const curb = z === -942 && dz > 0.43 && Math.abs(dx) < 0.48;
      const ragged =
        field(u, 6, 78) * 0.067 +
        field(u, 13, 22) * 0.041 +
        field(u, 33, 6) * 0.021 +
        field(u, 71, 41) * 0.009;
      const width = curb ? 0.98 + ragged * 0.25 : lerp(1 + ragged, 0.936 + ragged * 0.4, passage);
      const rim = r * lerp(width, 1.029, stream);
      const drip = (0.5 + 0.5 * field(u, 19, 90)) ** 2.3;
      const mossDepth =
        (3.1 + 3.1 * (1 + field(u, 8, 7)) + 18 * drip + 2.1 * field(u, 43, 12) + field(u, 94, 83)) *
        scale;
      return {
        index: i,
        u,
        angle,
        dx,
        dz,
        passage,
        stream,
        rim,
        curb,
        lip: Math.max(1.7, mossDepth) * (1 - 0.58 * stream),
        fall: 2.05 + 0.41 * field(u, 6, 64) + 0.22 * field(u, 15, 15),
        cut: field(u, 18, 91) * 0.028 + field(u, 7, 44) * 0.034,
      };
    });
    // Offset, folded strata cross a second set of vertical joints. Compress
    // sampling near the rim to resolve shelf edges before the body tapers away.
    for (let row = 0; row <= depth; row++) {
      const f = row / depth;
      const t = f * 0.35 + f * f * 0.65;
      const neck = smoothstep(t, 0.24, 0.94);
      const taper = 1 - 0.47 * neck - 0.53 * smoothstep(t, 0.78, 1);
      for (const a of outline) {
        const { u, dx, dz, passage, stream, rim, fall, cut } = a;
        const shear = 0.062 * t * field(u, 3, 6) + 0.006 * field(u, 10, 8 * t);
        const s = u + shear;
        const stress = field(s, 15, 2.4 * t + 13);
        const crack = 1 - smoothstep(Math.abs(field(s, 23, 2.9 * t + 4.17)), 0.01, 0.148);
        const fault = field(s, 8, 3 * t + 0.49) * 0.59 + field(s, 20, 5 * t + 1.6) * 0.41;
        const chips = field(u, 58, t * 21 + 38);
        const bed =
          (t + cut) * 12 + field(u, 7, t * 4) * 0.65 + stress * 0.28 + 0.35 * field(u, 4, t * 12);
        const band = bed - Math.floor(bed);
        const ledge = smoothstep(band, 0, 0.22) - smoothstep(band, 0.66, 1);
        const notch = 1 - smoothstep(Math.abs(band - 0.085), 0.02, 0.17);
        const erosion =
          0.084 * stress +
          0.086 * fault +
          0.018 * chips -
          0.062 * crack +
          0.022 * ledge -
          0.019 * notch +
          0.029 * field(s, 29, 6 * t);
        const lift = smoothstep(t, 0, 0.096);
        const relief = lift * lerp(1, 0.36, passage) * (1 - stream * 0.27);
        const ledgeDepth =
          taper * (rim - 1.6 * scale + r * (erosion * relief - 0.076 * smoothstep(t, 0.11, 0.54)));
        // Broken spurs turn under the island at different depths.
        const sole = smoothstep(t, 0.82, 1);
        const boulder = field(u, 9, 47 + t * 8) * 0.064;
        const drop = 1.42 * scale + r * lerp(t * lerp(2.21, fall + boulder, neck), 1.85, sole);
        const xx = x + dx * ledgeDepth + neck * r * (0.117 + 0.12 * field(0, 1, 104));
        const zz = z + dz * ledgeDepth - neck * r * (0.082 + 0.119 * field(0, 1, 87));
        const stain = 0.46 + field(s, 9, 8.6 * t) * 0.35 + 0.17 * chips + 0.1 * ledge;
        const patch =
          smoothstep(field(u, 32, t * 26) + 0.29 * chips + 0.12 * ledge, 0.5, 0.96) *
          (1 - smoothstep(t, 0.062, 0.32));
        const shade =
          (0.47 + 0.52 * smoothstep(drop, a.lip - 1, a.lip + 5)) *
          (1 - 0.44 * crack - 0.23 * notch);
        pigment
          .copy(slate)
          .lerp(sandstone, clamp(stain, 0, 1))
          .lerp(wet, clamp(0.13 + 0.24 * neck + 0.33 * stream + 0.18 * stress, 0, 0.8))
          .lerp(juniper, patch * 0.49)
          .lerp(meadow, patch * 0.35)
          .multiplyScalar(shade * (1.03 - 0.33 * t));
        if (
          detail &&
          passage < 0.5 &&
          stream < 0.24 &&
          t < 0.26 &&
          drop > a.lip + 3 &&
          ledge > 0.71 &&
          a.index % 7 === 1 &&
          chips > 0.4 &&
          patch > 0.09
        ) {
          garden.push({ x: xx, y: y - drop, z: zz, angle: a.angle, length: 6 + ledge * 7 });
        }
        wall.point(
          xx,
          y - drop,
          zz,
          (a.index / count) * span + 0.17 * field(u, 5, t * 4),
          -drop / 33 + cut + 0.14 * field(s, 6, t * 3),
          pigment,
        );
      }
    }
    root.add(wall.finish(`Folded cliff ${x}`, materials.rock));

    // A continuous moss blanket, from the summit outwards, around the rolled
    // edge and down the rock. Vary the scallops and ochre tips independently.
    const topRows = Math.max(18, Math.ceil(r / 2.95)),
      rolls = detail ? 14 : 7;
    const siteStep = Math.ceil(count / (detail ? 108 : 63));
    for (let row = 0; row <= topRows + rolls; row++) {
      const radial = Math.min(1, row / topRows);
      const v = Math.max(0, (row - topRows) / rolls);
      const curl = smoothstep(v, 0, 0.22);
      const tuck = smoothstep(v, 0.78, 1);
      const near = smoothstep(radial, 0.69, 1);
      for (const a of outline) {
        const { u, dx, dz, angle, lip, stream, curb, rim } = a;
        const tuft = field(u, 43, radial * 9 + v * 3) + 0.62 * field(u, 91, radial * 15 + v * 4);
        const furrow = field(u, 26, radial * 6 + v * 2);
        const bulge = scale * (curl * 2.7 - tuck * 6.8 + 1.15 * tuft + 1.16 * furrow);
        const radius = radial * (rim + near * bulge);
        const px = x + radius * dx,
          pz = z + radius * dz;
        const basin = waterfall && pz > -876 ? 1 - smoothstep(Math.abs(px - 260), 23, 35) : 0;
        const humus = (0.17 + field(u, 15, radial * 4) * 0.27 + 0.13 * tuft) * radial;
        const rise =
          near *
          (1 - basin) *
          (curb ? 0.21 : 1) *
          scale *
          (1.36 + 0.92 * furrow + 1.23 * tuft + 0.46 * field(u, 12, 17));
        const h = humus + rise * (1 - curl * 0.72) - basin * 0.46 - lip * v - 1.6 * scale * curl;
        const mix = clamp(
          0.52 + 0.24 * field(u, 17, radial * 6 + v) + 0.23 * tuft + 0.14 * furrow,
          0,
          1,
        );
        const shade = clamp(
          0.77 + 0.31 * mix + 0.19 * tuft + 0.27 * furrow - 0.32 * v - 0.44 * tuck,
          0.21,
          1.26,
        );
        pigment
          .copy(juniper)
          .lerp(meadow, 0.37 + 0.54 * mix)
          .lerp(
            lichen,
            clamp(0.18 + 0.47 * mix - 0.65 * curl + 0.21 * tuft - 0.18 * basin, 0, 0.81),
          )
          .lerp(juniper, smoothstep(v, 0.2, 0.91) * 0.68)
          .multiplyScalar(shade);
        // Unroll the blanket into UV space, adding the arc length around
        // the crown. Projection along world Y stretches a vertical lip.
        const arc = radial * rim + v * lip + scale * (3.46 * curl + 4.9 * tuck);
        turf.point(px, y + h, pz, (x + dx * arc) / 23, (z + dz * arc) / 23, pigment);
        if (
          row === topRows + (detail ? 2 : 1) + (Math.floor((113 * a.index) / siteStep) % 3) &&
          a.index % siteStep === 0 &&
          a.index < count &&
          !curb &&
          stream < 0.24 &&
          a.passage < 0.5 &&
          // The spring tower rises alongside the dock cliff. Leave room for
          // its window ledges so ivy cannot poke through the glazing.
          (z !== -942 || Math.hypot(px - 228, pz + 915) > 20)
        ) {
          garden.push({ x: px, y: y + h, z: pz, angle, length: Math.min(21, 3.8 + lip * 1.38) });
        }
      }
    }
    const cap = turf.finish(`Moss edge ${x}`, materials.moss);
    isles.push(summit({ x, y, z, r }, cap.geometry, count, topRows));
    root.add(cap);
    if (waterfall) {
      // The banks rise from the same soil as the rim. They follow the stream
      // back towards the spring, with grass in sheltered pockets of the shale.
      for (const sign of [-1, 1]) {
        const bank = contours(72);
        for (let j = 0; j <= 16; j++) {
          const across = 1 - j / 8;
          for (let i = 0; i <= 72; i++) {
            const along = i / 72,
              river = 1 - along;
            const channel = field(along, 7, sign * 19);
            const lobe = field(along, 16, j / 5 + 32);
            const small = field(along, 33, j / 3 + 9);
            const width = 5.1 + channel * 1.14 + 0.61 * lobe;
            const east =
              257 +
              1.85 * Math.sin(river * 6.3) +
              sign * ((27.8 + 1.12 * channel) * (1 - 0.36 * river * river) + 0.87 * lobe);
            const px = east + across * width;
            const pz = -881 + 46 * along + 0.53 * small;
            const end = Math.min(smoothstep(along, 0, 0.12), smoothstep(river, 0, 0.16));
            const hill = 0.88 + 0.22 * channel + 0.23 * lobe + 0.091 * small;
            const py = y - 1.6 + end * (1 - across ** 4) * (4.73 * hill + 0.38 * sign * across);
            const grass = smoothstep(sign * across + 0.4 * channel + 0.32 * small, -0.41, 0.32);
            pigment
              .copy(slate)
              .lerp(sandstone, 0.63 + 0.26 * lobe)
              .lerp(meadow, grass)
              .lerp(lichen, grass * (0.39 + 0.33 * lobe))
              .multiplyScalar(0.82 + 0.31 * small + 0.18 * channel);
            bank.point(px, py, pz, px / 19, pz / 19, pigment);
            if (j === 8 && i % 9 === 1 && end > 0.85)
              garden.push({ x: px, y: py, z: pz, angle: (sign * tau) / 4, length: 2.4 });
          }
        }
        root.add(bank.finish('Spring bank', materials.rock, false));
      }
    }
    if (garden.length) root.add(rimGarden(garden, seed));
  }
  return { island, root, isles, materials };
}
