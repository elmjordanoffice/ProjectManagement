import type { AppRouterOutputs } from '@almodeer/server/router';

type Preview = AppRouterOutputs['plan']['moveUnfinishedPreview'];
type Moved = Preview['moved'][number];

/** The day a task that moves goes on: the day moved work starts, or a later one where what it waits for puts it there. */
export const goesOnFrom = ({ from }: Pick<Preview, 'from'>, { startAfter }: Pick<Moved, 'startAfter'>): string => (startAfter > from ? startAfter : from);

/** The tasks that move, in two: what was planned before today, by its first day, and what follows it. */
export function movedIn({ today, moved }: Pick<Preview, 'today' | 'moved'>): { before: Moved[]; following: Moved[] } {
  const past = (t: Moved) => t.startBefore < today || t.finishBefore < today;
  return {
    before: moved.filter(past).sort((a, b) => a.startBefore.localeCompare(b.startBefore) || a.finishBefore.localeCompare(b.finishBefore)),
    following: moved.filter((t) => !past(t)),
  };
}
