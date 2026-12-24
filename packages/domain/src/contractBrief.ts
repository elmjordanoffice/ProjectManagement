/**
 * What the Contract page says of the contract itself (docs/ui/pages/roles.md section 17), by code alone:
 * the milestone that releases each share of the fee, and what would date a promise nobody has dated.
 */
import { suggestedMilestone } from './deliverableMilestone';
import type { DueRule, Occurrence } from './dueDates';

/**
 * The milestone a share of the fee is paid on, as the contract words it: the one whose name the payment
 * term's trigger holds, the longest where it holds several, else the one its words come nearest to.
 * Null where no name comes close, and then nothing says a day for it.
 */
export function releasingMilestone<M extends { name: string }>(trigger: string, milestones: readonly M[]): M | null {
  const said = trigger.toLowerCase();
  const held = milestones.filter((m) => m.name.trim() !== '' && said.includes(m.name.toLowerCase())).sort((a, b) => b.name.length - a.name.length);
  return held[0] ?? suggestedMilestone(trigger, milestones);
}

/**
 * What would date a promise with no date yet:
 * - `words`: its clause gives one day, which a manager takes with one press;
 * - `waits`: something else comes first: which of two dates holds, the first day of a rhythm, a delivery, the day it counts from;
 * - `bare`: nothing in the contract dates it;
 * - `always`: it holds the whole time.
 */
export const UNDATED = ['words', 'waits', 'bare', 'always'] as const;
export type UndatedBy = (typeof UNDATED)[number];

export function undatedBy(rule: Partial<DueRule>, read: Pick<Occurrence, 'on' | 'candidates'> | null): UndatedBy {
  if (read?.on) return (read.candidates?.length ?? 0) > 1 ? 'waits' : 'words';
  if (rule.mode === 'ongoing') return 'always';
  // A limit that runs from something nobody can foresee holds every day; one that runs from a delivery waits for it.
  if (rule.mode === 'on_event') return rule.event === 'delivery' ? 'waits' : 'always';
  return rule.mode === 'repeats' || rule.offset ? 'waits' : 'bare';
}
