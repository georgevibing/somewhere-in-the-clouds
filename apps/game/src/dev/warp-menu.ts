import type { Section } from '../core/sections';
import type { DevContext } from './index';

const STYLE = `
#dev-warp{position:fixed;inset:0;display:none;place-items:center;background:rgb(0 0 0/.55);
  font:14px/1.4 system-ui,sans-serif;color:#eee;z-index:10}
#dev-warp.open{display:grid}
#dev-warp .panel{background:#16181d;border:1px solid #333;border-radius:8px;padding:12px 0;
  min-width:min(420px,calc(100vw - 32px));max-height:80vh;overflow:auto}
#dev-warp h2{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#999;margin:8px 16px 4px}
#dev-warp .part{font-size:11px;color:#777;margin:6px 16px 2px}
#dev-warp button{display:block;width:100%;text-align:left;background:none;border:0;color:inherit;
  font:inherit;padding:6px 16px;cursor:pointer}
#dev-warp button small{display:block;color:#888}
#dev-warp button[aria-selected=true]{background:#2b4a6e}
#dev-warp .hint{font-size:11px;color:#777;margin:8px 16px 0}`;

/** Reloads the page at a section: every warp is a clean start. Keeps route / webgl flags. */
export function warpTo(id: string): void {
  const q = new URLSearchParams(location.search);
  for (const k of ['autopilot', 'capture', 'at', 'quit-after']) q.delete(k);
  q.set('warp', id);
  location.search = q.toString();
}

/**
 * The dev warp menu: F9 lists every registered section grouped by act (story order); Up / Down,
 * Enter or a click warps there, Esc / F9 closes. The world pauses while it is open. F9 is read
 * raw, not as an input action: it is not a game control and must not appear in rebinding.
 */
export function installWarpMenu(ctx: DevContext): void {
  const style = document.createElement('style');
  style.textContent = STYLE;
  document.head.append(style);

  const root = document.createElement('div');
  root.id = 'dev-warp';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'Warp to section');
  const panel = document.createElement('div');
  panel.className = 'panel';
  root.append(panel);
  document.body.append(root);

  const buttons: { section: Section; el: HTMLButtonElement }[] = [];
  for (const act of ctx.registry.acts) {
    const h = document.createElement('h2');
    h.textContent = act.title;
    panel.append(h);
    let part = '';
    for (const s of ctx.registry.all.filter((x) => x.act === act.id)) {
      if (s.part !== part) {
        part = s.part;
        const p = document.createElement('div');
        p.className = 'part';
        p.textContent = part;
        panel.append(p);
      }
      const el = document.createElement('button');
      el.dataset.section = s.id;
      el.textContent = `${s.title}  (${s.id})`;
      const about = document.createElement('small');
      about.textContent = s.about;
      el.append(about);
      el.addEventListener('click', () => warpTo(s.id));
      panel.append(el);
      buttons.push({ section: s, el });
    }
  }
  const hint = document.createElement('div');
  hint.className = 'hint';
  hint.textContent = 'Up / Down, Enter to warp, Esc or F9 to close';
  panel.append(hint);

  let selected = Math.max(
    0,
    buttons.findIndex((b) => b.section.id === ctx.section.id),
  );
  const select = (i: number) => {
    selected = (i + buttons.length) % buttons.length;
    buttons.forEach((b, j) => {
      b.el.setAttribute('aria-selected', String(j === selected));
    });
    buttons[selected]?.el.scrollIntoView({ block: 'nearest' });
  };
  let wasPaused = false;
  const setOpen = (open: boolean) => {
    if (open) wasPaused = ctx.loop.paused;
    root.classList.toggle('open', open);
    ctx.loop.paused = open || wasPaused;
    if (open) select(selected);
  };

  window.addEventListener(
    'keydown',
    (e) => {
      const open = root.classList.contains('open');
      if (e.code === 'F9') {
        setOpen(!open);
      } else if (!open) {
        return;
      } else if (e.code === 'ArrowDown') {
        select(selected + 1);
      } else if (e.code === 'ArrowUp') {
        select(selected - 1);
      } else if (e.code === 'Enter') {
        const b = buttons[selected];
        if (b) warpTo(b.section.id);
      } else if (e.code === 'Escape') {
        setOpen(false);
      } else {
        return;
      }
      // The menu owns these keys while open; gameplay input never sees them.
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    { capture: true },
  );
}
