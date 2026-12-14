import { attribute, mix, smoothstep, texture, uv, vec3, vec4 } from 'three/tsl';
import {
  Color,
  DynamicDrawUsage,
  Group,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Mesh,
  MeshBasicNodeMaterial,
  Object3D,
  PlaneGeometry,
  Sphere,
  type Texture,
  Vector3,
} from 'three/webgpu';
import { lipZ, ORIGIN } from './river';
import { spillway, throwDistance } from './spillway';
import { whitewater } from './whitewater';

export function cascade(atlas: Texture) {
  let seed = 3185;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const root = new Group();
  root.position.copy(ORIGIN);
  const { material, fringe, clock, map } = whitewater(rand);
  const river = new Mesh(spillway(rand), [material, fringe]);
  root.add(river);

  // Short arcs from the lip, then larger sheets of spray torn off the sides.
  const drops = new InstancedMesh(new IcosahedronGeometry(1), new MeshBasicNodeMaterial(), 910);
  const bit = new Object3D(),
    tint = new Color();
  const spray = Array.from({ length: drops.count }, (_, i) => {
    const outer = i % 2 === 0;
    const sign = rand() < 0.5 ? -1 : 1;
    const x = sign * (outer ? 17 + rand() * 5.6 : rand() * 20);
    drops.setColorAt(
      i,
      tint
        .setHex(i % 8 === 0 ? 0xffe6c6 : i % 3 === 0 ? 0xb5e7ee : 0x94b9bf)
        .multiplyScalar(0.75 + rand()),
    );
    const spring = i % 12 === 1;
    const fan = sign * (outer ? 1.8 + rand() * 3.7 : rand() * 1.7);
    return {
      i,
      x: spring ? -1.6 + x * 0.12 : x,
      z: spring ? -49.6 : lipZ(x),
      spring,
      fan,
      cos: Math.cos(fan * 0.092),
      sin: Math.sin(fan * 0.092),
      height: rand() * 5.75,
      reach: (outer ? 0.46 : 1.04) + rand() * 0.57,
      size: rand() ** 3 * 0.096 + 0.026,
      phase: rand(),
      life: spring ? 0.94 + rand() * 0.22 : 1.1 + rand() ** 2 * 3.35,
    };
  });

  const mist = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  const drift = new InstancedMesh(new PlaneGeometry(), mist, 192);
  drift.position.copy(root.position);
  const haze = new InstancedBufferAttribute(new Float32Array(drift.count * 3), 3);
  haze.setUsage(DynamicDrawUsage);
  drift.geometry.setAttribute('haze', haze);
  const shape = attribute('haze', 'vec3');
  const puff = texture(atlas, uv().mul(0.47).add(0.015).add(shape.xy));
  const soft = smoothstep(0.06, 0.48, uv().sub(0.5).length()).oneMinus();
  mist.colorNode = vec4(
    mix(vec3(0.26, 0.49, 0.55), vec3(0.96, 1.05, 1.01), puff.g),
    puff.a.mul(shape.z).mul(soft),
  );
  const sprayClouds = Array.from({ length: drift.count }, (_, i) => {
    // Spread the births of the large clouds over the whole cycle to avoid
    // a pulse as they expand and drift away from the core of the fall.
    const low = i % 3 === 0;
    const x = (low ? ((i / 3) * 0.618 + rand() * 0.13) % 1 : rand()) * 43 - 21.5;
    return {
      i,
      x,
      z: lipZ(x),
      reach: rand(),
      phase: low ? (i + 3 * rand()) / drift.count : rand(),
      scale: rand() * 0.68 + 0.62,
      low,
      high: i % 3 === 1,
    };
  });
  drops.instanceMatrix.setUsage(DynamicDrawUsage);
  drift.instanceMatrix.setUsage(DynamicDrawUsage);
  // Bound the entire flight of each spray system, including the diagonals
  // of the largest billboards. Regenerate from absolute time only when drawn.
  drops.boundingSphere = new Sphere(new Vector3(0, -45, 0), 110);
  drift.boundingSphere = new Sphere(new Vector3(0, -85, 25), 200);
  root.add(drops);
  drops.onBeforeRender = () => {
    const time = clock.value;
    for (const d of spray) {
      const age = (time / d.life + d.phase) % 1;
      const t = age * d.life;
      // The drop's pitch follows its velocity. Its sideways tilt is constant.
      // Form the scaled XYZ basis directly instead of round-tripping via Euler angles.
      const fall = 9.81 * t - d.height;
      const inv = 1 / Math.sqrt(fall * fall + 64);
      const c = fall * inv,
        s = -8 * inv;
      const r = d.size * Math.sin(Math.PI * age) ** 0.55;
      const length = r * (1 + 0.98 * t);
      const x = d.x + d.fan * t;
      const y = (d.spring ? d.height * 0.44 + 3.45 : d.height) * t - 4.905 * t * t;
      const z = d.z + throwDistance(t) * d.reach * (d.spring ? 0.34 : 1);
      bit.matrix.set(
        d.cos * r,
        -d.sin * length,
        0,
        x,
        c * d.sin * r,
        c * d.cos * length,
        -s * r,
        y,
        s * d.sin * r,
        s * d.cos * length,
        c * r,
        z,
        0,
        0,
        0,
        1,
      );
      drops.setMatrixAt(d.i, bit.matrix);
    }
    drops.instanceMatrix.needsUpdate = true;
  };
  drift.onBeforeRender = (_renderer, _scene, camera) => {
    const time = clock.value;
    for (const b of sprayClouds) {
      const { i } = b;
      const a = (time * (b.high ? 0.43 : b.low ? 0.145 : 0.19) + b.phase) % 1;
      const fade = Math.sin(a * Math.PI);
      const t = b.high ? 0.18 + a * 1.78 : b.low ? 2.12 + a * 3.53 : 0.8 + a * 3.6;
      bit.quaternion.copy(camera.quaternion);
      bit.rotateZ(b.phase * 6.28 + a * 0.44);
      bit.position.set(
        b.x + (b.reach - 0.44) * t * 5.2,
        -4.905 * t * t + b.scale * 2.35,
        b.z + throwDistance(t) * ((b.low ? 1.38 : 0.98) + b.reach * 0.52),
      );
      const size = (b.high ? 7 : b.low ? 40 : 17) * (0.6 + 0.56 * a) * b.scale;
      bit.scale.set(size, size * 1.56, 1);
      bit.updateMatrix();
      drift.setMatrixAt(i, bit.matrix);
      haze.setXYZ(i, (i % 2) * 0.5, ((i >> 1) % 2) * 0.5, fade * (b.low ? 0.114 : 0.18));
    }
    haze.needsUpdate = drift.instanceMatrix.needsUpdate = true;
  };
  function update(time: number) {
    clock.value = time;
  }
  function dispose() {
    river.geometry.dispose();
    material.dispose();
    fringe.dispose();
    for (const mesh of [drops, drift]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    drops.dispose();
    drift.dispose();
    map.dispose();
  }
  return { root, update, dispose, drift };
}
