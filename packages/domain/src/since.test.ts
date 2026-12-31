import { describe, expect, it } from 'vitest';
import {
  dayIn,
  dayStartIn,
  inSpace,
  newlyOverdue,
  overdueFrom,
  projectDayOf,
  projectDayStart,
  AGILE_SINCE_KINDS,
  SINCE_KINDS,
  SINCE_KINDS_FOR,
  SINCE_MAX_LINES,
  sinceList,
  sinceReader,
  type ProjectClock,
} from './since';
import { dayOnCalendar } from './reportDelivery';

const minutes = (n: number) => n * 60_000;
const days = (n: number) => n * 86_400_000;
const NOW = new Date('2026-12-11T09:00:00Z');
const line = (id: string, msBefore: number) => ({ id, at: new Date(NOW.getTime() - msBefore).toISOString() });

describe('who gets which line (section 13)', () => {
  it('maps project roles to readers, the managers as one and those without a role as leaders', () => {
    expect([sinceReader('manager'), sinceReader('co_manager'), sinceReader('team'), sinceReader('sponsor'), sinceReader(null)]).toEqual(['manager', 'manager', 'team', 'sponsor', 'leader']);
    expect([sinceReader('client_rep'), sinceReader('vendor_rep'), sinceReader('observer')]).toEqual(['client_rep', 'vendor_rep', 'observer']);
  });

  it('never gives the sponsor a check-in, and gives the organisation’s leaders the status alone', () => {
    expect(SINCE_KINDS_FOR.sponsor).not.toContain('checkin');
    expect(SINCE_KINDS_FOR.leader).toEqual(['status']);
  });

  it('gives each kind to someone, and the budget and the reports prepared only to those who read them', () => {
    const given = new Set<string>(Object.values(SINCE_KINDS_FOR).flat());
    // The kinds of work in sprints are given by agileSinceKindsFor (agile/joins.test.ts).
    expect([...SINCE_KINDS].filter((k) => !given.has(k) && !(AGILE_SINCE_KINDS as readonly string[]).includes(k))).toEqual([]);
    const readersOf = (kind: (typeof SINCE_KINDS)[number]) =>
      Object.entries(SINCE_KINDS_FOR)
        .filter(([, kinds]) => (kinds as readonly string[]).includes(kind))
        .map(([reader]) => reader);
    expect(readersOf('budget')).toEqual(['manager', 'sponsor']);
    expect(readersOf('report_prepared')).toEqual(['manager']);
    expect(readersOf('checkin')).toEqual(['manager', 'team']);
    // Our own people, for the work that they do: never the sponsor, a client or a vendor.
    expect(readersOf('task_moved')).toEqual(['manager', 'team']);
    expect(readersOf('question')).toEqual(['sponsor']);
    // A decision made, to whoever may read one: a guest, an observer and a leader read none.
    expect(readersOf('answer')).toEqual(['manager', 'team', 'sponsor']);
    expect(readersOf('delivery')).toEqual(['client_rep']);
    expect(readersOf('baseline')).toEqual(['manager', 'sponsor']);
    // A benefit's verdict, to those who read the benefit: never a guest, an observer or a leader.
    expect(readersOf('benefit')).toEqual(['manager', 'team', 'sponsor']);
    // The party's answer to a closure pack, to the managers and the sponsor (it is listed to the sponsor only when shared with them).
    expect(readersOf('pack_answer')).toEqual(['manager', 'sponsor']);
  });
});

describe('which lines a space lists', () => {
  it('lists everything on Today and the sponsor’s home, the milestones that moved on Plan and what became overdue on Run', () => {
    const lines = [
      { kind: 'task_changed', milestone: true },
      { kind: 'task_changed', milestone: false },
      { kind: 'milestone_done' },
      { kind: 'overdue' },
      { kind: 'note' },
    ] as const;
    expect(lines.filter((l) => inSpace('today', l))).toHaveLength(5);
    expect(lines.filter((l) => inSpace('sponsor_home', l))).toHaveLength(5);
    expect(lines.filter((l) => inSpace('plan', l))).toEqual([{ kind: 'task_changed', milestone: true }, { kind: 'milestone_done' }]);
    expect(lines.filter((l) => inSpace('run', l))).toEqual([{ kind: 'overdue' }]);
  });
});

describe('the project’s clock', () => {
  it('finds the day and the start of a day in the project’s time zone', () => {
    expect(dayIn('Asia/Riyadh', new Date('2027-03-09T21:30:00Z'))).toBe('2027-03-10');
    expect(dayStartIn('Asia/Riyadh', '2027-03-10').toISOString()).toBe('2027-03-09T21:00:00.000Z');
    expect(dayStartIn('Europe/London', '2027-03-28').toISOString()).toBe('2027-03-28T00:00:00.000Z');
    expect(dayStartIn('Europe/London', '2027-03-29').toISOString()).toBe('2027-03-28T23:00:00.000Z');
  });

  const pinned: ProjectClock = { today: '2027-03-10', timeZone: 'Asia/Riyadh', now: NOW };

  it('with today pinned, puts a look earlier the same real day on the pinned day, and one five days back five days before it', () => {
    expect(projectDayOf(pinned, new Date(NOW.getTime() - minutes(30)))).toBe('2027-03-10');
    expect(projectDayOf(pinned, new Date(NOW.getTime() - days(5)))).toBe('2027-03-05');
  });

  it('without a pin, is the real calendar', () => {
    const real: ProjectClock = { today: '2026-12-11', timeZone: 'Asia/Riyadh', now: NOW };
    expect(projectDayOf(real, new Date('2026-12-01T10:00:00Z'))).toBe('2026-12-01');
    expect(projectDayStart(real, '2026-12-01').toISOString()).toBe('2026-11-30T21:00:00.000Z');
  });

  it('reads a moment late in the evening of one clock as the next day where the project is', () => {
    const real: ProjectClock = { today: '2026-12-11', timeZone: 'Asia/Riyadh', now: NOW };
    expect(projectDayOf(real, '2026-12-01T22:30:00Z')).toBe('2026-12-02');
    expect(projectDayOf({ ...real, timeZone: 'UTC' }, '2026-12-01T22:30:00Z')).toBe('2026-12-01');
    // The one rule for a real day on the project's calendar, whichever of the two a page starts from.
    expect(projectDayOf(pinned, '2026-12-01T22:30:00Z')).toBe(dayOnCalendar('2026-12-02', dayIn('Asia/Riyadh', NOW), '2027-03-10'));
  });

  it('places the moment a pinned day began on the real clock, so it compares with when the person last looked', () => {
    expect(projectDayStart(pinned, '2027-03-10').toISOString()).toBe('2026-12-10T21:00:00.000Z');
    expect(overdueFrom(pinned, '2027-03-07').toISOString()).toBe('2026-12-08T21:00:00.000Z');
  });
});

describe('items newly overdue', () => {
  const items = [
    { id: 'due-on-the-day-looked', due: '2027-03-05', done: false },
    { id: 'due-after', due: '2027-03-07', done: false },
    { id: 'done', due: '2027-03-08', done: true },
    { id: 'due-yesterday', due: '2027-03-09', done: false },
    { id: 'due-today', due: '2027-03-10', done: false },
  ];

  it('are due after the day of the last look and before today, and not done', () => {
    expect(newlyOverdue(items, '2027-03-05', '2027-03-10').map((i) => i.id)).toEqual(['due-after', 'due-yesterday']);
  });

  it('are none when the last look was today', () => {
    expect(newlyOverdue(items, '2027-03-10', '2027-03-10')).toEqual([]);
  });
});

describe('the list', () => {
  it('holds the lines newer than the last clearing that are not opened, newest first', () => {
    const lines = [line('a', minutes(50)), line('b', minutes(10)), line('c', minutes(30)), line('old', minutes(90))];
    const list = sinceList(lines, { seenAt: new Date(NOW.getTime() - minutes(60)), opened: ['c'], now: NOW });
    expect(list.lines.map((l) => l.id)).toEqual(['b', 'a']);
    expect(list.newest).toBe(lines[1]!.at);
    expect([list.earlier, list.olderCut]).toEqual([0, false]);
  });

  it('reaches back 30 days at most, and says so', () => {
    const lines = [line('29 days', days(29)), line('31 days', days(31))];
    const list = sinceList(lines, { seenAt: new Date(NOW.getTime() - days(40)), opened: [], now: NOW });
    expect(list.lines.map((l) => l.id)).toEqual(['29 days']);
    expect(list.olderCut).toBe(true);
  });

  it('holds 200 lines at most, the newest, and counts the earlier ones', () => {
    const lines = Array.from({ length: 205 }, (_, i) => line(`l${String(i).padStart(3, '0')}`, minutes(i + 1)));
    const list = sinceList(lines, { seenAt: new Date(NOW.getTime() - days(1)), opened: [], now: NOW });
    expect(list.lines).toHaveLength(SINCE_MAX_LINES);
    expect(list.lines[0]!.id).toBe('l000');
    expect(list.lines.at(-1)!.id).toBe('l199');
    expect(list.earlier).toBe(5);
  });

  it('orders lines of the same moment by id', () => {
    const at = new Date(NOW.getTime() - minutes(5)).toISOString();
    const list = sinceList([{ id: 'b', at }, { id: 'a', at }], { seenAt: new Date(NOW.getTime() - minutes(10)), opened: [], now: NOW });
    expect(list.lines.map((l) => l.id)).toEqual(['a', 'b']);
  });

  it('clears only what the person was shown: a line newer than the newest shown is not in the window to open', () => {
    const shown = [line('new during the visit', minutes(1)), line('shown 1', minutes(5)), line('shown 2', minutes(8))];
    const seen = { seenAt: new Date(NOW.getTime() - minutes(60)), opened: [], now: NOW };
    expect(sinceList(shown, seen, shown[1]!.at).window).toEqual(['shown 1', 'shown 2']);
    expect(sinceList(shown, seen).window).toEqual(['new during the visit', 'shown 1', 'shown 2']);
  });

  it('keeps its 200 as lines are opened: no earlier line slides in, and the window holds every line opened', () => {
    const lines = Array.from({ length: 300 }, (_, i) => line(`l${String(i).padStart(3, '0')}`, minutes(i + 1)));
    const seen = { seenAt: new Date(NOW.getTime() - days(1)), now: NOW };
    const shown = sinceList(lines, { ...seen, opened: [] });
    expect([shown.lines.length, shown.earlier]).toEqual([200, 100]);
    const opened = shown.lines.slice(0, 150).map((l) => l.id);
    const after = sinceList(lines, { ...seen, opened });
    expect(after.lines.map((l) => l.id)).toEqual(shown.lines.slice(150).map((l) => l.id));
    expect([after.earlier, after.newest, after.window]).toEqual([100, shown.newest, shown.window]);
    // The newest line opened stays the window's newest, so clearing moves past it.
    expect(after.newest).toBe(lines[0]!.at);
  });
});
