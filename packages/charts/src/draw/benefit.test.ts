import { describe, expect, it } from 'vitest';
import { benefitTracks, benefitValues, trackShare, tracksShown, type BenefitTrack, type DrawnFrame, type TrackPiece, type ValuePiece, type ValuesOf } from './index';
import { crossed, outside, overlapping, type Said } from './test/laws';
import { estimateTextWidth } from '../geometry';

/** Words as they are set: their own width on one line, and their height in a column. */
function penOf<P>(said: (piece: P) => Said, k: number) {
  const lines = (piece: P) => {
    const words = said(piece);
    return typeof words === 'string' ? [{ text: words }] : words;
  };
  const width = (piece: P) => Math.max(...lines(piece).map(({ text, size = 14 }: { text: string; size?: number }) => Math.ceil(estimateTextWidth(text, size * k))));
  const height = (piece: P, room: number) =>
    lines(piece).reduce((all, { text, size = 14, line = 20 }: { text: string; size?: number; line?: number }) => {
      let [count, row] = [1, ''];
      for (const word of text.split(' ')) {
        const longer = row ? `${row} ${word}` : word;
        if (row && estimateTextWidth(longer, size * k) > room) [count, row] = [count + 1, word];
        else row = longer;
      }
      return all + count * line * k;
    }, 0);
  return { width, height };
}

/** Where the words of a frame stand. */
const placed = <P,>({ labels }: DrawnFrame<P>, pen: { width: (piece: P) => number; height: (piece: P, room: number) => number }) =>
  labels.map(({ key, piece, s, y, w, a, mid }) => {
    const own = Math.min(w, pen.width(piece));
    const h = pen.height(piece, w);
    const left = a === 'mid' ? s - own / 2 : a === 'end' ? s - own : s;
    const top = mid ? y - h / 2 : y;
    return { key, left, right: left + own, top, bottom: top + h };
  });
const numbers = (d: string) => (d.match(/-?\d*\.?\d+/g) ?? []).map(Number);
/** A box as `box` writes it. */
const boxOf = (d: string) => {
  const [x, y, along, c] = numbers(d);
  const deep = numbers(d.slice(d.indexOf('v') + 1))[0]!;
  return { x: x! - c!, y: y!, w: along! + 2 * c!, h: deep + 2 * c! };
};

const NAMES: Record<string, string> = { calls: 'Fewer calls to clinics asking for results', days: 'Patients see their results sooner', pages: 'Clinic staff print fewer results' };
const TRACKS: BenefitTrack[] = [
  { id: 'calls', share: trackShare({ before: 4200, now: 2350, target: 1500, better: 'down' }), now: true, before: true, target: true },
  { id: 'days', share: trackShare({ before: 4, now: 1.8, target: 2, better: 'down' }), now: true, before: true, target: true },
  { id: 'pages', share: trackShare({ before: 9000, now: 7400, target: 2000, better: 'down' }), now: true, before: true, target: true },
];
const trackSaid = (piece: TrackPiece): Said => {
  if (piece.is === 'head') return 'Target';
  if (piece.is === 'rest') return '4 more benefits';
  return { name: [{ text: NAMES[piece.id] ?? 'A benefit with a name of some length that takes several lines', size: 16, line: 22 }, { text: 'Too early to say, 1 value of 3' }], now: '2,350 calls in February', before: '4,200 before', target: [{ text: '1,500', size: 16, line: 24 }, { text: 'by 30 April' }], none: 'How it is measured isn’t set yet' }[piece.is];
};
const roomOf = (width: number, scale = 1) => ({ width, scale, lines: { small: 18 * scale, note: 20 * scale } });
const ROOMS = [[320, 1], [350, 1], [350, 2], [700, 1], [732, 1], [940, 1], [1064, 1], [1064, 2], [1300, 1]] as const;

describe('several benefits on one scale', () => {
  it('measures the way from where each began to its target', () => {
    expect(trackShare({ before: 4200, now: 2850, target: 1500 })).toBe(0.5);
    expect(trackShare({ before: 10, now: 16, target: 15 })).toBe(1.2);
    expect(trackShare({ before: 4200, now: 4500, target: 1500 })).toBe(0);
    expect(trackShare({ before: 5, now: 5, target: 5, better: 'down' })).toBe(1);
    expect(trackShare({ before: 5, now: 6, target: 5, better: 'down' })).toBe(0);
  });

  it('ends each bar at its share, on one scale', () => {
    const { over } = benefitTracks(TRACKS, roomOf(1064), penOf(trackSaid, 1));
    const bars = over.filter(({ fill }) => fill === 'ink').map(({ d }) => boxOf(d));
    expect(bars).toHaveLength(3);
    const per = bars[0]!.w / TRACKS[0]!.share!;
    expect(bars[1]!.w).toBeCloseTo(TRACKS[1]!.share! * per, 0);
    expect(bars[2]!.w).toBeCloseTo(TRACKS[2]!.share! * per, 0);
  });

  it.each(ROOMS)('keeps its words inside, apart and clear of its marks at %i, text %i', (width, k) => {
    const pen = penOf(trackSaid, k);
    const cases = [
      TRACKS,
      TRACKS.map((track) => ({ ...track, share: 0.9 })),
      TRACKS.map((track) => ({ ...track, share: 7 })),
      [...TRACKS, { id: 'none', share: null, now: false, before: false, target: false }, { id: 'words', share: null, now: true, before: false, target: true }, { id: 'waits', share: null, now: false, before: true, target: true }],
    ];
    for (const tracks of cases) {
      const frame = benefitTracks(tracks, roomOf(width, k), pen);
      const words = placed(frame, pen);
      expect(outside(words, width, frame.height)).toEqual([]);
      expect(overlapping(words)).toEqual([]);
      expect(crossed(words, [...frame.under, ...frame.over])).toEqual([]);
    }
  });

  it('counts the last ones where there are more than it holds', () => {
    const many = Array.from({ length: 13 }, (_, i) => ({ id: `${i}`, share: 0.4, now: true, before: true, target: true }));
    expect(tracksShown(many, 1064, 1)).toMatchObject({ rest: 5 });
    expect(tracksShown(many, 350, 1)).toMatchObject({ rest: 7 });
    expect(tracksShown(many.slice(0, 9), 1064, 1)).toMatchObject({ rest: 0 });
    expect(benefitTracks(many, roomOf(1064), penOf(trackSaid, 1)).labels.at(-1)!.key).toBe('rest');
    expect(benefitTracks([], roomOf(1064), penOf(trackSaid, 1)).height).toBe(0);
  });
});

const place = (value: number | null, more: Partial<ValuesOf['places'][number]> = {}) => ({ value, before: false, target: false, note: false, ...more });
const CALLS: ValuesOf = { places: [place(4200, { before: true }), place(null), place(3900), place(3100), place(2600), place(2350), place(null, { note: true }), place(null, { target: true })], target: 1500, event: 2 };
const MONTHS = ['Sep, before', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'];
const valueSaid =
  (of: ValuesOf) =>
  (piece: ValuePiece): Said => {
    if (piece.is === 'target') return 'Target 1,500';
    if (piece.is === 'event') return [{ text: 'Live 3 November', size: 13, line: 18 }];
    if (piece.is === 'value') return [{ text: String(of.places[piece.i]!.value), size: 16, line: 24 }];
    if (piece.is === 'note') return [{ text: 'record from 1 April', size: 13, line: 18 }];
    const name = MONTHS[piece.i % MONTHS.length]!;
    return (piece.is === 'name' && piece.split ? name.split(', ') : [name]).map((text) => ({ text, size: 13, line: 18 }));
  };
const VALUE_ROOMS = [[300, 1], [350, 1], [350, 1.3], [350, 2], [560, 1], [732, 1], [1064, 1], [1064, 2], [1300, 1]] as const;

describe('one benefit, period by period', () => {
  it('draws every value from zero on one scale, and what is from before in grey', () => {
    const { under } = benefitValues(CALLS, roomOf(1064), penOf(valueSaid(CALLS), 1));
    const bars = under.filter(({ fill }) => fill).map(({ d, fill }) => ({ ...boxOf(d), fill }));
    expect(bars.map(({ fill }) => fill)).toEqual(['mute', 'ink', 'ink', 'ink', 'ink']);
    for (const [i, value] of [4200, 3900, 3100, 2600, 2350].entries()) expect(bars[i]!.h / bars[0]!.h).toBeCloseTo(value / 4200, 2);
    expect(under.filter(({ dash, line }) => dash === '4 4' && line === 'ink')).toHaveLength(1);
  });

  it('turns into rows where the columns have no room', () => {
    const wide = benefitValues(CALLS, roomOf(1064), penOf(valueSaid(CALLS), 1));
    const narrow = benefitValues(CALLS, roomOf(350), penOf(valueSaid(CALLS), 1));
    expect(wide.labels.some(({ key }) => key === 'event')).toBe(true);
    expect(narrow.labels.some(({ key }) => key === 'event')).toBe(false);
    const names = narrow.labels.filter(({ key }) => key.startsWith('name'));
    expect(names.every(({ s }) => s === 0)).toBe(true);
    expect(new Set(names.map(({ y }) => y)).size).toBe(8);
  });

  it.each(VALUE_ROOMS)('keeps its words inside, apart and clear of its bars at %i, text %f', (width, k) => {
    const cases: ValuesOf[] = [
      CALLS,
      { ...CALLS, places: CALLS.places.slice(0, 6) },
      { ...CALLS, places: CALLS.places.slice(0, 1), event: 1 },
      { ...CALLS, target: null, event: null },
      { ...CALLS, target: 3500 },
      { ...CALLS, target: 9000 },
      { ...CALLS, target: 0 },
      { places: [place(-40, { before: true }), place(-10), place(25), place(40)], target: 30, event: 1 },
      { places: Array.from({ length: 14 }, (_, i) => place(100 + i * 9)), target: 200, event: 0 },
      { places: Array.from({ length: 13 }, (_, i) => place(i % 4 ? 100 + i * 9 : null, { note: i % 4 === 0 })), target: 200, event: 3 },
      { places: [place(0, { before: true }), place(0)], target: 0, event: 1 },
    ];
    for (const [i, of] of cases.entries()) {
      const pen = penOf(valueSaid(of), k);
      const frame = benefitValues(of, roomOf(width, k), pen);
      const words = placed(frame, pen);
      expect(outside(words, width, frame.height), `case ${i}`).toEqual([]);
      expect(overlapping(words), `case ${i}`).toEqual([]);
      const bars = [...frame.under, ...frame.over].filter(({ fill }) => fill && fill !== 'ground');
      expect(crossed(words, bars), `case ${i}`).toEqual([]);
    }
  });

  it('marks the target across a bar that reaches past it', () => {
    const { over } = benefitValues(CALLS, roomOf(1064), penOf(valueSaid(CALLS), 1));
    expect(over).toHaveLength(5);
    expect(over.every(({ fill }) => fill === 'ground')).toBe(true);
  });

  it('draws nothing while nothing is recorded', () => {
    expect(benefitValues({ places: [place(null)], target: 5, event: null }, roomOf(700), penOf(() => 'x', 1)).height).toBe(0);
  });
});
