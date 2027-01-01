import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';
import { calendarDaysBetween } from '@almodeer/domain';
import { Sides, type SidesPiece } from '../../drawings';
import { ListPanel, Row, Rows, Second, Tile, TileActs, useLook, Words } from '../../kit';
import { useTRPC } from '../../lib/trpc';
import { PAGE_HREF } from '../../shell/navOrder';
import { deliveredToYouText, deliveryWords, opening, ownDay, slipDue, slipSoBy } from '@almodeer/i18n';
import { useDayPage } from '../day';
import { dueDay } from '../due';
import { openOf, wentLiveOn } from './party';
import { usePartySides, usePartyWords } from './usePartyDay';

const byDue = (a: SidesPiece, b: SidesPiece) => ownDay(a.due).localeCompare(ownDay(b.due));

/**
 * What each side owes the other, on one line of time. Of ours it says the day that was promised and whether it is done:
 * the reader is never told that something of ours is late, and a day that has gone by is drawn like any other.
 */
export function OwedTile() {
  const { layout, locale } = useLook();
  const { go, open, over, projectId, shut, today } = useDayPage();
  const { reads, sides, us } = usePartySides();
  const finish = useQuery(useTRPC().status.finishes.queryOptions()).data?.find((p) => p.projectId === projectId);
  const say = usePartyWords();
  const { youOwe, youAreOwed, undated } = sides;
  if (!youOwe.length && !youAreOwed.length && !undated.length) return null;
  const mine = youOwe.map((p): SidesPiece => ({
    id: p.taskId,
    mine: true,
    name: p.name,
    due: dueDay(p),
    done: p.kept,
    stands: p.kept ? { words: say.owed.is, tone: 'mute' } : p.overdue ? { words: say.late(calendarDaysBetween(p.due, today)), tone: 'late' } : p.needs ? { words: say.waits(p.needs), tone: 'risk' } : p.freed === 'delivered' ? { words: say.owed.freed, tone: 'mute' } : null,
  })).sort(byDue);
  // A delivery is said only once its answer was asked for here; the server sends nothing of one before that.
  const handed = (p: (typeof youAreOwed)[number]) => (p.delivered?.on ? deliveryWords(locale, today, { on: p.delivered.on, daysAfter: null }).on : null);
  const theirs = youAreOwed.map((p): SidesPiece => {
    const said = p.kept ? say.owed.is : handed(p);
    const live = wentLiveOn(p, finish);
    return { id: p.taskId, mine: false, name: p.name, due: live ? { on: live } : dueDay(p), done: p.kept, stands: said ? { words: said, tone: 'mute' } : null };
  }).sort(byDue);
  /** The whole of it for the list: by when to answer, too. */
  const whole = new Map(youAreOwed.flatMap((p) => (p.delivered && !p.kept ? [[p.taskId, deliveredToYouText(locale, p.delivered, today, 'medium')] as const] : [])));
  const left = (ofMine: boolean) => undated.filter((p) => p.mine === ofMine && !p.kept).length;
  const heading = say.owes(openOf(youOwe).length + left(true), openOf(youAreOwed).length + left(false), us);
  const from = reads.project.data?.startsOn ?? [...mine, ...theirs].sort(byDue)[0]?.due.on ?? today;
  const at = { locale, today };
  // The contract's own day stands in the column; the working day before one that is off is said under the name.
  const day = (due: SidesPiece['due']) => (
    <Words as="note" piece>
      {slipDue(at, { on: ownDay(due), or: due.or }, true)}
    </Words>
  );
  const list = (pieces: readonly SidesPiece[], ofMine: boolean) => [
    ...pieces
      .filter((p) => !p.done)
      .map(({ id, name, due, stands }) => ({
        id,
        name,
        note: [due.off ? opening(slipSoBy(at, due.off)) : null, whole.get(id) ?? stands?.words].filter(Boolean).join('. ') || undefined,
        end: day(due),
        state: stands?.tone === 'late' ? ('late' as const) : stands?.tone === 'risk' ? ('risk' as const) : ('open' as const),
      })),
    ...undated.filter((p) => p.mine === ofMine && !p.kept).map((p) => ({ id: p.taskId, name: p.name, state: 'open' as const })),
  ];
  // What is done is owed by nobody, so it stands apart. Its day stays the agreed one, as drawn: the day we finished ours would say how late we were. Only go-live has the day it came.
  const finished = [
    ...[...mine, ...theirs].filter((p) => p.done).sort(byDue).map((p) => ({ id: p.id, name: p.name, state: 'done' as const, end: day(p.due) })),
    ...undated.filter((p) => p.kept).map((p) => ({ id: p.taskId, name: p.name, state: 'done' as const, end: undefined })),
  ];
  return (
    <Tile size="full" name={heading} open={{ words: say.owed.open, ...go({ href: PAGE_HREF.commitments }) }}>
      <View style={{ marginTop: 20 }}>
        <Sides today={today} from={from} label={say.between(us)} mine={say.owed.you} theirs={say.them(us)} pieces={[...mine, ...theirs]} onList={() => open('dates')} />
      </View>
      {undated.length ? (
        <View style={{ marginTop: 20 }}>
          <Rows>
            {undated.map((p) => (
              <Row key={p.taskId} plain name={p.name} note={p.mine ? say.owed.you : say.them(us)} end={p.kept ? <Words as="note" tone="mute">{say.owed.is}</Words> : undefined} />
            ))}
          </Rows>
        </View>
      ) : null}
      {/* On a phone the drawing's own "more" opens it. */}
      {layout === 'phone' ? null : (
        <TileActs>
          <Second onPress={() => open('dates')}>{say.owed.list}</Second>
        </TileActs>
      )}
      <ListPanel
        open={over === 'dates'}
        onClose={shut}
        title={say.between(us)}
        groups={[
          { id: 'mine', title: say.owed.you, items: list(mine, true) },
          { id: 'theirs', title: say.them(us), items: list(theirs, false) },
          { id: 'done', title: say.owed.finished, items: finished },
        ].filter((group) => group.items.length > 0)}
      />
    </Tile>
  );
}
