import {
  DirectionalLight,
  HemisphereLight,
  MathUtils,
  PerspectiveCamera,
  PointLight,
  Scene,
  Vector3,
} from 'three/webgpu';
import { SIM_DT } from '../../core/loop';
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

import { FlightCamera } from './flight-camera';

export async function buildScene(
  settings: Settings,
  ironwork: Ironwork,
  cloth: Promise<LinenPixels>,
  touch = false,
) {
  const scene = new Scene();
  const camera = new PerspectiveCamera(48, 16 / 9, 0.16, 5100);
  const ship = createAircraft();
  const city = createCity(ironwork, camera.position, touch);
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
  const shadowSize = touch ? 1024 : 2048;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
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
  const rig = new FlightCamera(city.boxes.concat(city.occluders), traffic.bodies, settings, touch);
  const sunOffset = new Vector3(-41, 34, -66);

  // The player owns the physics poses. These snapshots carry the other
  // moving parts through exactly the same interval as player.previous -> pos.
  function snapshot() {
    return {
      heading: 0,
      pitch: 0,
      bank: 0,
      tilt: 0,
      boost: 0,
      thrust: 0,
      idle: 0,
      rotor: 0,
      rpm: 7,
      recoil: 0,
      spent: 0,
      heat: 1,
      flutter: 0,
    };
  }
  let from = snapshot(),
    to = snapshot();
  function sampleAttitude(pose: ReturnType<typeof snapshot>) {
    pose.heading = player.heading;
    pose.pitch = player.pitch;
    pose.bank = player.bank;
    pose.tilt =
      player.pos.z > -55 ? -0.117 * (1 - MathUtils.smoothstep(player.elapsed, 0, 1.35)) : 0;
    pose.recoil = Math.sin((1 - player.impact) * 11) * player.impact ** 2;
    pose.spent = MathUtils.smoothstep(player.deathTime, 0, 0.95);
    pose.heat = (1 - pose.idle * 0.87) * (1 - player.misfire * 0.78);
    pose.flutter = rig.overhead * (1 - player.impact);
  }
  function resetPose(pose: ReturnType<typeof snapshot>) {
    pose.boost = pose.thrust = pose.idle = pose.rotor = 0;
    pose.rpm = 7;
    sampleAttitude(pose);
  }

  function step(dt: number) {
    burst.step(player, dt);
    plume.step(player, dt);
    const swap = from;
    from = to;
    to = swap;
    to.boost = MathUtils.damp(from.boost, player.boosting ? 1 : 0, 7, dt);
    to.thrust = MathUtils.damp(from.thrust, player.throttle, 9, dt);
    to.idle = MathUtils.damp(from.idle, player.docked && !player.launching ? 1 : 0, 4.8, dt);
    to.rpm = MathUtils.damp(
      from.rpm,
      player.dead
        ? 0
        : (7 + 29 * (to.thrust + to.boost * 0.51)) * (1 - 0.67 * to.idle - 0.52 * player.misfire),
      player.dead ? 3.4 : 9,
      dt,
    );
    to.rotor = from.rotor + dt * to.rpm;
    rig.step(player, dt, to.boost);
    sampleAttitude(to);
  }
  function frame(
    time: number,
    alpha: number,
    inspect?: (camera: PerspectiveCamera, player: Player) => void,
  ) {
    const t = Math.max(0, time - (1 - alpha) * SIM_DT);
    const p = player;
    const pose = ship.root;
    const { lerp } = MathUtils;
    const heading = from.heading + wrap(to.heading - from.heading) * alpha;
    const pitch = lerp(from.pitch, to.pitch, alpha);
    const bank = lerp(from.bank, to.bank, alpha);
    const boost = lerp(from.boost, to.boost, alpha);
    const recoil = lerp(from.recoil, to.recoil, alpha);
    const spent = lerp(from.spent, to.spent, alpha);
    const heat = lerp(from.heat, to.heat, alpha);
    pose.position.lerpVectors(p.previous, p.pos, alpha);
    pose.position.y += Math.sin(t * 1.72) * 0.045;
    pose.rotation.set(pitch, -heading, bank + lerp(from.tilt, to.tilt, alpha), 'YXZ');
    const flutter = settings.reduced
      ? 0
      : lerp(from.flutter, to.flutter, alpha) * Math.sin(t * 12) * 0.033;
    ship.update(
      t,
      lerp(from.thrust, to.thrust, alpha),
      bank + flutter,
      pitch,
      boost,
      lerp(from.rotor, to.rotor, alpha),
      recoil,
      spent,
      heat,
    );
    city.update(t);
    traffic.render(alpha);
    // Keep the fine wing shadows locked to the rendered airframe, even
    // when several display frames share a single physics tick.
    sun.position.copy(pose.position).add(sunOffset);
    sun.target.position.copy(pose.position);
    const mend = Math.sin(Math.PI * MathUtils.smoothstep(p.repair, 10.85, 12));
    furnace.color.setRGB(1 - mend * 0.92, 0.2 + mend * 0.8, 0.01 + mend * 0.76);
    furnace.intensity =
      (3.5 + boost * 11 + Math.sin(t * 27) * 0.4) * (1 - spent) * heat +
      (p.dead ? 210 : 95) * p.impact ** 6 +
      mend * 30;
    quay.intensity = 36 + 2.4 * Math.sin(t * 7.1) + 1.2 * Math.sin(t * 17);
    rig.render(camera, pose.position, alpha);
    inspect?.(camera, p);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    plume.update(t, camera, p, alpha);
    // Flight effects already use alpha to sample their simulation history.
    burst.draw(p, pose, time, camera, alpha);
    shadow.update(pose.position, heading);
    waterfall.update(t);
    return t;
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
      rig.reset(player);
      resetPose(from);
      resetPose(to);
    },
    waterfall,
    disposeCity: city.dispose,
    frame,
    step,
    // Warm up the mooring, foliage and close shadows under the loading screen.
    // The normal frame resets the camera and sun.
    renderArrival(render: () => void) {
      // Include both towers' close ironwork. The first draw of these
      // vertex-coloured castings can otherwise stall WebGL2 on approach.
      camera.position.set(0, 16, 55).add(DOCK);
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
    cycle: () => rig.cycle(),
  };
}
