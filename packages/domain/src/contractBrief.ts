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

/**
 * Whether a promise with no date asks somebody for one. Its words give a day to take, or a person chooses it: which of two holds, the
 * first day of a rhythm, or the day its words leave out. Nothing is to be set for one that waits for an event (a delivery, a request),
 * which has no day until that happens, for one that always holds, or for one that was kept already. The Contract page's title, the
 * count beside it on Plan, and the one on Today are all this.
 */
export const asksForDate = (p: { by: UndatedBy; twice: boolean; mode: DueRule['mode'] | null; doneOn: string | null }): boolean =>
  p.doneOn === null && (p.by === 'words' || p.by === 'bare' || (p.by === 'waits' && (p.twice || p.mode === 'repeats')));

/** "Milestone and closure report", "final report", «تقرير الإغلاق», «التقرير الختامي». */
const CLOSURE_REPORT = /\b(?:closure|close-?out|closing|final)\b[^.;]*\breport\b|\breport\b[^.;]*\b(?:closure|close-?out)\b|تقرير\s+(?:ال)?[إا]غلاق|التقرير\s+(?:الختامي|النهائي)/i;

/** A promise of ours to give the report that closes the project, as its own words say it. */
export const promisesClosureReport = (o: { kind: string; owedBy: string; recurrence: string | null; description: string }): boolean =>
  o.kind === 'report' && o.owedBy !== 'client' && !o.recurrence?.trim() && CLOSURE_REPORT.test(o.description);
