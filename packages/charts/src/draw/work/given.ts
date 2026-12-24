import { diamond, ticks } from '../marks';
import { across, dashes, down, type Shape } from '../shapes';
import { canCount, sizeIn, thin, type WorkPlace, type WorkRoom } from './room';

/** What is laid out for a day somebody gave, or a length with no date yet. */
export interface GivenLaid {
  height: number;
  shapes: Shape[];
  places: WorkPlace[];
}

export interface GivenData {
  today: number;
  /** The day given, today or later. */
  on: number;
  isOff: (day: number) => boolean;
  /** Something can start after it. */
  then: boolean;
}

/** Below this, at the usual text size, what follows stands under the line and not at its end. */
const BESIDE = 560;

/**
 * A day somebody just gave: a tick a day from today to the four corners of that day. It is their own estimate, so it is
 * ink and never red. The keys of its words: `today`, `said` for the day itself, and `then` for what can start after it.
 */
export function layGiven(room: WorkRoom, { today, on, isOff, then }: GivenData): GivenLaid {
  const { width: w, scale: k, small, note } = room;
  const size = sizeIn(room);
  const days = on - today;
  const beside = then && w / k >= BESIDE;
  const thenWidth = Math.min(360 * k, w * 0.42);
  const base = small + note + 26;
  const line = beside ? w - thenWidth - 60 * k : w - 16;
  const per = Math.max(1, Math.min(22, (line - 40) / Math.max(1, days)));
  const x = Math.min(line - 8, 11 + days * per + 14);
  const shapes: Shape[] = [{ d: down(3, base - 26, base + 4), line: 'today', width: 2, round: true }];
  if (days > 0) {
    if (canCount(days, per)) shapes.push({ ...ticks(days, 11, base, { pitch: per, kind: 'plan', off: (i) => isOff(today + i) }), line: 'ink' });
    else shapes.push(...dashes(11, x - 12, base - 8, [6, 5], { line: 'ink', width: 3 }));
  }
  shapes.push(...diamond('forecast', x, base - 9, { r: 7.5 }));
  const said = size('said').width;
  const saidX = Math.max(said / 2, Math.min(w - said / 2, x));
  const places: WorkPlace[] = [
    { key: 'today', s: 0, y: 0, w: 80 * k },
    { key: 'said', s: saidX, y: base + 6, w: Math.min(w, 320 * k), a: 'mid' },
  ];
  const under = base + 6 + size('said').height;
  if (!then) return { height: under, shapes, places };
  if (!beside) {
    places.push({ key: 'then', s: 0, y: under + 14, w });
    return { height: under + 14 + size('then').height, shapes, places };
  }
  const at = Math.max(x + 60, Math.min(w - thenWidth, Math.max(x + 110 * k, saidX + said / 2 + 32)));
  shapes.push({ d: across(x + 14, at - 12, base - 9), ...thin });
  const height = size('then').height;
  const top = Math.max(0, base - 9 - note / 2 - 1);
  places.push({ key: 'then', s: at, y: top, w: w - at });
  return { height: Math.max(under, top + height), shapes, places };
}

/**
 * A length the contract gives and no date yet: so many working days from whatever starts them, a week's two days off
 * lower, to the diamond of the answer. It stands on no calendar, so its ends are named (`from`, `to`) and not dated.
 */
export function layTerm(room: WorkRoom, { days }: { days: number }): GivenLaid {
  const { width: w, note } = room;
  const size = sizeIn(room);
  const span = days + Math.floor((days - 1) / 5) * 2;
  const [from, to] = [size('from'), size('to')];
  // The answer's words stand level with its diamond, so the line leaves them their height.
  const base = Math.max(26, to.height / 2 + 9);
  const per = Math.min(18, (w - 40) / span);
  const x = 2 + span * per + 20;
  const shapes: Shape[] = [
    { d: down(2, base - 25, base + 3), line: 'ink', width: 2, round: true },
    { ...ticks(span, 10, base, { pitch: per, kind: 'plan', off: (i) => i % 7 >= 5 }), line: 'ink' },
    ...diamond('promised', x, base - 9, { r: 7 }),
  ];
  const beside = x + 14 + to.width <= w;
  if (beside) {
    const foot = base - 9 + to.height / 2;
    const y = from.width > x + 6 ? Math.max(base + 8, foot + 2) : base + 8;
    return { height: Math.max(y + from.height, foot), shapes, places: [{ key: 'from', s: 0, y, w }, { key: 'to', s: x + 14, y: base - 9, w: w - x - 14, mid: true }] };
  }
  const toX = Math.min(w - to.width / 2, x);
  const met = from.width + 12 > toX - to.width / 2;
  const y = base + 8 + (met ? from.height : 0);
  return { height: y + Math.max(note, to.height), shapes, places: [{ key: 'from', s: 0, y: base + 8, w }, { key: 'to', s: toX, y, w, a: 'mid' }] };
}
