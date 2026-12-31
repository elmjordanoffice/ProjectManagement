/**
 * The two lists of the Commitments page as plain data (docs/commitments.md section 5): whom somebody waits for, and who
 * waits for them. Which pieces they are, and in what order, is `twoListsOf`'s; here each row gets the people it names.
 */
import { twoListsOf, type WaitRow, type WaitStands } from '@almodeer/domain';
import type { Day } from '../../kit/hand';
import type { CommitmentsData } from '../data';
import type { PagePerson, Piece, Pieces } from './view';

/** One row: whoever its list's question asks about, and the piece it is about. */
export interface Wait {
  id: string;
  piece: Piece;
  stands: WaitStands;
  /** Whoever has the piece, or whoever waits for it. */
  people: readonly PagePerson[];
  /** A party that waits for it, or that a delivery waits for. */
  parties: readonly string[];
  /** Everything that waits for it; in the reader's own list, only where the row stands for more than itself. */
  behind: readonly Piece[];
}

export interface Waits {
  waitsFor: readonly Wait[];
  waitedOn: readonly Wait[];
}

export interface WaitLink {
  predecessorId: string;
  successorId: string;
}

export function waitsOf(data: CommitmentsData, pieces: Pieces, links: readonly WaitLink[], who: string): Waits {
  const ends = new Map(pieces.all.flatMap((c) => (c.lands ? [[c.id, c.lands] as [string, Day]] : [])));
  const { waitsFor, waitedOn } = twoListsOf(data.commitments, links, ends, who, data.today);
  const waiting = new Map(data.commitments.map((c) => [c.taskId, c.waiting]));
  const partyName = new Map(data.parties.map((p) => [p.id, p.name]));
  const people = (ids: readonly string[]) => [...new Set(ids)].flatMap((id) => pieces.people.get(id) ?? []);
  const party = (id: string | null) => (id && partyName.get(id) ? [partyName.get(id)!] : []);
  const row = ({ taskId, stands, told, behind }: WaitRow, mine: boolean): Wait => {
    const piece = pieces.byId.get(taskId)!;
    const of = (ids: readonly string[]) => ids.map((id) => pieces.byId.get(id)!);
    // Their own work that is told with this has no row of its own, so whoever waits for that waits here.
    const all = [piece, ...of(told)];
    return {
      id: taskId,
      piece,
      stands,
      people: mine ? people(all.flatMap((c) => waiting.get(c.id) ?? []).filter((id) => id !== who)) : piece.delivered ? [] : piece.owners,
      parties: mine ? [...new Set(all.flatMap((c) => party(c.owedTo)))] : piece.delivered ? party(piece.owedTo) : [],
      behind: mine && told.length === 0 ? [] : of(behind),
    };
  };
  return { waitsFor: waitsFor.map((r) => row(r, false)), waitedOn: waitedOn.map((r) => row(r, true)) };
}

/** What stands under a list's first rows, and what it is: rows in trouble are never called on time. */
export const SHOWN_FIRST = 5;

export function foldOf(rows: readonly Wait[]): { shown: readonly Wait[]; rest: readonly Wait[] } {
  const near = rows.filter((r) => r.stands !== 'later' && r.stands !== 'moved');
  // A list that has only time left shows what comes next, so it is never a line alone.
  const first = near.length > 0 ? near.slice(0, SHOWN_FIRST) : rows.slice(0, 1);
  return { shown: first, rest: rows.slice(first.length) };
}
