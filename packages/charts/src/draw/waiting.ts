import { marks } from '@almodeer/tokens';
import { round } from '../geometry';
import { monthStarts } from '../time';
import { diamond, spanBar } from './marks';
import { across, box, dayScale, down, evenly, type Shape } from './shapes';

/**
 * What waits behind a late piece, on its days (docs/ui/pages/workbench.md section 5): a row for each piece, its days as
 * an outline, what is done of them solid, the days lost in red up to today, and an elbow from each piece to the one that
 * can't start without it. The words of a row stand at its bar's end, or before it where they would run out of the window
 * or through today or the contract's day.
 */
export interface WaitingRow {
  id: string;
  /** Its first and last planned days. */
  from: number;
  to: number;
  milestone: boolean;
  /** How much of it is done, 0 to 100. */
  done: number;
  late: boolean;
  /** The days it is due: the contract's two while it gives two. */
  due: readonly number[];
  /** The words at its bar, the whole of them first and shorter ones after: how wide each comes out. */
  says: readonly number[];
}

export interface WaitingData {
  today: number;
  /** The day the contract gives the project, where it gives one. */
  contract: number | null;
  rows: readonly WaitingRow[];
  /** What waits for what, by the rows' ids. A line from outside the rows comes in from the top. */
  links: readonly { from: string | null; to: string; ends: 'FS' | 'SS' | 'FF' | 'SF' }[];
  monthWidth: (day: number) => number;
}

export interface WaitingLaid {
  height: number;
  /** What a row's words may cover: the months. */
  under: Shape[];
  over: Shape[];
  months: { day: number; s: number; w: number }[];
  todayAt: number;
  contractAt: number | null;
  /** Each row's middle, and where its words stand: the say'th of them, held at `s`. Null where none fits. */
  rows: { id: string; y: number; words: { say: number; s: number; w: number; a: 'start' | 'end' } | null }[];
  /** Some row's shortest words have no room on either side of its bar and lie over it: the rows are better said as a list. */
  crowded: boolean;
}

const CLEAR = 9;

export function layWaiting({ width, head, row }: { width: number; /** The room over the rows, for the months and what the two lines are called. */ head: number; row: number }, { today, contract, rows, links, monthWidth }: WaitingData): WaitingLaid {
  const days = rows.flatMap((r) => [r.from, r.to, ...r.due]);
  const from = Math.min(today - 14, ...days) - 4;
  const last = Math.max(today + 28, ...(contract === null ? [] : [contract]), ...days);
  // Room after the last of them for the least that is said of it.
  const said = Math.max(0, ...rows.filter((r) => Math.max(r.to, ...r.due) === last).map((r) => r.says.at(-1) ?? 0));
  const share = Math.min(0.4, (said + CLEAR + 8) / Math.max(width, 1));
  const to = last + Math.max(10, Math.ceil(((last - from) * share) / (1 - share)));
  const X = dayScale(from, to, 0, width);
  const foot = head + rows.length * row;
  const now = round(X.at(today));
  const due = contract === null ? null : round(X.at(contract + 1));
  const under: Shape[] = [];
  const over: Shape[] = [];

  const months = evenly(monthStarts(from - 1, to - 1).map((day) => ({ day, x: X.at(day), w: monthWidth(day) }))).filter((m) => m.x + 5 + m.w <= width);
  for (const { x } of months) under.push({ d: down(x, head, foot), line: 'hair', width: 1 });
  under.push({ d: across(0, width, head - 0.5), line: 'planned', width: 1 });
  if (due !== null) over.push({ d: down(due, head, foot), line: 'ink', width: marks.line.contract });
  over.push({ d: down(now, head, foot), line: 'today', width: 2 });

  let crowded = false;
  const at = new Map<string, { x1: number; x2: number; y: number; stone: boolean }>();
  const laid = rows.map((r, i) => {
    const y = head + i * row + row / 2;
    const [a, b] = [X.at(r.from), X.at(r.to + 1)];
    const reach = [a, b];
    const tick = (day: number, tall: number) => {
      const x = X.at(day) + X.per / 2;
      over.push({ d: down(x, y - tall, y + tall), line: 'ink', width: 1.75, round: true });
      reach.push(x - 1, x + 1);
    };
    if (r.milestone) {
      const x = X.at(r.to) + X.per / 2;
      reach.splice(0, 2, x - 7, x + 7);
      if (r.late) {
        over.push({ d: across(X.at(r.due[0] ?? r.to) + X.per / 2, now, y), line: 'late', width: 4 });
        reach.push(now);
      }
      for (const day of r.due) if (Math.abs(day - r.to) * X.per > 9) tick(day, 9);
      over.push(...diamond(r.done === 100 ? 'met' : 'promised', x, y));
      at.set(r.id, { x1: x, x2: x, y, stone: true });
    } else {
      // A bar too short to be an outline is drawn lower, so it never reads as a ring.
      const height = b - a < 14 ? marks.bar.height : marks.bar.thick;
      over.push({ d: box(a + 0.75, y - height / 2 + 0.75, Math.max(b - a - 1.5, 1), height - 1.5, height / 2), fill: 'ground', line: 'ink', width: 1.5 });
      if (r.done > 0) over.push(spanBar(a, a + ((b - a) * r.done) / 100, y, { height }));
      if (r.late && now - b > 3) {
        over.push(spanBar(b + 1.5, now - 1, y, { tone: 'late', height: marks.bar.thick - 1 }));
        reach.push(now);
      }
      for (const day of r.due) if (day !== r.to) tick(day, 7);
      at.set(r.id, { x1: a, x2: b, y, stone: false });
    }
    const [left, right] = [Math.min(...reach), Math.max(...reach)];
    const clear = (s: number, e: number) => s >= 0 && e <= width && ![now, due].some((x) => x !== null && s - 6 < x && e + 5 > x);
    let words: WaitingLaid['rows'][number]['words'] = null;
    r.says.some((w, say) => {
      if (clear(right + CLEAR, right + CLEAR + w)) words = { say, s: right + CLEAR, w, a: 'start' };
      else if (clear(left - CLEAR - w, left - CLEAR)) words = { say, s: left - CLEAR, w, a: 'end' };
      return words !== null;
    });
    // Its state is never left out: at worst the shortest words cross a line, on a ground of their own.
    const least = r.says.at(-1);
    if (!words && least !== undefined) {
      const after = right + CLEAR + least <= width;
      words = { say: r.says.length - 1, w: least, ...(after ? { s: right + CLEAR, a: 'start' } : { s: Math.max(least, left - CLEAR), a: 'end' }) };
      crowded ||= !after && least > left - CLEAR;
    }
    return { id: r.id, y, words };
  });

  const seen = new Set<string>();
  for (const { from: first, to: then, ends } of links) {
    const b = at.get(then);
    if (!b) continue;
    const a = first === null ? null : at.get(first);
    if (first !== null && !a) continue;
    const key = `${first}>${then}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const goes = b.stone ? b.x1 : ends.endsWith('F') ? b.x2 - 6 : b.x1 + 6;
    const sign = a && b.y < a.y ? -1 : 1;
    const land = b.y - sign * (b.stone ? 10 : 8);
    const arrow = `M${round(goes - 3.5)} ${round(land - sign * 4)}L${round(goes)} ${round(land)}L${round(goes + 3.5)} ${round(land - sign * 4)}`;
    let path = `M${round(goes)} ${round(head)}V${round(land)}`;
    if (a) {
      const leaves = a.stone ? a.x1 : ends.startsWith('F') ? a.x2 - 6 : a.x1 + 6;
      const turn = b.y - sign * (row / 2);
      path = `M${round(leaves)} ${round(a.y + sign * (a.stone ? 8 : 6))}${Math.abs(leaves - goes) < 1 ? '' : `V${round(turn)}H${round(goes)}`}V${round(land)}`;
    }
    under.push({ d: path, line: 'planned', width: 1.5 }, { d: arrow, line: 'planned', width: 1.5, round: true });
  }
  return { height: foot, under, over, months: months.map(({ day, x, w }) => ({ day, s: x + 5, w })), todayAt: now, contractAt: due, rows: laid, crowded };
}
