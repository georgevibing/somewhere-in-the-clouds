import {
  BufferGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardNodeMaterial,
  Object3D,
} from 'three/webgpu';
import type { Site } from './summit';

const INK = 0x20203a,
  GOLD = 0xffbb33,
  SKY = 0x4fe6fc,
  BLUE = 0x1272d8;

// Draw the paired lobes in centimetres around the thorax. Radial colour
// bands keep the eyespots legible as the folded wings turn edge-on.
function specimen(side: number) {
  const positions: number[] = [],
    colors: number[] = [],
    faces: number[] = [];
  const tint = new Color();
  function point(x: number, y: number, z: number, pigment: number) {
    tint.setHex(pigment);
    colors.push(tint.r, tint.g, tint.b);
    return positions.push(0.01 * x * (side || 1), 0.01 * y, 0.01 * z) / 3 - 1;
  }
  function lobe(cx: number, cz: number, edge: [number, number][], fore: boolean) {
    const center = point(cx, fore ? 1.1 : 0.1, cz, fore ? SKY : INK);
    for (const [i, [x, z]] of edge.entries()) {
      const a = center + 1 + i * 3,
        b = center + 1 + ((i + 1) % edge.length) * 3;
      const flare = fore && i >= 2 && i <= 5;
      const lift = fore ? 0.4 : -0.5;
      point(cx + (x - cx) * 0.32, lift + 0.58, cz + (z - cz) * 0.32, fore ? SKY : GOLD);
      point(
        cx + (x - cx) * 0.79,
        lift + 0.23,
        cz + (z - cz) * 0.79,
        flare ? GOLD : i % 2 ? BLUE : SKY,
      );
      point(x, lift, z, INK);
      faces.push(
        center,
        a,
        b,
        a,
        a + 1,
        b,
        b,
        a + 1,
        b + 1,
        a + 1,
        a + 2,
        b + 1,
        b + 1,
        a + 2,
        b + 2,
      );
    }
  }
  if (side) {
    lobe(
      8.7,
      -3.6,
      [
        [0, -2],
        [6, -7.2],
        [15, -10.4],
        [18, -9.6],
        [18.6, -7],
        [17.8, -4],
        [15.4, -1],
        [12, 0.2],
        [5.3, 1.3],
        [0, 1.7],
      ],
      true,
    );
    lobe(
      8.6,
      4.7,
      [
        [0, -1],
        [11, -1],
        [14, 0.7],
        [13.2, 4.3],
        [11.3, 6.6],
        [9.1, 7.3],
        [8.2, 11],
        [6.8, 8.6],
        [3.3, 7.8],
        [0, 2.4],
      ],
      false,
    );
  } else {
    const head = point(0, 0, -4, INK);
    const tail = point(0, -0.5, 6.5, INK);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const j = point(Math.sin(a), Math.cos(a), -1.6, i % 2 ? 0x49362a : GOLD);
      const k = head + 2 + ((i + 1) % 6);
      faces.push(head, j, k, tail, k, j);
    }
    for (const s of [-1, 1]) {
      const tip = point(2.7 * s, 1.7, -7.6, GOLD);
      faces.push(head, point(0.38 * s, 0, -3.3, INK), tip);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

export function butterflies(sites: readonly Site[]) {
  const root = new Group();
  root.name = 'Orchard blues';
  const visitors = sites.flatMap(({ x, y, z, r }) => {
    const start = x * 3.13 + z * 2.39;
    return Array.from({ length: Math.sin(start) > 0 ? 3 : 2 }, (_, i) => {
      const phase = start + i * 2.4;
      return {
        x,
        y,
        z,
        phase,
        radius: r * 0.74,
        angle: start + i * 1.17,
        rate: 0.94 + 0.26 * Math.sin(phase * 0.7),
        size: 0.92 + 0.11 * Math.cos(phase),
      };
    });
  });
  const material = new MeshStandardNodeMaterial({
    vertexColors: true,
    roughness: 0.73,
    side: DoubleSide,
  });
  const parts = [0, -1, 1].map((side) => {
    const mesh = new InstancedMesh(specimen(side), material, visitors.length);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    root.add(mesh);
    return { mesh, side };
  });
  const pose = new Object3D(),
    hinge = new Matrix4();
  function update(time: number) {
    for (let i = 0; i < visitors.length; i++) {
      const v = visitors[i];
      if (!v) continue;
      // Short arcs over neighbouring flowers. Turn along the tangent even
      // when pausing at the end of a pass, without snapping the heading.
      const t = time * v.rate + v.phase,
        s = Math.sin(t),
        c = Math.cos(t);
      const a = v.angle + 0.34 * s,
        r = v.radius + 0.24 * c;
      const rise = t * 2.7 + v.phase;
      const beat = time * (32 + 3.6 * Math.cos(v.phase)) + 2.6 * s + v.phase;
      const stroke = Math.sin(beat);
      pose.position.set(
        v.x + r * Math.sin(a),
        v.y + 2.15 + 0.17 * Math.sin(rise) + 0.067 * Math.cos(t * 4.1) - 0.011 * stroke,
        v.z + r * Math.cos(a),
      );
      pose.scale.setScalar(v.size);
      pose.rotation.set(
        0.17 + 0.24 * Math.cos(rise),
        a + Math.atan2(-0.34 * r * c, 0.24 * s),
        -0.31 * s,
        'YXZ',
      );
      pose.updateMatrix();
      const lift = 0.43 + (0.77 + 0.16 * Math.sin(rise)) * stroke;
      for (const { mesh, side } of parts) {
        mesh.setMatrixAt(
          i,
          side ? hinge.makeRotationZ(side * lift).premultiply(pose.matrix) : pose.matrix,
        );
      }
    }
    for (const { mesh } of parts) mesh.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return { root, update };
}
