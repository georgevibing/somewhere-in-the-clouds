import { expect, it } from 'vitest';
import { Input } from '../../src/core/input';
import { Player } from '../../src/features/player/player';
import data from '../../src/features/sections/sections.json';

const controls = () => new Input({ read: () => ({ keys: new Set<string>(), pads: [] }) });
for (const s of data.sections)
  it(`can dock from ${s.id}`, () => {
    const p = new Player(),
      i = controls();
    p.placeAt({ ...s.start, completed: [] });
    i.hold('interact', true);
    for (let tick = 0; tick < 3600 && !p.docked; tick++) {
      i.update();
      p.step(1 / 60, i, tick / 60);
    }
    expect(p.distance).toBeLessThan(17);
    expect(p.docked).toBe(true);
  });
it('prevents a boosted ship tunneling through a thin wall', () => {
  const p = new Player([{ x: 0, y: 0, z: -25, w: 15, h: 40, d: 0.05 }]),
    i = controls();
  p.placeAt({ x: 0, y: 0, z: 0, heading: 0, completed: [] });
  i.hold('boost', true);
  for (let tick = 0; tick < 100; tick++) {
    i.update();
    p.step(1 / 60, i, tick / 60);
    expect(p.pos.z).toBeGreaterThan(-25);
  }
  expect(p.health).toBeLessThan(1);
  expect(p.steam).toBeLessThan(1);
});
