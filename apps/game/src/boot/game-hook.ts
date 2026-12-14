/**
 * `window.__game`: the read-only state the smoke tests and tools/capture.mjs poll. Present in
 * every build (it is a few fields); the dev harness adds `advanceTo` in dev builds only.
 */
export interface GameHook {
  /** True once the section is built, started and has rendered its first frame. */
  ready: boolean;
  /** True when the autopilot finished or --quit-after elapsed (the web's "quit"). */
  done: boolean;
  section: string;
  beat: string;
  /** Simulation seconds since the section started. */
  time: number;
  /** The player's x on the gameplay plane. */
  x: number;
  backend: string;
  z?: number;
  y?: number;
  heading?: number;
  speed?: number;
  health?: number;
  cloud?: number;
  draws?: number;
  triangles?: number;
  /** Every route line so far (recorded even without ?route=1). */
  route: string[];
  /** Dev builds, capture mode: step the sim to game time `t`, render, resolve once presented. */
  advanceTo?: (t: number) => Promise<void>;
}

declare global {
  interface Window {
    __game?: GameHook;
  }
}
