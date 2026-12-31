/**
 * The two lists of the Commitments page as plain data (docs/commitments.md section 5): whom somebody waits for, and who
 * waits for them. Which pieces they are, and in what order, is `twoListsOf`'s; here each row gets the people it names.
 */
import { twoListsOf, type WaitRow, type WaitStands } from '@almodeer/domain';
import type { Day } from '../../kit/hand';
import type { CommitmentsData } from '../data';
import type { PagePerson, Piece, Pieces } from './view';

export interface WaitParty {
  name: string;
  kind: string;
}

/** One row: whoever its list's question asks about, and the piece it is about. */
export interface Wait {
  id: string;
  piece: Piece;
  stands: WaitStands;
  /** Whoever has the piece, or whoever waits for it. */
  people: readonly PagePerson[];
  /** A party that waits for it, or that a delivery waits for. */
  parties: readonly WaitParty[];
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
  // A day is given to the reader alone, so nobody else's list shows that it was.
  const given = new Set(who === data.myPersonId ? data.told.map((d) => d.taskId) : []);
  const { waitsFor, waitedOn } = twoListsOf(data.commitments, links, ends, who, data.today, given);
  const partyOf = new Map(data.parties.map((p) => [p.id, p]));
  const people = (ids: readonly string[]) => ids.flatMap((id) => pieces.people.get(id) ?? []);
  const parties = (ids: readonly (string | null)[]): WaitParty[] => [...new Set(ids)].flatMap((id) => (id && partyOf.get(id)) || []);
  const row = ({ taskId, stands, told, behind, waiting }: WaitRow, mine: boolean): Wait => {
    const piece = pieces.byId.get(taskId)!;
    const of = (ids: readonly string[]) => ids.map((id) => pieces.byId.get(id)!);
    // Their own work that is told with this has no row of its own, so whoever waits for that waits here.
    const all = [piece, ...of(told)];
    return {
      id: taskId,
      piece,
      stands,
      // What was delivered waits for the party it is for, and not for whoever delivered it.
      people: mine ? people(waiting) : piece.delivered && piece.owedTo ? [] : piece.owners,
      parties: mine ? parties(all.map((c) => c.owedTo)) : piece.delivered ? parties([piece.owedTo]) : [],
      behind: mine && told.length === 0 ? [] : of(behind),
    };
  };
  return { waitsFor: waitsFor.map((r) => row(r, false)), waitedOn: waitedOn.map((r) => row(r, true)) };
}

export type ListName = keyof Waits;

/** A list shows this many rows, and what waits for a row is named by this many. */
export const SHOWN_FIRST = 5;

/**
 * What a list shows, and what stands folded under it. `calm`: everything in it lands on its day and none of it soon, so the
 * list says that, and names what comes next.
 */
export function foldOf(rows: readonly Wait[]): { shown: readonly Wait[]; rest: readonly Wait[]; calm: boolean } {
  const calm = rows.every((r) => r.stands === 'later');
  if (calm) return { shown: rows.slice(0, 1), rest: rows.slice(1), calm };
  const near = rows.filter((r) => r.stands !== 'later' && r.stands !== 'moved');
  const first = (near.length > 0 ? near : rows.filter((r) => r.stands === 'moved')).slice(0, SHOWN_FIRST);
  const rest = rows.filter((r) => !first.includes(r));
  // One row more is as short as the line that would say so.
  return rest.length === 1 ? { shown: rows, rest: [], calm } : { shown: first, rest, calm };
}

/**
 * The one late row that the page leads with: the first the reader can do something about, in the order the lists stand in.
 * Where there is nothing to press for them, it is the first of all.
 */
export function leadOf(waits: Waits, order: readonly ListName[], moves: (row: Wait, list: ListName) => boolean): { list: ListName; id: string } | null {
  const late = order.flatMap((list) => foldOf(waits[list]).shown.flatMap((row) => (row.stands === 'late' ? [{ list, row }] : [])));
  const lead = late.find(({ list, row }) => moves(row, list)) ?? late[0];
  return lead ? { list: lead.list, id: lead.row.id } : null;
}
