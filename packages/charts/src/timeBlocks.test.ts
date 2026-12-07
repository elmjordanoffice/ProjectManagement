import { describe, expect, it } from 'vitest';
import { assignLanes, dayWindow, groupByDay, layoutTimeBlocks } from './timeBlocks';

const workday = { start: 8 * 60, end: 17 * 60 };
const week = ['2027-03-07', '2027-03-08', '2027-03-09', '2027-03-10', '2027-03-11', '2027-03-12', '2027-03-13'];

describe('the day window', () => {
  it('is the working day, widened to whole hours for anything outside it', () => {
    expect(dayWindow([], workday)).toEqual(workday);
    expect(dayWindow([{ id: 'a', date: week[0]!, start: 7 * 60 + 30, end: 18 * 60 + 10 }], workday)).toEqual({ start: 7 * 60, end: 19 * 60 });
  });
});

describe('lanes', () => {
  it('puts overlapping items side by side, and lets a later item reuse a free lane', () => {
    const lanes = assignLanes(
      [
        { id: 'a', date: week[0]!, start: 540, end: 600 },
        { id: 'b', date: week[0]!, start: 570, end: 630 },
        { id: 'c', date: week[0]!, start: 610, end: 660 },
        { id: 'd', date: week[0]!, start: 720, end: 750 },
      ],
      0,
    );
    expect(lanes.get('a')).toEqual({ lane: 0, lanes: 2 });
    expect(lanes.get('b')).toEqual({ lane: 1, lanes: 2 });
    expect(lanes.get('c')).toEqual({ lane: 0, lanes: 2 });
    expect(lanes.get('d')).toEqual({ lane: 0, lanes: 1 });
  });

  it('judges overlap on the height a short item is drawn at', () => {
    const items = [
      { id: 'a', date: week[0]!, start: 540, end: 550 },
      { id: 'b', date: week[0]!, start: 560, end: 600 },
    ];
    expect(assignLanes(items, 0).get('b')!.lanes).toBe(1);
    expect(assignLanes(items, 44).get('b')).toEqual({ lane: 1, lanes: 2 });
  });
});

describe('time blocks for a week', () => {
  it('lays out an empty week with its hours', () => {
    const layout = layoutTimeBlocks({ days: week, events: [], workday, width: 628, hourHeight: 40 });
    expect(layout.blocks).toEqual([]);
    expect(layout.columns).toHaveLength(7);
    expect(layout.hours[0]).toEqual({ minutes: 480, y: 0 });
    expect(layout.height).toBe(9 * 40);
  });

  it('places a block at its time and length, never shorter than a fingertip', () => {
    const layout = layoutTimeBlocks({
      days: week,
      events: [
        { id: 'brief', date: '2027-03-08', start: 600, end: 690 },
        { id: 'call', date: '2027-03-08', start: 780, end: 790 },
      ],
      workday,
      width: 744,
      hourHeight: 40,
      gutter: 44,
    });
    const brief = layout.blocks.find((b) => b.id === 'brief')!;
    expect(brief.day).toBe(1);
    expect(brief.x).toBe(44 + 100 + 1);
    expect(brief.y).toBe(80);
    expect(brief.height).toBe(60);
    expect(layout.blocks.find((b) => b.id === 'call')!.height).toBe(44);
  });

  it('puts dated items without a time in a row above the hours', () => {
    const layout = layoutTimeBlocks({
      days: week,
      events: [
        { id: 'due', date: '2027-03-09' },
        { id: 'due2', date: '2027-03-09' },
        { id: 'brief', date: '2027-03-09', start: 480, end: 540 },
      ],
      workday,
      width: 744,
      hourHeight: 40,
      allDayRow: 28,
    });
    expect(layout.allDayHeight).toBe(2 * 28 + 2 * 2);
    const [a, b] = layout.blocks.filter((x) => x.allDay);
    expect([a!.y, b!.y]).toEqual([0, 30]);
    expect(layout.blocks.find((x) => x.id === 'brief')!.y).toBe(layout.allDayHeight);
  });

  it('leaves out items on days not shown', () => {
    const layout = layoutTimeBlocks({ days: week, events: [{ id: 'later', date: '2027-04-01', start: 600 }], workday, width: 744, hourHeight: 40 });
    expect(layout.blocks).toEqual([]);
  });

  it('marks today and the current time in its column', () => {
    const layout = layoutTimeBlocks({ days: week, events: [], workday, width: 744, hourHeight: 40, today: '2027-03-10', now: 600 });
    expect(layout.columns.map((c) => c.today)).toEqual([false, false, false, true, false, false, false]);
    expect(layout.now).toEqual({ x: 44 + 300, y: 80, width: 100 });
    expect(layoutTimeBlocks({ days: week, events: [], workday, width: 744, hourHeight: 40, today: '2027-03-10', now: 1300 }).now).toBeNull();
    expect(layoutTimeBlocks({ days: week, events: [], workday, width: 744, hourHeight: 40, today: '2027-04-10', now: 600 }).now).toBeNull();
  });

  it('runs days right to left in Arabic, with the hours on the right', () => {
    const events = [
      { id: 'a', date: '2027-03-07', start: 540, end: 600 },
      { id: 'b', date: '2027-03-07', start: 540, end: 600 },
    ];
    const rtl = layoutTimeBlocks({ days: week, events, workday, width: 744, hourHeight: 40, dir: 'rtl' });
    expect(rtl.gutter.x).toBe(700);
    expect(rtl.columns[0]!.x).toBe(600);
    expect(rtl.columns[6]!.x).toBe(0);
    const a = rtl.blocks.find((x) => x.id === 'a')!;
    const b = rtl.blocks.find((x) => x.id === 'b')!;
    // The first lane is on the reading start, the right.
    expect(a.x).toBeGreaterThan(b.x);
    expect(a.x + a.width).toBeLessThanOrEqual(700);
  });

  it('lays out a single day', () => {
    const layout = layoutTimeBlocks({ days: ['2027-03-08'], events: [{ id: 'x', date: '2027-03-08', start: 900, end: 960 }], workday, width: 318, hourHeight: 44 });
    expect(layout.columns).toEqual([{ date: '2027-03-08', x: 44, width: 274, today: false }]);
    expect(layout.blocks[0]!.width).toBe(272);
  });
});

describe('the phone list by day', () => {
  it('lists each day, whole-day items first, then by time', () => {
    const groups = groupByDay(week.slice(0, 2), [
      { id: 'late', date: '2027-03-07', start: 900 },
      { id: 'early', date: '2027-03-07', start: 540 },
      { id: 'due', date: '2027-03-07' },
    ]);
    expect(groups.map((g) => [g.date, g.events.map((e) => e.id)])).toEqual([
      ['2027-03-07', ['due', 'early', 'late']],
      ['2027-03-08', []],
    ]);
  });
});
