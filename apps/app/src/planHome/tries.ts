/**
 * The changes on Plan's own page: those kept in What if…, or a few to begin with while nothing is kept, each with the dates it
 * gives beside the plan as it is.
 */
import type { ChangeDates, WhatIfChange, WhatIfPlan } from '@almodeer/domain';
import { whatIfPageWords, type Locale, type PlanHomeWords } from '@almodeer/i18n';
import type { Change } from '../drawings/slip/contract';
import type { WhatIfDates } from '../whatIf/data';
import { ideasOf } from '../whatIf/ideas';
import { changeOf } from '../whatIf/landings';

export interface Tried extends Change {
  /** What else it does, one short sentence after another. */
  does: string | null;
  /** Kept: its own page. An idea: the change to begin with there. */
  to: { href: string } | { begin: WhatIfChange };
}

export interface Tries {
  asIs: ChangeDates;
  /** `ideas`: nothing is kept, and these are what one would do. */
  is: 'kept' | 'ideas';
  changes: Tried[];
}

export function triesFrom(locale: Locale, w: PlanHomeWords, dates: WhatIfDates, plan: WhatIfPlan | null): Tries {
  const asIs = dates.planAsIs;
  const does = (of: ChangeDates, stale: string | null) => {
    const said = w.does({ missed: of.missed.plan - asIs.missed.plan, back: of.backOnDates.plan.length, moved: of.moved.length, deferred: of.deferred.map(({ name }) => name) });
    return [said, stale].filter(Boolean).join(' ') || null;
  };
  if (dates.kept.length)
    return {
      asIs,
      is: 'kept',
      changes: dates.kept.map(({ id, name, stale, workedOutOn, dates: of }) => ({ ...changeOf({ id, words: name, dates: of }, asIs, w.moves), does: does(of, stale ? w.staleSince(workedOutOn) : null), to: { href: `/plan/what-if/${id}` } })),
    };
  const ideas = plan ? ideasOf(locale, whatIfPageWords(locale, plan.today), plan).ideas : [];
  return { asIs, is: 'ideas', changes: ideas.map(({ kind, words, change, dates: of }) => ({ ...changeOf({ id: kind, words, dates: of }, asIs, w.moves), does: does(of, null), to: { begin: change } })) };
}
