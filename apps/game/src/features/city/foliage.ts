import {
  attribute,
  cameraPosition,
  normalViewGeometry,
  positionLocal,
  sin,
  smoothstep,
  uniform,
  vec3,
} from 'three/tsl';
import {
  BufferGeometry,
  type Color,
  DataTexture,
  DoubleSide,
  Float32BufferAttribute,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshStandardNodeMaterial,
} from 'three/webgpu';
import { randomStream, tau } from './foundry';

// Eight small painted studies. Four sprays of leaves above four kinds of
// meadow growth, sharing one alpha-tested material and a single mip chain.
function foliageMap(size: number) {
  const pixels = new Uint8ClampedArray(4 * size * 2 * size * 4);
  const rand = randomStream(37129);
  type Ink = [number, number, number];
  const twig: Ink = [105, 61, 43];
  const blade: Ink = [0.94, 1, 0.79];
  const leaf: Ink = [1, 1, 1];
  for (let tile = 0; tile < 8; tile++) {
    const origin = (tile % 4) * size + Math.floor(tile / 4) * size * size * 4;
    // Leave pigment in the transparent pixels so mipmapped edges don't go black.
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = 4 * (origin + 4 * size * y + x);
        pixels[i] = pixels[i + 1] = pixels[i + 2] = 155;
      }
    }

    // A tapered, bowed brush stroke. Shade the fold on one side of the
    // midrib, then pick out the vein and the sun-facing edge.
    function stroke(
      x: number,
      y: number,
      dx: number,
      dy: number,
      width: number,
      bend: number,
      ink: Ink,
      light: number,
      stem = false,
    ) {
      // Draw in a 256-unit tile, doubled for close desktop passes.
      const scale = size / 256;
      x *= scale;
      y *= scale;
      dx *= scale;
      dy *= scale;
      width *= scale;
      bend *= scale;
      const length = Math.hypot(dx, dy);
      const pad = Math.abs(bend) + width + 1;
      const left = Math.max(2, Math.floor(x + Math.min(dx, 0) - pad));
      const right = Math.min(size - 3, x + Math.max(dx, 0) + pad);
      const bottom = Math.max(2, Math.floor(y + Math.min(dy, 0) - pad));
      const top = Math.min(size - 3, y + Math.max(dy, 0) + pad);
      for (let j = bottom; j <= top; j++) {
        for (let i = left; i <= right; i++) {
          const t = ((i - x) * dx + (j - y) * dy) / (length * length);
          if (t <= 0 || t >= 1) continue;
          const arc = 4 * t * (1 - t);
          const across = ((i - x) * dy - (j - y) * dx) / length - bend * arc;
          const w = width * (stem ? 1 - 0.55 * t : Math.sqrt(arc) * (1.22 - 0.56 * t));
          if (Math.abs(across) > w) continue;
          const edge = Math.abs(across) / w;
          const sideVein = ink === leaf ? Math.max(0, Math.cos(38 * t - 8 * edge)) ** 6 : 0;
          const vein = edge < 0.065 && t < 0.9 ? 0.38 : sideVein * 0.19 * (1 - edge);
          const fold = ink === leaf ? 0.15 * (1 - edge) - 0.055 : 0;
          const tone =
            light *
            (0.59 +
              0.45 * t +
              (across > 0 ? 0.19 : 0) +
              0.13 * rand() +
              vein +
              fold +
              0.15 * edge ** 6);
          const k = 4 * (origin + i + 4 * size * j);
          pixels[k] = ink[0] * tone;
          pixels[k + 1] = ink[1] * tone;
          pixels[k + 2] = ink[2] * tone;
          pixels[k + 3] = Math.max(pixels[k + 3] ?? 0, 255 * Math.min(1, w - Math.abs(across)));
        }
      }
    }

    if (tile < 4) {
      // Draw the far twigs first. Satellites have different leaf sizes and
      // plenty of negative space between them, even on the smaller mip levels.
      const count = tile === 3 ? 6 : 8;
      for (let k = 0; k < count; k++) {
        const a = (k % 2 ? 1 : -1) * (1.32 * (1 - k / count) + 0.26 * rand());
        const x = 128 + (rand() - 0.5) * 11;
        const y = 14 + k * 12.2;
        const dx = Math.sin(a) * (59 + rand() * 26);
        const dy = (160 - y) * Math.cos(a) + 25 * rand();
        stroke(128, 0, x - 128, y + 3, 3.3, 0, twig, 1, true);
        stroke(x, y, dx, dy, 2.8, 0, twig, 1, true);
        for (let i = 0; i < 9; i++) {
          const t = 0.19 + i * 0.1;
          const turn = a + (i % 2 ? -1 : 1) * (1.31 - 0.88 * t + rand() * 0.6);
          const len = 17 + 16 * rand() + (tile === 2 ? 7 : 0);
          const width = len * (tile === 2 ? 0.18 : 0.23 + 0.11 * rand());
          stroke(
            x + t * dx,
            y + t * dy,
            len * Math.sin(turn),
            len * Math.cos(turn),
            width,
            6 * (rand() - 0.5),
            leaf,
            65 + t * 48 + rand() * 123,
          );
        }
      }
    } else {
      const flower = tile >= 6;
      for (let i = 0; i < (flower ? 32 : 46); i++) {
        const x = 68 + rand() * 120;
        const dx = 0.74 * (x - 128) + 58 * (rand() - 0.5);
        const h = (flower ? 125 : 225) * (1 - Math.abs(dx) / 154) * (0.49 + rand() * 0.51);
        const green: Ink = flower ? [0.17, 0.38, 0.105] : blade;
        stroke(
          x,
          -6,
          dx,
          h,
          1.35 + rand() * (flower ? 8 : 3.1),
          -0.22 * dx,
          green,
          136 + rand() * 119,
        );
      }
      if (tile === 4) continue;
      for (let i = 0; i < (flower ? 8 : 13); i++) {
        const x = 37 + rand() * 181;
        const dx = (x - 128) * 0.18 + (rand() - 0.5) * 32;
        const y = 92 + rand() * 121;
        stroke(x - dx, 0, dx, y + 1, 2.2, -dx * 0.38, [89, 128, 46], 1, true);
        if (flower) {
          const petal: Ink = tile === 6 ? [255, 189, 70] : [255, 26, 12];
          const r = 9 + rand() * 11;
          for (let n = 0; n < 6; n++) {
            const a = (tau * n) / 6 + x;
            stroke(
              x,
              y,
              Math.sin(a) * r,
              Math.cos(a) * r,
              r * 0.47,
              2,
              petal,
              0.92 + 0.37 * rand(),
            );
          }
          stroke(x, y - 5, 0, 10, 5, 0, [238, 121, 21], 1);
        } else {
          for (let n = 0; n < 7; n++) {
            const s = n % 2 ? 1 : -1;
            stroke(x + n * 0.5, y + n * 3, s * (8 - n) + 3, 14, 3, s * 1.8, [248, 195, 106], 0.9);
          }
        }
      }
    }
  }
  const map = new DataTexture(new Uint8Array(pixels.buffer), size * 4, size * 2);
  map.anisotropy = 4;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = map.needsUpdate = true;
  return map;
}

export function foliage(compact = false) {
  const time = uniform(0);
  const material = new MeshStandardNodeMaterial({
    vertexColors: true,
    roughness: 0.93,
    map: foliageMap(compact ? 256 : 512),
    side: DoubleSide,
    alphaTest: 0.31,
    alphaToCoverage: true,
  });
  // Normals follow the volume of each bough, even on the back of a leaf.
  material.normalNode = normalViewGeometry;
  const phase = positionLocal.x.mul(0.61).add(positionLocal.z.mul(0.37)).sub(time.mul(2.35));
  const flex = attribute('flex', 'float');
  const wind = sin(phase)
    .add(sin(phase.mul(0.31).sub(time)).mul(0.63))
    .mul(flex.abs());
  // Negative flex marks meadow tips. Ease them down into the turf before
  // dropping the whole grass mesh from the distant island.
  const sink = flex
    .min(0)
    .mul(13.5)
    .mul(smoothstep(220, 330, cameraPosition.distance(positionLocal)));
  material.positionNode = positionLocal.add(vec3(wind, wind.mul(0.15).add(sink), wind.mul(-0.3)));
  return { material, time };
}

// A meadow can span hundreds of thousands of vertices. Store each value at
// its final precision right away to avoid growing five arrays of doubles.
export function sprigs(estimatedVertices: number) {
  const capacity = Math.max(1, Math.ceil(estimatedVertices));
  let positions = new Float32Array(3 * capacity),
    normals = new Float32Array(3 * capacity),
    coords = new Float32Array(2 * capacity),
    colors = new Float32Array(3 * capacity),
    flex = new Float32Array(capacity);
  const indices: number[] = [];
  let count = 0;
  function grow(source: Float32Array) {
    const larger = new Float32Array(source.length * 2);
    larger.set(source);
    return larger;
  }
  function point(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    tile: number,
    u: number,
    v: number,
    tint: Color,
    light: number,
    bend: number,
  ) {
    if (count === flex.length) {
      positions = grow(positions);
      normals = grow(normals);
      coords = grow(coords);
      colors = grow(colors);
      flex = grow(flex);
    }
    const offset = count * 3;
    positions[offset] = x;
    positions[offset + 1] = y;
    positions[offset + 2] = z;
    normals[offset] = nx;
    normals[offset + 1] = ny;
    normals[offset + 2] = nz;
    // Inset the UVs to protect fine silhouettes from neighbouring mip tiles.
    coords[count * 2] = ((tile % 4) + 0.06 + u * 0.88) / 4;
    coords[count * 2 + 1] = (Math.floor(tile / 4) + 0.04 + v * 0.9) / 2;
    colors[offset] = tint.r * light;
    colors[offset + 1] = tint.g * light;
    colors[offset + 2] = tint.b * light;
    flex[count] = bend;
    return count++;
  }
  function finish(name: string, material: MeshStandardNodeMaterial) {
    const geometry = new BufferGeometry();
    // Float32BufferAttribute copies just the used range so spare capacity
    // doesn't survive in the finished mesh or contribute to its bounds.
    const trimmed = (values: Float32Array, size: number) =>
      new Float32BufferAttribute(values.subarray(0, count * size), size);
    geometry.setAttribute('position', trimmed(positions, 3));
    geometry.setAttribute('color', trimmed(colors, 3));
    geometry.setAttribute('normal', trimmed(normals, 3));
    geometry.setAttribute('uv', trimmed(coords, 2));
    geometry.setAttribute('flex', trimmed(flex, 1));
    geometry.setIndex(indices);
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    mesh.receiveShadow = true;
    return mesh;
  }
  return { point, indices, finish };
}
