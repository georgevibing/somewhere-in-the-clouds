// The previous default (High) shares its saved value with Auto so existing
// players benefit on reload. Fixed High uses 4 to preserve saved Ultra (3).
export const AUTO = 2;
const levels = [
  // Pixels, maximum CSS pixel ratio, cloud steps, fallback steps, GI scale and samples.
  { pixels: 540_000, ratio: 0.65, sky: 26, fallback: 16, gi: 0.24, slices: 1, steps: 3 },
  { pixels: 880_000, ratio: 0.83, sky: 36, fallback: 21, gi: 0.28, slices: 2, steps: 3 },
  { pixels: 1_330_000, ratio: 1, sky: 48, fallback: 28, gi: 0.33, slices: 2, steps: 4 },
  { pixels: 2_073_600, ratio: 1.25, sky: 68, fallback: 36, gi: 0.4, slices: 3, steps: 4 },
  { pixels: 8_294_400, ratio: 1.75, sky: 126, fallback: 54, gi: 0.5, slices: 3, steps: 8 },
] as const;
const HIGH = levels[3];
// Even short-lived full-resolution targets add up on a high-DPR phone.
const touchLevels = levels.map((level) => ({
  ...level,
  pixels: Math.min(level.pixels, 540_000),
  ratio: Math.min(level.ratio, 1.25),
}));

export function drawingRatio(
  level: { pixels: number; ratio: number },
  width: number,
  height: number,
  dpr: number,
) {
  return Math.min(dpr, level.ratio, Math.sqrt(level.pixels / Math.max(1, width * height)));
}

/** Adjust in discrete steps to avoid reallocating all render targets on every slow frame. */
export class FrameBudget {
  private index = 3;
  private frames = 0;
  private elapsed = 0;
  private steady = 0;
  private probation = 0;
  private recovery = 5;
  private automatic = true;

  constructor(private readonly touch = false) {}

  get level() {
    return (this.touch ? touchLevels : levels)[this.index] ?? HIGH;
  }

  select(quality: number) {
    this.index = [0, 1, 3, 4, 3][quality] ?? 3;
    this.automatic = quality === AUTO;
    if (this.touch && this.automatic) this.index = 2;
    this.elapsed = this.frames = this.steady = this.probation = 0;
    this.recovery = 5;
  }

  /** Seconds between successive real flight frames. Ignore isolated stalls and tab switches. */
  sample(seconds: number) {
    if (!this.automatic || seconds <= 0 || seconds >= 0.25) return false;
    this.frames++;
    this.elapsed += Math.min(0.06, seconds);
    if (this.elapsed < 0.55 || this.frames < 10) return false;
    const mean = this.elapsed / this.frames;
    const span = this.elapsed;
    this.frames = this.elapsed = 0;
    if (mean > 1 / 54 && this.index > 0) {
      // Back off for longer after a failed attempt to restore detail.
      if (this.probation > 0) this.recovery = Math.min(60, this.recovery * 3);
      this.steady = this.probation = 0;
      this.index = Math.max(0, this.index - (mean > 1 / 32 ? 2 : 1));
      return true;
    }
    this.probation = Math.max(0, this.probation - span);
    if (this.index >= (this.touch ? 2 : 3)) return false;
    this.steady = mean <= 1 / 58 ? this.steady + span : 0;
    if (this.steady < this.recovery) return false;
    this.index++;
    this.steady = 0;
    this.probation = 2;
    return true;
  }
}
