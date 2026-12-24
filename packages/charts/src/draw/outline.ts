import { marks as size } from '@almodeer/tokens';
import { round } from '../geometry';
import { diamond, spanBar } from './marks';
import { down, type Shape } from './shapes';

/**
 * What a template of a project holds, as one phase of an outline that names its own parts: the phase, two of its tasks as
 * long as they take, the one that waits for the other, and the milestone they lead to. No day stands on it, since a template has none.
 */
export const OUTLINE = ['phases', 'tasks', 'links', 'milestones'] as const;
export type OutlinePart = (typeof OUTLINE)[number];

export interface OutlineLayout {
  height: number;
  shapes: Shape[];
  /** Each part's words, level with its mark, all from one place. */
  labels: { part: OutlinePart; s: number; y: number; w: number }[];
}

/** The widest that the marks are drawn, and the share of a narrow page that they take. */
const WIDEST = 240;
const SHARE = 0.4;
const ROW = 38;
const AIR = 12;

export function layoutOutline(width: number, scale: number, tall: (part: OutlinePart) => number): OutlineLayout {
  const end = Math.min(WIDEST, width * SHARE);
  const s = end + 24;
  let height = 0;
  const middles = OUTLINE.map((part) => {
    const row = Math.max(ROW * scale, tall(part) + AIR);
    height += row;
    return height - row / 2;
  }) as [number, number, number, number];
  const [phase, first, second, reached] = middles;
  const [from, meet, to] = [end * 0.05, end * 0.46, end * 0.9];
  // The second task starts where the first one ends, and the line between them turns with a round corner.
  const [turn, fall] = [6, meet + 12];
  const link = `M${round(meet + 3)} ${round(first)}H${round(fall - turn)}Q${round(fall)} ${round(first)} ${round(fall)} ${round(first + turn)}V${round(second - size.bar.height / 2 - 4)}`;
  return {
    height: Math.ceil(height),
    shapes: [
      { d: down(end, phase + size.bar.thick / 2 + 4, reached - 11), line: 'hair', width: 1.5 },
      spanBar(0, end, phase, { height: size.bar.thick }),
      spanBar(from, meet, first, { kind: 'plan' }),
      { d: link, line: 'mute', width: 1.5, round: true },
      spanBar(fall - 6, to, second, { kind: 'plan' }),
      ...diamond('promised', end, reached, { r: 7 }),
    ],
    labels: OUTLINE.map((part, i) => ({ part, s, y: middles[i]!, w: width - s })),
  };
}
