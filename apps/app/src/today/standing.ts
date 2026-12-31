import { isAtRisk, withOff, type DayOff, type Delivered, type Finish } from '@almodeer/domain';
import type { Commitment } from '../commitments/data';
import type { BudgetSummary } from '../status/data';

/** Go-live as its tile says it: one day, what it rests on, and how it stands to the contract's. `off`: the contract's own day, where that is a day off and `contract` the working day before it. */
export type GoLive =
  /** It went live; the day is null when none is recorded. */
  | { is: 'live'; on: string | null; days: number | null }
  | { is: 'delivered'; delivered: Delivered }
  | { is: 'lands'; on: string; days: number | null; basis: 'pace' | 'plan'; contract: string | null; off?: DayOff; plan: string | null; pace: string | null }
  /** Nothing says when: too little is done, or no work leads to it yet (`unlinked`). The contract's own day is all there is. */
  | { is: 'asked'; contract: string; off?: DayOff; unlinked?: true };

/** The pace so far says more than the plan does, so it is the day that is said wherever there is one. */
export function goLiveOf(finish: Finish | null): GoLive | null {
  if (!finish) return null;
  const { finished, delivered, atPace, restToPlan } = finish;
  const contract = finish.contract?.date ?? null;
  const own = withOff(finish.contract ?? {});
  if (finished) return { is: 'live', on: finished.on, days: finished.days };
  if (delivered) return { is: 'delivered', delivered };
  const lands = atPace ?? restToPlan;
  if (lands) return { is: 'lands', ...lands, basis: atPace ? 'pace' : 'plan', contract, ...own, plan: restToPlan?.on ?? null, pace: atPace?.on ?? null };
  return contract ? { is: 'asked', contract, ...own, ...(finish.noDate === 'unlinked' ? { unlinked: true as const } : {}) } : null;
}

export interface Counted {
  done: number;
  late: number;
  risk: number;
  due: number;
}

/** Every commitment once, by how it stands: done, late, at risk, or not due yet. Null while none is recorded. */
export function countsOf(commitments: readonly Commitment[]): Counted | null {
  if (!commitments.length) return null;
  const done = commitments.filter((c) => c.kept).length;
  const late = commitments.filter((c) => !c.kept && c.overdue).length;
  const risk = commitments.filter(isAtRisk).length;
  return { done, late, risk, due: commitments.length - done - late - risk };
}

/** The final cost against the budget, in whole minor units. */
export interface Cost {
  /** Where it ends if costs carry on as they have so far; null while it is too early to say, or nothing is spent. */
  ends: bigint | null;
  budget: bigint;
  spent: bigint;
  /** By how much it ends over the budget, or inside it. Without a forecast, what is already spent over it. */
  over: bigint;
  inside: bigint;
  begun: boolean;
}

export function costOf(summary: Pick<BudgetSummary, 'forecast'> | null): Cost | null {
  if (!summary || summary.forecast.case === 'no_lines') return null;
  const { atRateMinor: ends, plannedMinor: budget, spentMinor: spent } = summary.forecast;
  const to = ends ?? spent;
  return { ends, budget, spent, over: to > budget ? to - budget : 0n, inside: ends !== null && ends < budget ? budget - ends : 0n, begun: summary.forecast.case !== 'no_costs' };
}
