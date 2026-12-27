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
  /** How far the round corners at its foot reach in. No day's line stands there, where its own foot would be cut off. */
  corner?: number;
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
  /** Where the hatching and the pins' lines end: at the drawing's foot, or over today's word where it has a line to itself. */
  foot: number;
}

/** What stands under the pins at least, so that the days between them are seen. */
const FIELD = 46;
const HATCH = 4.6;
const APART = 4;
/** Between today's line and its word. */
const BESIDE = 7;

/** The later a day, the higher its pin, so that no line passes through another's words. */
export function layPins({ today, pins, late = null }: PinsInput, { width, sizeOf, edge = 8, corner = 0 }: PinsRoom): PinsLayout {
  const days = [today, ...pins.map((pin) => pin.on)].map(dayNumber);
  const [soonest, latest] = [Math.min(...days), Math.max(...days)];
  const monthOf = (day: number) => dayNumber(`${isoOfDay(day).slice(0, 7)}-01`);
  // To the end of the last day's month, and at least half a year, so that a near date isn't drawn as if it were far.
  const [, end = 0] = monthStarts(monthOf(latest) - 1, monthOf(latest) + 40);
  const axis = (from: number, to = Math.max(end, from + 184)) => {
    let [first, last] = [from, to];
    // Both ends move out until the soonest day and the latest stand clear of the corners. A drawing no wider than its corners has no such place.
    const reach = () => Math.ceil((corner * (last - first)) / width);
    while (width > corner * 4 && (soonest - first < reach() || last - latest < reach())) {
      const room = reach();
      [first, last] = [Math.min(first, soonest - room), Math.max(last, latest + room)];
    }
    return { first, last, at: (day: number) => round(((day - first) / (last - first)) * width) };
  };
  const size = (id: string) => sizeOf(id) ?? { width: 0, height: 0 };
  const word = size('today');
  // Today's word stands after its line, or before it where a day that is near would run its own line through it.
  const afterFits = ({ at }: ReturnType<typeof axis>) => {
    const now = at(dayNumber(today));
    const to = now + BESIDE + word.width;
    return to + edge <= width && !pins.some((pin) => at(dayNumber(pin.on)) > now && at(dayNumber(pin.on)) < to + APART);
  };
  const room = BESIDE + word.width + APART;
  const near = axis(monthOf(soonest));
  // With no room on either side the drawing begins as many days sooner as the word is long.
  const sooner = () => dayNumber(today) - Math.ceil((room * (near.last - dayNumber(today))) / (width - room));
  const { first, last, at } = afterFits(near) || near.at(dayNumber(today)) >= room || width <= room * 2 ? near : axis(sooner(), near.last);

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

  const now = at(dayNumber(today));
  const hatch: PinsLayout['hatch'] = [];
  if (late) {
    const [from, to] = [at(dayNumber(late[0])), at(dayNumber(late[1]))];
    const lines = Math.floor((to - from) / HATCH);
    for (let i = 1; i < lines; i++) hatch.push({ x: round(from + i * HATCH), opacity: round(0.2 + (0.7 * i) / lines) });
  }
  // Today's word stands on the side of its line where nothing is drawn through it. In the middle of the late days there is none,
  // and it has a line to itself under them.
  const lines = [...placed, ...hatch].map(({ x }) => x);
  const sides = [
    { s: now + BESIDE, fits: now + BESIDE + word.width + edge <= width, clear: !lines.some((x) => x > now && x < now + room) },
    { s: now - BESIDE - word.width, fits: now >= room, clear: !lines.some((x) => x < now && x > now - room) },
  ];
  const beside = sides.find(({ fits, clear }) => fits && clear);
  const { s } = beside ?? sides.find(({ fits }) => fits) ?? sides[1]!;
  const field = lowest + (beside ? Math.max(FIELD, word.height + 20) : FIELD);
  const height = Math.ceil(beside ? field : field + APART + word.height + 8);
  return {
    height,
    months: monthStarts(first, last - 1).map(at),
    today: { x: now, s: round(s), y: round(height - word.height - 8) },
    pins: placed,
    hatch,
    hatchTop: round(lowest + APART),
    foot: beside ? height : round(field),
  };
}
