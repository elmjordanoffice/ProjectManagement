import { interpolate } from '@almodeer/i18n';
import type { TileSize } from '@almodeer/tokens';
import type { Matter } from '@almodeer/domain';
import { useMovingWorkList } from '../../drawings';
import { Done, ListPanel, Loading, MoveBars, NotLoaded, NotSaved, Second, Third, Tile, TileActs, useLook, WithDrawing, Words, type ListPanelProps } from '../../kit';
import { PAGE_HREF } from '../../shell/navOrder';
import { sprintLabel } from '../../sprints/words';
import { useDayPage, useSays, type DayPage } from '../day';
import { spoken } from '../says';
import type { MovePreview, Moves } from './moves';

export type ReplanMatter = Extract<Matter, { kind: 'replan' }>;

/** As many tasks as the drawing has lines for. The sentence beside it says what all of them do. */
const DRAWN = 8;

/** Unfinished work planned before today: where it stood, where it would go, and what that does to go-live. */
export function ReplanTile({ matter, size }: { matter: ReplanMatter; size?: TileSize }) {
  const { day, moves, open, say } = useDayPage();
  const name = spoken(useSays()(matter));
  if (!moves) {
    const failed = [day.moves, day.work].find((read) => read.isError && !read.data);
    return <Tile name={name} size={size}>{failed ? <NotLoaded error={failed.error} onRetry={() => void failed.refetch()} /> : <Loading blocks={[{ kind: 'drawing', height: 120 }, { kind: 'button' }]} />}</Tile>;
  }
  const { drawn, count } = moves.drawn;
  const rows = drawn.rows.slice(0, DRAWN);
  const [before, after] = drawn.goLive ? say.movingTakes(matter.replan.plannedBeforeToday, drawn.goLive.from) : [say.tiles.movingStays, ''];
  return (
    <Tile name={name} size={size} open={{ words: say.seeAll(count), onPress: () => open('moves') }}>
      <WithDrawing drawing={<MoveBars today={drawn.today} rows={rows.map((r) => ({ id: r.id, was: r.planned, now: r.moves, holds: r.drives }))} said={say.movingSaid(rows.length)} />}>
        <Words tone="mute">
          {before}
          {drawn.goLive ? (
            <Words tone="ink" weight="600" piece>
              {say.date(drawn.goLive.to)}
            </Words>
          ) : null}
          {after}
        </Words>
        <First closing={moves.of.closeFirst} />
      </WithDrawing>
      <ReplanActs matter={matter} moves={moves} />
    </Tile>
  );
}

/** Moving it, or leaving it for this week. */
function ReplanActs({ matter, moves }: { matter: ReplanMatter; moves: NonNullable<DayPage['moves']> }) {
  const { acts, keepMoves, visit, say } = useDayPage();
  const { did, busy, error } = visit.of(matter.key);
  if (did) {
    return (
      <TileActs>
        <Done {...did} landing={matter.key} />
      </TileActs>
    );
  }
  const move = () =>
    visit.act(matter.key, async () => {
      keepMoves(moves.of);
      let done: Awaited<ReturnType<typeof acts.move>>;
      try {
        done = await acts.move(moves.of);
      } catch (refused) {
        keepMoves(null);
        throw refused;
      }
      if (!done) {
        // The plan has changed since, which a toast has said; it is drawn as it is now.
        keepMoves(null);
        return null;
      }
      const { moved, saved } = done;
      const undo = async () => {
        await saved.undo();
        keepMoves(null);
      };
      return { words: say.tasksMoved(moved), undo };
    });
  const leave = () => visit.act(matter.key, async () => ({ words: say.notNow.done, undo: await acts.putOff(matter.parts) }));
  return (
    <>
      {error ? <NotSaved error={error} /> : null}
      <TileActs>
        <Second onPress={() => void move()} waiting={busy} landing={matter.key}>
          {say.moveTasks(moves.drawn.count)}
        </Second>
        <Third onPress={() => void leave()} landing={matter.key}>
          {say.notNow.act}
        </Third>
      </TileActs>
    </>
  );
}

/** A running sprint past its last day is closed first: the move leaves its items in it. */
function First({ closing }: { closing: MovePreview['closeFirst'] }) {
  const { locale, m } = useLook();
  return closing.map((sprint) => (
    <Words key={sprint.number} as="note" style={{ marginTop: 6 }}>
      {interpolate(m.agilePlan.schedule.closeFirst, { sprint: sprintLabel(locale, sprint) })}
    </Words>
  ));
}

/** Every task that moves, the other contract dates it would miss, the work whose own dates hold it, and the way to what would bring the contract's date back. */
export function MovesPanel() {
  const { moves } = useDayPage();
  return moves ? <MovesList moves={moves.drawn} preview={moves.of} /> : null;
}

function MovesList({ moves, preview }: { moves: Moves; preview: MovePreview }) {
  const { m } = useLook();
  const { go, over, openTask, shut, say } = useDayPage();
  const { keyDate } = preview;
  const { groups, ...list } = useMovingWorkList(moves.list);
  const back = keyDate && keyDate.after > keyDate.deadline ? <Second {...go({ href: PAGE_HREF.whatIf })}>{say.bringsBack(keyDate.deadline, false)}</Second> : undefined;
  const more: ListPanelProps['groups'] = [
    {
      id: 'missed',
      title: m.plan.moveMissed,
      items: preview.missed.map((late) => ({
        id: late.taskId,
        name: late.name,
        note: `${say.fill(say.matter.due, { date: say.date(late.deadline) })} · ${interpolate(m.commitments.planned, { date: say.date(late.finish) })}`,
        open: openTask(late.taskId),
      })),
    },
    { id: 'kept', title: m.plan.moveKept, items: preview.kept.map((held) => ({ id: held.taskId, name: held.name, note: m.plan.constraints[held.constraint], open: openTask(held.taskId) })) },
  ];
  return <ListPanel {...list} groups={[...groups, ...more.filter((group) => group.items.length > 0)]} open={over === 'moves'} onClose={shut} foot={back} />;
}
