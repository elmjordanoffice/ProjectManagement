import { marks } from '@almodeer/tokens';
import { diamond, spanBar } from '../marks';
import { down, type Shape } from '../shapes';
import { sizeIn, todayMark, type WorkPlace, type WorkRoom } from './room';

export interface SilenceData {
  /** The day of the last word; null where there was none. */
  since: number | null;
  /** The day word is needed by, which may be ahead. */
  needed: number;
  today: number;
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
/** Where the date needed stands when nothing is drawn before it, and how far what comes after a date stands from its line. */
const FIRST = 7;
const CLEAR = 4;
/** From the date needed, over the days or beside them, to the ground they stand on. */
const OVER = 36;

/**
 * The days without a word (docs/ui/pages/roles.md section 8), as one bar whatever their number, so that silences beside each other
 * read alike: in ink since the last word, in crimson from the day it was needed, which is marked, and an outline for the days
 * that are left. A day is as long as any other in it. Every such drawing stands on the same ground, so two beside each other
 * share it. The keys of its words: `today`, `needed` and `words`.
 */
export function laySilence(room: WorkRoom, { since, needed, today, level }: SilenceData): SilenceLaid {
  const { width: w, note, small } = room;
  const said = sizeIn(room)('needed');
  const start = since ?? Math.min(needed, today);
  const from = Math.min(start, needed);
  const ahead = needed > today;
  const all = Math.max(1, Math.max(today, needed) - from);
  const beside = ahead && said.width + 44 + all * 3 + 8 <= w;
  const heads = !ahead && needed === from;
  const inset = heads ? FIRST : 2;
  const per = Math.min(DAY, (w - (beside ? said.width + 44 : ahead ? 30 : EDGE) - inset - 2) / all);
  const at = (day: number) => inset + (day - from) * per;
  const y = beside && !level ? small + 31 : small + note + OVER;
  const now = at(today);
  const bar = (x: number, to: number, look: Parameters<typeof spanBar>[3]) => (to > x ? [spanBar(x, to, y - marks.tick.tall / 2, { height: marks.bar.thick, ...look })] : []);
  const over: Shape[] = ahead ? bar(at(start), now, {}) : [...bar(at(start), at(needed) - CLEAR, {}), ...bar(at(needed) + CLEAR, now, { tone: 'late' })];
  const places: WorkPlace[] = [];
  const hang = (x: number) => places.push({ key: 'needed', s: Math.max(0, Math.min(x - said.width / 2, w - said.width)), y: small, w });
  if (ahead) {
    over.push(...bar(now + 8, at(needed) + 8, { kind: 'plan' }));
    const x = at(needed) + 18;
    over.push(...diamond('promised', x, y - 9, { r: 7 }));
    // The days leave it room beside them, so it is measured at its whole length and never wrapped there.
    if (beside) places.push({ key: 'needed', s: x + 16, y: y - 9, w, mid: true });
    else hang(x);
  } else {
    const x = Math.max(FIRST, at(needed));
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
