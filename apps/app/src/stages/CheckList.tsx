import { useState } from 'react';
import { View } from 'react-native';
import { readinessName, readinessReason, interpolate, markLine, slipDay, stagesPageWords, startWithOpen, type SlipReader } from '@almodeer/i18n';
import type { ReadinessItem, Stage } from '@almodeer/domain';
import { Act, Acts, Go, Heading, NotSaved, Rows, useLanding, useLook, useTell, Words } from '../kit';
import { useSaving } from '../lib/useSaving';
import { wayOf } from '../plans/readinessNext';
import { CheckRow, type MarkAs, type Settles } from './CheckRow';
import { countOf, inOrder, itemsOf, moveFrom, standingOf } from './compose';
import type { Checks, Shown, StagesActs, StagesSeen } from './contract';
import { Handover, handoverWay } from './Handover';
import { whyNotDone } from './why';

export type CheckOpen = { key: string; as: MarkAs | 'ask' };

export interface CheckListProps {
  seen: StagesSeen;
  checks: Checks;
  shown: Shown;
  acts: StagesActs;
  /** The project was moved, with the way back. */
  onMoved: (to: Stage, back: () => Promise<unknown>) => void;
  opens?: CheckOpen | undefined;
}

/** What one stage is for, and its checks: the open ones first, each with what would settle it, then the ways on from it. */
export function CheckList({ seen, checks, shown, acts, onMoved, opens }: CheckListProps) {
  const { locale, m } = useLook();
  const w = stagesPageWords(locale);
  const at: SlipReader = { locale, today: seen.today };
  const items = itemsOf(checks, shown);
  // The order it was opened in, so a check stays under the hand that marked it.
  const [before] = useState(() => inOrder(items, []).map(({ key }) => key));
  const [leaving, setLeaving] = useState(false);
  const [tell, land] = [useTell(), useLanding()];
  const [canMark, canMove] = [checks.canMark && !seen.archivedOn, checks.canMove && !seen.archivedOn];
  const here = shown === seen.stage;
  const packs = shown === 'closing' ? seen.packs : null;
  const markOf = (key: string) => checks.marks.find((mark) => mark.key === key);
  const line = (item: ReadinessItem) => {
    const mark = item.status === 'missing' || (item.auto && item.status === 'ready') ? undefined : markOf(item.key);
    return mark ? markLine(at, { status: mark.status, on: mark.markedOn, by: mark.markedBy }, mark.markedBy === seen.me) : readinessReason(locale, item, canMark);
  };
  const settles = (item: ReadinessItem): Settles | null => {
    const pack = item.key === 'handover' ? handoverWay(m, packs, acts) : null;
    // An archived project's packs are still opened; everything else is settled by whoever may change the project.
    return pack ?? (canMark ? wayOf(m, item) : null);
  };
  const rows = inOrder(items, before);
  const main = here && canMark ? rows.find((item) => item.status === 'missing' && settles(item))?.key : undefined;
  const canLeave = canMark && rows.some((item) => item.status === 'ready' && !markOf(item.key));
  const landing = (key: string) => `check:${key}`;
  const offered = (item: ReadinessItem): MarkAs[] => {
    if (!canMark || item.status === 'not_applicable' || (item.status === 'ready' && (!leaving || markOf(item.key)))) return [];
    return item.auto || item.status === 'ready' ? ['not_applicable'] : ['ready', 'not_applicable'];
  };
  return (
    <View>
      <Heading>{w.aims[shown]}</Heading>
      <View style={{ marginTop: 8 }}>
        <Rows label={m.stages[shown]}>
          {rows.map((item) => {
            const { key } = item;
            const mark = markOf(key);
            const way = settles(item);
            // Almodeer's own word stands over a mark on what it can check itself, except where the check isn't needed.
            const marked = mark && standingOf(item) !== 'open' && !(item.auto && item.status === 'ready');
            return (
              <CheckRow
                key={key}
                name={readinessName(locale, key)}
                stands={standingOf(item)}
                why={line(item)}
                note={item.note}
                way={way && { ...way, main: key === main }}
                more={key === 'handover' && packs ? <Handover packs={packs} acts={acts} /> : null}
                marks={offered(item)}
                onMark={async (as, note) => {
                  await acts.mark(key, as, note);
                  tell(as === 'ready' ? w.marked.readyToday : w.marked.outToday);
                  land(landing(key));
                }}
                back={
                  canMark && marked
                    ? {
                        is: mark.markedOn === seen.today && mark.markedBy === seen.me ? 'undo' : 'reopen',
                        take: async () => {
                          await acts.clear(key);
                          tell(w.reopened);
                          land(landing(key));
                        },
                      }
                    : null
                }
                landing={landing(key)}
                opens={opens?.key === key ? opens.as : undefined}
              />
            );
          })}
        </Rows>
      </View>
      <View style={{ marginTop: 18, gap: 10 }}>
        <Ways seen={seen} shown={shown} open={countOf(items).open} canMove={canMove} archive={shown === 'closing' && checks.canMark} main={!main && here} acts={acts} onMoved={onMoved}>
          {canLeave ? (
            <Act small on={leaving} onPress={() => setLeaving(!leaving)}>
              {w.leave}
            </Act>
          ) : null}
        </Ways>
        <Words as="note" tone="mute" style={{ maxWidth: 760 }}>
          {seen.archivedOn ? interpolate(w.archived, { date: slipDay(at, seen.archivedOn) }) : canMark ? w.foot : w.footOthers}
        </Words>
      </View>
    </View>
  );
}

/** The ways on from a list: to the next stage, with what is open said in the words; to another one; to the archive, at the end. */
function Ways({ seen, shown, open, canMove, archive, main, acts, onMoved, children }: Pick<CheckListProps, 'seen' | 'shown' | 'acts' | 'onMoved'> & { open: number; canMove: boolean; archive: boolean; /** Nothing on the list is the page's one action, so going on is. */ main: boolean; children: React.ReactNode }) {
  const { locale, m } = useLook();
  const w = stagesPageWords(locale);
  const { busy, error, save } = useSaving();
  const on = moveFrom(seen.stage, shown);
  const move = (to: Stage) => () => save(async () => onMoved(to, await acts.move(to)));
  const start = on && interpolate(on.is === 'next' ? w.start : w.move, { stage: m.stages[on.to] });
  const done = !open && shown === seen.stage;
  return (
    <>
      {on?.is === 'next' && !open && !canMove ? <Words>{w.moves}</Words> : null}
      {(on && canMove) || archive || children ? (
        <Acts>
          {on && canMove ? (
            on.is === 'next' && done ? (
              <Go onPress={move(on.to)} waiting={busy}>
                {start!}
              </Go>
            ) : (
              <Act onPress={move(on.to)} waiting={busy}>
                {on.is === 'next' ? startWithOpen(locale, on.to, open) : start!}
              </Act>
            )
          ) : null}
          {archive ? done && main && !seen.archivedOn ? <Go href="/report/stages/archive">{w.archive}</Go> : <Act href="/report/stages/archive">{seen.archivedOn ? m.archive.check.title : w.archive}</Act> : null}
          {children}
        </Acts>
      ) : null}
      {error ? <NotSaved error={error} why={whyNotDone(m, error)} /> : null}
    </>
  );
}
