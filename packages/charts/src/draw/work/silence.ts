import { marks } from '@almodeer/tokens';
import { diamond, spanBar, ticks } from '../marks';
import { down, type Shape } from '../shapes';
import { canCount, daysOf, sizeIn, todayMark, type WorkPlace, type WorkRoom } from './room';

export interface SilenceData {
  /** The day of the last word; null where there was none. */
  since: number | null;
  /** The day word is needed by, which may be ahead. */
  needed: number;
  today: number;
  /** Whether a day is a day off, among those still to come. */
  off: (day: number) => boolean;
  /** Silences stand beside each other, so each keeps the room that the date over its days would take. */
  level: boolean;
}

export interface SilenceLaid {
  height: number;
  over: Shape[];
  places: WorkPlace[];
}

/** A day's own width at most, and what the picture's end keeps for today's line. */
const DAY = 16;
const EDGE = 6;
/** Where the date needed stands when no day is drawn before it, and the first day after it: as far from it as any day is. */
const FIRST = 7;
/** From the date needed, over the days or beside them, to the ground they stand on. */
const OVER = 36;

/**
 * The days without a word (docs/ui/pages/roles.md section 8): a tick a day up to today, in ink, because silence isn't lateness,
 * with the day it was needed marked among them; and for what is still ahead the days that are left, days off lowest. Where
 * they can't be counted they are one bar. Every such drawing stands on the same ground, so two beside each other share it.
 * The keys of its words: `today`, `needed` and `words`.
 */
export function laySilence(room: WorkRoom, { since, needed, today, off, level }: SilenceData): SilenceLaid {
  const { width: w, note, small } = room;
  const said = sizeIn(room)('needed');
  const start = since ?? Math.min(needed, today);
  const from = Math.min(start, needed);
  const ahead = needed > today;
  const all = Math.max(1, Math.max(today, needed) - from);
  const beside = ahead && said.width + 44 + all * 3 + 8 <= w;
  const heads = !ahead && needed === from;
  const inset = heads ? FIRST + DAY / 2 : 2;
  const per = Math.min(DAY, (w - (beside ? said.width + 44 : ahead ? 30 : EDGE) - inset - 2) / all);
  const at = (day: number) => inset + (day - from) * per;
  const y = beside && !level ? small + 31 : small + note + OVER;
  const now = at(today);
  const over: Shape[] = daysOf(today - start, at(start), y, { per });
  const places: WorkPlace[] = [];
  const hang = (x: number) => places.push({ key: 'needed', s: Math.max(0, Math.min(x - said.width / 2, w - said.width)), y: small, w });
  if (ahead) {
    const left = needed - today;
    const first = now + 8;
    over.push(canCount(left, per) ? ticks(left, first, y, { kind: 'plan', pitch: per, off: (i) => off(today + 1 + i) }) : spanBar(first, at(needed), y - marks.tick.tall / 2, { kind: 'plan', height: marks.bar.thick }));
    const x = at(needed) + 18;
    over.push(...diamond('promised', x, y - 9, { r: 7 }));
    // The days leave it room beside them, so it is measured at its whole length and never wrapped there.
    if (beside) places.push({ key: 'needed', s: x + 16, y: y - 9, w, mid: true });
    else hang(x);
  } else {
    const x = heads ? FIRST : Math.max(FIRST, at(needed) - per / 2);
    over.push({ d: down(x, small + note + 12, y + 3), line: 'ink', width: 1.25 }, ...diamond('promised', x, small + note + 8, { r: 6 }));
    hang(x);
  }
  // Today is named straight over its line, and over the date needed where that one stands there too.
  const line = todayMark(room, now + 1, y - 27, y + 4, { wordY: beside ? y - small - 31 : 0 });
  over.push(line.shape);
  places.push(line.place);
  const under = y + (ahead ? Math.max(10, note / 2 - 4) : 10);
  places.push({ key: 'words', s: 0, y: under, w });
  return { height: under + Math.max(note, sizeIn(room)('words').height), over, places };
}
