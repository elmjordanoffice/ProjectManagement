import { useMemo } from 'react';
import { interpolate, type ScheduleWords } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { useMovingWorkList } from '../drawings';
import { useLook } from '../kit/look';
import { ListPanel } from '../kit/parts';
import type { PlanSnapshot } from '../plan/data';
import { goesOnFrom, movedIn } from '../plan/moved';
import { useMoveGroups } from '../plan/moveGroups';
import { initialsOf } from '../ui/initials';
import { rowsOf } from './work';

type Preview = AppRouterOutputs['plan']['moveUnfinishedPreview'];

/** What the move would do, by name: every task that moves and where it goes, the contract dates missed by it, and the work that a date of its own holds. */
export function MovesPanel({ preview, snapshot, w, onOpen, onClose }: { preview: Preview; snapshot: PlanSnapshot; w: ScheduleWords; onOpen: (taskId: string) => void; onClose: () => void }) {
  const { m } = useLook();
  const { today, planEnd } = preview;
  const rows = useMemo(() => rowsOf(snapshot), [snapshot]);
  const open = (id: string) => ({ onPress: () => onOpen(id) });
  const rowOf = (moved: Preview['moved'][number]) => {
    const row = rows.get(moved.taskId);
    return {
      id: moved.taskId,
      name: moved.name,
      planned: [moved.startBefore, moved.finishBefore] as const,
      moves: [moved.startAfter, moved.finishAfter] as const,
      milestone: row?.task.milestone ?? false,
      drives: row?.task.critical ?? false,
      who: (row?.owners ?? []).map((name, i) => ({ name, initials: initialsOf(name), side: row!.sides[i]! })),
      open: open(moved.taskId),
    };
  };
  const { before, following } = movedIn(preview);
  const { groups, note, ...list } = useMovingWorkList({ today, rows: before.map(rowOf), following: following.map(rowOf) });
  // How each of what was planned before today goes on; the rest only follow, which stands over them.
  const how = new Map(before.map((x) => [x.taskId, interpolate({ starts: m.plan.moveStarts, resumes: m.plan.moveResumes, follows: m.plan.moveFollows }[x.how], { date: w.day(goesOnFrom(preview, x)) })]));
  const told = groups.map((group) => ({ ...group, items: group.items.map((item) => ({ ...item, note: [item.note, how.get(item.id)].filter(Boolean).join(' · ') || undefined })) }));
  const more = useMoveGroups(preview, open, w.day);
  const ends = planEnd.before === planEnd.after ? null : interpolate(m.plan.movePlanEnd, { before: w.day(planEnd.before), after: w.day(planEnd.after) });
  return <ListPanel {...list} note={[note, ends].filter(Boolean).join(' ')} groups={[...told, ...more]} open onClose={onClose} />;
}
