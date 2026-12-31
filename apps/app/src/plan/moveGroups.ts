import { interpolate, type Messages } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import type { ListPanelProps } from '../kit';
import type { Press } from '../kit/hand';

type Preview = AppRouterOutputs['plan']['moveUnfinishedPreview'];

/** Over the tasks that move: the plan's last day now and after the move. Where work goes on after go-live its end is told apart from go-live's own day; null where it stays. */
export function movedEnd(m: Messages, { planEnd, keyDate }: Pick<Preview, 'planEnd' | 'keyDate'>, day: (iso: string) => string): string | null {
  const { before, after } = planEnd;
  if (before === after) return null;
  const { movePlanEnd, moveAfterGoLive, moveGoLive } = m.plan;
  const says = !keyDate ? movePlanEnd : before > keyDate.before && after > keyDate.after ? moveAfterGoLive : before === keyDate.before && after === keyDate.after ? moveGoLive : movePlanEnd;
  return interpolate(says, { before: day(before), after: day(after) });
}

/** Under the tasks that move, wherever they are listed: the contract dates missed by it, and the work that a date of its own holds. Days are said as the page says them, and one that is due with the contract's own (`off`), where that is a day off. */
export function moveGroups(m: Messages, { missed, kept }: Pick<Preview, 'missed' | 'kept'>, open: (taskId: string) => Press, day: (iso: string, off?: Preview['missed'][number]['off']) => string): ListPanelProps['groups'] {
  const { due, planned } = m.tasks;
  const groups = [
    {
      id: 'missed',
      title: m.plan.moveMissed,
      items: missed.map((late) => ({
        id: late.taskId,
        name: late.name,
        note: [interpolate(due, { date: day(late.deadline, late.off) }), interpolate(planned, { date: day(late.finish) }), late.newly ? null : m.plan.moveAlreadyMissed].filter(Boolean).join(' · '),
        open: open(late.taskId),
      })),
    },
    { id: 'kept', title: m.plan.moveKept, items: kept.map((held) => ({ id: held.taskId, name: held.name, note: m.plan.constraints[held.constraint], open: open(held.taskId) })) },
  ];
  return groups.filter((group) => group.items.length > 0);
}
