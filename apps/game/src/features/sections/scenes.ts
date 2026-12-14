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
import type { LinenPixels } from '../traffic/hull-textures';
import { cascade } from '../world/cascade';
import { flightEffects } from '../world/flight-effects';
import { mooringShadow } from '../world/mooring';
import { steam } from '../world/steam';

export async function buildScene(
  settings: Settings,
  ironwork: Ironwork,
  cloth: Promise<LinenPixels>,
) {
  const scene = new Scene();
  const camera = new PerspectiveCamera(48, 16 / 9, 0.16, 5100);
  const ship = createAircraft();
  const city = createCity(ironwork, camera.position);
  const traffic = createTraffic(await cloth);
  const player = new Player(city.boxes, traffic.bodies);
  const plume = steam(ship.root, traffic.smoke, city.smoke);
  const burst = flightEffects(plume.atlas);
  const shadow = mooringShadow();
  scene.add(shadow.mesh);
  const waterfall = cascade(plume.atlas);
  scene.add(waterfall.root, burst.mesh);
  const particles = new Scene();
  particles.add(waterfall.drift, plume.mesh, burst.haze);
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
  let thrust = 0,
    boost = 0,
    rotorSpeed = 7,
    idle = 0,
    overhead = 0,
    followPitch = 0,
    followSpeed = 0;
  function step(dt: number) {
    burst.step(player, dt);
    plume.step(player, dt);
    boost = MathUtils.damp(boost, player.boosting ? 1 : 0, 7, dt);
    thrust = MathUtils.damp(thrust, player.throttle, 9, dt);
    idle = MathUtils.damp(idle, player.docked && !player.launching ? 1 : 0, 4.8, dt);
    // Drop under the keel before the camera passes its outriggers. Blend
    // continuously across the overlapping volumes along each airship.
    let keel = 0;
    for (const body of traffic.bodies) {
      if (body.radius < 4) continue;
      const gap = body.center.y - player.pos.y;
      if (gap < 0 || gap > body.radius + 21) continue;
      const distance = Math.hypot(body.center.x - player.pos.x, body.center.z - player.pos.z);
      keel = Math.max(
        keel,
        MathUtils.smoothstep(gap, 0, 6) *
          (1 - MathUtils.smoothstep(gap - body.radius, 4, 12)) *
          (1 - MathUtils.smoothstep(distance - body.radius, 8, 39)),
      );
    }
    overhead = MathUtils.damp(overhead, keel, keel > overhead ? 8 : 4.6, dt);
    followPitch = MathUtils.damp(followPitch, player.pitch, player.impact ? 2.8 : 10, dt);
    followSpeed = MathUtils.damp(followSpeed, player.speed, 6, dt);
    rotorSpeed = MathUtils.damp(
      rotorSpeed,
      player.dead
        ? 0
        : (7 + 29 * (thrust + boost * 0.51)) * (1 - 0.67 * idle - 0.52 * player.misfire),
      player.dead ? 3.4 : 9,
      dt,
    );
    revolution += dt * rotorSpeed;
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
    const recoil = Math.sin((1 - p.impact) * 11) * p.impact ** 2;
    const spent = MathUtils.smoothstep(p.deathTime, 0, 0.95);
    const heat = (1 - idle * 0.87) * (1 - p.misfire * 0.78);
    const flutter = settings.reduced ? 0 : overhead * (1 - p.impact) * Math.sin(t * 12) * 0.033;
    ship.update(t, thrust, p.bank + flutter, p.pitch, boost, revolution, recoil, spent, heat);
    city.update(t);
    sun.position.copy(p.pos).add(sunOffset);
    sun.target.position.copy(p.pos);
    const mend = Math.sin(Math.PI * MathUtils.smoothstep(p.repair, 10.85, 12));
    furnace.color.setRGB(1 - mend * 0.92, 0.2 + mend * 0.8, 0.01 + mend * 0.76);
    furnace.intensity =
      (3.5 + boost * 11 + Math.sin(t * 27) * 0.4) * (1 - spent) * heat +
      (p.dead ? 210 : 95) * p.impact ** 6 +
      mend * 30;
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
      mode === 2 ? 10.7 : mode === 1 ? 13.5 : 15.9 + followSpeed * 0.065 + spent * 5,
      weight,
    );
    // At a high, slow final approach the ring can fall below the frame.
    // Lift the chase camera around the courier to reveal the deck below.
    const ahead = (DOCK.x - p.pos.x) * Math.sin(theta) - (DOCK.z - p.pos.z) * Math.cos(theta);
    const approach =
      p.cleared || p.touring
        ? 0
        : MathUtils.smoothstep(ahead, 0, 10) *
          (1 - MathUtils.smoothstep(p.distance, 42, 84)) *
          MathUtils.smoothstep(p.pos.y - DOCK.y, 9, 31) *
          (1 - MathUtils.smoothstep(followSpeed, 2, 27)) *
          (1 - overhead) *
          (1 - spent);
    const chasePitch = MathUtils.lerp(followPitch * 0.79, -0.78, approach);
    incline = MathUtils.lerp(previousIncline, mode === 1 ? 0.08 : chasePitch, weight);
    shoulder = MathUtils.lerp(previousShoulder, mode === 0 ? 1 : 0, weight);
    ideal.set(
      -Math.sin(theta) * radius * Math.cos(incline) + Math.cos(theta) * 6.6 * shoulder,
      MathUtils.lerp(4.4 + 2.1 * shoulder - Math.sin(incline) * radius, -8.1, overhead),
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
        0.124 -
        (p.contactKind === 'ground' ? 0.096 * Math.sin(Math.PI * rebound) : 0) +
        0.035 * shoulder -
        0.16 * shoulder * approach,
      blend,
    );
    camera.rotation.z = settings.reduced ? 0 : p.bank * 0.12 + recoil * 0.048;
    camera.fov =
      settings.fov + (settings.reduced ? 0 : followSpeed * 0.055 + boost * 4.3 - recoil * 2.8);
    inspect?.(camera, p);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    plume.update(t, camera, p);
    burst.draw(p, pose, t, camera, alpha);
    shadow.update(pose.position, p.heading);
    waterfall.update(t);
  }
  return {
    camera,
    scene,
    particles,
    player,
    traffic,
    plume,
    burst,
    reset() {
      burst.reset();
      plume.reset();
      mode = boost = thrust = previousTheta = previousIncline = previousShoulder = 0;
      previousRadius = 17.5;
      followSpeed = followPitch = overhead = idle = 0;
      switchAt = -1;
    },
    waterfall,
    disposeCity: city.dispose,
    frame,
    step,
    // Warm up the mooring, foliage and close shadows under the loading screen.
    // The normal frame resets the camera and sun.
    renderArrival(render: () => void) {
      camera.position.copy(DOCK).add(offset.set(-12, 16, 77));
      camera.lookAt(DOCK);
      camera.updateMatrixWorld();
      sun.position.copy(DOCK).add(sunOffset);
      sun.target.position.copy(DOCK);
      shadow.update(DOCK, 0);
      // The tender first enters the shadow map about two seconds into flight.
      // Include it in this pass to avoid compiling its shadow shader mid-flight.
      traffic.tender.position.copy(DOCK);
      render();
      traffic.update(0);
    },
    cycle: (time: number) => {
      switchAt = time;
      previousTheta = theta;
      previousRadius = radius;
      previousIncline = incline;
      previousShoulder = shoulder;
      mode = (mode + 1) % 3;
      return mode === 1 ? 'Orbit camera' : mode === 2 ? 'Close chase' : 'Chase camera';
    },
  };
}
