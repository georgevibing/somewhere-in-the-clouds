import type { Settings } from '../core/settings';

/** CSS handles travel and hover. Replay the spring on activation even when
 * a keyboard or a quick pointer tap presses and releases in the same frame. */
export function menuMotion(settings: Settings) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const springs = new WeakMap<Element, Animation>();
  const kick = (el: Element, frames: Keyframe[], duration: number) => {
    springs.get(el)?.cancel();
    if (reduced.matches || settings.reduced) return;
    springs.set(el, el.animate(frames, { duration, easing: 'ease-out' }));
  };
  for (const button of document.querySelectorAll('.screen button')) {
    button.addEventListener(
      'click',
      () => {
        kick(
          button,
          [
            { scale: '0.93 0.85' },
            { scale: '1.05 1.09', offset: 0.44 },
            { scale: '0.99 0.98', offset: 0.8 },
            { scale: '1' },
          ],
          285,
        );
        const icon = button.querySelector('svg');
        if (icon)
          kick(
            icon,
            [
              { rotate: '-13deg', scale: '0.8' },
              { rotate: '10deg', scale: '1.32', offset: 0.48 },
              { rotate: '0deg', scale: '1' },
            ],
            330,
          );
      },
      { capture: true },
    );
  }
  const notice = document.getElementById('notice');
  if (notice) {
    new MutationObserver(() =>
      kick(
        notice,
        [
          { translate: '0 1.2em', scale: '0.8' },
          { translate: '0 -0.16em', scale: '1.04', offset: 0.11 },
          { translate: 'none', scale: '1', offset: 0.2 },
          { translate: 'none', scale: '1', offset: 0.8 },
          { translate: '0 0.6em', scale: '0.94' },
        ],
        1600,
      ),
    ).observe(notice, { childList: true });
  }
}
