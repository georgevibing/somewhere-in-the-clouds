import {
  DirectionalLight,
  HemisphereLight,
  MathUtils,
  PerspectiveCamera,
  PointLight,
  Ray,
  Scene,
  Vector3,
} from 'three/webgpu';
import type { Settings } from '../../core/settings';
import { createAircraft } from '../aircraft';
import { createCity } from '../city';
import type { Ironwork } from '../city/ironwork';
import { DOCK, Player, wrap } from '../player/player';
import { createTraffic } from '../traffic';
import { cascade } from '../world/cascade';
import { mooringShadow } from '../world/mooring';
import { sparks } from '../world/sparks';
import { steam } from '../world/steam';

export function buildScene(settings: Settings, ironwork: Ironwork) {
  const scene = new Scene();
  const camera = new PerspectiveCamera(48, 16 / 9, 0.16, 5100);
  const ship = createAircraft(),
    city = createCity(ironwork),
    traffic = createTraffic();
  const player = new Player(city.boxes, traffic.bodies);
  const plume = steam(ship.root, traffic.smoke, city.smoke);
  const burst = sparks();
  const shadow = mooringShadow();
  scene.add(shadow.mesh);
  const waterfall = cascade(plume.atlas);
  scene.add(waterfall.root);
  scene.add(plume.mesh, burst.mesh);
  const sun = new DirectionalLight(0xffd69a, 4.65);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -24,
    right: 24,
    top: 24,
    bottom: -24,
    near: 1,
    far: 170,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0002;
  sun.shadow.normalBias = 0.018;
  sun.shadow.radius = 2;
  const fill = new DirectionalLight(0xffedd7, 0.52);
  fill.position.set(6, 7, 5);
  const furnace = new PointLight(0xff7c18, 6, 6);
  furnace.position.set(0, 0.14, 3.57);
  ship.root.add(furnace);
  // Warm pools on the timber and crew, with the hard shadows softened by sky light.
  const quay = new PointLight(0xff9a40, 35, 14);
  quay.position.set(23.1, -6.8, -34.9);
  const mooring = new PointLight(0xffad59, 53, 22);
  mooring.position.set(165, -131, -909);
  scene.add(quay, mooring);
  scene.add(
    city.root,
    traffic.root,
    ship.root,
    sun,
    sun.target,
    fill,
    new HemisphereLight(0xdeefff, 0xc49991, 0.5),
  );
  const ideal = new Vector3(),
    focus = new Vector3(),
    hit = new Vector3(),
    ray = new Ray();
  const offset = new Vector3();
  const sunOffset = new Vector3(-41, 34, -66);
  let mode = 0,
    revolution = 0,
    switchAt = -1,
    previousTheta = 0,
    previousRadius = 17.5,
    previousIncline = 0,
    previousShoulder = 0,
    shoulder = 0,
    theta = 0,
    radius = 17.5,
    incline = 0;
  function step(dt: number) {
    burst.step(player);
    revolution += dt * (7 + 29 * (player.throttle + (player.boosting ? 0.51 : 0)));
  }
  function frame(
    t: number,
    alpha: number,
    orbit: number,
    inspect?: (camera: PerspectiveCamera, player: Player) => void,
  ) {
    const p = player;
    const pose = ship.root;
    pose.position.lerpVectors(p.previous, p.pos, alpha);
    pose.position.y += Math.sin(t * 1.72) * 0.045;
    pose.rotation.set(
      p.pitch,
      -p.heading,
      p.bank - 0.117 * (1 - MathUtils.smoothstep(p.elapsed, 0, 1.35)) * (p.pos.z > -55 ? 1 : 0),
      'YXZ',
    );
    ship.update(t, p.throttle, p.bank, p.pitch, p.boosting, revolution);
    city.update(t);
    sun.position.copy(p.pos).add(sunOffset);
    sun.target.position.copy(p.pos);
    furnace.intensity = (p.boosting ? 13 : 3.5) + Math.sin(t * 27) * 0.4;
    quay.intensity = 36 + 2.4 * Math.sin(t * 7.1) + 1.2 * Math.sin(t * 17);
    const blend =
      mode === 0 && Math.abs(p.pos.z + 10) < 100 && !p.cleared
        ? MathUtils.smoothstep(p.elapsed, 0, 1.65)
        : 1;
    const weight = MathUtils.smoothstep(t - switchAt, 0, settings.reduced ? 0.25 : 0.92);
    const rebound = MathUtils.smoothstep(p.impact, 0, 1);
    const chaseHeading =
      p.heading - p.turnRate * 0.24 + wrap(p.contactHeading - p.heading) * rebound;
    const targetTheta = mode === 1 ? orbit + previousTheta + (t - switchAt) * 0.32 : chaseHeading;
    const arc = targetTheta - previousTheta;
    theta = previousTheta + Math.atan2(Math.sin(arc), Math.cos(arc)) * weight;
    radius = MathUtils.lerp(
      previousRadius,
      mode === 2 ? 10.7 : mode === 1 ? 13.5 : 15.9 + p.speed * 0.065,
      weight,
    );
    incline = MathUtils.lerp(previousIncline, mode === 1 ? 0.08 : p.pitch * 0.79, weight);
    shoulder = MathUtils.lerp(previousShoulder, mode === 0 ? 1 : 0, weight);
    ideal.set(
      -Math.sin(theta) * radius * Math.cos(incline) + Math.cos(theta) * 6.6 * shoulder,
      4.4 + 2.1 * shoulder - Math.sin(incline) * radius,
      Math.cos(theta) * radius * Math.cos(incline) + Math.sin(theta) * 6.6 * shoulder,
    );
    ideal.add(pose.position);
    if (blend < 1) ideal.lerp(offset.set(2.9, 2.37, 10.3).add(pose.position), 1 - blend);
    focus.copy(pose.position);
    ray.origin.copy(focus);
    ray.direction.subVectors(ideal, focus).normalize();
    for (const b of p.boxes) {
      if (
        ray.intersectBox(b, hit) &&
        hit.distanceToSquared(focus) < ideal.distanceToSquared(focus) &&
        hit.distanceTo(focus) > 3
      )
        ideal.copy(hit).addScaledVector(ray.direction, -0.32);
    }
    camera.position.copy(ideal);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = -MathUtils.lerp(0, theta, blend) + shoulder * blend * 0.144;
    camera.rotation.x = MathUtils.lerp(
      -0.07,
      Math.atan2(
        -ideal.y + pose.position.y,
        Math.hypot(ideal.x - pose.position.x, ideal.z - pose.position.z),
      ) +
        0.124 +
        0.035 * shoulder,
      blend,
    );
    camera.rotation.z = settings.reduced ? 0 : p.bank * 0.12 + p.impact * 0.043 * Math.sin(t * 46);
    camera.fov = settings.fov + (settings.reduced ? 0 : p.speed * 0.062);
    inspect?.(camera, p);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    plume.update(t, camera, p);
    burst.draw(p, pose, t);
    shadow.update(pose.position, p.heading);
    waterfall.update(t, camera);
  }
  return {
    camera,
    scene,
    player,
    traffic,
    plume,
    waterfall,
    disposeCity: city.dispose,
    frame,
    step,
    // Render the near foliage, its shadow casters and the mooring once under
    // the loading screen. The normal frame resets every transform below.
    prepareArrival() {
      camera.position.copy(DOCK).add(offset.set(-12, 16, 77));
      camera.lookAt(DOCK);
      camera.updateMatrixWorld();
      sun.position.copy(DOCK).add(sunOffset);
      sun.target.position.copy(DOCK);
      shadow.update(DOCK, 0);
    },
    cycle: (time: number) => {
      switchAt = time;
      previousTheta = theta;
      previousRadius = radius;
      previousIncline = incline;
      previousShoulder = shoulder;
      mode = (mode + 1) % 3;
    },
  };
}
