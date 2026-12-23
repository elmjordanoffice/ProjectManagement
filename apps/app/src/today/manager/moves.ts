import type { AppRouterOutputs } from '@almodeer/server/router';
import type { MovingWorkListProps, MovingWorkProps } from '../../drawings';
import { faceOf, sideOf } from '../faces';
import type { PathFrom } from '../chain';

export type MovePreview = AppRouterOutputs['plan']['moveUnfinishedPreview'];

/** The work that would move: what is planned before today, which is drawn, and what follows it. */
export interface Moves {
  drawn: Omit<MovingWorkProps, 'onList'>;
  list: MovingWorkListProps;
  /** Every task that moves. */
  count: number;
}

export function movesOf(preview: MovePreview, { list, me, open }: PathFrom): Moves {
  const { today, moved, keyDate } = preview;
  const plan = new Map(list.commitments.map((c) => [c.taskId, c]));
  const people = new Map(list.people.map((p) => [p.id, p]));
  const rowOf = (t: MovePreview['moved'][number]): MovingWorkListProps['rows'][number] => {
    const c = plan.get(t.taskId);
    return {
      id: t.taskId,
      name: t.name,
      planned: [t.startBefore, t.finishBefore],
      moves: [t.startAfter, t.finishAfter],
      milestone: c?.milestone ?? false,
      drives: c?.critical ?? false,
      who: (c?.owners ?? []).flatMap(({ personId }) => (people.has(personId) ? [faceOf({ name: people.get(personId)!.name, side: sideOf(people.get(personId)!.partyKind) }, me)] : [])),
      open: open(t.taskId),
    };
  };
  const past = (t: MovePreview['moved'][number]) => t.startBefore < today || t.finishBefore < today;
  const byStart = (a: { planned: readonly [string, string] }, b: { planned: readonly [string, string] }) => a.planned[0].localeCompare(b.planned[0]) || a.planned[1].localeCompare(b.planned[1]);
  const rows = moved.filter(past).map(rowOf).sort(byStart);
  const following = moved.filter((t) => !past(t)).map(rowOf);
  // What is begun and unfinished moves by what is left of it, so its bar starts today and not where the work did.
  const remaining = (row: (typeof rows)[number]) => (row.moves[0] < today ? { ...row, moves: [today, row.moves[1]] as const } : row);
  const key = keyDate ? list.commitments.find((c) => c.name === keyDate.name && c.dueSource === 'deadline') : undefined;
  return {
    drawn: {
      today,
      rows: rows.map(remaining),
      follow: following.length,
      goLive: keyDate && keyDate.after > keyDate.before ? { from: keyDate.before, to: keyDate.after, due: { on: keyDate.deadline, ...(key?.otherDue ? { or: key.otherDue } : {}) } } : null,
    },
    list: { today, rows, following },
    count: moved.length,
  };
}
