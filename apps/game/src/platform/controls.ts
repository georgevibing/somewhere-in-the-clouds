import type { FixedStepLoop } from '../core/loop';
import type { Settings } from '../core/settings';
import type { instruments } from '../features/hud/instruments';
import type { Player } from '../features/player/player';
import type { AudioService } from './audio';

export const byId = (id: string) => document.getElementById(id) as HTMLElement;
export function controls(
  loop: FixedStepLoop,
  p: Player,
  audio: AudioService,
  settings: Settings,
  hud: ReturnType<typeof instruments>,
  changed: () => void,
  backend: string,
) {
  let hide = new URLSearchParams(location.search).has('clean'),
    photo = false,
    drag = false;
  let startX = 0,
    startY = 0;
  const pause = byId('pause');
  const panel = (show: boolean) => {
    pause.hidden = !show;
    loop.paused = show;
    audio.chime();
    if (show) byId('resume').focus();
    else byId('game').focus();
  };
  function togglePhoto() {
    if (photo) {
      photo = false;
      loop.paused = false;
      return;
    }
    panel(false);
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
  }
  let requested = false;
  function key(e: KeyboardEvent) {
    if (e.repeat) return;
    audio.unlock();
    if (photo) {
      if (e.code === 'KeyP' || e.code === 'Escape') togglePhoto();
      if (e.code === 'Enter') requested = true;
      return;
    }
    if (e.code === 'Escape') {
      panel(!!pause.hidden);
      return;
    }
    if (loop.paused) return;
    if (e.code === 'KeyP') togglePhoto();
    if (e.code === 'KeyH') hide = !hide;
    if (e.code === 'KeyF') {
      if (document.fullscreenElement) void document.exitFullscreen();
      else void document.documentElement.requestFullscreen().catch(() => {});
    }
  }
  window.addEventListener('keydown', key);
  const game = byId('game');
  game.addEventListener('pointerdown', (e) => {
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
  byId('restart').onclick = () => location.reload();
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
    input.oninput = () => {
      settings[name] = input.valueAsNumber;
      changed();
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
    changed();
  };
  const quality = byId('quality') as HTMLSelectElement;
  quality.value = String(settings.quality);
  quality.onchange = () => {
    settings.quality = Number(quality.value);
    changed();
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
  return (camera: import('three/webgpu').PerspectiveCamera) => {
    if (requested) {
      snap();
      requested = false;
    }
    byId('hud').hidden = hide || photo;
    if (!hide && !photo) hud.draw(camera);
  };
}
