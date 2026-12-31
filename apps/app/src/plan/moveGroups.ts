import { interpolate } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import type { ListPanelProps } from '../kit';
import { useLook } from '../kit/look';
import type { Press } from '../kit/hand';

type Preview = AppRouterOutputs['plan']['moveUnfinishedPreview'];

/** Under the tasks that move, wherever they are listed: the contract dates missed by it, and the work that a date of its own holds. Days are said as the page says them. */
export function useMoveGroups({ missed, kept }: Pick<Preview, 'missed' | 'kept'>, open: (taskId: string) => Press, day: (iso: string) => string): ListPanelProps['groups'] {
  const { m } = useLook();
  const { due } = m.commitments;
  const { planned } = m.tasks;
  const groups = [
    {
      id: 'missed',
      title: m.plan.moveMissed,
      items: missed.map((late) => ({
        id: late.taskId,
        name: late.name,
        note: [interpolate(due, { date: day(late.deadline) }), interpolate(planned, { date: day(late.finish) }), late.newly ? null : m.plan.moveAlreadyMissed].filter(Boolean).join(' · '),
        open: open(late.taskId),
      })),
    },
    { id: 'kept', title: m.plan.moveKept, items: kept.map((held) => ({ id: held.taskId, name: held.name, note: m.plan.constraints[held.constraint], open: open(held.taskId) })) },
  ];
  return groups.filter((group) => group.items.length > 0);
}
