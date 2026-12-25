import type { DrawnList, MovingWorkListProps } from './contract';
import { DateEnd, useChainWords, useNames } from './shared';

/** The work that moves as a list: when each task finishes once it has moved, and when it does now. */
export function useMovingWorkList({ today, rows, following }: MovingWorkListProps): DrawnList {
  const say = useChainWords(today);
  const namesOf = useNames();
  const group = (id: string, title: string, of: MovingWorkListProps['rows']) => ({
    id,
    title,
    items: of.map((r) => ({
      id: r.id,
      name: r.name,
      note: namesOf(r.who),
      end: <DateEnd on={say.date(r.moves[1], true)} lines={[{ words: say.now(r.planned[1]) }]} />,
      ...(r.open ? { open: r.open } : {}),
    })),
  });
  return {
    title: say.lists.moves(rows.length + following.length),
    note: say.lists.movesNote,
    groups: [group('before', say.lists.before, rows), group('following', say.lists.following, following)].filter((g) => g.items.length > 0),
  };
}
