import { diamond } from './marks';
import { across, box, dayScale, down, type Shape } from './shapes';

/**
 * The days a client has to pay in: from the day the invoice arrived to the day the payment is due, solid as far as
 * today. Days past the due one are red.
 */
export interface PayTermFacts {
  from: number;
  due: number;
  today: number;
}

export interface PayTermDrawn {
  height: number;
  under: Shape[];
  over: Shape[];
  /** Where each date's words are held, on the line under. The due one ends at its mark where the drawing ends there. */
  dueAt: number;
  today: number;
}

const LINE = 12;

export function payTerm({ from, due, today }: PayTermFacts, width: number): PayTermDrawn {
  const last = Math.max(due, today, from + 1);
  const X = dayScale(from, last, 0, width - 7);
  const dueAt = X.at(Math.max(due, from));
  const lived = X.at(Math.max(from, Math.min(today, due)));
  const over: Shape[] = [];
  if (lived > 0) over.push({ d: box(0, LINE - 2.5, lived, 5, 2.5), fill: 'ink' });
  if (today > due) over.push({ d: box(dueAt, LINE - 2.5, X.at(today) - dueAt, 5, 2.5), fill: 'late' });
  const now = X.at(Math.max(from, today));
  over.push(...diamond('promised', dueAt, LINE), { d: down(now + (now ? 0 : 1.25), 0, LINE * 2), line: 'today', width: 2.5, round: true });
  return { height: LINE * 2, under: [{ d: across(0, width, LINE), line: 'planned', width: 1.5 }], over, dueAt, today: now };
}
