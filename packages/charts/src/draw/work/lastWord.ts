import { marks } from '@almodeer/tokens';
import { down, type Shape } from '../shapes';
import { daysOf } from './room';

export interface LastWordLaid {
  height: number;
  shapes: Shape[];
}

/** A tick is never further from the next than this: the days of two parties are compared by their length. */
const PITCH = 7;
/** What today's own line keeps free on each side. */
const CLEAR = 6;

/**
 * The days since somebody's last word (docs/ui/pages/roles.md section 11): one tick a day, up to today at the end of the
 * room, so that the rows under each other share the line their column draws. `own`: there is no column, and the days start
 * at the reading side with a line of today after them.
 */
export function layLastWord(width: number, days: number, own: boolean): LastWordLaid {
  const { tall } = marks.tick;
  const y = tall + 3;
  const per = Math.min(PITCH, (width - CLEAR * 2) / Math.max(1, days));
  const long = days * per;
  return {
    height: y + 3,
    shapes: [
      ...daysOf(days, own ? 0 : width - CLEAR - long, y, { per }),
      ...(own ? [{ d: down(long + CLEAR, 0, y + 3), line: 'today', width: 2, round: true } as const] : []),
    ],
  };
}
