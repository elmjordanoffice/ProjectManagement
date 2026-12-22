import { formOf } from '@almodeer/tokens';
import { diamond, spanBar } from '../marks';
import { across, dayScale, down, type Shape } from '../shapes';
import type { Stretch } from './cascade';
import { livedBar, monthAxis, sizeIn, todayMark, type WorkPlace, type WorkRoom } from './room';

export interface WaitData {
  today: number;
  /** The day the work is due. */
  due: number;
  rows: readonly { id: string; wait: Stretch | null; idle: Stretch | null; work: Stretch }[];
  /** Whether the last landing is another one than the first, so that a bracket says what an answer in time saves. */
  saves: boolean;
  monthName: (day: number) => string;
}

/**
 * The wait (docs/ui/house-style.md 6.3): what an answer does to a promised date, if it comes in time and if it takes as
 * long as last time. The keys of its words: `due`, `head:<id>`, `idle:<id>`, `wait:<id>`, `work:<id>`, `lands:<id>`,
 * `saves`, `today` and the months.
 */
export interface WaitLaid {
  phone: boolean;
  height: number;
  under: Shape[];
  over: Shape[];
  places: WorkPlace[];
}

const post = { line: 'ink', width: 2, round: true } as const;

export function layWait(room: WorkRoom, data: WaitData): WaitLaid {
  const { width: w, scale: k, note: n, small: s } = room;
  const size = sizeIn(room);
  const phone = formOf('wait', w, k) === 0;
  const starts = data.rows.map((r) => (r.idle ?? r.wait ?? r.work)[0]);
  const first = Math.min(data.today, ...starts);
  const last = Math.max(data.due + 1, ...data.rows.map((r) => r.work[1] + 1));
  // Room past the last landing, so that its words stand under it.
  const end = last + Math.max(3, Math.round((last - first) * 0.11));
  const X = dayScale(first, end, 1, w - 4);
  // A day is due, and work lands, at the end of the day.
  const dueX = X.at(data.due + 1);
  const now = X.at(data.today);
  const answered = X.at(starts[0] ?? data.today);
  const places: WorkPlace[] = [];
  const over: Shape[] = [];

  // Today and the date due share the first line; where large text leaves no room for both, the date takes the next one.
  const due = size('due');
  const dueLeft = Math.max(0, Math.min(dueX, w - due.width / 2) - due.width / 2);
  const drop = dueLeft < now + size('today').width + 10 ? n + 4 : 0;
  // It stands clear of the today line wherever that leaves it enough room; where it doesn't, the line starts under it.
  const beside = w - now - 10 >= 130 * k;
  const dueFrom = beside ? now + 10 : 0;
  const dueMid = Math.max(dueFrom + due.width / 2, Math.min(dueX, w - due.width / 2));
  const head = drop + due.height + 11;
  const top = head + 21;
  places.push({ key: 'due', s: dueMid, y: drop, w: w - dueFrom, a: 'mid' });

  let y = top;
  const lands: { x: number; bar: number }[] = [];
  data.rows.forEach((r, i) => {
    const land = X.at(r.work[1] + 1);
    const work = X.at(r.work[0]);
    const from = X.at(starts[i]!);
    const words = size(`head:${r.id}`);
    // The bracket stands over the last landing. The row's own words keep clear of what it says, on two lines if they must;
    // where that leaves them too little room, the row stands lower.
    const bracket = data.saves && i > 0 && i + 1 === data.rows.length;
    const half = size('saves').width / 2;
    const saved = Math.min((lands[0]?.x ?? 0) / 2 + land / 2, w - half);
    const free = saved - half - 8 - from;
    places.push({ key: `head:${r.id}`, s: from, y, w: bracket && free >= 190 * k ? free : (phone ? w : Math.max(land, w * 0.7)) - from });
    const meets = bracket && words.width > free;
    const bar = y + words.height + (meets ? 32 + s : 15);
    const below = bar + 11;
    const texts: { key: string; x: number; w: number; a: 'start' | 'mid' }[] = [];
    // What happens before the work is said under its own part of the row, beside the work's length. Where that part is
    // too short for a long word, it takes a line of its own under the whole row, and the rest comes after it.
    const lead = r.idle ? { key: `idle:${r.id}`, over: r.idle } : r.wait ? { key: `wait:${r.id}`, over: r.wait } : null;
    const part = lead ? X.at(lead.over[1]) - X.at(lead.over[0]) - 8 : 0;
    const alone = lead !== null && part < 90 * k;
    const after = below + (alone ? size(lead.key).height : 0);
    if (alone) places.push({ key: lead.key, s: from, y: below, w: w - from });
    if (r.idle) {
      over.push({ d: across(X.at(r.idle[0]), work - 5, bar), line: 'planned', width: 1.5, dash: '1.5 4', round: true });
      if (!alone) texts.push({ key: `idle:${r.id}`, x: X.at(r.idle[0]), w: part, a: 'start' });
    }
    if (r.wait) {
      over.push(livedBar(X.at(r.wait[0]), X.at(r.wait[1]) - 3, bar));
      if (!alone) texts.push({ key: `wait:${r.id}`, x: (X.at(r.wait[0]) + X.at(r.wait[1])) / 2, w: part, a: 'mid' });
    }
    if (r.idle || r.wait) over.push({ d: down(from, bar - 10, bar + 10), ...post });
    // Only the part past the date is red, and it is as long as the days it says.
    if (work < dueX) over.push(spanBar(work, Math.min(dueX, land), bar, { kind: 'forecast', height: 12 }));
    if (land > dueX) over.push(spanBar(Math.max(work, dueX + 1), land, bar, { kind: 'forecast', tone: 'late', height: 12 }));
    over.push(...diamond('forecast', land, bar, { r: 7, tone: land > dueX ? 'late' : 'ink' }));

    // The work's length stands under the whole of its bar and never before it; the landing under its diamond, on the next line where the two would meet.
    const length = size(`work:${r.id}`).width;
    const middle = Math.max((work + land) / 2, lead && !alone ? work + length / 2 : length / 2);
    texts.push({ key: `work:${r.id}`, x: Math.min(middle, w - length / 2), w: 200 * k, a: 'mid' });
    const landing = size(`lands:${r.id}`);
    const landX = Math.min(land, w - landing.width / 2);
    const lower = landX - landing.width / 2 < middle + length / 2 + 10 ? s : 0;
    texts.forEach((t) => places.push({ key: t.key, s: t.x, y: after, w: t.w, a: t.a }));
    places.push({ key: `lands:${r.id}`, s: landX, y: after + lower, w: 200 * k, a: 'mid' });
    lands.push({ x: land, bar });
    if (bracket) {
      const by = bar - 24;
      over.push({ d: `M${lands[0]!.x} ${by + 6}V${by}H${land}V${by + 6}`, line: 'ink', width: 1.25 });
      places.push({ key: 'saves', s: saved, y: by - s - 6, w: 200 * k, a: 'mid' });
    }
    y = after + Math.max(lower + landing.height, ...texts.map((t) => size(t.key).height)) + (phone ? 20 : 18);
  });

  const base = y - 6;
  const months = monthAxis(room, X, first, end, base, data.monthName, { edge: w });
  const today = todayMark(room, now, drop > 0 && !beside ? head : n + 4, base - 4, { a: 'start', wordY: 0 });
  // One post through every row. Where the first row's own words reach it, it waits until they are past.
  const clear = answered + size(`head:${data.rows[0]?.id}`).width < dueX - 6;
  const posts: Shape[] = lands.map((l, i) => ({ d: down(dueX, i === 0 && clear ? head + 6 : l.bar - 13, l.bar + 9), ...post }));
  if (!clear) posts.push({ d: down(dueX, head + 6, top - 3), ...post });
  return { phone, height: base + s, under: [...months.shapes, today.shape], over: [...posts, ...diamond('promised', dueX, head, { r: 5.5 }), ...over], places: [...months.places, today.place, ...places] };
}
