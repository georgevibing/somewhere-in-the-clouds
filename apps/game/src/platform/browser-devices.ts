import type { DeviceSource, DeviceState, PadState } from '../core/input';

/** Keyboard (KeyboardEvent.code) and the Gamepad API as the DeviceSource of core Input. */
export class BrowserDevices implements DeviceSource {
  private readonly taps = new Set<string>();
  private readonly keys = new Set<string>();
  private readonly offs: (() => void)[] = [];

  /** `swallow`: keys whose browser default (scrolling) is prevented, i.e. the bound ones. */
  constructor(target: Window, swallow: ReadonlySet<string>) {
    const down = (e: KeyboardEvent) => {
      if (!swallow.has(e.code) || (e.target instanceof HTMLElement && e.target.closest('article')))
        return;
      if (!e.repeat) this.taps.add(e.code);
      e.preventDefault();
      this.keys.add(e.code);
    };
    const up = (e: KeyboardEvent) => this.keys.delete(e.code);
    const blur = () => {
      this.keys.clear();
      this.taps.clear();
    }; // a key released while unfocused never sends keyup
    target.addEventListener('keydown', down);
    target.addEventListener('keyup', up);
    target.addEventListener('blur', blur);
    this.offs.push(
      () => target.removeEventListener('keydown', down),
      () => target.removeEventListener('keyup', up),
      () => target.removeEventListener('blur', blur),
    );
  }

  read(): DeviceState {
    const pads: PadState[] = [];
    for (const p of navigator.getGamepads?.() ?? []) {
      if (p?.connected) pads.push({ buttons: p.buttons.map((b) => b.pressed), axes: p.axes });
    }
    if (!this.taps.size) return { keys: this.keys, pads };
    const keys = new Set([...this.keys, ...this.taps]);
    this.taps.clear();
    return { keys, pads };
  }

  dispose(): void {
    for (const off of this.offs) off();
  }
}
