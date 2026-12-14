export function randomStream() {
  let state = 922607;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// Drag a soft stylus over the surface. The crescent-shaped marks catch light on
// one side and pit the other. Wrap the impressions across all four tile edges.
export function impressions(size: number, random: () => number) {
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

// Freight packets fly under a winged, ribbon-bound parcel. Cut the stencil
// in metres, with three swept feathers and a narrow gold pinstripe.
function freightMark(dx: number, dy: number, wobble: number) {
  const x = Math.abs(dx),
    y = Math.abs(dy);
  const blue = 0x28435e,
    crimson = 0xac3a30,
    brass = 0xe6a24d;
  if (x > 10.7) {
    if (y < 1.38 + wobble) return blue;
    if (y < 1.89 + wobble) return brass;
    if (y > 2.31 + wobble && y < 2.83 + wobble) return crimson;
    return 0;
  }
  const r = Math.sqrt(x * x + y * y) + wobble;
  if (r < 6.12) {
    if (r > 5.55) return blue;
    if (r > 5.24) return brass;
    // Two shaded sides meet a diamond lid along the folded corners.
    const h = 0.53 * x;
    if (x > 3.64 || y > 4.22 - h) return 0;
    if (x > 3.31 || y > 3.83 - h || Math.abs(dy - 0.31 - h) < 0.2 || (x < 0.17 && dy < 0.4))
      return blue;
    if (dy > 0.31 + h) return Math.abs(Math.abs(dy - 2.11) - h) < 0.31 ? crimson : 0xf6c572;
    if (Math.abs(x - 1.79) < 0.39 || Math.abs(dy + 1.91 - h) < 0.27) return crimson;
    return dx > 0 ? 0xb36a37 : brass;
  }
  const sweep = dy - 0.41 * (x - 6);
  if (r > 6.48 && sweep < 2.89 && sweep > -2.75) {
    const feather = Math.floor((2.89 - sweep) / 1.88);
    if (x < 10.63 - feather * 0.98 && (2.89 - sweep) % 1.88 < 1.43) return crimson;
  }
  return 0;
}

// The two halves of the unfolded hull each carry a stamped mark. Keep dye,
// seam shadows and physical relief separate so ink doesn't carve the fabric.
export function linenPixels() {
  const size = 1024;
  const dye = new Uint8Array(4 * size * size);
  const relief = new Uint8Array(size * size);
  const packet = new Uint8Array(dye.length);
  const packetRelief = new Uint8Array(relief.length);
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
      // The packet has a shorter envelope and its own ink relief. Correct
      // for its girth and invert the port stamp to keep both sides upright.
      const mark = flake ? 0 : freightMark(dx, dy * (y < 52 ? 0.76 : -0.76), wobble - 0.16);
      const color = mark || 0xf4d3ad;
      packet[p * 4] = Math.min(255, (color >> 16) * shade);
      packet[p * 4 + 1] = Math.min(255, ((color >> 8) & 255) * shade);
      packet[p * 4 + 2] = Math.min(255, (color & 255) * shade);
      packet[p * 4 + 3] = 255;
      packetRelief[p] = Math.max(
        0,
        Math.min(255, 84 + press * 59 + dust * 47 + ridge + weave * 8 + (mark ? 22 : 0)),
      );
      relief[p] = Math.max(
        0,
        Math.min(
          255,
          84 + press * 59 + dust * 47 + ridge + weave * 8 + (stamp ? 41 : ink ? 13 : 0),
        ),
      );
    }
  }
  return { size, dye, relief, packet, packetRelief };
}

export type LinenPixels = ReturnType<typeof linenPixels>;
