import type { ReactNode } from 'react';
import { View } from 'react-native';
import { readyToMove, type Stage } from '@almodeer/domain';
import { formatNumber, interpolate, pluralise, stagesPageWords, startWithOpen } from '@almodeer/i18n';
import { FigureLine, NotSaved, Second, Tile, TileActs, useLook, Words, type Press } from '../kit';
import { useSaving } from '../lib/useSaving';
import { ARCHIVE } from '../shell/navOrder';
import { aheadOf, countOf, itemsOf, moveFrom } from './compose';
import type { Shown, StagesActs, StagesSeen } from './contract';
import { whyNotDone } from './why';

type Pressed = Press & { words: string; waiting?: boolean };

/** The way on from a stage's checks, and what the reader should know before taking it. */
export interface Onward {
  /** Nothing is open and the reader may go on: it is the page's one action. */
  main: (Pressed & { title: string; aim: string | null }) | null;
  /** The stage that comes next, and the choice to go on with what is still open. */
  next: { name: string; aim: string; act: Pressed | null } | null;
  /** From another stage's checks: to move the project to it. */
  move: Pressed | null;
  /** Tasks that have started while the stage is still one that comes before the work. */
  begun: number;
  error: unknown;
  /** What the last move did, with its way back. */
  said: ReactNode;
}

export function useOnward({ seen, shown, acts, said, onMoved }: { seen: StagesSeen; shown: Shown; acts: StagesActs; said: ReactNode; onMoved: (to: Stage, back: () => Promise<unknown>) => void }): Onward {
  const { locale, m } = useLook();
  const w = stagesPageWords(locale);
  const { busy, error, save } = useSaving();
  const checks = seen.checks === 'unread' ? null : seen.checks;
  const nothing: Onward = { main: null, next: null, move: null, begun: 0, error, said };
  if (!checks || seen.archivedOn) return nothing;
  const here = shown === seen.stage;
  const begun = here && aheadOf(seen) ? checks.begun : 0;
  const { open } = countOf(itemsOf(checks, shown));
  const on = moveFrom(seen.stage, shown);
  if (!on) {
    if (!here || !checks.canMark) return nothing;
    const look = { words: w.archive, href: ARCHIVE };
    return open ? { ...nothing, next: { name: w.beforeClosing, aim: w.last, act: look } } : { ...nothing, main: { ...look, title: w.last, aim: null } };
  }
  const stage = m.stages[on.to];
  const move = { onPress: () => save(async () => onMoved(on.to, await acts.move(on.to))), waiting: busy };
  if (on.is === 'other') return checks.canMove ? { ...nothing, move: { ...move, words: interpolate(w.move, { stage }) } } : nothing;
  const next = { name: interpolate(w.next, { stage }), aim: w.aims[on.to] };
  if (!checks.canMove) return { ...nothing, begun, next: checks.canMark ? { ...next, act: null } : null };
  if (!readyToMove(checks.lists, seen.stage)) return { ...nothing, begun, next: { ...next, act: { ...move, words: startWithOpen(locale, on.to, open) } } };
  return { ...nothing, begun, main: { ...move, title: interpolate(w.canStart, { stage }), aim: next.aim, words: interpolate(w.start, { stage }) } };
}

/** The stage that comes next, beside what is still open in this one. Work that has begun already is counted here, since the stage is a manager's word and doesn't follow it: a decision that waits, in its colour. */
export function NextTile({ of: { next, begun, error, said } }: { of: Onward }) {
  const { locale } = useLook();
  const w = stagesPageWords(locale);
  const { name, aim, act } = next!;
  return (
    <Tile tone={begun && act ? 'risk' : 'plain'} size="beside" name={name} under={aim}>
      {begun ? <FigureLine value={formatNumber(locale, begun)} words={pluralise(locale, w.begun, begun)} note={act ? w.time : undefined} /> : null}
      {act ? (
        <TileActs>
          <Second {...act}>{act.words}</Second>
        </TileActs>
      ) : (
        <Words as="note" tone="mute" style={{ marginTop: 14 }}>
          {w.moves}
        </Words>
      )}
      <Moved of={{ error, said }} />
    </Tile>
  );
}

/** What the last move did, with its way back, or why the project couldn't be moved. */
export function Moved({ of: { error, said } }: { of: Pick<Onward, 'error' | 'said'> }) {
  const { m } = useLook();
  return (
    <>
      {error ? <NotSaved error={error} why={whyNotDone(m, error)} /> : null}
      {said ? <View style={{ marginTop: 10 }}>{said}</View> : null}
    </>
  );
}
