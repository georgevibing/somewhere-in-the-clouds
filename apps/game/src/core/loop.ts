/**
 * Fixed-step simulation with interpolated rendering
 * (https://gafferongames.com/post/fix_your_timestep/). Gameplay only ever sees SIM_DT, so it
 * behaves the same at 30, 60 or 144 Hz and captures are deterministic.
 */
export const SIM_HZ = 60;
export const SIM_DT = 1 / SIM_HZ;
/** Longest wall-clock frame the sim catches up on (a tab switch must not fast-forward the game). */
export const MAX_FRAME = 0.25;

export class FixedStepLoop {
  /** Simulation steps run since the start. Time is derived from it, so it never drifts. */
  steps = 0;
  /** While paused the sim does not step; the last frame keeps rendering. */
  paused = false;
  private acc = 0;

  constructor(
    private readonly step: (dt: number, t: number) => void,
    private readonly render: (alpha: number) => void,
  ) {}

  get time(): number {
    return this.steps * SIM_DT;
  }

  /** Real-time driving: feed the elapsed seconds since the last frame. */
  frame(elapsed: number): void {
    if (!this.paused) {
      this.acc += Math.min(Math.max(elapsed, 0), MAX_FRAME);
      while (this.acc >= SIM_DT) {
        this.tick();
        this.acc -= SIM_DT;
      }
    }
    this.render(this.acc / SIM_DT);
  }

  /** Deterministic driving (captures, tests): step until sim time reaches `t`, then render. */
  advanceTo(t: number): void {
    const target = Math.round(t * SIM_HZ);
    while (this.steps < target) this.tick();
    this.acc = 0;
    this.render(1);
  }

  private tick(): void {
    this.steps++;
    this.step(SIM_DT, this.time);
  }
}
