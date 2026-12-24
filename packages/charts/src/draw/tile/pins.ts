import { round } from '../../geometry';
import { dayNumber, isoOfDay, monthStarts } from '../../time';

/** Days pinned on a grid of months: today, what was promised, and where it lands. */

export interface PinInput {
  id: string;
  /** The day, "2027-08-31". */
  on: string;
}

export interface PinsInput {
  today: string;
  pins: readonly PinInput[];
  /** The days between two dates that are late: hatched, darker the later they are. */
  late?: readonly [from: string, to: string] | null;
}

export interface PinsRoom {
  width: number;
  /** How large the words of a pin came out, and today's word under `today`. Null until they have been set once. */
  sizeOf: (id: string) => { width: number; height: number } | undefined;
  /** Kept clear of the drawing's own edges by the words. */
  edge?: number;
}

export interface PlacedPin {
  id: string;
  /** The day's own place, where its line stands. */
  x: number;
  /** The start and the top of its words. */
  s: number;
  y: number;
  /** Where its line starts, under its words. */
  from: number;
}

export interface PinsLayout {
  height: number;
  months: number[];
  today: { x: number; s: number; y: number };
  pins: PlacedPin[];
  hatch: { x: number; opacity: number }[];
  /** Where the hatching starts: under the lowest pin. */
  hatchTop: number;
}

/** What stands under the pins at least, so that the days between them are seen. */
const FIELD = 46;
const HATCH = 4.6;
const APART = 4;

/** The later a day, the higher its pin, so that no line passes through another's words. */
export function layPins({ today, pins, late = null }: PinsInput, { width, sizeOf, edge = 8 }: PinsRoom): PinsLayout {
  const days = [today, ...pins.map((pin) => pin.on)].map(dayNumber);
  const monthOf = (day: number) => dayNumber(`${isoOfDay(day).slice(0, 7)}-01`);
  const first = monthOf(Math.min(...days));
  // To the end of the last day's month, and at least half a year, so that a near date isn't drawn as if it were far.
  const [, end = 0] = monthStarts(monthOf(Math.max(...days)) - 1, monthOf(Math.max(...days)) + 40);
  const last = Math.max(end, first + 184);
  const at = (day: number) => round(((day - first) / (last - first)) * width);
  const size = (id: string) => sizeOf(id) ?? { width: 0, height: 0 };

  const placed: PlacedPin[] = [];
  let lowest = 0;
  for (const pin of [...pins].sort((a, b) => dayNumber(b.on) - dayNumber(a.on))) {
    const own = size(pin.id);
    const x = at(dayNumber(pin.on));
    const s = round(Math.max(edge, Math.min(width - edge - own.width, x - own.width / 2)));
    const before = placed.at(-1);
    // The next one stands lower: right under the last while the two would touch, a step under it where they are clear of each other.
    const clear = before && s + own.width + APART <= before.s;
    const y = !before ? 0 : before.y + size(before.id).height + (clear ? -APART : APART);
    placed.push({ id: pin.id, x, s, y, from: y + own.height / 2 });
    lowest = Math.max(lowest, y + own.height);
  }

  const word = size('today');
  const now = at(dayNumber(today));
  const height = Math.ceil(lowest + Math.max(FIELD, word.height + 20));
  const beside = now + 7 + word.width + edge <= width;
  const hatch: PinsLayout['hatch'] = [];
  if (late) {
    const [from, to] = [at(dayNumber(late[0])), at(dayNumber(late[1]))];
    const lines = Math.floor((to - from) / HATCH);
    for (let i = 1; i < lines; i++) hatch.push({ x: round(from + i * HATCH), opacity: round(0.2 + (0.7 * i) / lines) });
  }
  return {
    height,
    months: monthStarts(first, last - 1).map(at),
    today: { x: now, s: round(beside ? now + 7 : now - 7 - word.width), y: round(height - word.height - 8) },
    pins: placed,
    hatch,
    hatchTop: round(lowest + APART),
  };
}
