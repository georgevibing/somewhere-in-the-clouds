import { describe, expect, it } from 'vitest';
import { checkExpect, type SectionData, SectionRegistry } from '../../src/core/sections';
import data from '../../src/features/sections/sections.json';

const registry = new SectionRegistry(data as SectionData);

describe('the section registry', () => {
  it('loads the game registry: unique ids, known acts, act-prefixed ids', () => {
    expect(registry.all.length).toBeGreaterThan(0);
    for (const s of registry.all) expect(s.id.startsWith(`${s.act}.`)).toBe(true);
  });

  it('starts at the first story section', () => {
    expect(registry.first().id).toBe(registry.all[0]?.id);
  });

  it('builds start requests with the sections played before', () => {
    const ids = registry.all.map((s) => s.id);
    const last = ids[ids.length - 1] as string;
    expect(registry.startRequest(last).completed).toEqual(ids.slice(0, -1));
    expect(registry.before(ids[0] as string)).toEqual([]);
  });

  it('rejects duplicates, unknown acts and bad ids', () => {
    const base = data.sections[0] as SectionData['sections'][number];
    const acts = [{ id: 'act1', title: 'A', story: true }];
    expect(() => new SectionRegistry({ acts, sections: [base, base] })).toThrow(/duplicate/);
    expect(() => new SectionRegistry({ acts: [], sections: [base] })).toThrow(/unknown act/);
    expect(() => new SectionRegistry({ acts, sections: [{ ...base, id: 'x.y' }] })).toThrow(
      /must start/,
    );
    expect(() => registry.require('act9.nowhere')).toThrow(/unknown section/);
  });

  it('checks expect blocks', () => {
    expect(checkExpect({ beat: 'A', min_x: 1, max_x: 3 }, { beat: 'A', x: 2 })).toEqual([]);
    expect(checkExpect({ beat: 'A', min_x: 1 }, { beat: 'B', x: 0 })).toHaveLength(2);
  });
});
