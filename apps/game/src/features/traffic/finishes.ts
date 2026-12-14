import {
  cameraPosition,
  mix,
  normalWorldGeometry,
  positionWorld,
  smoothstep,
  texture,
  uv,
  vec2,
  vec3,
  vertexColor,
} from 'three/tsl';
import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshStandardNodeMaterial,
  RedFormat,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three/webgpu';

import { impressions, type LinenPixels, linenPixels, randomStream } from './hull-textures';

function pigment(data: Uint8Array, size: number, relief = false) {
  const map = new DataTexture(data, size, size, relief ? RedFormat : undefined);
  if (!relief) map.colorSpace = SRGBColorSpace;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

function castMetal() {
  const size = 256;
  const grain = new Uint8Array(size * size * 4);
  const relief = new Uint8Array(size * size);
  const random = randomStream();
  const field = impressions(size, random);
  for (let i = 0; i < relief.length; i++) {
    const d = (field[i] ?? 0) + 0.4;
    const speck = random();
    const nick = speck < 0.015 ? -0.5 : speck > 0.981 ? 0.4 : 0;
    const tone = 207 + d * 65 + speck * 39 + nick * 152;
    grain[4 * i] = Math.min(255, tone + 3);
    grain[4 * i + 1] = Math.min(255, tone);
    grain[4 * i + 2] = Math.min(255, tone - Math.max(0, 0.2 - d) * 17);
    grain[4 * i + 3] = 255;
    relief[i] = Math.max(0, Math.min(255, 97 + d * 91 + (speck - 0.5) * 47 + nick * 126));
  }
  return { map: pigment(grain, size), bumpMap: pigment(relief, size, true) };
}

function linen({ size, dye, relief, packet, packetRelief }: LinenPixels) {
  const canvas = (base: Uint8Array, bump: Uint8Array) =>
    new MeshStandardNodeMaterial({
      map: pigment(base, size),
      bumpMap: pigment(bump, size, true),
      bumpScale: 0.58,
      roughness: 0.93,
      vertexColors: true,
    });
  return { envelope: canvas(dye, relief), packet: canvas(packet, packetRelief) };
}

// Bias-cut cotton with rows of punched stitches. Use a colourless relief tile
// so adjacent panels can use different dyes without changing the woven finish.
function cotton() {
  const random = randomStream(),
    size = 256;
  const light = new Uint8Array(size * size * 4),
    relief = new Uint8Array(size * size);
  const field = impressions(size, random);
  for (let i = 0; i < size * size; i++) {
    const x = i % size,
      y = Math.floor(i / size);
    const seam = Math.min(x, size - x);
    const stitch = seam > 2 && seam < 5 && y % 9 < 5;
    const weave = Math.sin((Math.PI * x) / 2) * Math.cos((Math.PI * y) / 2);
    const fold = Math.sin(2 * Math.PI * (x / 64 + 0.12 * Math.sin((y * Math.PI) / 128)));
    const n = (field[i] ?? 0) * 33 + random() * 17;
    const value = Math.min(
      255,
      235 + n + weave * 10 + fold * 4 - (seam < 2 ? 71 : stitch ? -24 : seam < 8 ? 13 : 0),
    );
    light.fill(value, i * 4, i * 4 + 3);
    light[i * 4 + 3] = 255;
    relief[i] = Math.max(
      4,
      Math.min(255, 121 + weave * 25 + n + fold * 19 + (seam < 2 ? -80 : stitch ? 97 : 0)),
    );
  }
  return new MeshStandardNodeMaterial({
    map: pigment(light, size),
    bumpMap: pigment(relief, size, true),
    bumpScale: 0.14,
    roughness: 0.91,
    vertexColors: true,
  });
}

// Four miniature cabin scenes. A raised blind, lamps and a few travellers
// sit behind the fanlights. Offset the interior as the pilot passes the deck.
function cabinGlass() {
  const size = 256,
    data = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const x = (i % 128) / 128,
        y = (j % 128) / 128;
      const k = Math.floor(i / 128) + 2 * Math.floor(j / 128);
      const bulb = 0.28 + k * 0.14;
      const d = Math.hypot(x - bulb, y - 0.64);
      const lamp =
        (Math.abs(x - bulb) < 0.012 && y > 0.71) ||
        (y > 0.67 && y < 0.745 && Math.abs(x - bulb) < 0.15 - (y - 0.67) * 1.1);
      const curtain = (k % 2 ? 1 - x : x) < 0.09 + 0.45 * (y - 0.4) ** 2;
      const head = k === 0 ? 0.619 : 0.66 - k * 0.12;
      // The forward seat sits high enough to see the pilot over the sill.
      // Keep the brim below the window bar, leaving a gap to the shade.
      const pilot =
        k === 0 &&
        (Math.hypot((x - head) / 0.88, y - 0.448) < 0.092 ||
          Math.hypot((x - head + 0.036) * 0.178, y - 0.484) < 0.022 ||
          Math.hypot((x - head - 0.026) * 0.77, y - 0.204) < 0.153 ||
          (Math.abs(x - head) < 0.056 && y < 0.39));
      const table =
        k === 1 &&
        ((y < 0.29 && x > 0.38 && x < 0.83) ||
          (y < 0.354 && y > 0.264 && Math.abs(x - 0.551) < 0.055) ||
          Math.hypot((x - 0.691) * 1.78, y - 0.313) < 0.074);
      const passenger =
        pilot ||
        table ||
        (k > 1 &&
          (Math.hypot(x - head, y - 0.36) < 0.069 ||
            Math.hypot((x - head) / 1.44, y - 0.17) < 0.14));
      const frame = y < 0.18 || y > 0.93 - 0.017 * k;
      const light = lamp
        ? 39
        : frame
          ? 61
          : passenger
            ? 16
            : curtain
              ? 81
              : Math.min(255, 173 + 98 * Math.exp(-d * d * 13));
      const offset = (i + j * size) * 4;
      data[offset] = light;
      data[offset + 1] = Math.round(light * (d < 0.033 ? 1 : 0.75));
      data[offset + 2] = Math.round(light * (d < 0.033 ? 0.86 : 0.54));
      data[offset + 3] = 255;
    }
  const lamp = vertexColor().r;
  const r = vertexColor().g.mul(3.999).floor();
  const tile = vec2(r.mod(2), r.div(2).floor());
  const eye = cameraPosition.sub(positionWorld).normalize();
  const face = normalWorldGeometry.dot(eye).saturate();
  const local = uv()
    .sub(0.5)
    .mul(0.87)
    .add(0.5)
    .sub(vec2(normalWorldGeometry.cross(eye).y, eye.y).mul(0.18));
  const inside = texture(pigment(data, size), tile.add(local.clamp(0.02, 0.98)).mul(0.5)).rgb;
  const stripe = smoothstep(0.56, 0.95, uv().y).mul(0.29);
  const haze = face.oneMinus().pow(2).mul(0.43).add(stripe).add(0.04);
  const glass = new MeshStandardNodeMaterial({ metalness: 0.29, roughness: 0.16 });
  glass.colorNode = vec3(0.014, 0.027, 0.042);
  glass.emissiveNode = mix(inside.mul(vec3(5, 2.1, 0.85)).mul(lamp), vec3(0.23, 0.46, 0.86), haze);
  return glass;
}

export function paintworks(cloth = linenPixels()) {
  const casting = castMetal();
  const light = new MeshStandardNodeMaterial({ vertexColors: true });
  light.emissiveNode = vec3(1, 0.35, 0.038).mul(vertexColor().rgb).mul(4.2);
  return {
    cloth: cotton(),
    cabin: cabinGlass(),
    ...linen(cloth),
    metal: new MeshStandardNodeMaterial({
      ...casting,
      bumpScale: 0.23,
      vertexColors: true,
      metalness: 0.31,
      roughness: 0.68,
      roughnessMap: casting.map,
    }),
    light,
  };
}

export type Paintworks = ReturnType<typeof paintworks>;
