/**
 * The days a piece of work carries as its deadline. The contract can give two for the same thing, and the
 * manager keeps one once it is settled (UX-79). Until then every page gives both, and the earlier counts.
 */

/** A day the contract gives, and where. */
export interface GivenDate {
  date: string;
  source: string | null;
}

/**
 * The deadlines a piece of work carries, the earlier first: none, one, or two while the contract gives two
 * and neither is settled. The first is the one that counts, on every page, whichever of them was entered
 * as the second.
 */
export function deadlinesOf(t: { deadline: string | null; deadlineSource?: string | null; altDeadline?: GivenDate | null }): GivenDate[] {
  const dates = [t.deadline ? { date: t.deadline, source: t.deadlineSource ?? null } : null, t.altDeadline ?? null].filter((d): d is GivenDate => d !== null);
  dates.sort((a, b) => a.date.localeCompare(b.date));
  return dates.length === 2 && dates[0]!.date === dates[1]!.date ? [dates[0]!] : dates;
}

/** The deadline that counts: the earlier of the two while the contract gives two (`deadlinesOf`). */
export function countedDeadline(t: { deadline: string | null; altDeadline?: string | null }): string | null {
  return t.deadline && t.altDeadline && t.altDeadline < t.deadline ? t.altDeadline : t.deadline;
}
