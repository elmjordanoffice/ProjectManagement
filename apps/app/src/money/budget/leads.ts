import { costMonths } from '@almodeer/domain';
import type { BudgetSeen } from './contract';

/** What needs a manager on Budget, the first of them that is so: there is no budget, the cost ends over it, no cost has come, or a month that is over waits for its costs. */
export type LeadIs = 'begin' | 'over' | 'costs' | 'behind';

export function leads(seen: BudgetSeen): LeadIs | null {
  const { forecast, readOnly } = seen;
  if (forecast.case === 'no_lines') return readOnly ? null : 'begin';
  if (forecast.overMinor) return 'over';
  if (readOnly) return null;
  return forecast.case === 'no_costs' ? 'costs' : monthsBehind(seen) ? 'behind' : null;
}

const before = (month: string) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)) - 2, 1)).toISOString().slice(0, 7);

/** The first and the last month that is over and has no costs: they wait for somebody. The month that runs doesn't yet. */
export function monthsBehind({ page, today, finished, readOnly }: BudgetSeen): { from: string; to: string } | null {
  const { awaited } = costMonths(page.costs, { today, finished: finished || readOnly });
  const to = before(today.slice(0, 7));
  return awaited && awaited.from <= to ? { from: awaited.from, to } : null;
}
