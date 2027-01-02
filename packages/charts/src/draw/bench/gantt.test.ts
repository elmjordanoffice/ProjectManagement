import { describe, expect, it } from 'vitest';
import { dayNumber } from '../../time';
import { dayScale } from '../shapes';
import { ganttAxis, ganttLink, ganttMarks, ganttRange, ganttTie, ganttUntil, ganttWords, type GanttWork } from './gantt';

const day = dayNumber;
const from = day('2027-01-03');
const scale = dayScale(from, day('2027-12-05'), 0, 672);
const today = day('2027-03-10');
const look = { reading: 'plan', today } as const;
const work = (more: Partial<GanttWork>): GanttWork => ({
  kind: 'task',
  from: day('2027-02-01'),
  to: day('2027-02-14'),
  began: null,
  ended: null,
  done: false,
  share: 0,
  now: null,
  dues: [],
  own: null,
  late: false,
  critical: false,
  baseline: null,
  ...more,
});

describe('ganttMarks', () => {
  it('draws planned work as an outline as long as its days', () => {
    const m = ganttMarks(work({}), scale, 18, look);
    expect(m.over).toHaveLength(1);
    expect(m.over[0]).toMatchObject({ line: 'ink' });
    expect(m.over[0]!.fill).toBeUndefined();
    expect([m.from, m.to]).toEqual([scale.at(day('2027-02-01')), scale.at(day('2027-02-15'))]);
  });

  it('fills finished work on the days it took, with the planned days behind it when they differ', () => {
    const moved = ganttMarks(work({ done: true, share: 100, began: day('2027-02-08'), ended: day('2027-02-20') }), scale, 18, look);
    expect(moved.over.map((s) => s.fill ?? s.line)).toEqual(['planned', 'ink']);
    expect(ganttMarks(work({ done: true, share: 100 }), scale, 18, look).over.map((s) => s.fill)).toEqual(['ink']);
  });

  it('paints red only from the end of the plan to today, and only on work past its date', () => {
    const red = (w: GanttWork, reading: 'plan' | 'today' = 'plan') => ganttMarks(w, scale, 18, { ...look, reading }).over.filter((s) => s.fill === 'late' || s.line === 'late');
    expect(red(work({}))).toHaveLength(0);
    expect(red(work({ late: true }))).toHaveLength(1);
    // Its planned end is still ahead: no day of it has been lost yet.
    expect(red(work({ late: true, to: day('2027-03-20') }))).toHaveLength(0);
    expect(red(work({ late: true, now: [today, day('2027-03-23')] }), 'today')).toHaveLength(0);
  });

  it('leaves a place as dots when everything starts today', () => {
    const m = ganttMarks(work({ now: [today, day('2027-03-23')] }), scale, 18, { ...look, reading: 'today' });
    expect(m.under[0]).toMatchObject({ line: 'planned', dash: '1.5 3' });
    expect(m.ends.from).toBe(scale.at(today));
    // It is taken hold of, and goes from the one reading to the other, where its bar stands.
    expect(m.grip).toEqual([scale.at(today), scale.at(day('2027-03-24'))]);
    expect(ganttMarks(work({ share: 40, now: [day('2027-03-01'), day('2027-03-23')] }), scale, 18, { ...look, reading: 'today' }).grip).toEqual(m.grip);
  });

  it('gives a milestone one look for each state', () => {
    const stone = { kind: 'milestone', from: day('2027-04-25'), to: day('2027-04-25'), dues: [day('2027-04-30')] } as const;
    const open = ganttMarks(work(stone), scale, 18, look).over;
    // The contract's mark and the milestone's own are two marks beside each other.
    expect(open.map((s) => [s.fill, s.line])).toEqual([[undefined, 'ink'], ['ground', 'ink']]);
    const met = ganttMarks(work({ ...stone, done: true, share: 100, ended: day('2027-04-25') }), scale, 18, look).over;
    expect(met.at(-1)).toMatchObject({ fill: 'ink' });
    const lands = ganttMarks(work({ ...stone, now: [day('2027-05-30'), day('2027-05-30')] }), scale, 18, { ...look, reading: 'today' }).over;
    expect(lands.at(-1)).toMatchObject({ line: 'late' });
  });

  it('knows the empty stretch between the piece and the day it is owed on, and of none where that day is past it', () => {
    const stone = { kind: 'milestone', from: day('2027-04-04'), to: day('2027-04-04') } as const;
    const ahead = ganttMarks(work({ ...stone, dues: [day('2027-08-31')] }), scale, 18, look);
    expect(ahead.clear).toEqual([ahead.ends.to, ahead.to - 2]);
    expect(ganttMarks(work({ ...stone, dues: [day('2027-03-20')] }), scale, 18, look).clear).toBeNull();
    expect(ganttMarks(work(stone), scale, 18, look).clear).toBeNull();
  });

  it('says of a milestone that it lands late by its own date too, and where the plan already has it late', () => {
    const lands = (more: Partial<GanttWork>) => ganttMarks(work({ kind: 'milestone', from: day('2027-04-25'), to: day('2027-04-25'), now: [day('2027-05-30'), day('2027-05-30')], ...more }), scale, 18, { ...look, reading: 'today' }).over.at(-1);
    expect(lands({})).toMatchObject({ line: 'ink' });
    expect(lands({ own: day('2027-05-30') })).toMatchObject({ line: 'ink' });
    expect(lands({ own: day('2027-05-29') })).toMatchObject({ line: 'late' });
    expect(lands({ late: true })).toMatchObject({ line: 'late' });
  });

  it('stands a delivered milestone open in ink on the day it was delivered, never solid and never red, with its date beside it', () => {
    const at = day('2027-04-28');
    for (const reading of ['plan', 'today'] as const) {
      const m = ganttMarks(work({ kind: 'milestone', from: day('2027-04-25'), to: day('2027-04-25'), dues: [day('2027-04-20')], delivered: at }), scale, 18, { ...look, reading });
      expect(m.over.at(-1)).toMatchObject({ fill: 'ground', line: 'ink' });
      expect(m.grip[0]).toBeCloseTo(scale.at(at) + scale.per / 2 - 7);
      expect(m.over.some((s) => s.fill === 'ink' || s.line === 'late' || s.fill === 'late' || s.dash)).toBe(false);
      expect(m.over.filter((s) => s.round)).toHaveLength(1);
      // The day the plan had for it no longer matters.
      expect(m.over).toHaveLength(2);
    }
  });

  it('stands two marks where the contract holds two dates', () => {
    const m = ganttMarks(work({ kind: 'milestone', from: day('2027-06-06'), to: day('2027-06-06'), dues: [day('2027-06-15'), day('2027-06-22')] }), scale, 18, look);
    expect(m.over.filter((s) => s.round)).toHaveLength(2);
    expect(m.to).toBeGreaterThan(scale.at(day('2027-06-22')));
  });

  it('closes a phase over the days it really had once all of it is done', () => {
    const m = ganttMarks(work({ kind: 'phase', done: true, share: 100, began: day('2027-02-03'), ended: day('2027-02-28') }), scale, 18, look);
    expect(m.over[0]).toMatchObject({ line: 'ink' });
    expect(m.from).toBe(scale.at(day('2027-02-03')));
  });
  it('keeps the days a phase has left within what it reaches', () => {
    const phase = work({ kind: 'phase', now: [day('2027-03-11'), day('2027-05-30')] });
    expect(ganttMarks(phase, scale, 18, { ...look, reading: 'today' }).from).toBe(scale.at(phase.from));
  });
});

describe('ganttLink', () => {
  const a = { from: 10, to: 60, y: 18, stone: false };
  it('leaves an end, runs between two rows and comes down on a start', () => {
    const [line, head] = ganttLink(a, { from: 80, to: 120, y: 54, stone: false }, 'FS', 36, { line: 'planned', width: 1.5 });
    expect(line!.d).toBe('M54 24V36H86V46');
    expect(head!.d).toContain('L86 46');
  });
  it('runs up to a row above', () => {
    const [line] = ganttLink({ ...a, y: 90 }, { from: 80, to: 120, y: 18, stone: true }, 'FS', 36, { line: 'ink', width: 2 });
    expect(line!.d).toBe('M54 84V36H87V28');
  });
  it('stays inside a bar too short for its door', () => {
    const [line] = ganttLink({ from: 10, to: 14, y: 18, stone: false }, { from: 80, to: 84, y: 54, stone: false }, 'FS', 36, { line: 'ink', width: 2 });
    expect(line!.d).toBe('M12 24V36H82V46');
  });
});

describe('ganttTie', () => {
  const a = { from: 10, to: 60, y: 18, stone: false };
  const b = { from: 80, to: 120, y: 126, stone: false };
  it('hangs from where the link leaves and comes down where it lands, in a box of its own', () => {
    const { x, y, width, height, d } = ganttTie(a, b, 'FS');
    expect([x, y, width, height]).toEqual([53, 23, 34, 96]);
    // The same two places as the link's: 54 24 and 86 118.
    expect(d).toBe('M1 1C1 27 33 69 33 95');
  });
  it('goes up to a row above, and bends sooner between two that are next to each other', () => {
    expect(ganttTie(b, a, 'SS').d).toBe('M71 95C71 69 1 27 1 1');
    expect(ganttTie(a, { ...b, y: 54 }, 'FS').d).toBe('M1 1C1 12 33 12 33 23');
  });
});

describe('ganttWords', () => {
  const room = { width: 672, keep: [134, 480], tall: false };
  const whole = { width: 200, narrow: 90, state: true };
  it('stands after the marks while it can', () => {
    expect(ganttWords([whole], { from: 140, to: 190, clear: null }, room)).toMatchObject({ say: 0, x: 199, at: 'start', two: false });
  });
  it('goes before the marks where it would cross a line', () => {
    expect(ganttWords([whole], { from: 380, to: 420, clear: null }, room)).toMatchObject({ x: 371, at: 'end' });
  });
  it('goes between the piece and the day it is owed on where neither end has room, and keeps clear of that day', () => {
    const wide = { width: 660, keep: [134, 640], tall: false };
    expect(ganttWords([whole], { from: 190, to: 630, clear: [204, 629] }, wide)).toMatchObject({ say: 0, x: 213, at: 'start', crosses: false });
    expect(ganttWords([whole, { width: 40, narrow: 40, state: true }], { from: 190, to: 630, clear: [204, 410] }, wide)).toMatchObject({ say: 1, x: 181, at: 'end' });
  });
  it('says less before it crosses one', () => {
    expect(ganttWords([whole, { width: 60, narrow: 40, state: true }], { from: 150, to: 400, clear: null }, room)).toMatchObject({ say: 1, x: 409 });
  });
  it('takes two lines in a tall row before it says less', () => {
    expect(ganttWords([whole, { width: 60, narrow: 40, state: true }], { from: 150, to: 340, clear: null }, { ...room, tall: true })).toMatchObject({ say: 0, two: true });
  });
  it('never leaves out how a row stands, and leaves a name out', () => {
    expect(ganttWords([{ ...whole, width: 660 }], { from: 200, to: 420, clear: null }, room)).toMatchObject({ say: 0, crosses: true });
    expect(ganttWords([whole], { from: 140, to: 190, clear: null }, room)).toMatchObject({ crosses: false });
    expect(ganttWords([{ width: 660, narrow: 660, state: false }], { from: 200, to: 420, clear: null }, room)).toBeNull();
  });
});

describe('ganttAxis', () => {
  it('names every month that has room, the first too', () => {
    const { names, lines } = ganttAxis(scale, from, day('2027-12-05'), false, () => 26);
    expect(names).toHaveLength(11);
    expect(lines).toHaveLength(11);
  });
  it('says the year where a month’s name comes again, and keeps room for it', () => {
    const [start, until] = [day('2027-01-04'), day('2028-09-20')];
    for (const width of [600, 900, 1400]) {
      const { names } = ganttAxis(dayScale(start, until, 0, width), start, until, false, (_, year) => (year ? 54 : 26));
      const turn = names.findIndex((n) => n.day >= day('2028-01-01'));
      expect(names.map((n) => n.year)).toEqual(names.map((_, i) => i === turn));
      for (const n of names) expect(n.room).toBeGreaterThanOrEqual(n.year ? 54 : 26);
    }
  });
  it('marks each Sunday in weeks', () => {
    const near = dayScale(from, from + 60, 0, 60 * 13);
    const { names, lines } = ganttAxis(near, from, from + 60, true, () => 40);
    expect(names.map((n) => (n.day - 3) % 7).every((n) => n === 0)).toBe(true);
    expect(lines.filter((l) => l.faint).length).toBe(names.length);
  });
});

it('leaves room at both ends of the drawing', () => {
  const [a, b] = ganttRange([day('2027-01-10'), day('2027-08-31')], today);
  expect(a).toBe(day('2027-01-03'));
  expect(b).toBeGreaterThan(day('2027-09-25'));
});

describe('ganttUntil', () => {
  const [ROOM, WIDTH] = [800, 116];
  // A contract date that was missed in the project's first week, with a red line to today, and nothing planned after it.
  const missed = day('2026-12-14');
  const range = ganttRange([missed], today);
  const row = { from: missed, to: today, width: WIDTH };
  const words = (until: number, from: number, per = 0) => {
    const scale = dayScale(from, until, 0, Math.max(ROOM, per * (until - from)));
    const marks = ganttMarks(work({ kind: 'milestone', from: missed, to: missed, dues: [missed], late: true }), scale, 18, look);
    return { marks, put: ganttWords([{ width: WIDTH, narrow: WIDTH, state: true }], marks, { width: scale.at(until), keep: [scale.at(today)], tall: false })! };
  };

  it('goes on until what must be said of a row stands beside its marks, and not over them', () => {
    const over = words(range[1], range[0]);
    expect(over.put.at === 'end' && over.put.x > over.marks.from).toBe(true);
    const until = ganttUntil(range, [row], ROOM);
    const beside = words(until, range[0]);
    expect(beside.put.at).toBe('start');
    expect(beside.put.x).toBeGreaterThan(beside.marks.to);
  });

  it('is no longer than it has to be where a day has a width of its own', () => {
    const until = ganttUntil(range, [row], ROOM, 5.2);
    expect(words(until, range[0], 5.2).put.at).toBe('start');
    expect(until).toBeLessThanOrEqual(ganttUntil(range, [row], ROOM));
  });

  it('stays as it is where there is room before a row, or after it', () => {
    expect(ganttUntil(range, [{ ...row, from: today - 1 }], ROOM)).toBe(range[1]);
    expect(ganttUntil(range, [{ ...row, to: missed + 1 }], ROOM)).toBe(range[1]);
    expect(ganttUntil(range, [], ROOM)).toBe(range[1]);
  });

  it('never gives the words more than a third of a narrow window', () => {
    const until = ganttUntil(range, [{ ...row, width: 2000 }], 300);
    expect((until - range[0]) / (today - range[0])).toBeLessThanOrEqual(1.52);
  });
});
