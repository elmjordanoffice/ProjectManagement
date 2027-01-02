/**
 * A change as the drawings of dates and promises take it (drawings/slip): when each date of the contract would land, and what
 * the change moves where go-live stays. What if…'s offers and Plan's own page read it from here.
 */
import { calendarDaysBetween, type ChangeDates, type WhatIfBase, type WhatIfPlan } from '@almodeer/domain';
import type { Change, Landings, Milestone } from '../drawings/slip/contract';
import type { Day } from '../kit/hand';

/** The end date's own name in a list of landings, where no milestone ends the project. */
const END = 'end';

/** When each date lands, by its task, and the end date with them. One that no work leads to lands on no day. */
export const landsIn = ({ milestones, unlinked, key }: Pick<ChangeDates, 'milestones' | 'unlinked' | 'key'>): Landings => ({
  ...Object.fromEntries([...unlinked, ...(key.unlinked ? [key.unlinked] : [])].map(({ taskId }) => [taskId, { plan: null, pace: null, unlinked: true }])),
  ...Object.fromEntries(milestones.map((m) => [m.taskId, { plan: m.dates.earliest, pace: m.dates.likely }])),
  [key.taskId ?? END]: { plan: key.dates.earliest, pace: key.dates.likely },
});

/** The end date alone, for a list that says only what each change does to it. Null where the contract gives it no day to stand against. */
export function endIn({ key, milestones }: Pick<ChangeDates, 'milestones' | 'key'>, off?: WhatIfPlan['off']): Milestone | null {
  const other = milestones.find(({ taskId }) => taskId === key.taskId)?.other;
  return key.contract ? { id: key.taskId ?? END, name: key.name ?? '', due: { on: key.contract, or: other?.date ?? null, off: key.taskId === null ? null : off?.[key.taskId] } } : null;
}

/** What a change does move while go-live stays, for its words. */
export type Beside = { is: 'lands'; days: number; name: string } | { is: 'late'; fewer: number } | null;

/** The contract's date that moves most, or how many more commitments land on their day. */
export function movesBeside(asIs: ChangeDates, of: ChangeDates, base: WhatIfBase = 'plan'): Beside {
  const at = (d: { earliest: Day; likely: Day | null }) => (base === 'pace' ? (d.likely ?? d.earliest) : d.earliest);
  const moved = of.milestones
    .filter(({ taskId }) => taskId !== of.key.taskId)
    .map((m) => ({ days: calendarDaysBetween(at(m.asIs), at(m.dates)), name: m.name }))
    .filter(({ days }) => days !== 0)
    .sort((a, b) => Math.abs(b.days) - Math.abs(a.days))[0];
  if (moved) return { is: 'lands', ...moved };
  const fewer = asIs.late.plan - of.late.plan;
  return fewer ? { is: 'late', fewer } : null;
}

/** A change beside the plan as it is. `words` is its name; `says` words what it moves where go-live stays. */
export function changeOf(change: { id: string; words: string; dates: ChangeDates }, asIs: ChangeDates, says: (beside: NonNullable<Beside>) => NonNullable<Change['moves']>): Change {
  const beside = movesBeside(asIs, change.dates);
  return { id: change.id, words: change.words, lands: landsIn(change.dates), moves: beside && says(beside) };
}
