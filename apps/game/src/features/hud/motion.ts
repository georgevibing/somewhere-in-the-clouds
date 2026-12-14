const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** A short mechanical overshoot with a hard rest. Clamp elapsed time before
 * evaluating so steps that skip the animation always land on the detent. */
export function settle(t: number) {
  const x = clamp(t) - 1;
  return 1 + x * x * (2.38 * x + 1.38);
}

export function compress(t: number) {
  if (t <= 0.06) return -0.15 * Math.sin(clamp(t / 0.06) * Math.PI * 0.5);
  const x = clamp((t - 0.06) / 0.29);
  return -0.15 * (1 - x) ** 2 * Math.cos(x * 2.45 * Math.PI);
}

export function motion() {
  // Start at rest for warp and inspection shots. Only a player action winds
  // the entrance sequence, and the rest of the flight can continue during it.
  let age = 1;
  const keys = [1, 1, 1, 1];
  return {
    enter() {
      age = 0;
      keys.fill(1);
    },
    press(index: number) {
      keys[index] = 0;
    },
    step(dt: number) {
      age = Math.min(1, age + dt);
      for (let i = 0; i < keys.length; i++) keys[i] = Math.min(1, (keys[i] ?? 1) + dt);
    },
    keyTime: (index: number) => keys[index] ?? 1,
    progress: (delay: number) => clamp((age - delay) / 0.43),
  };
}
