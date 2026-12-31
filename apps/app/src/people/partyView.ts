/**
 * What stands between us and one party, for the page that is open while the manager talks to them: nothing in it says that
 * they are late, and what of theirs can't start before our work says so.
 */
import type { PartyPageWords, CommitmentPageWords, HeadlineAt, HeadlineSaid } from '@almodeer/i18n';
import { headlines } from '@almodeer/i18n';
import type { Between, Piece } from '../commitments/page/view';
import type { SidesPiece } from '../drawings';

/** What a side still owes: done is owed by nobody, and what was delivered waits for the other one. */
const owed = (side: readonly Piece[]) => side.filter((p) => p.state !== 'done' && !p.delivered).length;

export function partyHeadline(at: HeadlineAt, between: Between | null): HeadlineSaid {
  const say = headlines.party;
  if (!between) return say.none(at);
  const [theirs, ours] = [owed(between.they), owed(between.we)];
  if (theirs && ours) return say.both(at, { theirs, ours });
  if (theirs) return say.theirs(at, { theirs });
  return ours ? say.ours(at, { ours }) : say.kept(at);
}

/** How many pieces of our own work a piece of theirs can't start without. */
const behindUs = (p: Piece, byId: ReadonlyMap<string, Piece>) => p.before.flatMap((id) => byId.get(id) ?? []).filter((x) => x.state !== 'done' && !x.delivered && x.owners.some((o) => o.ours)).length;

export function sidesOf(between: Between, byId: ReadonlyMap<string, Piece>, w: PartyPageWords, cw: Pick<CommitmentPageWords, 'lateBy'>): SidesPiece[] {
  const stands = (p: Piece, mine: boolean): SidesPiece['stands'] => {
    if (p.state === 'done') return { words: w.done, tone: 'mute' };
    if (p.delivered) return { words: w.delivered, tone: 'mute' };
    if (mine) return p.state === 'late' ? { words: cw.lateBy(p.lateBy, p.milestone), tone: 'late' } : null;
    const n = behindUs(p, byId);
    return n ? { words: w.waitsOf(n), tone: 'risk' } : null;
  };
  const of = (side: readonly Piece[], mine: boolean) =>
    side.map((p): SidesPiece => ({ id: p.id, mine, name: p.name, due: { on: p.due, ...(p.otherDue ? { or: p.otherDue } : null) }, done: p.state === 'done', stands: stands(p, mine) }));
  return [...of(between.they, false), ...of(between.we, true)];
}
