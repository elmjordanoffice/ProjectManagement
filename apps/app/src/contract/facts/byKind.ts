/** The facts read from the project's files, by what they are: the plan's dates and money first, since the most rests on them. */
import type { Fact } from './useFacts';

export type Kind = Fact['kind'];

const ORDER: readonly Kind[] = ['milestone', 'deliverable', 'payment_term', 'penalty', 'obligation', 'scope', 'acceptance_criterion', 'party', 'agreement'];

export interface OfKind {
  kind: Kind;
  /** All but what was left out, in reading order. */
  all: Fact[];
  /** Nobody has checked them. */
  open: Fact[];
  /** Those of `open` that can be confirmed together. One whose date or number isn't in its own quote is looked at by itself. */
  together: Fact[];
  kept: Fact[];
}

export function byKind(facts: readonly Fact[]): OfKind[] {
  return ORDER.flatMap((kind) => {
    const these = facts.filter((f) => f.kind === kind && f.reviewStatus !== 'rejected');
    if (!these.length) return [];
    const open = these.filter((f) => f.reviewStatus === 'proposed');
    return [{ kind, all: these, open, together: open.filter((f) => !f.needsConfirmation), kept: these.filter((f) => f.reviewStatus !== 'proposed') }];
  });
}

export const leftOut = (facts: readonly Fact[]): Fact[] => facts.filter((f) => f.reviewStatus === 'rejected');

/** The day the last of them was checked. */
export const lastChecked = (facts: readonly Fact[]): string | null => facts.reduce<string | null>((last, f) => (f.reviewedOn && (!last || f.reviewedOn > last) ? f.reviewedOn : last), null);
