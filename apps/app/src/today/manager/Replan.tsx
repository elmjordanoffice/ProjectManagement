import { interpolate } from '@almodeer/i18n';
import type { Matter } from '@almodeer/domain';
import { MovingWork, useMovingWorkList } from '../../drawings';
import { Act, Acts, Done, ListPanel, Loading, NotLoaded, NotSaved, Second, useLook, Words, type ListPanelProps } from '../../kit';
import { PAGE_HREF } from '../../shell/navOrder';
import { sprintLabel } from '../../sprints/words';
import { useDayPage } from '../day';
import type { MovePreview, Moves } from './moves';

export type ReplanMatter = Extract<Matter, { kind: 'replan' }>;

/** Unfinished work planned before today: where it is, where it would go, and what that does to go-live. */
export function ReplanDrawing() {
  const { layout } = useLook();
  const { day, moves, open, say } = useDayPage();
  if (!moves) {
    const failed = [day.moves, day.work].find((read) => read.isError && !read.data);
    return failed ? <NotLoaded error={failed.error} onRetry={() => void failed.refetch()} /> : <Loading blocks={[{ kind: 'drawing', height: 200 }]} />;
  }
  const { keyDate, closeFirst } = moves.of;
  const phone = layout === 'phone';
  return (
    <>
      <MovingWork
        {...moves.drawn.drawn}
        onList={() => open('moves')}
        way={
          keyDate && keyDate.after > keyDate.deadline ? (
            <Act href={PAGE_HREF.whatIf} small={phone}>
              {say.bringsBack(keyDate.deadline, phone)}
            </Act>
          ) : undefined
        }
      />
      <First closing={closeFirst} />
    </>
  );
}

/** Moving it, seeing all of it first, or leaving it for this week. */
export function ReplanActs({ matter }: { matter: ReplanMatter }) {
  const { layout } = useLook();
  const { acts, keepMoves, moves, open, visit, say } = useDayPage();
  const phone = layout === 'phone';
  const { did, busy, error } = visit.of(matter.key);
  if (!moves) return null;
  if (did) return <Done {...did} landing={matter.key} />;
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
  const button = (
    <Second onPress={() => void move()} waiting={busy} wide={phone} landing={matter.key}>
      {say.moveTasks(moves.drawn.count)}
    </Second>
  );
  const later = (
    <>
      <Act onPress={() => open('moves')} small={phone}>
        {say.seeAll(moves.drawn.count)}
      </Act>
      <Act onPress={() => void leave()} small={phone} landing={matter.key}>
        {say.notNow.act}
      </Act>
    </>
  );
  const failed = error ? <NotSaved error={error} /> : null;
  // On a phone's card the button stays where the thumb is, so why it failed stands over it.
  return phone ? (
    <>
      {failed}
      {button}
      <Acts centred>{later}</Acts>
    </>
  ) : (
    <>
      <Acts>
        {button}
        {later}
      </Acts>
      {failed}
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

/** Every task that moves, the other contract dates it would miss, and the work whose own dates hold it. */
export function MovesPanel() {
  const { moves } = useDayPage();
  return moves ? <MovesList moves={moves.drawn} preview={moves.of} /> : null;
}

function MovesList({ moves, preview }: { moves: Moves; preview: MovePreview }) {
  const { m } = useLook();
  const { over, openTask, shut, say } = useDayPage();
  const { groups, ...list } = useMovingWorkList(moves.list);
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
  return <ListPanel {...list} groups={[...groups, ...more.filter((group) => group.items.length > 0)]} open={over === 'moves'} onClose={shut} />;
}
