import { CircleGeometry, Vector2 } from 'three/webgpu';
import { badge, lantern, standard } from './dock-fittings';
import { bronze, type District, gild, iron, roof, wood } from './foundry';
import { freightDoor, loadingBay } from './quay-loading';
import { casting, turned } from './station-moulds';

const COPPER = 0xb36a40,
  BRASS = 0xf6b563,
  TEAL = 0x347071,
  RECESS = 0x251d26;

type Section = [radius: number, depth: number, pigment: number];

// Draw a moulding from the outside of the barrel to the reveal. Depth is
// measured from the front wall, with the station extending back ten metres.
function arch(mesh: ReturnType<typeof casting>, profile: Section[], steps = 42) {
  mesh.grid(steps, profile.length - 1, (u, _v, j) => {
    const [r, z, pigment] = profile[j] as Section;
    const a = u * Math.PI;
    return [r * Math.cos(a), r * Math.sin(a), z, pigment];
  });
}

function vault() {
  const sheets = casting(),
    straps = casting();
  // Fold a seam into each sheet of copper. The turned-up lips nest beneath
  // the iron hoops, leaving a continuous silhouette in raking light.
  sheets.grid(36, 6, (u, v) => {
    const a = Math.PI * u;
    const r = 5.68 + 0.044 * Math.sin(v * Math.PI * 3);
    return [r * Math.cos(a), r * Math.sin(a), 10.1 * v - 10.05, 0xffffff];
  });
  for (let i = 1; i < 18; i++) {
    straps.grid(4, 1, (u, v) => {
      const a = (Math.PI * i) / 18 + 0.012 * (u - 0.5);
      const r = 5.58 + 0.2 * Math.sin(u * Math.PI);
      return [r * Math.cos(a), r * Math.sin(a), 10 * v - 10, u === 0.5 ? 0x699895 : 0x1b3d42];
    });
  }
  for (const z of [-9.82, -6.55, -3.27]) {
    arch(
      straps,
      [
        [5.45, z - 0.21, RECESS],
        [5.84, z - 0.21, iron],
        [5.9, z - 0.17, COPPER],
        [5.87, z - 0.11, RECESS],
        [5.87, z + 0.11, 0x514342],
        [5.9, z + 0.17, COPPER],
        [5.84, z + 0.21, iron],
        [5.5, z + 0.21, RECESS],
      ],
      36,
    );
  }
  // Return the last hoop over a louvred smoke vent. The dark recess and
  // rolled undersides keep the brickwork out of view when flying underneath.
  arch(
    straps,
    [
      [0, -10.02, RECESS],
      [3.6, -10.02, RECESS],
      [3.65, -10.13, RECESS],
      [3.83, -10.26, COPPER],
      [3.97, -10.25, BRASS],
      [4.04, -10.16, COPPER],
      [4.06, -9.93, RECESS],
    ],
    32,
  );
  const slat: [height: number, depth: number, tint: number][] = [
    [-0.025, 0.01, RECESS],
    [-0.013, 0.175, 0x142427],
    [0.016, 0.215, TEAL],
    [0.049, 0.212, 0x4c8381],
    [0.34, 0.061, 0x173438],
    [0.354, 0.009, RECESS],
  ];
  for (let i = 0; i < 10; i++) {
    straps.grid(1, slat.length - 1, (u, _v, j) => {
      const [height, depth, tint] = slat[j] as [number, number, number];
      const y = 0.36 * i + height;
      const extent = Math.sqrt(3.75 ** 2 - y ** 2);
      return [(1 - 2 * u) * extent, y, -10 - depth, tint];
    });
  }
  const gable = new CircleGeometry(5.6, 42, 0, Math.PI);
  const uv = gable.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setY(i, (uv.getY(i) - 0.5) * 2.8);
  return { quayRoof: sheets.finish(), quayStraps: straps.finish(), quayGable: gable };
}

function fanlight() {
  const mesh = casting();
  arch(mesh, [
    [5.57, -0.16, RECESS],
    [5.87, -0.13, COPPER],
    [5.95, -0.03, BRASS],
    [5.95, 0.38, COPPER],
    [5.9, 0.49, BRASS],
    [5.8, 0.51, COPPER],
    [5.71, 0.46, 0x773f28],
    [5.52, 0.46, COPPER],
    [5.47, 0.5, BRASS],
    [5.38, 0.5, BRASS],
    [5.29, 0.27, RECESS],
    [5.23, 0.22, TEAL],
    [4.57, 0.22, 0x214046],
    [4.46, 0.25, RECESS],
    [4.38, 0.46, COPPER],
    [4.32, 0.49, BRASS],
    [4.26, 0.46, COPPER],
    [4.19, 0.35, RECESS],
    [4.02, 0.54, iron],
    [3.95, 0.68, BRASS],
    [3.81, 0.73, COPPER],
    [3.67, 0.65, 0x805034],
    [3.6, 0.54, RECESS],
    [3.6, 0.32, iron],
  ]);
  arch(
    mesh,
    [
      [1.73, 0.39, RECESS],
      [1.73, 0.63, COPPER],
      [1.67, 0.69, BRASS],
      [1.58, 0.65, COPPER],
      [1.55, 0.39, RECESS],
    ],
    28,
  );
  arch(
    mesh,
    [
      [0.94, 0.4, RECESS],
      [0.94, 0.69, iron],
      [0.81, 0.79, COPPER],
      [0.74, 0.8, BRASS],
      [0.69, 0.76, RECESS],
      [0.62, 0.71, 0x20515a],
      [0.16, 0.76, TEAL],
      [0.05, 0.78, COPPER],
    ],
    20,
  );
  // A scalloped band of lead above twelve tapered radial muntins. The
  // narrower ends disappear into the hub instead of overlapping each other.
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI * i) / 12;
    if (i !== 0) {
      mesh.grid(1, 6, (u, v) => {
        const radius = 0.8 + 2.88 * u,
          t = v * Math.PI,
          w = -(0.06 + u * 0.042) * Math.cos(t);
        return [
          radius * Math.cos(a) - w * Math.sin(a),
          radius * Math.sin(a) + w * Math.cos(a),
          0.395 + 0.211 * Math.sin(t),
          v === 0.5 ? COPPER : iron,
        ];
      });
    }
    const cusp = Array.from({ length: 11 }, (_, j) => {
      const t = (Math.PI * j) / 10;
      const theta = a + (Math.PI * (1 - Math.cos(t))) / 24;
      const r = 2.74 + 0.52 * Math.sin(t);
      return new Vector2(r * Math.cos(theta), r * Math.sin(theta));
    });
    mesh.bead(cusp, 0.397, 0.039, iron);
  }
  // Opposing curls follow the arch instead of sitting flat on either side.
  for (let i = 0; i < 6; i++) {
    for (const sign of [-1, 1]) {
      const point = (span: number, r: number) => {
        const theta = (Math.PI * (i + 0.5)) / 6 + (sign * span) / 4.9;
        return new Vector2(r * Math.cos(theta), r * Math.sin(theta));
      };
      const path = Array.from({ length: 21 }, (_, j) => {
        const t = j / 20,
          curl = 2.2 * Math.PI * t;
        const radius = 0.329 - 0.27 * t;
        return point(0.705 + radius * Math.sin(curl), 4.86 + radius * Math.cos(curl));
      });
      path.unshift(point(0, 4.46), point(0.14, 4.88), point(0.34, 5.08), point(0.52, 5.164));
      mesh.bead(path, 0.211, 0.068, BRASS, true);
    }
  }
  // The transom over the doors shares a single arcade of bronze glazing bars.
  for (let i = -5; i <= 5; i++) {
    mesh.grid(10, 4, (u, v) => {
      const t = Math.PI * u;
      const r = 0.301 + Math.cos(Math.PI * v) * 0.067;
      const z = 0.913 + Math.sin(Math.PI * v) * 0.222;
      return [
        i * 0.72 + r * Math.cos(t),
        -0.245 + 1.29 * r * Math.sin(t),
        z,
        v === 0.5 ? BRASS : COPPER,
      ];
    });
  }
  for (let i = -6; i <= 5; i++) {
    mesh.grid(6, 1, (u, v) => {
      const t = Math.PI * u;
      return [
        (i + 0.5) * 0.72 - 0.111 * Math.cos(t),
        -1.02 + 0.91 * v,
        0.914 + Math.sin(t) * 0.224,
        u === 0.5 ? COPPER : iron,
      ];
    });
  }
  return mesh.finish();
}

// A rolled ledge with mitred returns. Its back is let into the masonry or door.
function ledge() {
  const mesh = casting();
  const courses: [rise: number, projection: number, light: number][] = [
    [-0.5, -0.5, 0.2],
    [-0.48, 0.24, 0.35],
    [-0.23, 0.37, 0.58],
    [0.07, 0.39, 0.38],
    [0.14, 0.5, 1.98],
    [0.39, 0.5, 1.6],
    [0.5, 0.45, 0.88],
    [0.5, -0.5, 0.4],
  ];
  mesh.grid(5, courses.length - 1, (u, _v, j) => {
    const [rise, depth, light] = courses[j] as [number, number, number];
    const side = Math.sign(u - 0.5),
      edge = Math.abs(u - 0.5);
    const x = edge < 0.2 ? 0.465 : 0.5;
    const z = edge === 0.5 ? -0.52 : edge > 0.2 ? depth - 0.08 : depth;
    return [side * x, rise, z, 0xffffff, light];
  });
  return mesh.finish();
}

export function quayMoulds() {
  return {
    ...vault(),
    quayFreight: freightDoor(),
    quayLedge: ledge(),
    quayArch: fanlight(),
    quayGlass: new CircleGeometry(3.717, 42, 0, Math.PI),
    quayColumn: turned(
      [
        [0, 0.47, RECESS],
        [0.08, 0.48, COPPER],
        [0.15, 0.44, BRASS],
        [0.22, 0.42, iron],
        [0.6, 0.41, TEAL, 0.048],
        [0.66, 0.42, COPPER],
        [0.71, 0.4, BRASS],
        [0.75, 0.34, RECESS],
        [0.9, 0.3, COPPER],
        [1, 0.32, BRASS],
        [1.09, 0.28, COPPER],
        [1.23, 0.27, 0x805234, 0.04],
        [3.56, 0.24, COPPER, 0.036],
        [3.64, 0.26, RECESS],
        [3.69, 0.31, BRASS],
        [3.76, 0.29, COPPER],
        [3.82, 0.26, RECESS],
        [4.03, 0.41, TEAL, 0.07],
        [4.14, 0.49, COPPER],
        [4.19, 0.5, BRASS],
        [4.23, 0.44, RECESS],
        [4.27, 0, RECESS],
      ],
      18,
      6,
    ),
  };
}

export function quayStation(site: District) {
  const { add } = site;
  const x = 10,
    y = 4,
    z = -10;
  add('plank', 0x88523d, x, y * 0.5, z - 5, 11, y, 10, 'brick');
  add('quayGable', 0x88523d, x, y, z - 10, 1, 1, 1, 'brick', 0, Math.PI);
  add('quayRoof', roof, x, y, z, 1, 1, 1, 'tile');
  add('quayStraps', 0xffffff, x, y, z, 1, 1, 1, 'metal');
  add('quayArch', 0xffffff, x, y, z, 1, 1, 1, 'metal');
  add('quayGlass', 0xef8d23, x, y, z + 0.399, 1, 1, 1, 'glass');
  for (let i = 0; i < 18; i++) {
    const a = (Math.PI * (i + 0.5)) / 18;
    add(
      'stud',
      gild,
      x + Math.cos(a) * 5.63,
      y + Math.sin(a) * 5.63,
      z + 0.51,
      0.102,
      0.102,
      0.145,
      'metal',
    );
  }
  add('key', bronze, x, y + 4.95, z + 0.43, 0.79, 1.76, 0.82, 'metal');
  add('stud', gild, x, y + 5.28, z + 0.83, 0.157, 0.157, 0.143, 'metal');
  add('plank', iron, x, y * 0.5, z + 0.665, 8.52, 4.48, 0.54, 'metal');
  for (let i = -5; i <= 5; i++) {
    add('pane', 0xff932d, x + i * 0.72, 3.55, z + 1.022, 0.595, 1.116, 1, 'glass');
    add('stud', gild, x + i * 0.72, 0.23, z + 1.28, 0.065, 0.065, 0.077, 'metal');
  }
  for (const level of [0.22, 2.93, 4.19]) {
    add('quayLedge', 0x684433, x, level, z + 0.82, 8.84, 0.26, 0.94, 'metal');
  }
  for (const side of [-1, 1]) {
    for (const offset of [0.5, 1.75, 3.25]) {
      add(
        'plank',
        wood,
        x + side * offset,
        1.5,
        z + 0.971,
        offset === 0.5 ? 0.99 : 1.494,
        2.95,
        0.12,
        'timber',
      );
      if (offset > 1)
        add('doorPanel', 0xffffff, x + side * offset, 1.52, z + 1.038, 0.672, 1.11, 0.66, 'metal');
    }
    const px = x + side * 5;
    add('corbel', iron, px, 0, z + 0.34, 1.78, 4.59, 1.38, 'metal');
    add('quayColumn', 0xffffff, px, 0, z + 0.987, 1, 1, 0.95, 'metal');
    add('sill', bronze, px, 4.24, z + 0.51, 1.66, 0.23, 1.53, 'metal');
    standard(site, px, 4.79, z + 1.5, 0.987);
    lantern(site, px - side * 1.54, 0, z + 1.83, 1.33);
    const angle = (side * Math.PI) / 2;
    add('quayLedge', iron, x + 5.45 * side, 4.05, z - 5, 10.56, 0.54, 0.78, 'metal', 0, angle);
    add('quayLedge', bronze, x + 5.47 * side, 0.27, z - 5, 10, 0.52, 0.48, 'metal', 0, angle);
    for (let i = 0; i < 3; i++) {
      const pz = z - 1.62 - i * 3.27;
      windowBay(x + 5.57 * side, pz, angle);
    }
  }
  function windowBay(px: number, pz: number, angle: number) {
    add('pane', 0xfc8e2a, px, 2.16, pz, 1.3, 2, 1, 'glass', 0, angle);
    add('surround', bronze, px, 2.16, pz, 1.3, 2, 2.6, 'metal', 0, angle);
    add('quayLedge', bronze, px, 1.1, pz, 2.06, 0.26, 0.54, 'metal', 0, angle);
  }
  for (const dx of [-3.35, 3.35]) windowBay(x + dx, z - 10.07, Math.PI);
  add('quayLedge', iron, x, 4.04, z - 10.04, 11.35, 0.45, 0.72, 'metal', 0, Math.PI);
  add('rod', iron, x, 1.5, z + 1.08, 0.1, 2.82, 0.08, 'metal');
  add('disc', 0x25424b, x, 1.54, z + 1.14, 0.95, 0.95, 0.109, 'metal');
  badge(site, x, 1.54, z + 1.28, 0.885);
  for (let i = 0; i < 3; i++) {
    const px = x - 2.91 + i * 1.58,
      pz = z - 4.9 - i * 1.9;
    const h = 10 + i * 1.53;
    add('stack', iron, px, 0, pz, 0.877, h, 0.877, 'metal');
    if (i === 2) add('collar', bronze, px, h - 2.2, pz, 0.72, 0.274, 0.72, 'metal');
    add('rod', bronze, px, h - 0.37, pz, 0.724, 0.098, 0.724, 'metal');
    add('collar', bronze, px, h - 0.13, pz, 0.72, 0.234, 0.72, 'metal');
  }
  loadingBay(site, x, z - 10);
}
