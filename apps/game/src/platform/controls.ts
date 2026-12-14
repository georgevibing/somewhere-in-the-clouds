import type { FixedStepLoop } from '../core/loop';
import type { Settings } from '../core/settings';
import type { instruments } from '../features/hud/instruments';
import type { Player } from '../features/player/player';
import type { AudioService } from './audio';
import { menuMotion } from './menu-motion';

export const byId = (id: string) => document.getElementById(id) as HTMLElement;
export function controls(
  loop: FixedStepLoop,
  p: Player,
  audio: AudioService,
  settings: Settings,
  hud: ReturnType<typeof instruments>,
  changed: (key: keyof Settings) => void,
  backend: string,
  flight: { launch(action: 'accelerate' | 'interact' | 'tour'): void; reset(home: boolean): void },
) {
  menuMotion(settings);
  let hide = new URLSearchParams(location.search).has('clean'),
    photo = false,
    drag = false;
  // Keep clean captures free of overlays. Photo exports already use only the 3D canvas.
  byId('creator').hidden = hide;
  let startX = 0,
    startY = 0;
  const pause = byId('pause'),
    cover = byId('loading'),
    loss = byId('loss');
  const game = byId('game'),
    instruments = byId('hud');
  let title = true,
    loaded = false,
    menu = false,
    lost = false;
  const reveal = (el: HTMLElement, show: boolean) => {
    if (show) el.hidden = false;
    el.inert = !show;
  };
  for (const screen of [cover, loss, pause]) {
    screen.ontransitionend = (event) => {
      if (event.target === screen && screen.inert) screen.hidden = true;
    };
  }
  function notice(message: string) {
    const el = byId('notice');
    el.textContent = message;
    for (const animation of el.getAnimations()) animation.cancel();
    el.animate(
      [{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.78 }, { opacity: 0 }],
      1600,
    );
  }
  const speaker = byId('sound');
  let remembered = settings.masterVolume || 0.72;
  let audible = false;
  function soundIcon() {
    const mute = !audible || !settings.masterVolume;
    speaker.classList.toggle('muted', mute);
    speaker.title = mute ? 'Enable sound' : 'Mute sound';
    speaker.setAttribute('aria-label', speaker.title);
  }
  function unlock(volumeChanged = false) {
    audio.unlock();
    if (audible && !volumeChanged) return;
    audible = true;
    soundIcon();
  }
  speaker.onclick = () => {
    const mute = audible && settings.masterVolume > 0;
    if (mute) remembered = settings.masterVolume;
    settings.masterVolume = mute ? 0 : remembered;
    unlock(true);
    const volume = byId('volume').querySelector('input');
    if (volume) {
      volume.value = String(settings.masterVolume);
      volume.style.setProperty('--level', `${settings.masterVolume * 100}%`);
    }
    changed('masterVolume');
    if (!mute) audio.chime();
  };
  function fullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else
      void document.documentElement
        .requestFullscreen()
        .catch(() => notice('Fullscreen unavailable'));
  }
  byId('full').onclick = () => {
    unlock();
    audio.chime();
    fullscreen();
  };
  function launch(action: 'accelerate' | 'tour' | 'interact') {
    if (!loaded || !title || menu) return;
    unlock();
    title = loop.paused = false;
    reveal(cover, false);
    hud.enter();
    flight.launch(action);
    audio.chime('launch');
    game.focus();
  }
  byId('start').onclick = () => launch('accelerate');
  byId('scenic').onclick = () => launch('tour');
  function reset(home: boolean) {
    lost = menu = photo = drag = false;
    byId('menu').inert = byId('tools').inert = false;
    cover.style.pointerEvents = '';
    reveal(pause, false);
    reveal(loss, false);
    title = loop.paused = home;
    flight.reset(home);
    reveal(cover, home);
    byId(home ? 'start' : 'game').focus();
    audio.chime(home ? 'select' : 'restart');
  }
  byId('home').onclick = byId('restart').onclick = () => reset(true);
  byId('retry').onclick = () => reset(false);
  const panel = (show: boolean) => {
    menu = show;
    if (show && !title) hud.press(3);
    drag = false;
    p.steerX = p.steerY = 0;
    byId('paused').textContent = title ? 'Settings' : 'Flight Paused';
    byId('resume').textContent = title ? 'Back' : 'Resume';
    byId('restart').hidden = byId('photo').hidden = title;
    byId('loading').style.pointerEvents = show ? 'none' : '';
    byId('menu').inert = byId('tools').inert = show;
    reveal(pause, show);
    loop.paused = title || show;
    audio.chime(show ? 'pause' : 'resume');
    if (show) byId('resume').focus();
    else byId(title ? 'settings' : 'game').focus();
  };
  byId('settings').onclick = () => {
    unlock();
    panel(true);
  };
  for (const button of document.querySelectorAll('button')) {
    button.addEventListener('pointerenter', () => audio.chime('hover'));
  }
  pause.addEventListener('change', () => audio.chime());
  pause.querySelector('summary')?.addEventListener('click', () => audio.chime());
  function togglePhoto() {
    if (photo) {
      photo = false;
      hud.enter();
      loop.paused = false;
      audio.chime('resume');
      return;
    }
    if (menu) panel(false);
    audio.chime('camera');
    notice('Enter to save  ·  P to return');
    photo = true;
    loop.paused = true;
  }
  function snap() {
    const canvas = document.querySelector<HTMLCanvasElement>('#game');
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = 'somewhere-in-the-clouds.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
    audio.chime('photo');
    notice('Photo saved');
  }
  let requested = false;
  function key(e: KeyboardEvent) {
    if (e.target instanceof HTMLAnchorElement && e.code === 'Enter') {
      e.stopImmediatePropagation();
      return;
    }
    if (title || menu || p.dead || photo || !loaded) e.stopImmediatePropagation();
    if (!loaded) return;
    if (e.repeat) return;
    if (e.target !== speaker) unlock();
    if (p.dead) return;
    if (menu) {
      if (e.code === 'Escape') panel(false);
      return;
    }
    if (title) {
      if (e.code === 'KeyW') launch('accelerate');
      if (e.code === 'KeyT' && p.canTour) launch('tour');
      if (e.code === 'KeyE') launch('interact');
      if (e.code === 'KeyF') fullscreen();
      if (e.code === 'Escape') panel(true);
      if (e.code === 'ArrowDown' || e.code === 'ArrowUp') {
        e.preventDefault();
        const choices = [...cover.querySelectorAll<HTMLButtonElement>('nav button:not([hidden])')];
        const i =
          document.activeElement instanceof HTMLButtonElement
            ? choices.indexOf(document.activeElement)
            : -1;
        choices[
          (i + (e.code === 'ArrowDown' ? 1 : i < 0 ? 0 : -1) + choices.length) % choices.length
        ]?.focus();
        audio.chime('hover');
      }
      if ((e.code === 'Enter' || e.code === 'Space') && !(e.target instanceof HTMLButtonElement))
        launch('accelerate');
      return;
    }
    if (photo) {
      if (e.code === 'KeyP' || e.code === 'Escape') togglePhoto();
      if (e.code === 'Enter') requested = true;
      return;
    }
    if (e.code === 'Escape') {
      panel(true);
      return;
    }
    if (loop.paused) return;
    if (e.code === 'KeyP') togglePhoto();
    if (e.code === 'KeyH') {
      hide = !hide;
      if (!hide) hud.enter();
      audio.chime();
    }
    if (e.code === 'KeyF') fullscreen();
  }
  window.addEventListener('keydown', key, true);
  game.addEventListener('pointerdown', (e) => {
    if (title || menu || p.dead) return;
    audio.unlock();
    if (photo) {
      requested = true;
      return;
    }
    const idx = hide ? -1 : hud.action(e.clientX, e.clientY);
    if (idx !== -1) {
      if (idx === 3) panel(true);
      else {
        const code = `Digit${idx + 1}`;
        window.dispatchEvent(new KeyboardEvent('keydown', { code }));
        window.dispatchEvent(new KeyboardEvent('keyup', { code }));
      }
      return;
    }
    startX = e.clientX;
    startY = e.clientY;
    game.setPointerCapture(e.pointerId);
    drag = true;
  });
  game.addEventListener('pointermove', (e) => {
    const idx = hide || photo || drag ? -1 : hud.action(e.clientX, e.clientY);
    if (hud.hover(idx) && idx >= 0) audio.chime('hover');
    game.style.cursor = idx >= 0 ? 'pointer' : drag ? 'grabbing' : '';
    if (!drag) return;
    p.steerX = (e.clientX - startX) / 120;
    p.steerY = (startY - e.clientY) / 100;
  });
  game.addEventListener('lostpointercapture', () => {
    drag = false;
    p.steerX = p.steerY = 0;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !loop.paused && p.active) panel(true);
  });
  byId('resume').onclick = () => panel(false);
  byId('photo').onclick = togglePhoto;
  function slider(
    section: string,
    name: Exclude<keyof Settings, 'reduced'>,
    title: string,
    lo = 0,
    hi = 1,
    step = 0.01,
  ) {
    const label = document.createElement('label');
    label.textContent = title;
    const input = document.createElement('input');
    Object.assign(input, {
      type: 'range',
      min: String(lo),
      max: String(hi),
      step: String(step),
      value: String(settings[name]),
    });
    function tick() {
      const percent = ((input.valueAsNumber - lo) / (hi - lo)) * 100;
      input.style.setProperty('--level', `${percent}%`);
      input.title = hi === 1 ? `${Math.round(percent)}%` : input.value;
    }
    tick();
    input.oninput = () => {
      tick();
      settings[name] = input.valueAsNumber;
      if (name === 'masterVolume') {
        remembered = settings.masterVolume || remembered;
        soundIcon();
      }
      changed(name);
    };
    label.append(input);
    byId(section).append(label);
  }
  slider('tuning', 'fov', 'Field of view', 40, 78, 1);
  slider('tuning', 'sensitivity', 'Steering sensitivity', 0.45, 1.5);
  slider('tuning', 'hudScale', 'Instrument size', 0.75, 1.3);
  slider('volume', 'masterVolume', 'Master');
  slider('volume', 'engines', 'Engines');
  slider('volume', 'effects', 'Effects');
  slider('volume', 'ambience', 'Ambience');
  slider('volume', 'music', 'Music');
  const reduced = byId('reduced') as HTMLInputElement;
  reduced.checked = settings.reduced;
  reduced.onchange = () => {
    settings.reduced = reduced.checked;
    document.body.classList.toggle('reduced', settings.reduced);
    changed('reduced');
  };
  const quality = byId('quality') as HTMLSelectElement;
  quality.value = String(settings.quality);
  quality.onchange = () => {
    settings.quality = Number(quality.value);
    changed('quality');
  };
  byId('fallback').hidden = backend === 'webgpu';
  byId('credits').textContent =
    `Somewhere in the Clouds · Original procedural models and sound · Three.js · ${backend}`;
  void fetch(`${import.meta.env.BASE_URL}credits.json`)
    .then((r) => r.json())
    .then((data) => {
      for (const item of data.required ?? [])
        byId('credits').append(document.createElement('br'), item.credit);
    });
  let lastConfirm = false,
    dim = false;
  function overlay(camera: import('three/webgpu').PerspectiveCamera) {
    if (!loaded) return;
    const pad = navigator.getGamepads?.()[0];
    const confirm = Boolean(pad?.buttons[0]?.pressed);
    if (confirm && !lastConfirm) {
      if (lost) reset(false);
      else if (title && !menu) launch('accelerate');
    }
    lastConfirm = confirm;
    if (title) return;
    if (p.deathTime >= 1.15 && !lost) {
      lost = loop.paused = true;
      byId('cause').textContent =
        p.contactKind === 'aircraft'
          ? 'Midair collision'
          : p.contactKind === 'ground'
            ? 'Hard landing'
            : 'Airframe wrecked';
      reveal(loss, true);
      byId('retry').focus();
    }
    if (requested) {
      snap();
      requested = false;
    }
    const faded = hide || photo || p.deathTime > 0.55;
    if (dim !== faded) {
      dim = faded;
      instruments.classList.toggle('dim', faded);
    }
    // The pause sheet retains the last painted instruments. Photo mode and
    // the loss screen still need their visibility transition while paused.
    if (!faded && !loop.paused) hud.draw(camera);
  }
  return {
    get title() {
      return title;
    },
    get photoRequested() {
      // Draw a fresh frame immediately before reading the GPU canvas in snap().
      return requested;
    },
    prepare() {
      // Rasterize the controls under the opaque loading artwork. The overlay
      // is inert and never receives focus during the renderer warm-up.
      pause.inert = true;
      pause.classList.add('preparing');
      pause.hidden = false;
    },
    prepareInstruments(camera: import('three/webgpu').PerspectiveCamera) {
      // A clean capture can be taken before a CSS fade has finished.
      if (!hide) hud.draw(camera);
    },
    overlay,
    ready(skip: boolean, camera: import('three/webgpu').PerspectiveCamera) {
      pause.hidden = true;
      pause.classList.remove('preparing');
      loaded = true;
      title = loop.paused = !skip;
      byId('progress').classList.add('done');
      byId('progress').inert = true;
      byId('menu').hidden = byId('tools').hidden = false;
      byId('scenic').hidden = !p.canTour;
      soundIcon();
      if (skip) {
        cover.hidden = true;
        game.focus();
        overlay(camera);
      }
    },
  };
}
