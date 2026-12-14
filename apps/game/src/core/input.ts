/**
 * Input as named actions. Gameplay asks `isDown('boost')`, never for a key: rebinding, gamepads,
 * the autopilot and touch controls all feed the same actions.
 */
export const ACTIONS = [
  'move_left',
  'move_right',
  'move_up',
  'move_down',
  'boost',
  'accelerate',
  'slow',
  'repair',
  'camera',
  'tour',
  'interact',
  'pause',
] as const;
export type Action = (typeof ACTIONS)[number];

export interface Binding {
  /** KeyboardEvent.code values (layout independent: KeyA is the same key on AZERTY). */
  keys: readonly string[];
  /** Standard-mapping gamepad button indices (https://w3c.github.io/gamepad/#remapping). */
  buttons: readonly number[];
  axis?: { index: number; sign: 1 | -1 };
}

export const DEFAULT_BINDINGS: Readonly<Record<Action, Binding>> = {
  move_left: { keys: ['KeyA', 'ArrowLeft'], buttons: [14], axis: { index: 0, sign: -1 } },
  move_right: { keys: ['KeyD', 'ArrowRight'], buttons: [15], axis: { index: 0, sign: 1 } },
  move_up: { keys: ['ArrowUp'], buttons: [12], axis: { index: 1, sign: -1 } },
  move_down: { keys: ['ArrowDown'], buttons: [13], axis: { index: 1, sign: 1 } },
  accelerate: { keys: ['KeyW'], buttons: [7] },
  slow: { keys: ['KeyS'], buttons: [6] },
  repair: { keys: ['Digit1'], buttons: [1] },
  camera: { keys: ['Digit3', 'KeyC'], buttons: [3] },
  boost: { keys: ['Space'], buttons: [0] },
  tour: { keys: ['KeyT'], buttons: [8] },
  interact: { keys: ['KeyE', 'Digit2'], buttons: [2] },
  pause: { keys: ['Escape'], buttons: [9] },
};

export const AXIS_DEADZONE = 0.35;

export interface PadState {
  buttons: readonly boolean[];
  axes: readonly number[];
}

/** Pure mapping from device state to held actions (unit tested). */
export function heldActions(
  bindings: Readonly<Record<Action, Binding>>,
  keys: ReadonlySet<string>,
  pads: readonly PadState[],
): Set<Action> {
  const held = new Set<Action>();
  for (const action of ACTIONS) {
    const b = bindings[action];
    if (b.keys.some((k) => keys.has(k))) held.add(action);
    for (const pad of pads) {
      if (b.buttons.some((i) => pad.buttons[i] === true)) held.add(action);
      const a = b.axis;
      if (a && (pad.axes[a.index] ?? 0) * a.sign > AXIS_DEADZONE) held.add(action);
    }
  }
  return held;
}

/** The keys of every binding (a browser adapter swallows only these, e.g. arrows scrolling). */
export function boundKeys(bindings: Readonly<Record<Action, Binding>>): Set<string> {
  return new Set(ACTIONS.flatMap((a) => bindings[a].keys));
}

/** What the devices report this step. Platform adapters (src/platform) implement the source. */
export interface DeviceState {
  keys: ReadonlySet<string>;
  pads: readonly PadState[];
}

export interface DeviceSource {
  read(): DeviceState;
}

/** The action state gameplay reads; devices come in through a DeviceSource. */
export class Input {
  private readonly virtual = new Set<Action>();
  private readonly taps = new Set<Action>();
  private held = new Set<Action>();
  private prev = new Set<Action>();

  constructor(
    private readonly source: DeviceSource,
    private readonly bindings: Readonly<Record<Action, Binding>> = DEFAULT_BINDINGS,
  ) {}

  /** Samples the devices. Call once per simulation step, before gameplay reads actions. */
  update(): void {
    const { keys, pads } = this.source.read();
    this.prev = this.held;
    this.held = heldActions(this.bindings, keys, pads);
    for (const a of this.virtual) this.held.add(a);
    for (const a of this.taps) this.held.add(a);
    this.taps.clear();
  }

  isDown(action: Action): boolean {
    return this.held.has(action);
  }

  justPressed(action: Action): boolean {
    return this.held.has(action) && !this.prev.has(action);
  }

  /** -1..1 from a pair of actions (move_left / move_right). */
  axis(negative: Action, positive: Action): number {
    return (this.isDown(positive) ? 1 : 0) - (this.isDown(negative) ? 1 : 0);
  }

  /** Holds or releases an action from code: the autopilot, touch buttons, tests. */
  hold(action: Action, down: boolean): void {
    if (down) this.virtual.add(action);
    else this.virtual.delete(action);
  }

  /** One simulation step even if the pointer was released before the next tick. */
  tap(action: Action): void {
    this.taps.add(action);
  }

  clearVirtual(): void {
    this.taps.clear();
    this.virtual.clear();
  }
}
