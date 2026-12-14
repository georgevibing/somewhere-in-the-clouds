import type { GameHook } from '../boot/game-hook';
import type { Input } from '../core/input';
import type { LaunchOptions } from '../core/launch';
import type { FixedStepLoop } from '../core/loop';
import type { RouteLog } from '../core/route';
import type { Section, SectionRegistry } from '../core/sections';
import { startAutopilot } from './autopilot';
import { installCapture } from './capture';
import { installWarpMenu } from './warp-menu';

/** Marker string tools/check-dist.mjs looks for: it must never appear in a production bundle. */
export const DEV_HARNESS_MARKER = 'dev-harness:installed';

export interface DevContext {
  launch: LaunchOptions;
  registry: SectionRegistry;
  section: Section;
  loop: FixedStepLoop;
  input: Input;
  route: RouteLog;
  game: GameHook;
  /** Runs `hook(t)` at the start of every simulation step. */
  onStep(hook: (t: number) => void): void;
  /** Stops the loop and marks the game done (the web's "quit"). */
  quit(): void;
}

/** Loaded only in dev builds (dynamic import behind import.meta.env.DEV in boot/main.ts). */
export function installDev(ctx: DevContext): void {
  console.debug(DEV_HARNESS_MARKER);
  installWarpMenu(ctx);
  installCapture(ctx);
  if (ctx.launch.autopilot) startAutopilot(ctx);
}
