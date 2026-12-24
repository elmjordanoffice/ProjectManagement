import { round } from '../geometry';
import { diamond } from './marks';
import { across, box, dayScale, down, type Shape } from './shapes';

/** The milestones of a report on one line of days: solid as far as today, a solid diamond for each that is done, and its words under it. */
export interface MilestoneLineFacts {
  /** In the order of their days. */
  marks: readonly { day: number; done: boolean }[];
  today: number;
}

export interface MilestoneLineDrawn {
  height: number;
  under: Shape[];
  over: Shape[];
  /** Where each milestone's words start, and the width each may take. */
  starts: number[];
  each: number;
  today: number;
  /** Every milestone stands over its own words. Where one doesn't, the milestones go down the page instead. */
  fits: boolean;
}

/** A diamond is drawn this far from its middle to each side. */
const HALF = 7;
const APART = 20;
const LINE = 9;

/** `top` is the room over the line for today's own words. */
export function milestoneLine({ marks, today }: MilestoneLineFacts, width: number, top: number): MilestoneLineDrawn {
  const days = marks.map((m) => m.day);
  const first = Math.min(today, ...days);
  const last = Math.max(today, first + 1, ...days);
  const X = dayScale(first, last, HALF, width - HALF);
  const at = days.map((d) => X.at(d));
  const each = Math.max(0, (width - APART * (marks.length - 1)) / Math.max(1, marks.length));
  const starts = at.map((x) => Math.min(x - HALF, width - each));
  for (let i = 1; i < starts.length; i += 1) starts[i] = Math.max(starts[i]!, starts[i - 1]! + each + APART);
  for (let i = starts.length - 1, end = width; i >= 0; end = starts[i]! - APART, i -= 1) starts[i] = Math.min(starts[i]!, end - each);
  const y = top + LINE;
  const now = X.at(today);
  const over: Shape[] = [];
  if (now > HALF) over.push({ d: box(0, y - 2, now, 4, 2), fill: 'ink' });
  over.push({ d: down(now, y - LINE, y + LINE), line: 'today', width: 2.5, round: true });
  marks.forEach((m, i) => over.push(...diamond(m.done ? 'met' : 'promised', at[i]!, y)));
  return {
    height: y + LINE,
    under: [{ d: across(0, width, y), line: 'planned', width: 1.5 }],
    over,
    starts: starts.map(round),
    each,
    today: now,
    fits: at.every((x, i) => x >= starts[i]! - 0.5 && x <= starts[i]! + each),
  };
}
