import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/events';
import { parseLaunch } from '../../src/core/launch';
import { ROUTE_END, RouteLog, routeLine } from '../../src/core/route';
import { JsonSlot, memoryStore } from '../../src/core/storage';

describe('the event bus', () => {
  it('delivers typed payloads and unsubscribes', () => {
    const bus = new EventBus<{ hit: { damage: number } }>();
    const got: number[] = [];
    const off = bus.on('hit', ({ damage }) => got.push(damage));
    bus.emit('hit', { damage: 2 });
    off();
    bus.emit('hit', { damage: 5 });
    expect(got).toEqual([2]);
  });
});

describe('launch options', () => {
  it('parses the shared option names', () => {
    const o = parseLaunch('?warp=act1.cliff&autopilot=1&route=1&capture=1&at=1,2.5&fixed-fps=60');
    expect(o).toMatchObject({ warp: 'act1.cliff', autopilot: true, route: true, capture: true });
    expect(o.at).toEqual([1, 2.5]);
    expect(o.fixedFps).toBe(60);
    expect(parseLaunch('')).toMatchObject({
      warp: null,
      autopilot: false,
      at: [],
      quitAfter: null,
    });
  });
});

describe('the route log', () => {
  it('writes the greppable format', () => {
    expect(routeLine('act1.meadow', 'MEADOW', 1.5, 2)).toBe(
      '[route] section=act1.meadow beat=MEADOW t=1.50 x=2.00',
    );
    const printed: string[] = [];
    const log = new RouteLog(false, (l) => printed.push(l));
    log.end();
    expect(log.lines).toEqual([ROUTE_END]);
    expect(printed).toEqual([]);
  });
});

describe('json slots', () => {
  it('round-trips and falls back to defaults on corrupt or old data', () => {
    const store = memoryStore();
    const slot = new JsonSlot(store, 'k', { a: 1, b: 'x' });
    slot.save({ a: 2, b: 'y' });
    expect(slot.load()).toEqual({ a: 2, b: 'y' });
    store.set('k', '{not json');
    expect(slot.load()).toEqual({ a: 1, b: 'x' });
    expect(new JsonSlot(store, 'k', { a: 1 }, 2).load()).toEqual({ a: 1 });
  });
});
