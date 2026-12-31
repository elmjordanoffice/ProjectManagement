import { useMemo, useState, type ReactNode } from 'react';
import { canBeAsked } from '@almodeer/domain';
import { askLetter, dayLetter, type CommitmentPageWords, type WaitWords } from '@almodeer/i18n';
import { useLook, type Person } from '../../kit';
import type { Letter } from '../../matters/letter';
import type { PlanSnapshot } from '../../plan/data';
import { initialsOf } from '../../ui/initials';
import type { CommitmentsData } from '../data';
import { AskInstead } from './AskInstead';
import { waitsOf, type Wait } from './lists';
import { Say } from './Say';
import type { Move } from './TwoLists';
import { useAsks } from './useAsks';
import { useSayWhen, type GivenTo } from './useSayWhen';
import { standing, type Piece, type Pieces } from './view';

interface MovesOf {
  w: CommitmentPageWords;
  t: WaitWords;
  data: CommitmentsData;
  pieces: Pieces;
  plan: PlanSnapshot;
}

const faceOf = (party: { name: string; kind: string }): Person => ({ name: party.name, initials: initialsOf(party.name), side: party.kind === 'client' ? 'client' : 'vendor' });

/**
 * The one press of a row of the two lists, and the panels it opens. Somebody's own work gets the day it will be done, for
 * whoever waits for it. Work of others that is late, or expected to be, is asked about by whoever runs the project: here,
 * where its owner has an account on our side, and by a message or in person where the app can't reach them.
 */
export function useMoves({ w, t, data, pieces, plan }: MovesOf): { move: (wait: Wait) => Move | null; panels: ReactNode } {
  const { locale } = useLook();
  const { me, manages, people, today } = pieces;
  const asks = useAsks(w, pieces);
  const [asking, setAsking] = useState<string | null>(null);
  /** Who waits for a piece, by its owner's own list. */
  const waitingFor = useMemo(() => {
    const known = new Map<string, readonly Wait[]>();
    return (id: string, owner: string) => {
      const rows = known.get(owner) ?? waitsOf(data, pieces, plan.links, owner).waitedOn;
      known.set(owner, rows);
      const row = rows.find((r) => r.id === id);
      return { people: row?.people ?? [], parties: row?.parties ?? [] };
    };
  }, [data, pieces, plan.links]);
  const runs = (owner: string) => data.managers.flatMap((id) => (id !== owner && id !== me && people.get(id)) || []);

  const givenTo = (piece: Piece, owner: string): GivenTo => {
    const { people: waiting, parties } = waitingFor(piece.id, owner);
    const told = waiting.filter((p) => p.told);
    // What leaves for another company is written by whoever runs the project, and by nobody else.
    const far = manages ? [...parties.map(faceOf), ...waiting.filter((p) => !p.ours && !parties.some((party) => party.name === p.party))] : [];
    const [to] = far;
    const language = data.letterLanguage ?? locale;
    return {
      people: told.map((p) => p.id),
      words: t.hears({
        reads: [...new Set([...told, ...runs(owner)].map((p) => p.name))],
        unseen: waiting.filter((p) => !p.told && (p.ours || !manages)).map((p) => p.name),
        written: far.map((p) => p.name),
      }),
      letter: to ? { key: `day:${piece.id}`, name: t.messageTo(to.name), of: (on) => ({ to, language, ...dayLetter(language, parties.length > 0 ? null : to.name, { title: piece.name, on }) }) } : null,
    };
  };
  const say = useSayWhen(w, pieces, plan, givenTo);

  const move = ({ piece, stands }: Wait): Move | null => {
    if (piece.delivered || (stands !== 'late' && stands !== 'miss')) return null;
    const owner = say.wordOf(piece);
    const onSay = () => say.onSay(piece.id);
    if (piece.expected) return owner ? { words: t.change, onPress: onSay, settled: true } : null;
    if (owner !== null && owner === me) {
      const { people: waiting, parties } = waitingFor(piece.id, me);
      // Only whoever runs the project tells another company the day; from anybody else it goes to them.
      const to = manages ? parties : [];
      return { words: t.give(waiting.length + to.length > 0 ? waiting : runs(me), to), onPress: onSay };
    }
    // Held up by earlier work, there is nothing to ask of whoever has it.
    if (!asks || piece.group === 'behind') return null;
    const failed = asks.failed?.ids.includes(piece.id) ? asks.failed.error : null;
    const on = asks.asked.get(piece.id);
    if (on) return { did: { words: w.askedOn(on.on), ...(on.mayTakeBack ? { undo: () => asks.takeBack([piece.id]) } : null) }, failed };
    const reached = piece.owners.filter(canBeAsked);
    return { words: w.askFor((reached.length > 0 ? reached : piece.owners).map((p) => p.name), true), onPress: reached.length > 0 ? () => asks.ask([piece.id], false) : () => setAsking(piece.id), waiting: asks.waiting.includes(piece.id), failed };
  };

  // Once they were asked, the row says so and the panel has nothing more to do.
  if (asking && asks?.asked.has(asking)) setAsking(null);
  const about = asking ? pieces.byId.get(asking) : undefined;
  const letterTo = (piece: Piece): Letter => {
    const [to] = piece.owners;
    const language = to!.ours ? locale : (data.letterLanguage ?? locale);
    return { to: to!, language, ...askLetter(language, today, to!.name, { title: piece.name, due: piece.due, or: piece.otherDue, held: piece.downstream > 0 }) };
  };
  return {
    move,
    panels: (
      <>
        <AskInstead
          w={w}
          t={t}
          about={about ? { id: about.id, name: about.name, owners: about.owners, elsewhere: about.owners.every((p) => !p.ours), state: <Say of={standing(w, about, { brief: true })} />, letter: letterTo(about) } : null}
          saving={!!asking && !!asks?.waiting.includes(asking)}
          error={asking && asks?.failed?.ids.includes(asking) ? asks.failed.error : null}
          onAsked={() => asking && asks?.ask([asking], true)}
          onDay={
            about && say.wordOf(about) !== null
              ? () => {
                  setAsking(null);
                  say.onSay(about.id);
                }
              : null
          }
          onClose={() => setAsking(null)}
        />
        {say.panel}
      </>
    ),
  };
}
