import { describe, expect, it } from 'vitest';
import { LABEL_WRAP, layoutMilestoneList, layoutMilestoneTrack, milestoneLabelRoom, milestoneStates, monthTicks, packLabels, trackX } from './milestones';
import { estimateTextWidth } from './geometry';
import { dayNumber, isoOfDay } from './time';

const ms = [
  { id: 'kickoff', date: '2027-01-10', done: true, labelWidth: 60 },
  { id: 'design', date: '2027-03-01', done: false, labelWidth: 60 },
  { id: 'build', date: '2027-05-15', done: false, labelWidth: 60 },
  { id: 'golive', date: '2027-08-22', done: false, key: true, labelWidth: 80 },
];

describe('milestone states', () => {
  it('marks done ones, the earliest open one as now, and the rest as upcoming, whatever the input order', () => {
    expect(milestoneStates(ms)).toEqual(['done', 'now', 'upcoming', 'upcoming']);
    expect(milestoneStates([ms[3]!, ms[2]!, ms[0]!, ms[1]!])).toEqual(['upcoming', 'upcoming', 'done', 'now']);
  });

  it('has no now when every milestone is done, and handles none', () => {
    expect(milestoneStates([{ date: '2027-01-01', done: true }])).toEqual(['done']);
    expect(milestoneStates([])).toEqual([]);
  });
});

describe('label rows', () => {
  it('puts labels that would overlap in the next row, up to the limit, and keeps them inside the width', () => {
    const placed = packLabels(
      [
        { id: 'a', center: 50, width: 60 },
        { id: 'b', center: 60, width: 60 },
        { id: 'c', center: 200, width: 60 },
        { id: 'd', center: 55, width: 60 },
        { id: 'e', center: 52, width: 60 },
      ],
      300,
      3,
    );
    expect(placed.get('a')).toEqual({ x: 20, width: 60, row: 0, align: 'center' });
    expect(placed.get('b')!.row).toBe(1);
    expect(placed.get('c')!.row).toBe(0);
    expect(placed.get('d')!.row).toBe(2);
    expect(placed.get('e')).toBeNull();
    // A label pushed against an edge is held to that edge, so its words stay as near their mark as they can.
    expect(packLabels([{ id: 'edge', center: 5, width: 60 }], 300, 1).get('edge')).toMatchObject({ x: 0, align: 'left' });
    expect(packLabels([{ id: 'edge', center: 298, width: 60 }], 300, 1).get('edge')).toMatchObject({ x: 240, align: 'right' });
  });
});

describe('a label’s room across the track', () => {
  it('keeps a short name on one line, with room for the estimate to fall short, never narrower than its date', () => {
    expect(milestoneLabelRoom(80, 60)).toEqual({ width: 92, lines: 1 });
    expect(milestoneLabelRoom(40, 70)).toEqual({ width: 81, lines: 1 });
    expect(milestoneLabelRoom(100, 60)).toEqual({ width: 115, lines: 1 });
  });

  it('wraps a longer name onto two lines about half as wide, so it is never cut', () => {
    expect(milestoneLabelRoom(110, 60)).toEqual({ width: LABEL_WRAP, lines: 2 });
    expect(milestoneLabelRoom(400, 60)).toEqual({ width: 234, lines: 2 });
    const name = estimateTextWidth('Solution design accepted', 12);
    const room = milestoneLabelRoom(name, estimateTextWidth('7 Mar 2027 · Late', 12));
    expect(room.lines).toBe(2);
    expect(2 * room.width).toBeGreaterThanOrEqual(name * 1.15);
  });
});

describe('the milestone track', () => {
  it('draws nothing with no dates', () => {
    expect(layoutMilestoneTrack({ milestones: [], width: 300 }).marks).toEqual([]);
  });

  it('centres a single milestone', () => {
    const one = layoutMilestoneTrack({ milestones: [ms[0]!], width: 300 });
    expect(one.marks[0]!.x).toBe(150);
    expect(one.marks[0]!.label).toMatchObject({ row: 0 });
  });

  it('places milestones, today and the contract date on one axis, earliest at the start', () => {
    const track = layoutMilestoneTrack({ milestones: ms, today: '2027-03-10', contractDate: '2027-08-31', width: 628, todayLabelWidth: 40, contractLabelWidth: 120 });
    const xs = track.marks.map((m) => m.x);
    expect([...xs].sort((a, b) => a - b)).toEqual(xs);
    expect(xs[0]).toBe(13);
    expect(track.contract!.x).toBe(628 - 13);
    expect(track.today!.x).toBeGreaterThan(xs[1]!);
    expect(track.today!.x).toBeLessThan(xs[2]!);
    expect(track.marks.map((m) => m.state)).toEqual(['done', 'now', 'upcoming', 'upcoming']);
    expect(track.today!.label!.row).toBe(0);
    expect(track.topRows).toBeGreaterThan(0);
  });

  it('mirrors in Arabic: time runs right to left', () => {
    const ltr = layoutMilestoneTrack({ milestones: ms, today: '2027-03-10', width: 628 });
    const rtl = layoutMilestoneTrack({ milestones: ms, today: '2027-03-10', width: 628, dir: 'rtl' });
    rtl.marks.forEach((m, i) => expect(m.x).toBeCloseTo(628 - ltr.marks[i]!.x, 1));
    expect(rtl.marks[0]!.x).toBeGreaterThan(rtl.marks[3]!.x);
    rtl.marks.forEach((m, i) => {
      const l = ltr.marks[i]!.label!;
      expect(m.label!.x).toBeCloseTo(628 - l.x - l.width, 1);
      expect(m.label!.row).toBe(l.row);
    });
  });

  it('names the key date first when space runs out, and gives no label to what does not fit', () => {
    const crowded = Array.from({ length: 12 }, (_, i) => ({ id: `m${i}`, date: isoOfDay(dayNumber('2027-01-01') + i), done: false, key: i === 11, labelWidth: 120 }));
    const track = layoutMilestoneTrack({ milestones: crowded, width: 318 });
    expect(track.marks.find((m) => m.key)!.label!.row).toBe(0);
    expect(track.marks.filter((m) => m.label === null).length).toBeGreaterThan(0);
    expect(track.rows).toBeLessThanOrEqual(4);
    const labels = track.marks.flatMap((m) => (m.label ? [m.label] : []));
    for (const a of labels) for (const b of labels) if (a !== b && a.row === b.row) expect(a.x + a.width <= b.x || b.x + b.width <= a.x).toBe(true);
  });

  it('places any date on the track’s axis, a date outside it at the nearer end', () => {
    const track = layoutMilestoneTrack({ milestones: ms, width: 628 });
    expect(trackX(track, '2027-03-01')).toBe(track.marks[1]!.x);
    expect(trackX(track, '2026-01-01')).toBe(13);
    expect(trackX(track, '2030-01-01')).toBe(615);
    expect(trackX({ ...track, dir: 'rtl' }, '2026-01-01')).toBe(615);
  });

  it('names a late milestone before others, so its red always has its word', () => {
    const crowded = Array.from({ length: 12 }, (_, i) => ({ id: `m${i}`, date: isoOfDay(dayNumber('2027-01-01') + i), done: false, late: i === 9, labelWidth: 120 }));
    const track = layoutMilestoneTrack({ milestones: crowded, width: 318 });
    expect(track.marks.find((m) => m.late)!.label!.row).toBe(0);
  });

  it('thins month gridlines so they never crowd', () => {
    const from = dayNumber('2027-01-01');
    const to = dayNumber('2028-12-31');
    const scale = (d: number) => ((d - from) / (to - from)) * 318;
    const ticks = monthTicks(from, to, scale, 56);
    expect(ticks.length).toBeLessThan(24);
    for (let i = 1; i < ticks.length; i++) expect(scale(ticks[i]!) - scale(ticks[i - 1]!)).toBeGreaterThanOrEqual(50);
  });
});

describe('the milestone list on a phone', () => {
  it('runs down by date, with the contract date after the key date and today between rows', () => {
    const list = layoutMilestoneList({ milestones: [ms[3]!, ms[0]!, ms[2]!, ms[1]!], today: '2027-03-10', contractDate: '2027-08-31', rowHeight: 44 });
    expect(list.rows.map((r) => (r.kind === 'contract' ? 'contract' : r.id))).toEqual(['kickoff', 'design', 'build', 'golive', 'contract']);
    expect(list.rows.map((r) => r.y)).toEqual([0, 44, 88, 132, 176]);
    expect(list.todayY).toBe(88);
    expect(list.height).toBe(220);
  });

  it('puts the contract date at its own date with no key date, and today at the ends', () => {
    const plain = ms.map((m) => ({ ...m, key: false }));
    const list = layoutMilestoneList({ milestones: plain, today: '2026-12-01', contractDate: '2027-04-01', rowHeight: 44 });
    expect(list.rows.map((r) => r.kind)).toEqual(['milestone', 'milestone', 'contract', 'milestone', 'milestone']);
    expect(list.todayY).toBe(0);
    expect(layoutMilestoneList({ milestones: plain, today: '2028-01-01', rowHeight: 44 }).todayY).toBe(176);
    expect(layoutMilestoneList({ milestones: [], rowHeight: 44 })).toEqual({ rows: [], todayY: null, height: 0 });
  });
});
