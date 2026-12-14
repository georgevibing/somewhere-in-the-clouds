import { describe, expect, it } from 'vitest';
import { AXIS_DEADZONE, DEFAULT_BINDINGS, heldActions, Input } from '../../src/core/input';

const pad = (buttons: number[] = [], axes: number[] = [0, 0]) => ({
  buttons: Array.from({ length: 17 }, (_, i) => buttons.includes(i)),
  axes,
});

describe('input actions', () => {
  it('maps keyboard keys to actions', () => {
    const held = heldActions(DEFAULT_BINDINGS, new Set(['KeyD', 'Space']), []);
    expect([...held].sort()).toEqual(['boost', 'move_right']);
  });

  it('maps gamepad buttons and sticks past the dead zone', () => {
    expect(heldActions(DEFAULT_BINDINGS, new Set(), [pad([0])]).has('boost')).toBe(true);
    const stick = (v: number) => heldActions(DEFAULT_BINDINGS, new Set(), [pad([], [v, 0])]);
    expect(stick(-0.9).has('move_left')).toBe(true);
    expect(stick(AXIS_DEADZONE / 2).has('move_right')).toBe(false);
  });

  it('reports presses once and holds from code (autopilot)', () => {
    const input = new Input({ read: () => ({ keys: new Set<string>(), pads: [] }) });
    input.hold('boost', true);
    input.update();
    expect(input.justPressed('boost')).toBe(true);
    input.update();
    expect(input.justPressed('boost')).toBe(false);
    expect(input.isDown('boost')).toBe(true);
    input.hold('boost', false);
    input.hold('move_left', true);
    input.update();
    expect(input.axis('move_left', 'move_right')).toBe(-1);
  });
});
