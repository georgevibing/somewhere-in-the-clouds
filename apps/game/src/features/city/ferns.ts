import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Mesh,
  MeshStandardNodeMaterial,
  Vector3,
} from 'three/webgpu';

type RimSite = { x: number; y: number; z: number; angle: number; length: number };

// Each sprig is built with +Z pointing out of the bank and +X along the rim.
// Closed sections let the player see the underside of a leaf from below the falls.
export function rimGarden(sites: RimSite[], seed: number) {
  const positions: number[] = [];
  const colors: number[] = [];
  const triangles: number[] = [];
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const pigment = (a: number, b: number) => new Color(a).lerp(new Color(b), rand());
  const outward = new Vector3(0, 0, 1);
  const root = new Vector3(0, -0.32, -0.44);

  function vertex(p: Vector3, color: Color, light: number) {
    colors.push(color.r * light, color.g * light, color.b * light);
    return positions.push(p.x, p.y, p.z) / 3 - 1;
  }

  function join(start: number, sides: number) {
    for (let i = 0; i < sides; i++) {
      const a = start + i;
      const b = start + ((i + 1) % sides);
      triangles.push(a, b, b + sides, a, b + sides, a + sides);
    }
  }

  // Pinch the sides of each section thinner than the rolled midrib. Curl the
  // ridge in profile and lighten one edge to pick out the fold at a distance.
  function leaf(
    base: Vector3,
    reach: Vector3,
    face: Vector3,
    width: number,
    curl: number,
    tint: Color,
    broad = false,
  ) {
    const side = new Vector3().crossVectors(reach, face).normalize();
    const normal = new Vector3().crossVectors(side, reach).normalize();
    const foot = vertex(base, tint, 0.39);
    const skew = 0.9 + rand() * 0.2;
    function section(t: number, spread: number) {
      const p = base
        .clone()
        .addScaledVector(reach, t)
        .addScaledVector(normal, curl * 4 * t * (1 - t));
      const w = width * spread;
      const lift = 0.69 + 0.42 * t;
      const ridge = vertex(p.clone().addScaledVector(normal, 0.46 * w), tint, 1.24 * lift);
      vertex(p.clone().addScaledVector(side, w), tint, lift);
      vertex(p.clone().addScaledVector(normal, -0.28 * w), tint, 0.52 * lift);
      vertex(p.clone().addScaledVector(side, -skew * w), tint, 0.81 * lift);
      if (ridge > foot + 1) join(ridge - 4, 4);
    }
    if (broad) {
      section(0.25, 0.78);
      section(0.56, 1);
      section(0.83, 0.58);
    } else {
      section(0.36, 0.98);
      section(0.76, 0.82);
    }
    const tip = vertex(base.clone().add(reach), tint, 1.25);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      triangles.push(foot, foot + 1 + j, foot + 1 + i, tip, tip - 4 + i, tip - 4 + j);
    }
  }

  // Return the stem joints so each pair of leaflets grows directly from the bend.
  function stem(steps: number, radius: number, at: (t: number) => Vector3) {
    const tint = pigment(0x53652f, 0x899447);
    const joints: Vector3[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const p = at(t);
      const tangent = at(t + 0.01)
        .sub(at(t - 0.01))
        .normalize();
      const edge = new Vector3(0, -tangent.z, tangent.y).normalize();
      const across = new Vector3().crossVectors(tangent, edge);
      const r = radius * (1 - t * 0.64);
      const start = vertex(p.clone().addScaledVector(edge, r), tint, 0.72);
      for (const sign of [1, -1]) {
        vertex(
          p
            .clone()
            .addScaledVector(edge, -0.5 * r)
            .addScaledVector(across, sign * 0.87 * r),
          tint,
          0.9 + t * 0.2,
        );
      }
      if (i === 0) triangles.push(start, start + 2, start + 1);
      else {
        join(start - 3, 3);
        joints.push(p);
      }
      if (i === steps) triangles.push(start, start + 1, start + 2);
    }
    return joints;
  }

  function ivy(length: number) {
    const phase = rand() * Math.PI * 2;
    const drop = length * (0.65 + 0.35 * rand());
    const steps = Math.min(10, Math.ceil(3 + 0.6 * drop));
    const joints = stem(steps, 0.16, (t) =>
      root
        .clone()
        .add(
          new Vector3(
            t * 0.92 * Math.sin(t * 7 + phase),
            -t * (drop - 1.95) + 0.55 * Math.sin(4 * t),
            3.04 * (1 - (1 - t) ** 7) + t * 0.31 * Math.sin(10 * t),
          ),
        ),
    );
    joints.forEach((p, i) => {
      const t = (i + 1) / steps;
      const size = (1.7 + rand() * 0.63) * (1 - 0.55 * t);
      const sweep = (i % 2 ? -1 : 1) * (0.98 - 0.67 * t);
      const reach = new Vector3(sweep, -0.49 - 0.59 * t, 0.18 + 0.23 * rand()).multiplyScalar(size);
      leaf(p, reach, outward, 0.37 * size, 0.19 * size, pigment(0x43785a, 0x94ae55), i < 4);
    });
  }

  function fern() {
    const lean = (rand() - 0.5) * 3.2;
    const height = 2.2 + rand();
    const joints = stem(6, 0.108, (t) =>
      root.clone().add(new Vector3(lean * t, height * t * (1.63 - 0.75 * t), t * (0.82 + 0.7 * t))),
    );
    joints.forEach((p, i) => {
      const t = i / joints.length;
      const size = (1.15 - t * 0.87) * (0.88 + 0.23 * rand());
      const tint = pigment(0x78a94e, 0xc3ca54);
      if (i === joints.length - 1) {
        leaf(p, new Vector3(lean * 0.22, 0.19, 0.69), outward, 0.22, 0.15, tint);
        return;
      }
      for (const sign of [-1, 1]) {
        const reach = new Vector3(
          sign + 0.18 * lean,
          0.49 - sign * lean * 0.28,
          0.46 + rand() * 0.31,
        );
        leaf(p, reach.multiplyScalar(size), outward, 0.31 * size, 0.17 * size, tint);
      }
    });
  }

  function primrose(lean: number) {
    const height = 1.42 + 1.2 * rand();
    const at = (t: number) => root.clone().add(new Vector3(lean * t * t, height * t, 1.26 * t));
    stem(3, 0.09, at);
    const cup = at(1);
    const twist = rand() * Math.PI;
    const size = 0.38 + 0.21 * rand();
    const tint = pigment(0xff9f24, 0xffdf6c);
    for (let i = 0; i < 5; i++) {
      const a = twist + i * Math.PI * 0.4;
      const reach = new Vector3(
        Math.cos(a),
        Math.sin(a),
        0.28 - 0.38 * Math.sin(a) - 0.32 * lean * Math.cos(a),
      );
      leaf(cup, reach.multiplyScalar(size), outward, 0.45 * size, -0.15 * size, tint);
    }
    leaf(cup, new Vector3(0, 0.12, 0.27), new Vector3(0, 1, 0), 0.17, 0, new Color(0xe86a13));
  }

  // At most 304 triangles per site. Distribute the budget around the whole rim.
  const count = Math.min(110, sites.length);
  for (let i = 0; i < count; i++) {
    const site = sites[Math.floor((i * sites.length) / count)];
    if (!site) continue;
    const first = positions.length;
    const variety = rand();
    if (variety < 0.38) ivy(site.length);
    else if (variety < 0.62) fern();
    else if (variety < 0.77) {
      primrose(-0.4 - rand() * 0.55);
      primrose(0.4 + rand() * 0.76);
    }
    const blades = variety < 0.77 ? 3 : 5 + Math.floor(4 * rand());
    const scale = 0.62 + rand() * 0.8;
    for (let j = 0; j < blades; j++) {
      const spread = (2 * (j + rand())) / blades - 1;
      const reach = new Vector3(1.95 * spread, 0.88 + 1.34 * (1 - Math.abs(spread)), 0.98 + rand());
      const face = new Vector3(spread * 0.29, -0.46, 1);
      leaf(
        root,
        reach.multiplyScalar(scale),
        face,
        scale * (0.21 + rand() * 0.25),
        -0.53 * scale,
        pigment(0x50854e, 0xbbc359),
        variety >= 0.38,
      );
    }
    const s = Math.sin(site.angle),
      c = Math.cos(site.angle);
    for (let k = first; k < positions.length; k += 3) {
      const x = positions[k] ?? 0,
        z = positions[k + 2] ?? 0;
      positions[k] = site.x + x * c + z * s;
      positions[k + 1] = site.y + (positions[k + 1] ?? 0);
      positions[k + 2] = site.z - x * s + z * c;
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  const garden = new Mesh(
    geometry,
    new MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.93 }),
  );
  garden.name = 'Ferns, ivy and primroses';
  return garden;
}
