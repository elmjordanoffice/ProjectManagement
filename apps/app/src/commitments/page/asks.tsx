import type { CommitmentPageWords } from '@almodeer/i18n';
import { interpolate } from '@almodeer/i18n';
import { View } from 'react-native';
import { Act, Acts, Done, Go, NotSaved, useLook, Words, type Day } from '../../kit';
import type { Piece } from './view';

/** Asking the owners of late work for a day. For the project manager and the co-manager. */
export interface Asks {
  /** The day each was asked, by the piece's id, while the ask stands, and whether the reader can still take it back. */
  asked: ReadonlyMap<string, { on: Day; mayTakeBack: boolean }>;
  /** The pieces whose ask is on its way, and those it failed for. */
  waiting: readonly string[];
  failed: { ids: readonly string[]; error: unknown } | null;
  ask: (ids: readonly string[], inPerson: boolean) => void;
  /** On the day it was asked, by whoever asked. */
  takeBack: (ids: readonly string[]) => void;
}

/** Saying the day a piece will land: whose word it is, or null where it isn't this person's to say. */
export type SayFor = (piece: Piece) => string | null;

interface AskProps {
  w: CommitmentPageWords;
  piece: Piece;
  asks: Asks | null;
  sayFor: SayFor;
  me: string | null;
  onSay: (id: string) => void;
  onOpen: (id: string) => void;
  /** The page's one action, or a card's plain one. */
  as: 'go' | 'act';
  /** A second place on the page for the same piece keeps a key of its own. */
  place: string;
}

/**
 * What can be done about a late piece. Its own owner says when it lands. For anyone else the project manager asks: here,
 * where the owner has an account on our side; in person, where the app can't reach them. What was asked stands in the
 * button's place, with the way back for whoever asked, on that day.
 */
export function AskForDate({ w, piece, asks, sayFor, me, onSay, onOpen, as, place }: AskProps) {
  const { layout } = useLook();
  const wide = as === 'go' && layout === 'phone';
  const key = `${place}:${piece.id}`;
  const mine = piece.owners.some((p) => p.id === me);
  const press = (words: string, onPress: () => void, waiting = false) =>
    as === 'go' ? (
      <Go wide={wide} onPress={onPress} waiting={waiting} landing={key}>
        {words}
      </Go>
    ) : (
      <Act small onPress={onPress} waiting={waiting} landing={key}>
        {words}
      </Act>
    );
  const say = sayFor(piece) ? { words: piece.word?.expected ? w.land.change : w.say, onPress: () => onSay(piece.id) } : null;
  if (mine) return say ? press(say.words, say.onPress) : null;
  if (!asks) return null;
  if (piece.owners.length === 0) return press(w.giveIt, () => onOpen(piece.id));
  const asked = asks.asked.get(piece.id);
  const failed = asks.failed?.ids.includes(piece.id) ? <NotSaved error={asks.failed.error} /> : null;
  if (asked)
    return (
      <>
        <Done words={w.askedOn(asked.on)} landing={key} {...(asked.mayTakeBack ? { undo: () => asks.takeBack([piece.id]) } : null)} />
        {failed}
      </>
    );
  const reached = piece.owners.filter((p) => p.ours && p.account);
  const waiting = asks.waiting.includes(piece.id);
  if (reached.length > 0)
    return (
      <>
        {press(interpolate(w.ask, { name: w.names(reached.map((p) => w.first(p.name))) }), () => asks.ask([piece.id], false), waiting)}
        {failed}
      </>
    );
  const ours = piece.owners.every((p) => p.ours);
  return (
    <View style={{ gap: 2, flexShrink: 1 }}>
      <Words as="note" tone="mute">
        {interpolate(ours ? w.unreached.ours : w.unreached.others, { names: w.names(piece.owners.map((p) => w.first(p.name))) })}
      </Words>
      <Acts>
        <Act small onPress={() => asks.ask([piece.id], true)} waiting={waiting} landing={key}>
          {w.unreached.did}
        </Act>
        {say && as === 'act' ? (
          <Act small onPress={say.onPress} landing={`say:${key}`}>
            {say.words}
          </Act>
        ) : null}
      </Acts>
      {failed}
    </View>
  );
}
