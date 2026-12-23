/**
 * Names beside marks that stand close together: each keeps to the reading side of its own stem, on one line. Placed from
 * the last to the first, one takes a step further from the marks than any later one it would touch, so no stem runs
 * through a name.
 */
export interface OnStairs {
  /** Where the mark stands. */
  x: number;
  /** Where its name starts, and how wide it is. */
  start: number;
  width: number;
  /** How many steps its name fills, one where it is one line. */
  tall?: number;
}

/** Which step each name stands on, nothing being nearest the marks. They come in the order of their marks. */
export function nameSteps(names: readonly OnStairs[], gap = 8): number[] {
  const steps = names.map(() => 0);
  for (let i = names.length - 1; i >= 0; i -= 1) {
    const { start, width } = names[i]!;
    for (let j = i + 1; j < names.length; j += 1) {
      const later = names[j]!;
      if (Math.min(later.x, later.start) < start + width + gap) steps[i] = Math.max(steps[i]!, steps[j]! + (later.tall ?? 1));
    }
  }
  return steps;
}
