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
  // District instances are placed in world coordinates.
  close.position.copy(levels.position).negate();
  far.position.copy(close.position);
  levels.addLevel(close, 0);
  levels.addLevel(far, Math.min(205, r * 13.5), 0.1);
  factory.details.add(levels);
}

function balcony(bay: Bay) {
  bay('sill', 0x624540, 0, -0.295, 1.161, 0.43, 0.084, 0.38);
  for (const sign of [-1, 1]) {
    bay('corbel', bronze, sign * 0.141, -0.445, 1.11, 0.063, 0.135, 0.285);
    bay('box', bronze, sign * 0.184, -0.108, 1.196, 0.026, 0.021, 0.293);
  }
  for (const y of [-0.225, -0.109])
    bay('box', y === -0.109 ? bronze : iron, 0, y, 1.332, 0.415, 0.021, 0.022);
  for (let i = -3; i <= 3; i++) {
    const u = i * 0.064;
    bay('rod', iron, u, -0.179, 1.331, 0.0085, 0.16, 0.0085);
    if (Math.abs(i) === 3) bay('ball', gild, u, -0.097, 1.331, 0.017, 0.022, 0.017);
    else bay('box', bronze, u, -0.168, 1.333, 0.032, 0.032, 0.018, Math.PI / 4);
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
      if (dark && !detail) continue;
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
function gallery(
  site: District,
  x: number,
  y: number,
  z: number,
  r: number,
  roof: number,
  lowest: number,
  hero: boolean,
) {
  const { add } = site;
  const sill = y + (lowest - y) * 0.32;
  const lightHeight = Math.min(1.34 * r, (lowest - sill) * 0.51);
  const belt = sill + lightHeight;
  for (const height of [sill, belt]) {
    add('drum', iron, x, height, z, 1.1 * r, 0.144 * r, 1.1 * r, 'metal');
    add('drum', bronze, x, height + 0.052 * r, z, 1.122 * r, 0.046 * r, 1.122 * r, 'metal');
  }
  const count = hero ? 12 : 8;
  for (let j = 0; j < count; j++) {
    const a = ((j + 0.5) * tau) / count;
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
    if (hero) continue;
    const pier = bayAt(site, x, y, z, r, (j * tau) / count);
    const span = (lowest - y) / r;
    pier('rod', 0x543b38, 0, span * 0.5, 0.994, 0.059, span, 0.083);
    pier('cap', bronze, 0, span - 0.085, 1.035, 0.091, 0.23, 0.096);
    pier('bell', bronze, 0, (sill - y) / r, 1.056, 0.089, 0.24, 0.071);
  }
  const centre = (belt + lowest) / 2;
  if (x > 80 && x < 110 && z > -1050 && lowest - belt > 1.3 * r) {
    stationClock(bayAt(site, x, centre, z, r, -0.16));
  } else if (!hero && lowest - belt > 1.1 * r) {
    // Narrow copper letter chutes on the taller factory fronts.
    for (const side of [-1, 1]) {
      const bay = bayAt(site, x, centre, z, r, (side * Math.PI) / 4);
      const span = (lowest - belt) / r;
      const joint = span / 2 - 0.22;
      bay('rod', bronze, 0, -0.11, 1.089, 0.079, span - 0.22, 0.079);
      site.add(
        'elbow',
        bronze,
        x + side * 0.66 * r,
        centre + joint * r,
        z + 0.66 * r,
        1.2 * r,
        1.2 * r,
        1.2 * r,
        'metal',
        0,
        (side * Math.PI) / 4 - Math.PI / 2,
      );
      bay('corbel', bronze, 0, -0.26, 1.032, 0.183, 0.25, 0.36);
      bay('stud', gild, 0, -0.062, 1.208, 0.044, 0.044, 0.066);
      for (const end of [-1, 1]) bay('rod', iron, 0, joint * end * 0.9, 1.089, 0.1, 0.122, 0.1);
    }
    if (lowest - belt > 2.65 * r) {
      add('drum', iron, x, centre, z, 1.105 * r, 0.21 * r, 1.105 * r, 'metal');
      add('drum', roof, x, centre + 0.091 * r, z, 1.16 * r, 0.078 * r, 1.16 * r, 'metal');
    }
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
) {
  const { add } = site;
  const { rand, solid } = factory;
  const bricks = rand() > 0.42 ? 0x985444 : 0x714e49;
  const patina = rand() > 0.24 ? 0x36777a : 0x963c32;
  const top = y + h;
  const hero = detail && r >= 12;
  add('keep', bricks, x, y + h * 0.5, z, r, h, r, 'brick', 0, Math.sin(z));
  const close = hero && z > -960 && z < -860;
  const trim: Trim =
    close && factory.hasIronwork
      ? { near: factory.district('Tower castings'), far: factory.district('Distant trim') }
      : { far: site };
  if (hero) {
    add('cornice', 0x895440, x, top, z, r, r, r, 'metal');
    towerBays(site, x, top, z, r, h, close, trim);
  } else {
    add('eaves', ENAMEL, x, top, z, r, r, r, 'metal');
  }
  add('bell', 0x58453f, x, y + 0.17 * r, z, 1.23 * r, 0.35 * r, 1.23 * r, 'brick');
  solid(x, y + h * 0.5, z, r * 1.75, h, r * 1.75);
  const lowest = towerWindows(factory, site, x, y, z, r, h, detail, hero, close, patina, trim);
  finishTrim(factory, trim, x, y + h * 0.5, z, r);
  const central = z > -1250 && z < -980 && Math.abs(x) < 344;
  if ((hero || central) && lowest - y > 2.13 * r) gallery(site, x, y, z, r, patina, lowest, hero);

  // The chimneys and clock tower silhouetted against the open western sky
  // are seen side-on from the viaduct, even when the drum is a small one.
  const exposed = central && z > -1128 && h > 44 && r >= 9.5;
  crownRoof(factory, site, x, top, z, r, style, detail, hero || exposed, patina);
}
