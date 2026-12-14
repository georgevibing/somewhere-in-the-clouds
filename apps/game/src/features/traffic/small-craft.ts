import {
  DoubleSide,
  Float32BufferAttribute,
  type Group,
  Mesh,
  MeshBasicNodeMaterial,
  RingGeometry,
  SphereGeometry,
  TorusGeometry,
} from 'three/webgpu';
import {
  Assembly,
  BLUE,
  BRASS,
  INK,
  IRON,
  LIGHT,
  LINEN,
  type Paintworks,
  RED,
  SIDES,
  skin,
  TAU,
  WOOD,
} from './assembly';

function rotor(paint: Paintworks, vertical: boolean) {
  const blades = new Assembly();
  const reach = vertical ? 2.24 : 4.49;
  for (const angle of [0, Math.PI]) {
    const blade = skin(12, 8, (i, _j, a) => {
      const u = i / 12;
      const span = (0.055 + 0.945 * u) * reach;
      const rim = Math.sqrt(1 - u ** 6);
      const width = (0.089 + 0.041 * Math.sin(u * Math.PI)) * reach * rim;
      const camber = (0.54 - u * 0.49) * Math.cos(a) * width;
      return [
        span,
        0.076 * Math.sin(a) * rim + camber,
        Math.cos(a) * width - 0.18 * u * u,
        0.74 + 0.42 * u,
      ];
    });
    if (vertical) blade.rotateZ(Math.PI / 2).rotateX(angle);
    else blade.rotateY(angle);
    blades.add(blade, WOOD, 0, 0, 0);
  }
  const rotor = blades.finish(paint);
  // Fade both the trailing edge and the tip. Use darker walnut inboard,
  // then the pale arc that the polished leading edge draws near the tip.
  const wake = new MeshBasicNodeMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  });
  const steps = 64,
    rings = 9;
  const arc = new RingGeometry(0.19, reach, steps, rings);
  const data = [];
  for (let i = 0; i <= rings; i++) {
    const u = i / rings;
    for (let j = 0; j <= steps; j++) {
      const phase = (j * TAU) / steps;
      const streak = Math.cos(phase - 0.35) ** 4;
      const pale = i === rings - 1;
      const opacity = Math.sin(Math.PI * u) ** 0.4 * (0.14 + 0.43 * streak);
      data.push(pale ? 0.65 : 0.14, pale ? 0.36 : 0.056, pale ? 0.14 : 0.025, opacity);
    }
  }
  arc.setAttribute('color', new Float32BufferAttribute(data, 4));
  if (vertical) arc.rotateY(Math.PI * 0.5).rotateX(-Math.PI * 0.5);
  else arc.rotateX(Math.PI * 0.5);
  rotor.add(new Mesh(arc, wake));
  rotor.name = vertical ? 'propeller' : 'rotor';
  return rotor;
}

function carriage(paint: Paintworks, kit: Assembly, vertical: boolean): Group {
  const frame = kit.finish(paint);
  const spinner = rotor(paint, vertical);
  spinner.position.set(vertical ? -4.47 : 0, vertical ? 0 : 2.44, 0);
  frame.add(spinner);
  return frame;
}

export function gyro(paint: Paintworks) {
  const kit = new Assembly();
  kit.turn(
    IRON,
    0,
    0,
    0,
    [
      [-2.15, 0],
      [-2.1, 1.05],
      [-1.95, 1.15],
      [-1.49, 1.31],
      [-0.8, 1.46],
      [0.42, 1.48],
      [1.11, 1.36],
      [1.86, 1.09],
      [2.28, 0.66],
      [2.37, 0],
    ],
    22,
    true,
  );
  kit.hoop(INK, -2.14, 0, 0, 1.05, 0.16);
  kit.hoop(BRASS, -2.25, 0, 0, 0.88, 0.12);
  kit.hoop(0x9b694c, -1.84, 0, 0, 1.19, 0.14);
  kit.add(new SphereGeometry(1, 16, 12).scale(0.66, 0.82, 0.82), LIGHT, -2.23, 0, 0, 0.52);
  for (const x of [-1.25, 1.16]) kit.hoop(BRASS, x, 0, 0, 1.378, 0.135);
  for (let i = 0; i < 8; i++) {
    const a = (TAU * i) / 8;
    const c = Math.cos(a),
      s = Math.sin(a);
    kit.beam(0x795238, [-2.22, 0.97 * s, 0.97 * c], [-1.26, 1.43 * s, 1.43 * c], 0.136, 0.112);
    kit.globe(BRASS, -2.23, 1.07 * s, 1.07 * c, 0.09, 0.11, 0.11, 6);
  }
  for (const side of SIDES) {
    kit.pipe(
      0x683f27,
      [
        [-2.93, 0, 0],
        [-2.84, side * 0.42, 0],
        [-2.63, side * 0.7, 0],
        [-2.3, side * 0.91, 0],
      ],
      0.081,
      6,
    );
    kit.pipe(
      0x683f27,
      [
        [-2.93, 0, 0],
        [-2.84, 0, side * 0.42],
        [-2.63, 0, side * 0.7],
        [-2.3, 0, side * 0.91],
      ],
      0.081,
      6,
    );
    kit.beam(IRON, [0.83, 0.78, side * 0.73], [1.35, 1.51, side * 1.08], 0.235);
    kit.beam(BRASS, [1.34, 1.5, side * 1.08], [1.47, 1.58, side * 1.11], 0.27);
    kit.beam(BRASS, [-1.42, -0.45, side * 1.23], [1.34, -0.45, side * 1.23], 0.11);
    for (const x of [-0.88, -0.25, 0.38, 0.99])
      kit.globe(BRASS, x, -0.74, side * 1.11, 0.107, 0.107, 0.107, 6);
  }
  kit.turn(
    INK,
    0,
    0,
    0,
    [
      [1.31, 1.01],
      [1.44, 1.08],
      [1.61, 0.97],
      [1.82, 0.53],
      [1.85, 0],
    ],
    18,
  );
  kit.beam(BRASS, [0, 1.57, 0], [0, 1.69, 0], 1.04, 0.97, 16);
  kit.beam(0xb35e3a, [0, 1.94, 0], [0, 2.14, 0], 0.49, 0.38, 12);
  kit.beam(INK, [0, 1, 0], [0, 2.44, 0], 0.49, 0.18);
  kit.globe(BRASS, 0, 2.46, 0, 0.46, 0.21, 0.46);
  kit.beam(INK, [1, 0, 0], [3.3, 0, 0], 0.55, 0.18);
  kit.globe(BRASS, 3.3, 0, 0, 0.38, 0.38, 0.38);
  kit.hoop(IRON, 2.49, 0, 0, 0.37, 0.095, 10);
  kit.hoop(BRASS, 3.18, 0, 0, 0.39, 0.08, 12);
  kit.globe(LIGHT, 3.51, 0, 0, 0.26, 0.19, 0.19, 8);
  for (const side of SIDES) {
    for (const x of [-0.469, 0.469]) {
      kit.box(0x201e24, x, 0.379, side * 1.382, 0.84, 0.86, 0.23, 0, 0, 0.1);
      kit.beam(0x71676a, [x - 0.22, 0.66, side * 1.51], [x + 0.25, 0.69, side * 1.51], 0.038);
    }
    kit.box(BRASS, 0, 0.37, side * 1.5, 0.114, 0.98, 0.09);
    kit.box(BRASS, 0, 0.91, side * 1.26, 1.95, 0.14, 0.42, 0, 0, 0.07);
    kit.beam(0x906138, [-1.17, -0.13, side * 1.51], [1.17, -0.13, side * 1.51], 0.084);
    kit.pipe(
      INK,
      [
        [-1.92, -1.54, side * 0.94],
        [-1.69, -1.86, side * 0.94],
        [-1.26, -1.9, side * 0.94],
        [1.35, -1.9, side * 0.94],
        [1.59, -1.74, side * 0.94],
      ],
      0.14,
      10,
    );
    kit.beam(BRASS, [-1.92, -1.54, side * 0.94], [-1.83, -1.68, side * 0.94], 0.171);
    kit.globe(INK, 1.45, 1.56, side * 1.11, 0.21, 0.19, 0.17, 8);
    for (const x of [-0.87, 0.87]) {
      kit.beam(BRASS, [x, -1, side * 0.44], [x, -1.9, side * 0.94], 0.104);
      kit.globe(0x8e5840, x, -1.89, side * 0.94, 0.2, 0.2, 0.21, 7);
    }
  }
  return carriage(paint, kit, false);
}

export function scout(paint: Paintworks) {
  const kit = new Assembly();
  kit.turn(
    BLUE,
    0,
    0,
    0,
    [
      [-3, 1.14],
      [-2.5, 1.13],
      [-1.19, 1.08],
      [-0.48, 1.05],
      [0.74, 0.93],
      [1.69, 0.81],
      [3.3, 0.62],
      [4.18, 0.54],
      [4.8, 0.41],
      [4.98, 0.28],
    ],
    18,
    true,
  );
  kit.beam(IRON, [-4.17, 0, 0], [-2.76, 0, 0], 0.81, 1.19, 14);
  for (const x of [-2.7, -1.15, 1.68, 3.46])
    kit.hoop(BRASS, x, 0, 0, 1.18 - (x + 2.7) * 0.096, 0.089);
  kit.globe(BRASS, -4.42, 0, 0, 0.54, 0.41, 0.41);
  kit.hoop(BRASS, -4.09, 0, 0, 0.83, 0.11);
  kit.hoop(RED, -3.3, 0, 0, 1.07, 0.22);
  kit.hoop(INK, -3.59, 0, 0, 1.029, 0.119);
  kit.hoop(BRASS, -3.05, 0, 0, 1.13, 0.081);
  for (let i = 0; i < 10; i++) {
    const a = (TAU * i) / 10;
    kit.globe(BRASS, -3.87, Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0.12, 0.13, 0.13, 6);
  }
  kit.globe(LIGHT, 4.91, 0, 0, 0.54, 0.37, 0.37);
  kit.turn(
    INK,
    4.87,
    0,
    0,
    [
      [-0.29, 0.51],
      [-0.19, 0.57],
      [0.13, 0.55],
      [0.27, 0.42],
    ],
    14,
    true,
  );
  kit.hoop(BRASS, 5.08, 0, 0, 0.46, 0.075, 12);
  kit.box(RED, 4.16, 0.89, 0, 1.42, 1.86, 0.32, -0.28, 0, 0.124);
  kit.beam(BRASS, [3.75, 1.96, 0], [5.19, 1.56, 0], 0.108);
  kit.beam(BRASS, [3.51, 1.09, 0], [4.93, 0.72, 0], 0.073);
  kit.globe(LINEN, 4, 0, 0, 0.98, 0.12, 2.35);
  kit.globe(WOOD, -0.48, 0.93, 0, 0.72, 0.24, 0.63);
  kit.globe(0x9f5942, -0.48, 1.43, 0, 0.36, 0.44, 0.37);
  kit.globe(INK, -0.45, 1.58, 0, 0.4, 0.39, 0.4);
  kit.globe(RED, -0.45, 1.24, 0, 0.44, 0.17, 0.45, 10);
  kit.pipe(
    RED,
    [
      [-0.34, 1.25, 0.25],
      [0.5, 1.28, 0.36],
      [1.05, 1.16, 0.28],
      [1.65, 1.25, 0.29],
    ],
    0.105,
    9,
  );
  for (const side of SIDES) {
    kit.globe(BRASS, -0.77, 1.56, side * 0.195, 0.11, 0.154, 0.17, 8);
    kit.globe(INK, -0.832, 1.56, side * 0.195, 0.083, 0.111, 0.106, 7);
    for (const y of [-0.68, 2.23]) {
      for (const tip of [false, true]) {
        const steps = tip ? 5 : 12;
        const wing = skin(steps, 12, (i, _j, a) => {
          const u = i / steps;
          const span = tip ? 5.3 + 1.26 * u : 5.3 * u;
          const taper = 1 - span * 0.029;
          const round = tip ? Math.sqrt(1 - u ** 3) : 1;
          const profile = 0.15 * (1 + 0.14 * Math.sin(span * 6)) * round;
          const camber = 0.12 * Math.sin(a) ** 2 * round;
          return [
            span,
            Math.sin(a) * profile + camber + 0.009 * span ** 2,
            1.57 * taper * round * Math.cos(a) - 0.07 * span * side,
            0.85 + 0.12 * Math.sin(a) + 0.1 * Math.cos(span * 6),
          ];
        });
        wing.rotateY((-side * Math.PI) / 2);
        kit.add(wing, tip ? RED : 0xc29259, -1, y, 0);
      }
      for (const span of [1.32, 2.98, 4.71, 5.3]) {
        const z = span * side,
          h = y + 0.009 * span ** 2;
        kit.pipe(
          span === 5.3 ? BRASS : WOOD,
          [
            [-2.56 + span * 0.11, h, z],
            [-1.5, h + 0.25, z],
            [-0.49, h + 0.23, z],
            [0.57 + span * 0.019, h, z],
          ],
          0.059,
          5,
        );
      }
      kit.pipe(
        BRASS,
        [
          [-2.54, y, 0],
          [-2.24, y + 0.09, side * 2.7],
          [-1.97, y + 0.26, side * 5.31],
          [-1.32, y + 0.39, side * 6.38],
          [-0.48, y + 0.41, side * 6.56],
        ],
        0.084,
        10,
      );
    }
    for (const span of [1.32, 4.71]) {
      kit.beam(
        IRON,
        [-2.36 + span * 0.11, 2.29 + 0.009 * span ** 2, span * side],
        [-1, -0.59 + 0.009 * span ** 2, span * side],
        0.085,
      );
      kit.beam(
        IRON,
        [0.11, 2.29 + 0.009 * span ** 2, span * side],
        [-1, -0.59 + 0.009 * span ** 2, span * side],
        0.085,
      );
    }
    kit.beam(INK, [-1.68, -0.65, 0], [-1.68, -1.85, side * 1.27], 0.108);
    kit.add(new TorusGeometry(0.345, 0.152, 7, 14), INK, -1.68, -1.85, side * 1.27);
    kit.beam(IRON, [-1.68, -1.85, side * 1.1], [-1.68, -1.85, side * 1.46], 0.271, 0.251, 10);
    kit.globe(BRASS, -1.68, -1.85, side * 1.4, 0.24, 0.24, 0.14);
    kit.add(new TorusGeometry(0.361, 0.085, 5, 12), BRASS, 0.39, 0, side * 0.935);
    kit.globe(LIGHT, 0.39, 0, side * 0.91, 0.36, 0.36, 0.21);
    kit.beam(INK, [0.39, -0.37, side * 1.11], [0.39, 0.37, side * 1.11], 0.045);
    kit.beam(INK, [0.04, 0, side * 1.11], [0.75, 0, side * 1.11], 0.045);
    kit.beam(BRASS, [-1, 2.51, side * 4.68], [-1, -0.52, side * 1.32], 0.042);
    kit.beam(BRASS, [-1, 2.29, side * 1.32], [-1, -0.36, side * 4.68], 0.042);
    kit.beam(IRON, [-2.1, 0.74, side * 0.51], [-2.1, 1.21, side * 0.7], 0.13);
    kit.beam(BRASS, [-2.1, 1.21, side * 0.7], [-2.1, 1.31, side * 0.7], 0.175);
  }
  return carriage(paint, kit, true);
}
