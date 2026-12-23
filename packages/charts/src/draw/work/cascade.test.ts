import { describe, expect, it } from 'vitest';
import { dayNumber, isoOfDay } from '../../time';
import { broken, crossed, outside, overlapping, pieces, setWords, settle, type Said } from '../test/laws';
import { layCascade, layMoves, pathAt, seenAt, wayOf, type CascadeData, type CascadeLaid, type CascadeRow, type Moving, type Shape } from '../index';

const d = dayNumber;
/** What is drawn at `p`, 0 being the plan as it is and 1 the change. */
const shapesAt = (marks: readonly Moving[], p: number): Shape[] => marks.filter((m) => seenAt(m.seen, m.turn, p) > 0).map((m) => ({ ...m.shape, d: pathAt(wayOf(m.shape.d, m.to), p) }));
const TODAY = d('2027-03-10');
const monthName = (day: number) => ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(isoOfDay(day).slice(5, 7)) - 1]!;
const task = (id: string, planned: [string, string], lands: [string, string], tried: [string, string] | null = null): CascadeRow => ({
  id,
  planned: [d(planned[0]), d(planned[1])],
  due: null,
  lands: [d(lands[0]), d(lands[1])],
  tried: tried && [d(tried[0]), d(tried[1])],
  drives: true,
});
const date = (id: string, on: string, lands: string, tried: string | null = null, or: string | null = null): CascadeRow => ({ id, planned: null, due: { on: d(on), or: or === null ? null : d(or) }, lands: [d(lands), d(lands)], tried: tried === null ? null : [d(tried), d(tried)], drives: true });

const ROWS = [
  task('review', ['2027-02-14', '2027-02-25'], ['2027-03-21', '2027-04-01']),
  date('accepted', '2027-03-07', '2027-04-04'),
  task('booking', ['2027-03-01', '2027-04-11'], ['2027-04-05', '2027-05-16'], ['2027-03-10', '2027-04-20']),
  date('release', '2027-06-15', '2027-07-11', '2027-06-15', '2027-06-22'),
  date('live', '2027-08-31', '2027-09-26', '2027-08-31'),
];
const data: CascadeData = { today: TODAY, over: [d('2027-02-01'), d('2027-10-04')], rows: ROWS, monthName };
const NAMES: Record<string, string> = { review: 'Client review of the design', accepted: 'Solution design accepted', booking: 'Build appointment booking for outpatient clinics, laboratories and radiology', release: 'Release for user acceptance testing', live: 'Go-live' };
/** The words a drawing so wide is given, its width counted in the reader's own text. */
const words =
  (across: number) =>
  (key: string): Said => {
    const [kind, id] = key.split(':');
    const under = across < 236;
    const short = !under && across < 600;
    if (kind === 'name') return NAMES[id!] ?? 'Integrate with the hospital information system';
    if (kind === 'month') return [{ text: monthName(d(id!)), size: 13, line: 18 }];
    if (kind === 'today') return [{ text: 'Today', size: 13, line: 18 }];
    if (kind === 'more') return '4 more tasks';
    if (kind === 'tried' && short) return [{ text: '15 Jun' }, { text: 'meets both dates' }, { text: 'was 11 Jul' }];
    if (kind === 'tried') return under ? '15 Jun meets both dates was 11 Jul' : [{ text: '15 June, was 11 Jul' }, { text: 'meets both dates' }];
    return under ? '11 Jul 19 or 26 days late' : [{ text: '11 July' }, { text: '19 or 26 days late' }];
  };
const lay = (width: number, of: CascadeData = data, scale = 1) => settle(width, scale, words(width / scale), (room) => layCascade(room, of));
const over = (laid: CascadeLaid, p: number) => laid.rows.flatMap((r) => shapesAt(r.marks, p));
const marksOf = (laid: CascadeLaid, id: string, p: number) => shapesAt(laid.rows.find((r) => r.id === id)!.marks, p);
const span = (path: string) => {
  const xs = pieces(path).flatMap(([a, , b]) => [a, b]);
  return [Math.min(...xs), Math.max(...xs)] as const;
};

describe('the cascade', () => {
  it.each([[1064, 1], [700, 1], [480, 1], [479, 1], [350, 1], [320, 1], [1064, 2], [700, 2], [350, 2]])('keeps its words apart, whole and clear of its marks at %i and text %i', (width, scale) => {
    const { laid, room } = lay(width, data, scale);
    expect(broken(laid.places, words(width / scale), room)).toEqual([]);
    for (const state of ['now', 'tried']) {
      const all = setWords(laid.places.filter((p) => !p.key.startsWith(state === 'now' ? 'tried:' : 'now:') || (state === 'tried' && !laid.places.some((q) => q.key === p.key.replace('now:', 'tried:')))), room);
      expect(outside(all, width, laid.height)).toEqual([]);
      expect(overlapping(all)).toEqual([]);
      expect(crossed(all, over(laid, state === 'now' ? 0 : 1), 3)).toEqual([]);
      expect(crossed(all.filter((w) => !w.key.startsWith('month')), laid.under)).toEqual([]);
      expect(crossed(all, laid.today)).toEqual([]);
    }
  });

  it('says its dates in short lines where long ones would leave the marks no room to be told apart', () => {
    expect([1064, 600, 599, 480, 350, 235].map((width) => lay(width).laid.dates)).toEqual(['long', 'long', 'stacked', 'stacked', 'stacked', 'under']);
    // Go-live lands 26 days after its date, and both are drawn at every width.
    for (const width of [600, 480, 350]) expect(marksOf(lay(width).laid, 'live', 0).length).toBeGreaterThanOrEqual(2);
  });

  it('is one layout for both states: only marks and dates change', () => {
    const { laid } = lay(1064);
    const { laid: without } = settle(1064, 1, words(1064), (room) => layCascade(room, { ...data, rows: ROWS.map((r) => ({ ...r, tried: null })) }));
    expect(laid.places.filter((p) => p.key.startsWith('name'))).toHaveLength(5);
    for (const row of ROWS.filter((r) => r.tried)) {
      const [now, tried] = ['now', 'tried'].map((k) => laid.places.find((p) => p.key === `${k}:${row.id}`)!);
      expect({ ...now, key: '' }).toEqual({ ...tried, key: '' });
    }
    // The rows stand no higher for the change alone being there.
    expect(laid.height).toBe(without.height);
  });

  it('draws work as long as its days, both ends counted, in both states', () => {
    const { laid } = lay(1064);
    const review = span(marksOf(laid, 'review', 0).find((s) => s.dash === '4 3')!.d);
    const booking = [0, 1].map((p) => span(marksOf(laid, 'booking', p).find((s) => s.dash === '4 3')!.d));
    const per = (review[1] - review[0] + 1.5) / 12;
    for (const [a, b] of booking) expect((b - a + 1.5) / per).toBeCloseTo(42, 0);
    expect((booking[0]![0] - booking[1]![0]) / per).toBeCloseTo(26, 0);
  });

  it('draws a date where it lands in four corners, red only past its date', () => {
    const { laid } = lay(1064);
    const tone = (id: string, p: number) => marksOf(laid, id, p).filter((s) => s.width === 1.9 && !s.round).map((s) => s.line);
    expect([tone('accepted', 0), tone('release', 0), tone('release', 1), tone('live', 1)]).toEqual([['late'], ['late'], ['ink'], ['ink']]);
    // On the way back it stops being red where it passes its date, not before.
    expect([tone('live', 0.9), tone('live', 0.99)]).toEqual([['late'], ['ink']]);
  });

  it('keeps two dotted places while the contract holds two dates, and the later one is a promise again once it is met', () => {
    const { laid } = lay(1064);
    const dots = (p: number) => marksOf(laid, 'release', p).filter((s) => s.round && s.line === 'planned').length;
    expect(dots(0)).toBe(2);
    // With the change on the landing is back on the first date, the place it left is dotted, and the second date is an outline.
    expect(marksOf(laid, 'release', 1).filter((s) => s.width === 1.75)).toHaveLength(1);
    expect(dots(1)).toBe(1);
  });

  it('leaves out a place that a landing stands on, where the two could not be told apart', () => {
    // Seven days are 18 on a page and 8 on a phone: the landing of 15 June covers 22 June there.
    const diamonds = (width: number, p: number) => marksOf(lay(width).laid, 'release', p).filter((s) => s.line === 'ink' && !s.dash).length;
    expect(diamonds(1064, 1)).toBeGreaterThan(diamonds(320, 1));
    const [corners] = [marksOf(lay(320).laid, 'release', 1).filter((s) => s.line === 'ink')];
    expect(corners.map((s) => span(s.d)).every(([a, b]) => b - a <= 15)).toBe(true);
  });

  it('keeps the place a tried change left, with a line back to it that stays clear of the diamonds', () => {
    const { laid } = lay(1064);
    const back = marksOf(laid, 'live', 1).find((s) => s.width === 1.25)!;
    const [from, to] = span(back.d);
    const landing = span(marksOf(laid, 'live', 1).find((s) => s.width === 1.9 && !s.round)!.d);
    const left = span(marksOf(laid, 'live', 1).find((s) => s.round)!.d);
    for (const gap of [from - landing[1], left[0] - to]) {
      expect(gap).toBeGreaterThan(0);
      expect(gap).toBeLessThan(2.5);
    }
    expect(marksOf(laid, 'live', 0).some((s) => s.width === 1.25)).toBe(false);
  });

  it('draws both dates of the contract beside a landing on the first, and breaks the line back round the second', () => {
    for (const width of [1064, 656]) {
      const tried = marksOf(lay(width).laid, 'release', 1);
      const second = span(tried.find((s) => s.width === 1.75)!.d);
      const landing = span(tried.find((s) => s.width === 1.9 && !s.round)!.d);
      // The two may touch, no more.
      expect(second[0] - landing[1]).toBeGreaterThan(-2);
      const back = pieces(tried.find((s) => s.width === 1.25)!.d);
      expect(back.length).toBeGreaterThan(0);
      for (const [a, , b] of back) expect(b < second[0] || a > second[1]).toBe(true);
      expect(back.at(-1)![2]).toBeGreaterThan(second[1]);
    }
  });

  it('gives a date the project does not hold no mark', () => {
    const { laid } = lay(1064, { ...data, rows: [{ ...date('live', '2027-08-31', '2027-09-26'), due: null }] });
    expect(over(laid, 0)).toHaveLength(2);
    expect(over(laid, 0)[1]).toMatchObject({ line: 'ink' });
  });

  it('holds eight rows, those that move go-live first and in their own order, and says how many are left', () => {
    const rows = Array.from({ length: 30 }, (_, i) => ({ ...ROWS[0]!, id: `t${i}`, drives: i % 4 === 3 }));
    const wide = lay(1064, { ...data, rows }).laid;
    expect(wide.rows.map((r) => r.id)).toEqual(['t0', 't3', 't7', 't11', 't15', 't19', 't23', 't27']);
    expect(wide.left).toBe(22);
    const phone = lay(350, { ...data, rows }).laid;
    expect([phone.rows.length, phone.left]).toEqual([7, 23]);
    expect(lay(350, { ...data, rows: rows.slice(0, 8) }).laid.left).toBe(0);
    for (const [laid, width] of [[wide, 1064], [phone, 350]] as const) {
      const { room } = lay(width, { ...data, rows });
      expect(overlapping(setWords(laid.places.filter((p) => !p.key.startsWith('tried')), room))).toEqual([]);
    }
  });

  it('names every month, or every second or third, and marks none without its name', () => {
    for (const width of [1064, 700, 350, 320]) {
      const { laid } = lay(width);
      const months = laid.places.filter((p) => p.key.startsWith('month:'));
      const marked = laid.under.filter((s) => s.line === 'planned');
      expect(marked).toHaveLength(months.length);
      const at = months.map((m) => d(m.key.slice(6)));
      const steps = at.slice(1).map((day, i) => Math.round((day - at[i]!) / 30.4));
      expect(new Set(steps).size).toBeLessThanOrEqual(1);
      expect(months.every((m) => m.silent)).toBe(true);
    }
  });

  it('keeps a month’s name whole and off the next one where its letters come out wider than expected', () => {
    for (const [width, scale] of [[1064, 1], [700, 2], [350, 1], [350, 2]] as const) {
      const wide = (key: string): Said => (key.startsWith('month') ? [{ text: `${monthName(d(key.slice(6)))}mm`, size: 13, line: 18 }] : words(1064)(key));
      const { laid, room } = settle(width, scale, wide, (r) => layCascade(r, data));
      const months = setWords(laid.places.filter((p) => p.key.startsWith('month:')), room);
      expect(broken(laid.places.filter((p) => p.key.startsWith('month:')), wide, room)).toEqual([]);
      expect(overlapping(months)).toEqual([]);
      expect(outside(months, width, laid.height)).toEqual([]);
    }
  });
});

describe('marks that travel', () => {
  it('go straight from one place to the other', () => {
    const way = wayOf('M10 5H20.5', 'M0 5H40');
    expect([0, 0.5, 1].map((p) => pathAt(way, p))).toEqual(['M10 5H20.5', 'M5 5H30.25', 'M0 5H40']);
  });

  it('are one make in both states, whatever the dates', () => {
    for (const width of [1064, 350]) for (const row of lay(width).laid.rows) for (const m of row.marks) expect(() => wayOf(m.shape.d, m.to)).not.toThrow();
    expect(() => wayOf('M0 0H1', 'M0 0V1')).toThrow();
  });

  it('fade, or are swapped where they turn', () => {
    expect([0, 0.25, 1].map((p) => seenAt([0, 1], undefined, p))).toEqual([0, 0.25, 1]);
    expect([0.4, 0.6].map((p) => seenAt([1, 0], 0.5, p))).toEqual([1, 0]);
  });
});

describe('work that moves', () => {
  const rows = [
    { id: 'interviews', planned: ['2027-01-24', '2027-02-04'], moves: ['2027-03-10', '2027-03-21'] },
    { id: 'document', planned: ['2027-01-31', '2027-02-14'], moves: ['2027-03-10', '2027-03-24'] },
    { id: 'signed', planned: ['2027-02-18', '2027-02-18'], moves: ['2027-03-25', '2027-03-25'], milestone: true },
    { id: 'booking', planned: ['2027-03-01', '2027-04-11'], moves: ['2027-04-05', '2027-05-16'] },
  ].map((r) => ({ id: r.id, planned: [d(r.planned[0]!), d(r.planned[1]!)] as const, moves: [d(r.moves[0]!), d(r.moves[1]!)] as const, milestone: r.milestone ?? false }));
  const say = (key: string): Said => (key.startsWith('month') || key === 'today' ? words(1064)(key) : key === 'more' ? '16 more tasks' : 'Integrate with the hospital information system and its test environments');

  it.each([[1064, 1], [520, 1], [440, 1], [350, 1], [700, 2], [350, 2]])('keeps its words apart and clear of its marks at %i and text %i', (width, scale) => {
    const { laid, room } = settle(width, scale, say, (r) => layMoves(r, { today: TODAY, rows, monthName }));
    const all = setWords(laid.places, room);
    expect(outside(all, width, laid.height)).toEqual([]);
    expect(overlapping(all)).toEqual([]);
    expect(crossed(all, laid.over, 3)).toEqual([]);
    expect(broken(laid.places, say, room)).toEqual([]);
    expect(crossed(all.filter((w) => !w.key.startsWith('month')), laid.under)).toEqual([]);
  });

  it('draws the new place in outline and as long as its days', () => {
    const { laid } = settle(1064, 1, say, (r) => layMoves(r, { today: TODAY, rows, monthName }));
    const bars = laid.over.filter((s) => s.width === 1.5 && !s.dash && s.line === 'ink').map((s) => span(s.d));
    expect(bars).toHaveLength(3);
    const per = bars.map(([a, b], i) => (b - a + 1.5) / [12, 15, 42][i]!);
    expect(per[0]).toBeCloseTo(per[2]!, 1);
    expect(per[1]).toBeCloseTo(per[2]!, 1);
    // Moved work starts today or later.
    const today = pieces(laid.under.find((s) => s.line === 'today')!.d)[0]![0];
    expect(bars[0]![0]).toBeGreaterThanOrEqual(today);
  });

  it('names a row over its own bar on a phone, nearer to it than to the one above', () => {
    const { laid, room } = settle(350, 1, say, (r) => layMoves(r, { today: TODAY, rows: rows.filter((x) => !x.milestone), monthName }));
    const names = setWords(laid.places.filter((p) => p.key.startsWith('name')), room);
    const bars = laid.over.filter((s) => s.width === 1.5 && !s.dash).map((s) => pieces(s.d).flatMap(([, a, , b]) => [a, b]));
    names.slice(1).forEach((name, i) => expect(Math.min(...bars[i + 1]!) - name.bottom).toBeLessThan(name.top - Math.max(...bars[i]!)));
  });
});
