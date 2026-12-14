/**
 * The section registry: every playable section in story order, as data
 * (src/features/sections/sections.json). The warp menu, `?warp=<id>` and the warp-tour smoke test
 * all read it, so a section that is not registered cannot be reached or tested.
 */
export interface SectionExpect {
  /** The director's beat right after the start request was applied. */
  beat?: string;
  min_x?: number;
  max_x?: number;
}

export interface Section {
  /** `act<N>.<name>`; also the `?warp=` value. */
  id: string;
  act: string;
  /** The sequence / beat group, shown as the category in the warp menu. */
  part: string;
  title: string;
  about: string;
  /** The scene builder the section runs in (src/features/sections/scenes.ts). */
  scene: string;
  /** The start request its director consumes, e.g. { x: 40 }. */
  start: Record<string, unknown>;
  expect: SectionExpect;
}

export interface Act {
  id: string;
  title: string;
  /** Story acts are in play order; dev acts (test levels) are listed after them. */
  story: boolean;
}

export interface SectionData {
  acts: Act[];
  sections: Section[];
}

/** What a director receives: the section's start data plus the ids played before it. */
export type StartRequest = Record<string, unknown> & { completed: string[] };

export class SectionRegistry {
  private readonly byId = new Map<string, Section>();

  constructor(private readonly data: SectionData) {
    const acts = new Set(data.acts.map((a) => a.id));
    for (const s of data.sections) {
      if (this.byId.has(s.id)) throw new Error(`section ${s.id}: duplicate id`);
      if (!acts.has(s.act)) throw new Error(`section ${s.id}: unknown act ${s.act}`);
      if (!s.id.startsWith(`${s.act}.`))
        throw new Error(`section ${s.id}: id must start with ${s.act}.`);
      this.byId.set(s.id, s);
    }
    if (data.sections.length === 0) throw new Error('the registry has no sections');
  }

  get all(): readonly Section[] {
    return this.data.sections;
  }

  get acts(): readonly Act[] {
    return this.data.acts;
  }

  get(id: string): Section | undefined {
    return this.byId.get(id);
  }

  require(id: string): Section {
    const s = this.byId.get(id);
    if (!s)
      throw new Error(`unknown section "${id}"; registered: ${[...this.byId.keys()].join(', ')}`);
    return s;
  }

  first(): Section {
    const story = this.data.sections.find((s) => this.isStory(s));
    return story ?? (this.data.sections[0] as Section);
  }

  /** Ids of every story section before `id` (the "everything before was played" state). */
  before(id: string): string[] {
    const target = this.require(id);
    if (!this.isStory(target)) return [];
    const out: string[] = [];
    for (const s of this.data.sections) {
      if (s.id === id) break;
      if (this.isStory(s)) out.push(s.id);
    }
    return out;
  }

  /** The start request a director receives for `id`. */
  startRequest(id: string): StartRequest {
    return { ...this.require(id).start, completed: this.before(id) };
  }

  private isStory(s: Section): boolean {
    return this.data.acts.find((a) => a.id === s.act)?.story ?? false;
  }
}

/** Checks a section's `expect` against the running state; returns the failures (empty = pass). */
export function checkExpect(expect: SectionExpect, state: { beat: string; x: number }): string[] {
  const fails: string[] = [];
  if (expect.beat !== undefined && state.beat !== expect.beat)
    fails.push(`beat ${state.beat} != ${expect.beat}`);
  if (expect.min_x !== undefined && state.x < expect.min_x)
    fails.push(`x ${state.x.toFixed(2)} < min_x ${expect.min_x}`);
  if (expect.max_x !== undefined && state.x > expect.max_x)
    fails.push(`x ${state.x.toFixed(2)} > max_x ${expect.max_x}`);
  return fails;
}
