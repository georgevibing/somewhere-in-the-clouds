import { EventBus } from '../core/events';
import type { GameEvents } from '../core/game-events';
import { boundKeys, DEFAULT_BINDINGS, Input } from '../core/input';
import { parseLaunch } from '../core/launch';
import { FixedStepLoop } from '../core/loop';
import { RouteLog } from '../core/route';
import { type SectionData, SectionRegistry } from '../core/sections';
import { DEFAULT_SETTINGS, EMPTY_SAVE } from '../core/settings';
import { JsonSlot } from '../core/storage';
import { loadIronwork } from '../features/city/ironwork';
import { instruments } from '../features/hud/instruments';
import { Director } from '../features/sections/director';
import { buildScene } from '../features/sections/scenes';
import sectionData from '../features/sections/sections.json';
import { AudioService } from '../platform/audio';
import { BrowserDevices } from '../platform/browser-devices';
import { browserStore } from '../platform/browser-store';
import { byId, controls } from '../platform/controls';
import { runRealtime } from '../platform/frame-driver';
import { cloudCover } from '../render/atmosphere';
import { createGfx } from '../render/renderer';
import type { GameHook } from './game-hook';

async function boot() {
  const launch = parseLaunch(location.search);
  if (!import.meta.env.DEV) {
    launch.capture = false;
    launch.warp = null;
    launch.quitAfter = null;
    launch.fixedFps = null;
  }
  const registry = new SectionRegistry(sectionData as SectionData);
  const section = launch.warp ? registry.require(launch.warp) : registry.first();
  const store = browserStore('somewhere-in-the-clouds:');
  const preferences = new JsonSlot(store, 'settings', DEFAULT_SETTINGS);
  const settings = launch.capture ? { ...DEFAULT_SETTINGS } : preferences.load();
  const save = new JsonSlot(store, 'save', EMPTY_SAVE);
  const events = new EventBus<GameEvents>();
  const devices = new BrowserDevices(window, boundKeys(DEFAULT_BINDINGS));
  const input = new Input(devices);
  const route = new RouteLog(launch.route);
  const canvas = document.querySelector<HTMLCanvasElement>('#game');
  if (!canvas) throw new Error('Missing canvas');
  const portrait = new Image();
  portrait.src = 'instruments/aviator.png';
  const world = buildScene(settings, await loadIronwork());
  const { scene, camera, player, traffic } = world;
  const gfx = await createGfx(
    canvas,
    launch.webgl,
    launch.capture,
    settings,
    scene,
    camera,
    world.plume.material,
  );
  const audio = new AudioService();
  audio.liner = traffic.liner.position;
  await portrait.decode();
  const hud = instruments(byId('hud') as HTMLCanvasElement, player, settings, portrait);
  window.addEventListener('resize', hud.resize);
  const director = new Director(section, player, route, events);
  const game: GameHook = {
    ready: false,
    done: false,
    section: section.id,
    beat: '',
    time: 0,
    x: 0,
    backend: gfx.backend,
    route: route.lines,
  };
  window.__game = game;
  const stepHooks: ((t: number) => void)[] = [];
  let stop = () => {};
  let flightClock = 0;
  const quit = () => {
    stop();
    game.done = true;
  };
  let inspect: Parameters<typeof world.frame>[3];
  let overlay: ReturnType<typeof controls> = () => {};
  const loop = new FixedStepLoop(
    (dt, t) => {
      for (const h of stepHooks) h(t);
      input.update();
      if (input.justPressed('camera')) world.cycle(t);
      if (player.active || player.elapsed > 0) flightClock += dt;
      traffic.update(flightClock, t);
      player.cloud = cloudCover(player.pos);
      player.step(dt, input, flightClock, settings.sensitivity);
      world.step(dt);
      director.step(t);
      game.time = t;
      game.x = player.x;
      game.beat = director.beat;
      if (launch.quitAfter !== null && t >= launch.quitAfter) quit();
    },
    (alpha) => {
      world.frame(game.time, alpha, 0, inspect);
      gfx.render(game.time);
      audio.update(player, game.time, loop.paused, settings);
      overlay(camera);
      game.z = player.pos.z;
      game.y = player.pos.y;
      game.speed = player.speed;
      game.heading = player.heading;
      game.health = player.health;
      game.cloud = player.cloud;
      game.draws = gfx.renderer.info.render.drawCalls;
      game.triangles = gfx.renderer.info.render.triangles;
    },
  );
  events.on('section.beat', ({ id, beat }) => {
    if (beat === 'DOCKED' && !launch.capture) save.save({ completed: [id], section: id });
  });
  director.start(registry.startRequest(section.id));
  game.beat = director.beat;
  game.x = player.x;
  if (import.meta.env.DEV) {
    const { installDev } = await import('../dev/index');
    inspect = (await import('../dev/views')).inspector();
    installDev({
      launch,
      registry,
      section,
      loop,
      input,
      route,
      game,
      onStep: (h) => stepHooks.push(h),
      quit,
    });
  }
  overlay = controls(
    loop,
    player,
    audio,
    settings,
    hud,
    () => {
      preferences.save(settings);
      gfx.resize();
      hud.resize();
    },
    gfx.backend,
  );
  gfx.renderer.onDeviceLost = () => {
    loop.paused = true;
    byId('fatal').textContent =
      'Graphics device lost. Reload the page to restart Somewhere in the Clouds.';
  };
  window.addEventListener('pagehide', (event) => {
    if (event.persisted) return;
    stop();
    devices.dispose();
    audio.dispose();
    world.disposeCity();
    world.plume.atlas.dispose();
    world.waterfall.map.dispose();
    gfx.dispose();
  });
  // Warm the close LOD and shadow pipelines before the opening shot.
  // This pass changes only render transforms. The simulation stays at zero.
  world.frame(0, 1, 0, inspect);
  world.prepareArrival();
  gfx.render(0);
  await gfx.presentLoadingFrame();
  loop.advanceTo(0);
  await gfx.presentLoadingFrame();
  byId('loading').hidden = true;
  if (!launch.capture) stop = runRealtime(loop, launch.fixedFps);
  game.ready = true;
}

boot().catch((err: unknown) => {
  console.error(err);
  const el = document.querySelector('#fatal');
  if (el)
    el.textContent = `Could not start Somewhere in the Clouds. Check hardware acceleration and reload. ${err instanceof Error ? err.message : String(err)}`;
});
