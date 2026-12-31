/** The facts read from the project's files: the days they name first, since the plan rests on them, and the rest by what they are. */
import type { OpenDate } from '../written';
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

/** Its day can be read two ways, and nobody has said which it is. */
export const waitsForItsDay = (fact: Fact) => fact.reviewStatus === 'proposed' && fact.needsConfirmation === 'date_two_ways';

/** The day in figures, among those the contract leaves open or did, that a fact takes its own from: it stands in the words the fact was read from. */
export function figuresOf(open: readonly OpenDate[], { citations, fields }: Pick<Fact, 'citations' | 'fields'>): OpenDate | null {
  const words = (d: OpenDate) => d.places.filter((p) => citations.some((c) => c.passageId === p.passageId && c.quote.includes(p.sentence.slice(...p.day)))).map((p) => p.sentence.slice(...p.day));
  const those = open.filter((d) => d.either && words(d).length);
  // While nobody has said which day it is, the fact holds the figures themselves.
  const held = 'dateRule' in fields ? fields.dateRule : 'dueRule' in fields ? fields.dueRule : null;
  return those.find((d) => held && words(d).includes(held)) ?? those[0] ?? null;
}

/** What names a day, those that wait to have theirs said and then the earliest first, whichever kind it is, and what doesn't, by its kind. */
export function datesFirst(facts: readonly Fact[]): { dates: OfKind<'dates'> | null; rest: OfKind[] } {
  const dated = facts.flatMap((fact) => {
    const on = waitsForItsDay(fact) ? '' : dayOf(fact);
    return on === null ? [] : [{ fact, on }];
  });
  const inOrder = dated.sort((a, b) => a.on.localeCompare(b.on)).map(({ fact }) => fact);
  return { dates: partOf('dates', inOrder)[0] ?? null, rest: byKind(facts.filter((f) => !dated.some((d) => d.fact === f))) };
}

export const leftOut = (facts: readonly Fact[]): Fact[] => facts.filter((f) => f.reviewStatus === 'rejected');

/** The day the last of them was checked. */
export const lastChecked = (facts: readonly Fact[]): string | null => facts.reduce<string | null>((last, f) => (f.reviewedOn && (!last || f.reviewedOn > last) ? f.reviewedOn : last), null);
