/** Somebody a paper may be given to, as the project's own records know them. */
export interface PossibleReader {
  id: string;
  /** What is theirs to do here and isn't done. */
  open: number;
  /** Whether they answer for their side here: a client's or a vendor's representative, or the sponsor. */
  represents: boolean;
}

/**
 * Who a paper for one party is proposed as given to (docs/reports-and-sponsor.md section 12.5): whoever holds most of that
 * party's open work. Where nobody holds any, the one who represents them, or the only person known there. Where the records
 * don't say, nobody: who it went to is then a person's to say, and no name stands there by the order of the alphabet.
 */
export function givenTo(people: readonly PossibleReader[]): string | null {
  const most = Math.max(0, ...people.map((p) => p.open));
  if (most > 0) return only(people.filter((p) => p.open === most));
  return only(people.filter((p) => p.represents)) ?? only(people);
}

const only = (people: readonly PossibleReader[]): string | null => (people.length === 1 ? people[0]!.id : null);
