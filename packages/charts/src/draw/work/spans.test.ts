import { describe, expect, it } from 'vitest';
import { dayNumber } from '../../time';
import { broken, crossed, isContractDay, outside, overlapping, pieces, settle, setWords, type Said } from '../test/laws';
import { layCountdown, layHowFar, layTwoWaits } from './index';

const d = dayNumber;
/** Friday and Saturday. */
const isOff = (day: number) => [5, 6].includes(new Date(day * 86_400_000).getUTCDay());

describe('two waits', () => {
  const say = (key: string): Said => (key === 'left' ? '5 days until it is needed, 15 March Dependency D1' : 'Seven weeks is what it took last time Qamar lab results app');
  const items = [
    { id: 'left', days: 5, past: false },
    { id: 'last', days: 49, past: true },
  ];

  it('are on one scale: a tick a day over a bar of the days it took', () => {
    for (const width of [600, 350, 200]) {
      const { laid, room } = settle(width, 1, say, (r) => layTwoWaits(r, items));
      const ticks = pieces(laid.shapes[0]!.d);
      expect(ticks).toHaveLength(5);
      const per = ticks[1]![0] - ticks[0]![0];
      const xs = pieces(laid.shapes[1]!.d).flatMap(([a, , b]) => [a, b]);
      expect((Math.max(...xs) - Math.min(...xs)) / per).toBeCloseTo(49, 0);
      expect(Math.max(...xs)).toBeLessThanOrEqual(width);
      const all = setWords(laid.places, room);
      expect(crossed(all, laid.shapes)).toEqual([]);
      expect(outside(all, width, laid.height)).toEqual([]);
    }
  });

  it('give the days it has grown by their own strokes, and their number room at the line’s end', () => {
    const grown = [
      { id: 'first', days: 35, past: false },
      { id: 'now', days: 40, past: false, more: 5 },
    ];
    const words = (key: string): Said => (key === 'now:more' ? '5 more' : key === 'first' ? '35 working days in the first plan' : '40 working days in the plan now');
    for (const width of [480, 350, 320]) {
      const { laid, room } = settle(width, 1, words, (r) => layTwoWaits(r, grown));
      expect(laid.shapes.map((s) => pieces(s.d).length)).toEqual([35, 35, 5]);
      const [first, now, more] = laid.shapes.map((s) => pieces(s.d).map(([x]) => x));
      expect(now).toEqual(first);
      expect(Math.min(...more!)).toBeGreaterThan(Math.max(...now!));
      const all = setWords(laid.places, room);
      expect(crossed(all, laid.shapes)).toEqual([]);
      expect(outside(all, width, laid.height)).toEqual([]);
      expect(overlapping(all)).toEqual([]);
    }
  });
});

describe('days to a date', () => {
  const data = { today: d('2027-04-18'), until: d('2027-04-30'), isOff, notes: [d('2027-04-25'), d('2027-04-30')] };
  const say = (key: string): Said => {
    if (key === 'today') return 'Today';
    if (key.startsWith('day')) return [{ text: '30', size: 13, line: 18 }];
    if (key.startsWith('on')) return '25 April';
    return key === 'note:0' ? 'Integration complete in the Schedule' : 'Its date in the contract';
  };

  it.each([[1064, 1], [600, 1], [599, 1], [350, 1], [320, 1], [1064, 2], [350, 2]])('keeps its words apart and on the page at %i and text %i', (width, scale) => {
    const { laid, room } = settle(width, scale, say, (r) => layCountdown(r, data));
    const all = setWords(laid.places, room);
    expect(outside(all, width, laid.height)).toEqual([]);
    expect(overlapping(all)).toEqual([]);
    expect(crossed(all, laid.shapes)).toEqual([]);
    expect(broken(laid.places, say, room)).toEqual([]);
  });

  it('keeps names on the page that stand far apart and are too long to stand beside each other', () => {
    for (const [width, scale, on] of [
      [350, 2, ['2027-04-19', '2027-05-14']],
      [350, 1, ['2027-04-19', '2027-05-04', '2027-05-14']],
      [735, 2, ['2027-04-19', '2027-05-01', '2027-05-14']],
    ] as const) {
      const long = (key: string): Said => (key.startsWith('note') ? 'Qamar Health Cluster and the sponsors on both sides' : say(key));
      const { laid, room } = settle(width, scale, long, (r) => layCountdown(r, { ...data, until: d('2027-05-14'), notes: on.map(d) }));
      const all = setWords(laid.places, room);
      expect(outside(all, width, laid.height), `${width} ${scale}`).toEqual([]);
      expect(overlapping(all), `${width} ${scale}`).toEqual([]);
    }
  });

  it('gives each day one tick, days off lowest, and a diamond to the days that matter', () => {
    const { laid } = settle(1064, 1, say, (r) => layCountdown(r, data));
    const ticks = laid.shapes.filter((s) => s.line === 'planned' && s.width === 2).map((s) => pieces(s.d)[0]!);
    expect(ticks).toHaveLength(12 - 2);
    const height = ticks.map(([, a, , b]) => a - b);
    expect(height.filter((h) => h === 7)).toHaveLength(2);
    expect(new Set(height)).toEqual(new Set([7, 14]));
    expect(laid.shapes.filter((s) => s.fill === 'ground')).toHaveLength(2);
  });

  it('names no number twice and always the ones of the days that matter', () => {
    const { laid } = settle(320, 1, say, (r) => layCountdown(r, { ...data, until: d('2027-05-20') }));
    expect(laid.numbers).toEqual(expect.arrayContaining(data.notes));
    expect(new Set(laid.numbers).size).toBe(laid.numbers.length);
  });

  it('keeps the numbers and the diamonds of days side by side apart, and says a day with two things once', () => {
    const numbered = (laid: ReturnType<typeof layCountdown>) => laid.places.filter((p) => p.key.startsWith('day')).map((p) => p.s).sort((a, b) => a - b);
    for (const [width, until, notes] of [
      [390, '2027-05-18', ['2027-05-16', '2027-05-17']],
      [358, '2027-05-18', ['2027-05-03', '2027-05-04']],
      [358, '2027-07-17', ['2027-07-15', '2027-07-17']],
      [1064, '2027-05-18', ['2027-05-16', '2027-05-16', '2027-05-17']],
      [358, '2027-08-31', ['2027-06-01', '2027-06-01']],
    ] as const) {
      const { laid, room } = settle(width, 1, (key) => (key.startsWith('note') ? 'Go-live' : say(key)), (r) => layCountdown(r, { ...data, until: d(until), notes: notes.map(d) }));
      const all = setWords(laid.places, room);
      expect(overlapping(all), `${width} ${notes.join()}`).toEqual([]);
      expect(outside(all, width, laid.height)).toEqual([]);
      const at = numbered(laid);
      expect(Math.min(...at.slice(1).map((x, i) => x - at[i]!)), `${width} ${notes.join()}`).toBeGreaterThanOrEqual(18);
      const middles = laid.shapes.filter((s) => s.fill === 'ground').map((s) => pieces(s.d)[0]![0]);
      for (const [i, x] of middles.slice(1).entries()) expect(x - middles[i]!).toBeGreaterThanOrEqual(11);
      expect(laid.places.filter((p) => p.key.startsWith('on'))).toHaveLength(new Set(notes).size);
      expect(laid.places.filter((p) => p.key.startsWith('note'))).toHaveLength(notes.length);
    }
  });

  it('leaves out the dates in the middle where large text has no room for them all, and never the nearest or the last while they fit', () => {
    const notes = ['2027-04-22', '2027-04-23', '2027-04-30', '2027-05-02'].map(d);
    for (const [width, scale, kept] of [
      [350, 1, [0, 1, 2, 3]],
      [350, 2, [0, 3]],
      [280, 2, [3]],
    ] as const) {
      const { laid, room } = settle(width, scale, (key) => (key.startsWith('note') ? 'You' : say(key)), (r) => layCountdown(r, { ...data, until: notes[3]!, notes }));
      const all = setWords(laid.places, room);
      expect(outside(all, width, laid.height), `${width} ${scale}`).toEqual([]);
      expect(overlapping(all), `${width} ${scale}`).toEqual([]);
      expect(laid.places.filter((p) => p.key.startsWith('on')).map((p) => Number(p.key.slice(3)))).toEqual(kept);
      expect(laid.places.filter((p) => p.key.startsWith('note'))).toHaveLength(notes.length);
    }
  });

  it('has names under its days while each fits whole under its own, and none at all where one does not', () => {
    const name = (key: string): Said => (key.startsWith('note') ? [{ text: 'Omar Saleh', size: 15, line: 22 }] : say(key));
    const named = (width: number, scale: number, notes: readonly string[]) => {
      const days = notes.map(d);
      const { laid, room } = settle(width, scale, name, (r) => layCountdown(r, { ...data, until: days.at(-1)!, notes: days, named: true }));
      const all = setWords(laid.places, room);
      expect(overlapping(all), `${width} ${scale} ${notes.join()}`).toEqual([]);
      expect(outside(all, width, laid.height), `${width} ${scale} ${notes.join()}`).toEqual([]);
      return laid.places.filter((p) => p.key.startsWith('note')).length;
    };
    const [apart, beside] = [['2027-04-22', '2027-05-02'], ['2027-04-22', '2027-04-23', '2027-05-02']];
    expect([named(1064, 1, apart), named(350, 1, apart), named(1064, 1, beside)]).toEqual([2, 2, 3]);
    // Two days side by side on a phone have their dates alone, and so has any width where larger text leaves no room.
    expect([named(350, 1, beside), named(350, 2, beside), named(500, 2, beside)]).toEqual([0, 0, 0]);
  });

  it('is a bar once nobody would count the days', () => {
    const { laid } = settle(1064, 1, say, (r) => layCountdown(r, { ...data, until: d('2027-08-31'), notes: [d('2027-08-31')] }));
    expect(laid.shapes.filter((s) => s.width === 2)).toHaveLength(0);
    expect(laid.numbers).toEqual([d('2027-08-31')]);
  });
});

describe('how far from a date', () => {
  const say = (key: string): Said => {
    const kind = key.split(':')[0];
    if (kind === 'due') return '22 June Annex B, B.2';
    if (kind === 'by') return '26 days late';
    if (kind === 'lands') return [{ text: '26 September 26 days late' }, { text: 'if the rest goes to plan', size: 13, line: 18 }];
    return [{ text: '3 October 33 days late' }, { text: '7 days later, with 16 to 20 May off', size: 13, line: 18 }];
  };
  const release = { rows: [{ id: 'a', due: d('2027-06-15'), lands: [d('2027-07-11')] }, { id: 'b', due: d('2027-06-22'), lands: [d('2027-07-11')] }] };
  const live = { rows: [{ id: 'live', due: d('2027-08-31'), lands: [d('2027-09-26'), d('2027-10-03')] }] };

  it.each([[1064, 1], [500, 1], [350, 1], [320, 1], [700, 2], [350, 2]])('keeps its words apart, whole and clear of its marks at %i and text %i', (width, scale) => {
    for (const data of [release, live]) {
      const { laid, room } = settle(width, scale, say, (r) => layHowFar(r, data));
      const all = setWords(laid.places, room);
      expect(outside(all, width, laid.height)).toEqual([]);
      expect(overlapping(all)).toEqual([]);
      expect(crossed(all, laid.shapes)).toEqual([]);
      expect(broken(laid.places, say, room)).toEqual([]);
    }
  });

  it('draws a red tick a day, on one scale for every row', () => {
    const { laid } = settle(500, 1, say, (r) => layHowFar(r, release));
    const ticks = laid.shapes.filter((s) => s.line === 'late' && s.width === 2).map((s) => pieces(s.d));
    expect(ticks.map((t) => t.length)).toEqual([26, 19]);
    expect(ticks[0]![1]![0] - ticks[0]![0]![0]).toBeCloseTo(ticks[1]![1]![0] - ticks[1]![0]![0], 2);
    expect(ticks[0]!.at(-1)![0]).toBeCloseTo(ticks[1]!.at(-1)![0], 1);
  });

  it('puts an early landing’s words under its own mark, with how early it is straight after its date', () => {
    const early = { rows: [{ id: 'live', due: d('2027-08-31'), lands: [d('2027-08-22')] }] };
    for (const width of [552, 350, 200]) {
      const { laid, room } = settle(width, 1, (key) => (key.startsWith('lands') ? [{ text: '22 August, 9 days early' }, { text: 'if the rest goes to plan', size: 13 }] : '31 August in the contract'), (r) => layHowFar(r, early));
      const all = setWords(laid.places, room);
      expect(outside(all, width, laid.height)).toEqual([]);
      expect(overlapping(all)).toEqual([]);
      expect(all.find((w) => w.key === 'lands:live')!.left).toBeCloseTo(0, 0);
      expect(laid.places.some((p) => p.key === 'by:live')).toBe(false);
    }
  });

  it('keeps its ticks and its dashes clear of the marks, and every dash whole', () => {
    const { laid } = settle(500, 1, say, (r) => layHowFar(r, live));
    const lines = laid.shapes.filter((s) => s.width === 1.5).map((s) => pieces(s.d));
    const foot = lines[0]![0]!;
    const ticks = laid.shapes.filter((s) => s.width === 2 && !isContractDay(s)).flatMap((s) => pieces(s.d));
    expect(laid.shapes.filter(isContractDay)).toHaveLength(1);
    expect(ticks).toHaveLength(33);
    expect(Math.max(...ticks.map(([, a]) => a))).toBeCloseTo(foot[1] - 12, 1);
    const pitch = ticks[1]![0] - ticks[0]![0];
    expect(lines[0]![0]![0]).toBeCloseTo(7 + 6 + 4, 1);
    expect(lines[0]!.at(-1)![2]).toBeCloseTo(7 + 26 * pitch - 7 - 4, 0);
    for (const line of lines) for (const [a, , b] of line) expect(b - a).toBeCloseTo(line[0]![2] - line[0]![0], 1);
  });

  it('is dashed however long it is, because it is a forecast: ticks while they can be counted, then a dashed bar', () => {
    const lateBy = (days: number) => settle(1000, 1, say, (r) => layHowFar(r, { rows: [{ id: 'a', due: d('2027-08-31'), lands: [d('2027-08-31') + days] }] })).laid.shapes.filter((s) => s.line === 'late' || s.fill === 'late');
    const [counted, barred] = [lateBy(45), lateBy(46)];
    expect(pieces(counted.find((s) => s.width === 2)!.d)).toHaveLength(45);
    expect(barred.some((s) => s.width === 2 || s.fill === 'late')).toBe(false);
    expect(barred.find((s) => s.dash)).toMatchObject({ line: 'late', dash: '4 3' });
  });

  it('says a landing that two rows share once, and each of two that differ', () => {
    const named = (data: typeof release) => settle(500, 1, say, (r) => layHowFar(r, data)).laid.places.filter((p) => p.key.startsWith('lands')).map((p) => p.key);
    expect(named(release)).toEqual(['lands:b']);
    expect(named({ rows: [release.rows[0]!, { ...release.rows[1]!, lands: [d('2027-07-18')] }] })).toEqual(['lands:a', 'lands:b']);
  });

  it('draws a landing before its date in ink', () => {
    const { laid } = settle(500, 1, say, (r) => layHowFar(r, { rows: [{ id: 'a', due: d('2027-06-22'), lands: [d('2027-06-15')] }] }));
    expect(laid.shapes.some((s) => s.line === 'late')).toBe(false);
    expect(pieces(laid.shapes.find((s) => s.width === 2)!.d)).toHaveLength(7);
  });
});
