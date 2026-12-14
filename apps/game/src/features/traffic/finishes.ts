import { vec3, vertexColor } from 'three/tsl';
import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshStandardNodeMaterial,
  RedFormat,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three/webgpu';

function randomStream() {
  let state = 922607;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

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

// Drag a soft stylus over the surface. The crescent-shaped marks catch light on
// one side and pit the other. Wrap the impressions across all four tile edges.
function impressions(size: number, random: () => number) {
  const field = new Float32Array(size * size);
  for (let i = 0; i < (size * size) / 8; i++) {
    const x0 = Math.floor(random() * size),
      y0 = Math.floor(random() * size);
    const length = 2 + 23 * random() ** 5;
    const pressure = 0.1 + random() * 0.5;
    const turn = random() * Math.PI,
      c = Math.cos(turn),
      s = Math.sin(turn);
    const width = 1.5 + length * random() * 0.45;
    for (let j = -Math.ceil(length); j <= length; j++) {
      for (let k = -Math.ceil(length); k <= length; k++) {
        const u = (j * c + k * s) / length,
          v = (j * s - k * c) / width + u * u * 0.58;
        const edge = 1 - u * u - v * v;
        if (edge <= 0) continue;
        const p = ((y0 + j) & (size - 1)) * size + ((x0 + k) & (size - 1));
        field[p] = (field[p] ?? 0) + edge * edge * (v - 0.18) * pressure;
      }
    }
  }
  return field;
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

// The two halves of the unfolded hull each carry a stamped gear. Keep dye,
// seam shadows and physical relief separate so ink doesn't carve the fabric.
function linen() {
  const size = 1024;
  const dye = new Uint8Array(4 * size * size);
  const relief = new Uint8Array(size * size);
  const random = randomStream();
  const field = impressions(256, random);
  const patch = new Float32Array(20 * 10).map(random);
  const crease = new Float32Array(size).map(
    (_, x) => 0.055 * Math.sin(x * 0.045) + 0.035 * Math.sin(x * 0.143),
  );
  for (let row = 0; row < size; row++) {
    const y = (row / size) * 104;
    const weave = Math.sin(row * 1.63);
    for (let col = 0; col < size; col++) {
      const x = (col / size) * 120;
      const p = row * size + col;
      const press = (field[(row & 255) * 256 + (col & 255)] ?? 0) + 0.45;
      const dust = random();
      const creaseY = y + (crease[col] ?? 0) + press * 0.06;
      const dx = x - 54,
        dy = (creaseY % 52) - 26 + (y < 52 ? -2.35 : 2.35);
      const wobble = press * 0.33 + dust * 0.18;
      const radius = Math.sqrt(dx * dx + dy * dy) + wobble;
      const theta = Math.atan2(dy, dx);
      const tooth = Math.cos(theta * 10) > 0;
      const spoke = Math.abs(Math.sin(theta * 3) * radius) < 0.92;
      const stamp =
        (radius < 3.13 && radius > 1.15) ||
        (radius < 8.5 && (radius > 6.28 || (spoke && radius > 1.15))) ||
        (radius < 10.45 && tooth && radius > 8);
      const stripe = Math.abs(dy) < 3.05 + wobble && radius > 10.9;
      const flake = (press < -0.27 && dust < 0.54) || dust < 0.006;
      const ink = (stamp || stripe) && !flake;
      const seamY = Math.abs(((creaseY + 2.6) % 5.2) - 2.6);
      const seamX = Math.abs(dx) < 6 ? 6 : Math.abs(((x + press * 0.28) % 12) - 6);
      const panel = Math.floor(creaseY / 5.2) * 10 + Math.floor((x + 6) / 12);
      const seam = seamY < 0.09;
      const thread =
        (seamY > 0.2 && seamY < 0.4 && (col + (row % 2)) % 7 < 4) ||
        (seamX < 1.38 && seamX > 1.17 && row % 6 < 4);
      const cord = seamY < 0.4 && seamY > 0.12;
      const fade = 1 - 0.29 * Math.max(0, 1 - seamX / 2.5) ** 2;
      const shade =
        (0.78 + press * 0.206 + dust * 0.125 + (patch[panel] ?? 0.6) * 0.111 + weave * 0.022) *
        fade *
        (seam ? 0.53 : thread ? 1.19 : cord ? 1.07 : dust < 0.012 ? 0.71 : 1);
      dye[p * 4] = Math.min(255, (ink ? 163 : 244) * shade);
      dye[p * 4 + 1] = Math.min(255, (ink ? 55 : 211) * shade);
      dye[p * 4 + 2] = Math.min(255, (ink ? 43 : 173) * shade);
      dye[p * 4 + 3] = 255;
      const ridge = thread ? 90 : seam ? -80 : cord ? 34 : 0;
      relief[p] = Math.max(
        0,
        Math.min(
          255,
          84 + press * 59 + dust * 47 + ridge + weave * 8 + (stamp ? 41 : ink ? 13 : 0),
        ),
      );
    }
  }
  return { map: pigment(dye, size), bumpMap: pigment(relief, size, true) };
}

export function paintworks() {
  const casting = castMetal();
  const light = new MeshStandardNodeMaterial({ vertexColors: true });
  light.emissiveNode = vec3(1, 0.35, 0.038).mul(vertexColor().rgb).mul(4.2);
  return {
    envelope: new MeshStandardNodeMaterial({
      ...linen(),
      bumpScale: 0.58,
      roughness: 0.93,
      vertexColors: true,
    }),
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
