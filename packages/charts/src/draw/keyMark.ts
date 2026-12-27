import { marks } from '@almodeer/tokens';
import { contractDay, diamond, spanBar } from './marks';
import { across, type Shape } from './shapes';

/** What a line of days is explained by, each as it looks in the drawing itself: a key has four of them at most. */
export type KeyMark = 'contract' | 'planned' | 'done' | 'left' | 'lands' | 'baseline';

export interface KeyMarkDrawn {
  width: number;
  height: number;
  shapes: Shape[];
}

const HEIGHT = 16;
const LONG = 20;
const Y = HEIGHT / 2;

/** A mark by itself, as large as it is on a page, to stand before its word. */
export function keyMark(is: KeyMark): KeyMarkDrawn {
  const drawn = (width: number, ...shapes: Shape[]): KeyMarkDrawn => ({ width, height: HEIGHT, shapes });
  switch (is) {
    case 'contract':
      return drawn(4, contractDay(2, Y, 7));
    case 'planned':
      return drawn(LONG, spanBar(0, LONG, Y, { kind: 'plan', height: marks.bar.thick }));
    case 'done':
      return drawn(LONG, spanBar(0, LONG, Y, { height: marks.bar.thick }));
    case 'left':
      return drawn(LONG, { d: across(0, LONG, Y), line: 'planned', width: 1.5, dash: '1.5 3' });
    case 'lands':
      return drawn(14, ...diamond('forecast', 7, Y));
    case 'baseline':
      return drawn(LONG, { d: across(0, LONG, Y), line: 'planned', width: 2 });
  }
}
