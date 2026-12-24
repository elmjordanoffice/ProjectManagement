/** The parts of the commitments planned to have started by now, in the order they are drawn and asked for by. */
export type WorkPartKind = 'done' | 'onTrack' | 'late' | 'atRisk';
export const WORK_PARTS: readonly WorkPartKind[] = ['done', 'onTrack', 'late', 'atRisk'];

/**
 * Widths in proportion to the counts, with every part that holds something at least `min` wide so
 * one late commitment among a hundred still shows. When even the minimums do not fit, parts share
 * the width equally.
 */
export function proportionalWidths(counts: readonly number[], available: number, min: number): number[] {
  const total = counts.reduce((a, b) => a + b, 0);
  if (total <= 0 || available <= 0) return counts.map(() => 0);
  const live = counts.map((c) => c > 0);
  const n = live.filter(Boolean).length;
  if (min * n >= available) return counts.map((c) => (c > 0 ? available / n : 0));
  const fixed = new Set<number>();
  for (;;) {
    const rest = available - fixed.size * min;
    const restTotal = counts.reduce((sum, c, i) => (live[i] && !fixed.has(i) ? sum + c : sum), 0);
    const widths = counts.map((c, i) => (!live[i] ? 0 : fixed.has(i) ? min : (rest * c) / restTotal));
    const short = widths.findIndex((w, i) => live[i] && !fixed.has(i) && w < min);
    if (short < 0) return widths;
    fixed.add(short);
  }
}
