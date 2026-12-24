/**
 * The costs of a project month by month, newest first, and the months whose costs are still to come: every month after the
 * newest cost's own, up to this one. A project with no cost yet waits for no month, and a finished one for none either.
 */
export interface CostMonth<C> {
  /** "2027-02". */
  month: string;
  totalMinor: bigint;
  /** Newest first, as they came. */
  costs: C[];
}

export interface CostMonths<C> {
  months: CostMonth<C>[];
  /** The first and the last month with no cost yet, the same one where it is one. */
  awaited: { from: string; to: string } | null;
}

const next = (month: string) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 1)).toISOString().slice(0, 7);

export function costMonths<C extends { incurredOn: string; amountMinor: string }>(costs: readonly C[], { today, finished = false }: { today: string; finished?: boolean }): CostMonths<C> {
  const byMonth = new Map<string, CostMonth<C>>();
  for (const cost of costs) {
    const month = cost.incurredOn.slice(0, 7);
    const kept = byMonth.get(month) ?? { month, totalMinor: 0n, costs: [] };
    kept.totalMinor += BigInt(cost.amountMinor);
    kept.costs.push(cost);
    byMonth.set(month, kept);
  }
  const months = [...byMonth.values()].sort((a, b) => b.month.localeCompare(a.month));
  const newest = months[0]?.month;
  const now = today.slice(0, 7);
  return { months, awaited: newest && !finished && newest < now ? { from: next(newest), to: now } : null };
}
