import { LOD } from 'three/webgpu';
import { bronze, type District, type Foundry, gild, iron, tau } from './foundry';
import { crownRoof } from './roofs';

// All dimensions of a bay are fractions of the tower radius. Its local +Z
// points out from the wall, so a balcony and its stays turn with the sill.
function bayAt(site: District, x: number, y: number, z: number, r: number, angle: number) {
  const sin = Math.sin(angle),
    cos = Math.cos(angle);
  const piece = (
    shape: Parameters<District['add']>[0],
    tint: number,
    u: number,
    v: number,
    d: number,
    w: number,
    h: number,
    depth: number,
    roll = 0,
  ) =>
    site.add(
      shape,
      tint,
      x + r * (d * sin + u * cos),
      y + r * v,
      z + r * (d * cos - u * sin),
      r * w,
      r * h,
      r * depth,
      'metal',
      roll,
      angle,
    );
  return piece;
}

type Bay = ReturnType<typeof bayAt>;

// The moulds from Blender share a metre scale and a wall-side pivot.
// Keep the rebate and pane fixed while switching the cast profiles.
const CAST_SCALE = 1 / 13;
const ENAMEL = 0xfff9f2;
type Trim = { far: District; near?: District };

function finishTrim(factory: Foundry, trim: Trim, x: number, y: number, z: number, r: number) {
  if (!trim.near) return;
  const levels = new LOD();
  levels.position.set(x, y, z);
  const close = trim.near.finish();
  const far = trim.far.finish();
  // The tower casts the continuous shadow beneath either set of fittings.
  // Keep the intricate raised profiles out of the second geometry pass.
  for (const fitting of close.children) fitting.castShadow = false;
  // District instances are placed in world coordinates.
  close.position.copy(levels.position).negate();
  far.position.copy(close.position);
  levels.addLevel(close, 0);
  levels.addLevel(far, Math.min(120, r * 9), 0.1);
  factory.details.add(levels);
}

function balcony(bay: Bay, h = 0.509) {
  const offset = 0.254 - h * 0.5;
  bay('promenadeRail', ENAMEL, 0, offset, 0.994, 0.97, 1, 1);
  for (const sign of [-1, 1]) {
    bay('corbel', bronze, sign * 0.118, offset - 0.497, 1.106, 0.082, 0.193, 0.286);
  }
}

function towerBays(
  site: District,
  x: number,
  top: number,
  z: number,
  r: number,
  h: number,
  close: boolean,
  trim: Trim,
) {
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12;
    // Flared iron console seats the rolled lip. A strap continues the load
    // down the wall to the masonry plinth.
    const strap = bayAt(trim.far, x, top, z, r, a);
    strap('rod', 0x623d37, 0, (-0.51 * h) / r, 1, 0.062, (0.97 * h) / r, 0.078);
    if (trim.near) {
      const cast = bayAt(trim.near, x, top, z, r, a);
      cast('volute', ENAMEL, 0, 0, 1.013, CAST_SCALE, CAST_SCALE, CAST_SCALE);
      const courses = Math.max(1, Math.round(h / r));
      const rise = (h / r - 0.18) / courses;
      for (let j = 0; j < courses; j++)
        cast(
          'flutedPier',
          ENAMEL,
          0,
          -h / r + j * rise,
          1.025,
          CAST_SCALE,
          (rise + 0.006) / 10.39,
          CAST_SCALE,
        );
    }
    strap('corbel', bronze, 0, -0.38, 1.072, 0.157, 0.326, 0.288);
    if (close) {
      strap('rod', 0xb87948, 0, (-0.51 * h) / r, 1.07, 0.017, (0.97 * h) / r, 0.017);
      strap('stud', gild, 0, -0.167, 1.208, 0.024, 0.024, 0.046);
      for (let j = 0; j < 3; j++) {
        const turn = a + (tau * (j + 0.5)) / 36;
        const fret = bayAt(site, x, top, z, r, turn);
        fret('stud', j === 1 ? gild : bronze, 0, -0.095, 1.181, 0.027, 0.027, 0.025, Math.PI / 4);
      }
    }
  }
  const pipe = r * 0.065;
  for (const side of [-1, 1]) {
    const px = x + side * r * 1.117;
    site.add('rod', bronze, px, top - h * 0.58, z, pipe, h * 0.84, pipe, 'metal');
    for (let j = 1; j <= 5; j++)
      site.add(
        'rod',
        iron,
        px,
        top - h * (1 - 0.157 * j),
        z,
        pipe * 1.24,
        r * 0.076,
        pipe * 1.24,
        'metal',
      );
    const y = top - h * 0.16;
    site.add(
      'elbow',
      bronze,
      x + side * r * 0.987,
      y,
      z,
      r,
      r,
      r,
      'metal',
      0,
      side < 0 ? Math.PI : 0,
    );
    site.add('rod', gild, px, y, z, pipe * 1.11, r * 0.027, pipe * 1.11, 'metal');
  }
}

// The gear hall encloses some faces of the towers. The great barrel roof
// also rises in front of two floors of the central lantern.
function behindHall(x: number, z: number, a: number, floor: number) {
  if (z === -1107) return Math.sin(a) * (x - 165) < 0;
  return z === -1125 && floor > 0 && Math.cos(a) > 0;
}

function towerWindows(
  factory: Foundry,
  site: District,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  detail: boolean,
  hero: boolean,
  close: boolean,
  patina: number,
  trim: Trim,
) {
  const { add } = site;
  const floors = detail ? Math.min(3, Math.max(1, Math.floor(h / (r * 0.86)))) : 1;
  const pitch = Math.min(0.92 * r, (h - 0.21 * r) / floors);
  const top = y + h;
  let lowest = top;
  for (let floor = 0; floor < floors; floor++) {
    // Preserve the layout stream even on short outlying drums.
    if (top - h * 0.06 - r * (0.48 + floor * 0.92) < y) break;
    const level =
      top - Math.min(h * 0.06 + 0.48 * r, h - 0.36 * r - (floors - 1) * pitch) - floor * pitch;
    lowest = level - 0.39 * r;
    const count = detail ? 12 : 7;
    if (close) add('belt', ENAMEL, x, level, z, r, r, r, 'metal');
    else
      add(
        hero ? 'drum' : 'rod',
        iron,
        x,
        level - 0.339 * r,
        z,
        1.084 * r,
        0.102 * r,
        1.084 * r,
        'metal',
      );
    if (detail && !close)
      add('drum', bronze, x, level - 0.297 * r, z, 1.103 * r, 0.052 * r, 1.103 * r, 'metal');
    for (let j = 0; j < count; j++) {
      const a = ((j + 0.5) * tau) / count;
      const tint = factory.rand() > 0.7 ? 0xffc15d : 0xff8529;
      const dark = factory.rand() < 0.18;
      if (behindHall(x, z, a, floor)) continue;
      const bay = bayAt(site, x, level, z, r, a);
      const width = detail ? 0.25 : 0.33;
      const inset = 1.063;
      if (close) {
        bay('surround', floor === 1 ? 0x996145 : 0xae7447, 0, 0, inset, width, 0.509, 1);
        const far = bayAt(trim.far, x, level, z, r, a);
        far('key', 0xe8b573, 0, 0.309, 1.11, 0.092, 0.128, 0.129);
        far('stud', patina, 0, 0.313, 1.169, 0.024, 0.024, 0.022);
        far('stud', gild, 0, 0.313, 1.18, 0.012, 0.012, 0.012);
        if (dark) bay('plank', bronze, 0, 0.066, 1.083, 0.269, 0.02, 0.046);
        const gallery = floor === 1 && (j + Number(x > 165)) % 2 === 0;
        if (gallery) balcony(far);
        else far('sill', 0x89543c, 0, -0.287, 1.07, 0.399, 0.106, 0.242);
        if (trim.near) {
          const cast = bayAt(trim.near, x, level, z, r, a);
          cast('sash', ENAMEL, 0, 0, inset, CAST_SCALE, CAST_SCALE, CAST_SCALE);
          cast('wingedKey', ENAMEL, 0, 0.294, 1.119, CAST_SCALE, CAST_SCALE, CAST_SCALE);
          cast(
            gallery ? 'bowGallery' : 'shellSill',
            ENAMEL,
            0,
            -0.241,
            1.037,
            CAST_SCALE,
            CAST_SCALE,
            CAST_SCALE,
          );
        }
      } else {
        bay('rebate', detail ? bronze : 0x825347, 0, 0, inset, width, 0.509, 1);
        if (detail) {
          bay('ledge', 0x795141, 0, -0.26, 1.098, 0.37, 0.075, 0.153);
          if (hero) bay('wedge', gild, 0, 0.303, 1.09, 0.078, 0.108, 0.085, 0.065);
        }
      }
      add(
        'pane',
        dark ? 0x301e1c : tint,
        x + inset * r * Math.sin(a),
        level,
        z + inset * r * Math.cos(a),
        width * r,
        0.509 * r,
        1,
        'glass',
        0,
        a,
      );
    }
  }
  return lowest;
}

function stationClock(bay: Bay) {
  bay('disc', iron, 0, 0, 0.975, 0.61, 0.61, 0.41);
  bay('disc', bronze, 0, 0, 1.174, 0.562, 0.562, 0.122);
  bay('disc', 0xffdc94, 0, 0, 1.24, 0.491, 0.491, 0.036);
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12;
    const u = Math.sin(a),
      v = Math.cos(a);
    bay('box', iron, u * 0.422, v * 0.422, 1.264, 0.035, i % 3 ? 0.071 : 0.123, 0.031, -a);
    bay('box', gild, u * 0.56, v * 0.56, 1.228, 0.052, 0.052, 0.04, Math.PI / 4 - a);
  }
  for (const [a, length] of [
    [-1.09, 0.271],
    [0.83, 0.403],
  ] as const) {
    bay(
      'box',
      iron,
      (Math.sin(a) * length) / 2,
      (Math.cos(a) * length) / 2,
      1.29,
      0.049,
      length,
      0.035,
      -a,
    );
  }
  bay('stud', iron, 0, 0, 1.312, 0.084, 0.084, 0.053);
  bay('stud', gild, 0, 0, 1.34, 0.048, 0.048, 0.036);
}

// Exposed shafts beside the great gear carry the boiler risers. Keep the
// bottom of this gallery below the highest clear stretch of brickwork.
function gallery(site: District, x: number, y: number, z: number, r: number, lowest: number) {
  const { add } = site;
  const sill = y + (lowest - y) * 0.32;
  const lightHeight = Math.min(1.34 * r, (lowest - sill) * 0.51);
  const belt = sill + lightHeight;
  for (const height of [sill, belt]) {
    add('drum', iron, x, height, z, 1.1 * r, 0.144 * r, 1.1 * r, 'metal');
    add('drum', bronze, x, height + 0.052 * r, z, 1.122 * r, 0.046 * r, 1.122 * r, 'metal');
  }
  const count = 12;
  const shaft = lowest - belt;
  const clock = x > 80 && x < 110 && z > -1050 && shaft > 1.3 * r;
  const upperRows = Math.floor(shaft / (1.04 * r));
  for (let i = 1; i < upperRows; i++) {
    add('stringCourse', ENAMEL, x, belt + (shaft * i) / upperRows, z, r, r, r, 'metal');
  }
  for (let j = 0; j < count; j++) {
    const a = ((j + 0.5) * tau) / count;
    if (behindHall(x, z, a, 1)) continue;
    const centre = sill + lightHeight * 0.5;
    const bay = bayAt(site, x, centre, z, r, a);
    bay('rebate', 0x795141, 0, 0, 1.077, 0.226, (0.8 * lightHeight) / r, 1);
    add(
      'pane',
      (j + Math.floor(x)) % 3 === 0 ? 0xff873c : 0x663121,
      x + 1.077 * r * Math.sin(a),
      centre,
      z + 1.077 * r * Math.cos(a),
      0.226 * r,
      lightHeight * 0.8,
      1,
      'glass',
      0,
      a,
    );
    for (let i = 0; i < upperRows; i++) {
      if (clock && Math.cos(a) > 0.72) continue;
      const centre = belt + (shaft * (i + 0.5)) / upperRows;
      const window = bayAt(site, x, centre, z, r, a);
      if ((j + i) % 3 === 1) {
        window('ventRing', ENAMEL, 0, 0, 1.06, 0.179, 0.179, 1.8);
        for (let l = -1; l <= 1; l++)
          window('ledge', bronze, 0, l * 0.054, 1.056, 0.203, 0.034, 0.067);
      } else {
        const h = Math.min(0.94, (shaft * 0.61) / (r * upperRows));
        window('rebate', bronze, 0, 0, 1.054, 0.211, h, 1);
        window('ledge', 0x945839, 0, -0.54 * h, 1.094, 0.355, 0.075, 0.176);
        window('wedge', gild, 0, 0.584 * h, 1.117, 0.09, 0.108, 0.09);
        add(
          'pane',
          (j + Math.floor(x) + i) % 4 === 0 ? 0xfda742 : 0x863c24,
          x + 1.054 * r * Math.sin(a),
          centre,
          z + 1.054 * r * Math.cos(a),
          r * 0.211,
          r * h,
          1,
          'glass',
          0,
          a,
        );
      }
    }
    const base = (sill - y) / r;
    if (base > 1.17) {
      const light = bayAt(site, x, y, z, r, a);
      const h = Math.min(1.33, base * 0.57);
      light('rebate', 0x774131, 0, base * 0.56, 1.056, 0.2, h, 1);
      add(
        'pane',
        j % 3 === 0 ? 0xf17531 : 0x803722,
        x + 1.056 * r * Math.sin(a),
        y + base * r * 0.56,
        z + 1.056 * r * Math.cos(a),
        r * 0.2,
        h * r,
        1,
        'glass',
        0,
        a,
      );
      light('sill', 0x835347, 0, base * 0.56 - 0.541 * h, 1.084, 0.327, 0.097, 0.213);
    }
  }
  if (clock) stationClock(bayAt(site, x, (belt + lowest) / 2, z, r, -0.16));
}
// A row of boiler rooms and dispatch offices carries the small copper
// roofs. Their arch pitch is determined by the unoccupied shaft below the
// top windows. This also fits the short buildings on the outer islands.
function workshops(
  site: District,
  street: District,
  x: number,
  y: number,
  z: number,
  r: number,
  lowest: number,
  top: number,
  style: number,
  detail: boolean,
) {
  const count = detail ? 12 : 7;
  const span = (lowest - y) / r;
  const shift = Math.floor(Math.abs(Math.cos(x * 3 + z)) * count);
  const height = Math.max(0, span - 0.18);
  const floors = Math.max(1, Math.round(height / (style === 2 ? 1.38 : 1.04)));
  const pitch = height / floors;
  const width = detail ? 0.235 : 0.31;
  const { add } = site;
  const topLight = (top - lowest) / r;
  const arc = (j: number) => ((j + 0.5) * tau) / count;
  // The return of a sill hides the seam between the pane and masonry.
  for (let j = 0; j < count; j++) {
    const a = arc(j);
    const bay = bayAt(street, x, lowest, z, r, a);
    if (!detail) {
      bay('ledge', 0xb7774b, 0, 0.124, 1.062, 0.492, 0.074, 0.243);
      bay('wedge', gild, 0, Math.min(0.674, topLight - 0.24), 1.086, 0.105, 0.128, 0.146);
    }
    const post = bayAt(street, x, lowest, z, r, (j * tau) / count);
    post('pier', ENAMEL, 0, 0, 0.999, 0.91, topLight - 0.125, 1.14);
    post('corbel', bronze, 0, topLight - 0.394, 1.103, 0.149, 0.248, 0.285);
  }
  add('stringCourse', ENAMEL, x, y + 0.219 * r, z, r, 1.4 * r, r, 'metal');
  if (height < 0.58) return;
  for (let i = 0; i < floors; i++) {
    const base = 0.18 + i * pitch;
    const level = y + (base + 0.515 * pitch) * r;
    if (i > 0) add('stringCourse', ENAMEL, x, y + base * r, z, r, r, r, 'metal');
    for (let j = 0; j < count; j++) {
      const a = arc(j);
      const pier = bayAt(street, x, y + r * base, z, r, (j * tau) / count);
      pier('pier', ENAMEL, 0, 0, 1.003, detail ? 0.71 : 0.94, pitch, 1.16);
      const bay = bayAt(street, x, level, z, r, a);
      const index = (j + shift) % count;
      const door = !detail && i === 0 && (index === 0 || index === 3);
      const shop = !detail && !i && (style !== 2 || index === 0) && !door && index % 2 === 0;
      const vent = !door && !shop && (style === 2 ? index % 2 === 1 : (index + i * 2) % 7 === 0);
      if (vent) {
        const scale = Math.min(pitch * 0.278, detail ? 0.154 : 0.221);
        bay('ventRing', ENAMEL, 0, 0, 1.087, scale, scale, 1.55);
        for (let l = -1; l <= 1; l++)
          bay(
            'ledge',
            bronze,
            0,
            l * scale * 0.299,
            1.073,
            (l ? 1.19 : 1.32) * scale,
            0.033,
            0.059,
          );
        continue;
      }
      // Clockmakers use pairs of narrow lights. A boiler room has a
      // tall window split by a stout brass transom above the work floor.
      if (style === 1 && !detail && i > 0 && index % 2 === 0) {
        const h = Math.min(0.791, pitch * 0.59);
        for (const offset of [-0.134, 0.134]) {
          const yaw = a + offset;
          const frame = bayAt(site, x, level, z, r, yaw);
          frame('rebate', 0xad7147, 0, 0, 1.05, 0.185, h, 1);
          add(
            'pane',
            index % 3 === 0 ? 0x894327 : 0xf79c4a,
            x + 1.05 * r * Math.sin(yaw),
            level,
            z + 1.05 * r * Math.cos(yaw),
            0.185 * r,
            h * r,
            1,
            'glass',
            0,
            yaw,
          );
        }
        bay('ledge', bronze, 0, -0.539 * h, 1.054, 0.588, 0.064, 0.256);
        bay('wedge', gild, 0, 0.51 * h, 1.071, 0.108, 0.19, 0.134);
        continue;
      }
      const w = door ? 0.412 : shop ? 0.47 : !detail && style === 2 ? 0.395 : width;
      const h = door
        ? 0.88 * pitch
        : style === 2
          ? Math.min(1.45, 0.704 * pitch)
          : Math.min(1.06, 0.6 * pitch);
      const centre = level - (door ? 0.116 * r * pitch : 0);
      const frame = bayAt(site, x, centre, z, r, a);
      frame('rebate', door ? 0xbd864c : 0x985e41, 0, 0, 1.062, w, h, 1);
      const key = (i * 2 + index + shift) % 5;
      const tint = key === 0 ? 0xfda453 : key === 1 ? 0xff8138 : key === 2 ? 0x984125 : 0x4b2824;
      add(
        'pane',
        door ? 0xf78e41 : tint,
        x + 1.062 * r * Math.sin(a),
        centre,
        z + 1.062 * r * Math.cos(a),
        r * w,
        r * h,
        1,
        'glass',
        0,
        a,
      );
      if (door) {
        for (const sign of [-1, 1]) {
          bay(
            'serviceDoor',
            0x9b4432,
            0.105 * sign,
            -0.283 * pitch,
            1.089,
            0.208,
            0.571 * pitch,
            0.22,
          );
          bay('stud', gild, 0.028 * sign, -0.247 * pitch, 1.147, 0.017, 0.017, 0.061);
        }
        const base = bayAt(street, x, y, z, r, a);
        for (let tread = 0; tread < 3; tread++) {
          base(
            'flagstone',
            tread === 0 ? 0xac7854 : 0x896045,
            0,
            0.146 - tread * 0.055,
            1.161 + tread * 0.167,
            0.61 + 0.068 * tread,
            0.23,
            0.198,
          );
        }
        if (style === 2) {
          bay('sill', 0x654138, 0, 0.017 * pitch, 1.136, 0.576, 0.086, 0.343);
          for (const s of [-1, 1])
            bay('corbel', 0xb47c4d, 0.242 * s, -0.196 * pitch, 1.117, 0.066, 0.191 * pitch, 0.252);
        } else {
          bay('shopBlind', ENAMEL, 0, 0.099 * pitch, 1.038, 0.92, pitch * 0.92, 1);
          for (const s of [-1, 1])
            base('pier', ENAMEL, 0.282 * s, 0.079, 1.375, 0.313, 0.105 + 0.53 * pitch, 0.313);
        }
      } else {
        bay('ledge', key === 2 ? 0xa5744b : bronze, 0, -0.524 * h, 1.056, 1.48 * w, 0.076, 0.217);
        if (shop) {
          bay('shopBlind', style === 1 ? 0x83ffeb : ENAMEL, 0, 0.302 * pitch, 1.012, 1, 1, 0.86);
          bay('rod', iron, 0, -0.039, 1.082, 0.012, h * 0.91, 0.015);
          bay('sill', bronze, 0, -0.52 * h, 1.155, 0.6, 0.071, 0.31);
        }
        if (!detail && style === 2) {
          for (const y of [-0.176, 0.193])
            bay('ledge', bronze, 0, h * y, 1.085, w * 1.22, 0.041, 0.09);
        }
        if (!detail && style === 0 && i === 1 && h > 0.5 && (index % 2 === 0 || shift % 2 === 1))
          balcony(bay, h);
      }
      if (!shop)
        bay('wedge', gild, 0, 0.576 * h - (door ? 0.116 * pitch : 0), 1.108, 0.091, 0.11, 0.117);
    }
  }
  if (!detail && span > 1.5) {
    const a = (shift * tau) / count;
    const pipe = bayAt(street, x, y, z, r, a);
    pipe('rod', bronze, 0, 0.48 * span, 1.14, 0.055, 0.96 * span, 0.055);
    for (let i = 0; i <= floors; i++)
      pipe('rod', iron, 0, 0.182 + i * pitch * 0.956, 1.14, 0.082, 0.112, 0.082);
    street.add(
      'elbow',
      bronze,
      x + 1.01 * r * Math.sin(a),
      y + 0.96 * span * r,
      z + 1.01 * r * Math.cos(a),
      r,
      r,
      r,
      'metal',
      0,
      a - Math.PI / 2,
    );
  }
}

export function tower(
  factory: Foundry,
  site: District,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  style: number,
  detail: boolean,
  street?: District,
) {
  const { add } = site;
  const { rand, solid } = factory;
  const bricks = rand() > 0.42 ? 0x985444 : 0x714e49;
  const patina = rand() > 0.24 ? 0x36777a : 0x963c32;
  const top = y + h;
  const hero = detail && r >= 12;
  const ratio = h / r;
  const wall =
    ratio < 2.8 ? 'lowKeep' : ratio < 4.88 ? 'keep' : ratio < 7.7 ? 'highKeep' : 'millKeep';
  add(wall, bricks, x, y + h * 0.5, z, r, h, r, 'brick', 0, Math.sin(z));
  const close = hero && z > -960 && z < -860;
  const trim: Trim =
    close && factory.hasIronwork
      ? { near: factory.district('Tower castings'), far: factory.district('Distant trim', 610) }
      : { far: site };
  if (hero) {
    add('cornice', 0x895440, x, top, z, r, r, r, 'metal');
    towerBays(site, x, top, z, r, h, close, trim);
  } else {
    add('eaves', ENAMEL, x, top, z, r, r, r, 'metal');
  }
  if (z !== -1125) add('bell', 0x57443f, x, y + 0.17 * r, z, 1.23 * r, 0.35 * r, 1.23 * r, 'metal');
  solid(x, y + h * 0.5, z, r * 1.75, h, r * 1.75);
  // The collision box fits inside the round masonry. Keep the camera
  // outside the cast pilasters too, without closing the pilot's flight lane.
  const diameter = (hero ? 2.2 : 2) * r;
  factory.occluders.push({ x, y: y + h * 0.5, z, w: diameter, h, d: diameter });
  const lowest = towerWindows(factory, site, x, y, z, r, h, detail, hero, close, patina, trim);
  finishTrim(factory, trim, x, y + h * 0.5, z, r);
  const central = z > -1250 && z < -980 && Math.abs(x) < 344;
  if (hero && lowest - y > 2.13 * r) gallery(site, x, y, z, r, lowest);
  if (!hero) workshops(site, street ?? site, x, y, z, r, lowest, top, style, detail);

  // The chimneys and clock tower silhouetted against the open western sky
  // are seen side-on from the viaduct, even when the drum is a small one.
  const exposed = central && z > -1128 && h > 44 && r >= 9.5;
  crownRoof(factory, site, x, top, z, r, style, detail, hero || exposed, patina, street ?? site);
}
