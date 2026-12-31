/** The facts read from the project's files: the days they name first, since the plan rests on them, and the rest by what they are. */
import type { Fact } from './useFacts';

export type Kind = Fact['kind'];

const ORDER: readonly Kind[] = ['milestone', 'deliverable', 'payment_term', 'penalty', 'obligation', 'scope', 'acceptance_criterion', 'party', 'agreement'];

/** What a kind of fact stands as on the page: the days it names, or what it is. */
export type Part = Kind | 'dates';

export interface OfKind<P extends Part = Kind> {
  kind: P;
  /** All but what was left out, in reading order. */
  all: Fact[];
  /** Nobody has checked them. */
  open: Fact[];
  /** Those of `open` that can be confirmed together. One whose date or number isn't in its own quote is looked at by itself. */
  together: Fact[];
  kept: Fact[];
}

function partOf<P extends Part>(kind: P, facts: readonly Fact[]): OfKind<P>[] {
  const these = facts.filter((f) => f.reviewStatus !== 'rejected');
  if (!these.length) return [];
  const open = these.filter((f) => f.reviewStatus === 'proposed');
  return [{ kind, all: these, open, together: open.filter((f) => !f.needsConfirmation), kept: these.filter((f) => f.reviewStatus !== 'proposed') }];
}

export const byKind = (facts: readonly Fact[]): OfKind[] => ORDER.flatMap((kind) => partOf(kind, facts.filter((f) => f.kind === kind)));

/** The day a fact names, where it names one. A rule such as "45 days after signature" is no day. */
export function dayOf({ fields }: Fact): string | null {
  if ('date' in fields) return fields.date;
  return 'dueDate' in fields ? fields.dueDate : null;
}

/** What names a day, the earliest first, whichever kind it is, and what doesn't, by its kind. */
export function datesFirst(facts: readonly Fact[]): { dates: OfKind<'dates'> | null; rest: OfKind[] } {
  const dated = facts.flatMap((fact) => {
    const on = dayOf(fact);
    return on ? [{ fact, on }] : [];
  });
  const inOrder = dated.sort((a, b) => a.on.localeCompare(b.on)).map(({ fact }) => fact);
  return { dates: partOf('dates', inOrder)[0] ?? null, rest: byKind(facts.filter((f) => !dayOf(f))) };
}

export const leftOut = (facts: readonly Fact[]): Fact[] => facts.filter((f) => f.reviewStatus === 'rejected');

/** The day the last of them was checked. */
export const lastChecked = (facts: readonly Fact[]): string | null => facts.reduce<string | null>((last, f) => (f.reviewedOn && (!last || f.reviewedOn > last) ? f.reviewedOn : last), null);
