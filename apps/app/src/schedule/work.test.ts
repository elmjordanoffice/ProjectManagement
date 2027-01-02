import { describe, expect, it } from 'vitest';
import { scheduleWords } from '@almodeer/i18n';
import { createCalendar, SAUDI_WEEK } from '@almodeer/schedule';
import type { PlanSnapshot, PlanTask } from '../plan/data';
import { isoOf } from '../plan/scale';
import { washOf, washOver } from '../plan/todayState';
import { byDate, conflictsOf, countsOf, daysFromToday, daysOf, heardRow, keptRows, keyOf, onlyToStart, owes, pastDates, rowsOf, sayingsOf, standingOf, standingToday, type ScheduleRow } from './work';

const today = '2027-03-10';
const task = (more: Partial<PlanTask>): PlanTask =>
  ({
    id: 'a',
    parentId: null,
    row: 1,
    name: 'Write the design',
    summary: false,
    milestone: false,
    status: 'not_started',
    percentComplete: 0,
    progress: 'not_started',
    start: '2027-03-20',
    finish: '2027-03-30',
    expected: '2027-03-30',
    duration: 5,
    canStartOn: null,
    doneOn: null,
    actualStartOn: null,
    actualFinishOn: null,
    due: '2027-03-30',
    dueSource: 'plan',
    deadlines: [],
    late: false,
    waiting: false,
    behind: false,
    critical: false,
    waitingOn: [],
    assignees: [],
    baseline: null,
    ...more,
  }) as PlanTask;
const plan = (tasks: PlanTask[], more: Partial<PlanSnapshot> = {}) => ({ tasks, people: [{ id: 'p', name: 'Yousef Karim' }], parties: [], today, myPersonId: 'p', links: [], issues: [], calendar: { workingWeekdays: [...SAUDI_WEEK], holidays: [], timeZone: 'Asia/Riyadh', version: 1 }, ...more }) as unknown as PlanSnapshot;
const only = (more: Partial<PlanTask>): ScheduleRow => ({ ...rowsOf(plan([task(more)])).get('a')!, folded: false });
const says = (more: Partial<PlanTask>, reading: 'plan' | 'today' = 'plan', locale: 'en' | 'ar' = 'en') =>
  sayingsOf(only(more), reading, today, scheduleWords(locale, today), { names: true }).map((s) => s.parts.map((p) => p.words).join(''));

describe('the contract’s mark of a row', () => {
  it('stands on the contract’s own day, a day off or not', () => {
    const due = { milestone: true, deadlines: [{ date: '2027-05-13', source: 'Annex B, B.5' }] } as Partial<PlanTask>;
    expect(only(due).work.dues.map(isoOf)).toEqual(['2027-05-13']);
    expect(only({ ...due, off: { on: '2027-05-15', by: '2027-05-13', holiday: false } }).work.dues.map(isoOf)).toEqual(['2027-05-15']);
  });
});

describe('the rows after a change', () => {
  const tasks = [task({ id: 'phase', summary: true }), task({ id: 'design', parentId: 'phase' }), task({ id: 'review', parentId: 'phase', waiting: true, waitingOn: ['design'] }), task({ id: 'other' })];
  const was = rowsOf(plan(tasks));
  /** The plan as it is read again: every task of it is another object. */
  const again = (done?: string) => keptRows(was, rowsOf(plan(structuredClone(tasks).map((x) => (x.id === done ? { ...x, status: 'done' as const } : x)))));

  it('are the same rows where nothing has changed', () => {
    for (const [id, row] of again()) expect(row, id).toBe(was.get(id));
  });

  it('are other rows only where they say something else', () => {
    const now = again('design');
    expect([...now].filter(([id, row]) => row !== was.get(id)).map(([id]) => id)).toEqual(['phase', 'design']);
    expect(now.get('design')!.task.status).toBe('done');
    expect(now.get('phase')!.phase).toEqual({ done: 1, all: 2 });
  });

  it('are those of the plan as it is now, in its order', () => {
    const fewer = keptRows(was, rowsOf(plan([tasks[3]!, tasks[1]!])));
    expect([...fewer.keys()]).toEqual(['other', 'design']);
  });
});

describe('from today', () => {
  const calendar = createCalendar({ workingWeekdays: SAUDI_WEEK });
  const now = (more: Partial<PlanTask>) => daysFromToday(task(more), today, calendar);
  it('goes on from today with what is under way, and gives what hasn’t begun its whole length up to the day it lands', () => {
    const passed = { start: '2027-03-01', finish: '2027-03-07', duration: 5, expected: '2027-03-18' };
    expect(now({ ...passed, percentComplete: 50 })).toEqual([today, '2027-03-18']);
    // Five working days that end on a Thursday began on the Sunday before it, whether it waits for other work or not.
    expect(now(passed)).toEqual(['2027-03-14', '2027-03-18']);
    expect(now({ ...passed, waiting: true, canStartOn: '2027-03-14' })).toEqual(['2027-03-14', '2027-03-18']);
    // The plan still has it over today: it begins where it can, and never before today.
    expect(now({ start: '2027-03-01', finish: '2027-04-11', duration: 30, expected: '2027-05-16' })).toEqual(['2027-04-05', '2027-05-16']);
    expect(now({ start: '2027-03-01', finish: '2027-03-14', duration: 10, expected: '2027-03-15' })).toEqual([today, '2027-03-15']);
  });
  it('leaves alone what stays where the plan has it, what is done, and what has no day', () => {
    expect(now({})).toBeNull();
    expect(now({ status: 'done', expected: null })).toBeNull();
    expect(now({ expected: null })).toBeNull();
  });
  it('closes a phase over what happened and what is still to come', () => {
    const rows = rowsOf(
      plan([
        task({ id: 'top', summary: true, start: '2027-02-01', finish: '2027-03-08' }),
        task({ id: 'x', parentId: 'top', status: 'done', actualStartOn: '2027-02-03', doneOn: '2027-02-10', expected: null }),
        task({ id: 'y', parentId: 'top', start: '2027-03-01', finish: '2027-03-08', expected: '2027-03-17' }),
      ]),
    );
    const { phase, work } = rows.get('top')!;
    expect(phase).toEqual({ done: 1, all: 2 });
    expect(work.now).toEqual([rows.get('x')!.work.began, rows.get('y')!.work.now![1]]);
  });
  it('counts among an epic’s pieces those in no sprint, which have no row, so that it isn’t done while they wait', () => {
    const epic = (out: { all: number; done: number }) => rowsOf(plan([task({ id: 'epic', kind: 'epic', summary: true, holds: { by: 'points', out } }), task({ id: 'x', parentId: 'epic', status: 'done', expected: null })])).get('epic')!.phase!;
    expect(epic({ all: 2, done: 0 })).toEqual({ done: 1, all: 3 });
    expect(scheduleWords('en', today).phase(1, 3)).not.toBe(scheduleWords('en', today).phase(1, 1));
    expect(epic({ all: 0, done: 0 })).toEqual({ done: 1, all: 1 });
  });
});

describe('what the key explains', () => {
  const work = (more: Partial<ScheduleRow['work']>): Pick<ScheduleRow, 'work'> => ({ work: { kind: 'task', from: 0, to: 4, began: null, ended: null, done: false, share: 0, now: null, dues: [], own: null, late: false, critical: false, baseline: null, ...more } });

  it('has only the marks that the rows have, in either reading', () => {
    expect(keyOf([], 'plan', true)).toEqual([]);
    expect(keyOf([work({})], 'plan', false)).toEqual(['planned']);
    expect(keyOf([work({ kind: 'phase', share: 50, dues: [3] })], 'plan', false)).toEqual([]);
    const rows = [work({ done: true, share: 100 }), work({ kind: 'milestone', dues: [6], now: [9, 9], baseline: [1, 1] })];
    expect(keyOf(rows, 'plan', false)).toEqual(['contract', 'planned', 'done']);
    expect(keyOf(rows, 'today', false)).toEqual(['contract', 'left', 'lands']);
    // One that was delivered goes nowhere any more.
    expect(keyOf([work({ kind: 'milestone', dues: [6], now: [9, 9], delivered: 8 })], 'today', false)).toEqual(['contract']);
  });

  it('never has more than four', () => {
    const rows = [work({ done: true, share: 100, baseline: [0, 2] }), work({ kind: 'milestone', dues: [6], now: [9, 9] })];
    for (const reading of ['plan', 'today'] as const) expect(keyOf(rows, reading, true).length).toBeLessThanOrEqual(4);
    expect(keyOf(rows, 'plan', true)).toEqual(['contract', 'planned', 'done', 'baseline']);
  });
});

describe('what a row owes', () => {
  it('is the contract’s day, both while it holds two, or its baseline’s where the plan passes it', () => {
    expect(owes(task({ deadlines: [{ date: '2027-06-15', source: null }, { date: '2027-06-22', source: null }] }))).toEqual(['2027-06-15', '2027-06-22']);
    expect(owes(task({ due: '2027-03-25', dueSource: 'baseline' }))).toEqual(['2027-03-25']);
    expect(owes(task({}))).toEqual([]);
  });
});

describe('a day against the dates it is owed on', () => {
  it('is late against each of two dates while the contract gives two', () => {
    const w = scheduleWords('en', today);
    const past = (on: string, dates: string[]) => pastDates(on, dates, w, false)?.replaceAll('\u00A0', ' ') ?? null;
    expect(past('2027-04-20', ['2027-04-10'])).toBe('10 days late');
    expect(past('2027-04-10', ['2027-04-10'])).toBeNull();
    expect(past('2027-04-20', [])).toBeNull();
    expect(past('2027-04-20', ['2027-04-10', '2027-04-17'])).toBe('3 or 10 days late');
    // Between the two, how late it is depends on which of them holds.
    expect(past('2027-04-13', ['2027-04-10', '2027-04-17'])).toBe('up to 3 days late');
  });
});

describe('what a row says', () => {
  it('says of a phase only how it runs, when it runs in sprints', () => {
    const phase = only({ summary: true });
    const words = scheduleWords('en', today);
    expect(sayingsOf(phase, 'plan', today, words, { names: true })).toEqual([]);
    expect(sayingsOf(phase, 'plan', today, words, { names: true, detail: 'A block of 10 sprints' }).map(({ parts, state }) => [parts.map((p) => p.words).join(''), state])).toEqual([['A block of 10 sprints', true]]);
    // Before it holds anything it is drawn as a task, and still says it wherever its marks stand.
    expect(sayingsOf(only({ inSprints: true, start: '2027-08-01', finish: '2027-08-05' }), 'plan', today, words, { names: true, detail: 'A block of 2 sprints' }).map(({ parts, state }) => [parts.map((p) => p.words).join(''), state])).toEqual([['A block of 2 sprints', true]]);
  });
  const late = { late: true, start: '2027-02-01', finish: '2027-02-14', due: '2027-02-14', status: 'in_progress', percentComplete: 60, assignees: [{ personId: 'p', allocation: 100 }] } as Partial<PlanTask>;
  it('says how late first, and lets the owner’s name go before that', () => {
    expect(says(late)).toEqual(['24 days late · 60%\u00A0done · Yousef Karim'.replace('60%', '\u206860%\u2069'), '24 days late · \u206860%\u2069\u00A0done · Yousef', '24 days late · Yousef', '24 days late · \u206860%\u2069\u00A0done', '24 days late']);
  });
  it('says what late work waits for', () => {
    const rows = rowsOf(plan([task({ ...late, percentComplete: 0, status: 'not_started', waiting: true, waitingOn: ['b'], assignees: [] }), task({ id: 'b', name: 'Client review' })]));
    const lines = sayingsOf({ ...rows.get('a')!, folded: false }, 'plan', today, scheduleWords('en', today), { names: true });
    expect(lines[0]!.parts.map((p) => p.words).join('')).toBe('24 days late, waits for Client review');
  });
  it('says who has it before it says by name what it waits for', () => {
    const of = (more: Partial<PlanTask>) => {
      const rows = rowsOf(plan([task({ percentComplete: 0, status: 'not_started', waiting: true, waitingOn: ['b'], assignees: [{ personId: 'p', allocation: 100 }], ...more }), task({ id: 'b', name: 'Client review' })]));
      return sayingsOf({ ...rows.get('a')!, folded: false }, 'plan', today, scheduleWords('en', today), { names: true }).map(({ parts }) => parts.map((p) => p.words).join(''));
    };
    expect(of({ ...late, percentComplete: 0, status: 'not_started' })).toEqual([
      '24 days late, waits for Client review · Yousef Karim',
      '24 days late, waits for Client review · Yousef',
      '24 days late, waits for 1 task · Yousef Karim',
      '24 days late, waits for 1 task · Yousef',
      '24 days late · Yousef',
      '24 days late, waits for Client review',
      '24 days late',
    ]);
    expect(of({ start: '2027-03-01' }).slice(2, 6)).toEqual(['Waits for 1 task · Yousef Karim', 'Waits for 1 task · Yousef', 'Waiting · Yousef', 'Waits for Client review']);
  });
  it('says what work waits for once the day it was planned to start has come, and not that it should have started', () => {
    const waits = (start: string) => {
      const rows = rowsOf(plan([task({ start, waiting: true, waitingOn: ['b'], assignees: [] }), task({ id: 'b', name: 'Client review' })]));
      return sayingsOf({ ...rows.get('a')!, folded: false }, 'plan', today, scheduleWords('en', today), { names: true }).map(({ parts }) => parts.map((p) => p.words).join(''));
    };
    expect(waits('2027-03-01')[0]).toBe('Waits for Client review');
    // Once it has started, what before it is unfinished holds it up no longer.
    const begun = rowsOf(plan([task({ start: '2027-03-01', status: 'in_progress', percentComplete: 30, waiting: false, waitingOn: ['b'], behind: true }), task({ id: 'b', name: 'Client review' })])).get('a')!;
    expect(standingOf(begun, today, scheduleWords('en', today))).toMatchObject({ words: 'Behind plan', why: '' });
    expect(waits('2027-04-01')).toEqual([]);
  });
  it('says when it should have started, and what is still due', () => {
    expect(says({ start: '2027-03-01', behind: true, deadlines: [{ date: '2027-04-18', source: null }] })[0]).toBe('Should have started 1 Mar, due 18 Apr');
  });
  it('says where a date lands from today and how far past, the contract’s and the piece’s own alike', () => {
    const m = { milestone: true, start: '2027-04-25', finish: '2027-04-25', expected: '2027-05-30', deadlines: [{ date: '2027-04-30', source: null }] } as Partial<PlanTask>;
    expect(says(m, 'today')[0]).toBe('30 May, 30 days late');
    expect(says(m)[0]).toBe('25 Apr, due 30 Apr');
    expect(says(m, 'today', 'ar')[0]).toMatch(/^30 مايو، متأخر /);
    // One that no work leads to lands on no day: the contract's is said, and why there is no other, as it is planned and from today alike.
    // With room for one of the two, the reason stays: the contract's day has its mark on the line.
    const apart = { ...m, start: '2027-04-30', finish: '2027-04-30', expected: null, unlinked: true };
    const [en, ar] = [['Due 30 Apr · No work leads to it yet', 'No work leads to it yet'], ['الاستحقاق 30 أبريل · لا عمل يوصل إليه بعد', 'لا عمل يوصل إليه بعد']];
    expect([says(apart), says(apart, 'today'), says(apart, 'today', 'ar')]).toEqual([en, en, ar]);
    const own = { start: '2027-03-01', finish: '2027-04-25', expected: '2027-05-30', due: '2027-04-18', dueSource: 'baseline' } as Partial<PlanTask>;
    expect(says(own, 'today')).toEqual(['30 May, 42 days late']);
    expect(says(own, 'today', 'ar')[0]).toMatch(/^30 مايو، متأخرة /);
    // Late already, and nothing that the plan has moved: it still says how late it lands.
    expect(says({ ...late, assignees: [], expected: '2027-03-17' }, 'today')).toEqual(['17 Mar, 31 days late']);
    expect(says({ ...late, assignees: [], expected: null }, 'today')[0]).toBe('24 days late');
    const two = { ...m, start: '2027-06-06', finish: '2027-06-06', deadlines: [{ date: '2027-06-15' }, { date: '2027-06-22' }] } as Partial<PlanTask>;
    expect(says({ ...two, expected: '2027-07-11' }, 'today')[0]!.replaceAll('\u00A0', ' ')).toBe('11 Jul, 19 or 26 days late');
  });
  it('says the contract’s own day where that is a day off, and the working day before it as long as there is room', () => {
    const m = { milestone: true, start: '2027-04-25', finish: '2027-04-25', expected: '2027-04-25', deadlines: [{ date: '2027-05-13', source: null }], off: { on: '2027-05-15', by: '2027-05-13', holiday: false } } as Partial<PlanTask>;
    expect(says(m)).toEqual(['25 Apr, due 15 May (a Saturday, so by 13 May)', '25 Apr, due 15 May', '25 Apr']);
    expect(says(m, 'today', 'ar')[0]).toBe('25 أبريل، والاستحقاق 15 مايو (يوم السبت، أي بحلول 13 مايو)');
    expect(says({ ...m, expected: null, unlinked: true })).toEqual(['Due 15 May (a Saturday, so by 13 May) · No work leads to it yet', 'Due 15 May · No work leads to it yet', 'No work leads to it yet']);
    // How late it lands is counted from the day the work is due by.
    expect(says({ ...m, expected: '2027-05-30' }, 'today')[0]).toBe('30 May, 17 days late');
  });
  it('says as planned too that a piece ends past its day, with what holds it up or that it should have started', () => {
    const own = { start: '2027-03-01', finish: '2027-04-25', due: '2027-04-18', dueSource: 'baseline', assignees: [] } as Partial<PlanTask>;
    expect(says({ ...own, start: '2027-03-14' })).toEqual(['25 Apr, 7 days late']);
    expect(says(own)).toEqual(['25 Apr, 7 days late · Should have started 1 Mar', '25 Apr, 7 days late']);
    const rows = rowsOf(plan([task({ ...own, waiting: true, waitingOn: ['b'] }), task({ id: 'b', name: 'Client review' })]));
    const said = sayingsOf({ ...rows.get('a')!, folded: false }, 'plan', today, scheduleWords('en', today), { names: true })[0]!.parts;
    expect(said.map((p) => p.words).join('')).toBe('25 Apr, 7 days late, waits for Client review');
    expect(said.filter((p) => p.tone === 'lateInk').map((p) => p.words)).toEqual(['7 days late']);
  });
  it('says a milestone that was delivered and waits, in ink and with neither how late nor a day still expected', () => {
    const m = { milestone: true, start: '2027-04-04', finish: '2027-04-04', expected: null, late: false, due: '2027-03-07', deadlines: [{ date: '2027-03-07', source: null }], delivered: { on: today, daysAfter: 3, to: 'client' }, assignees: [{ personId: 'p', allocation: 100 }] } as Partial<PlanTask>;
    const plain = (reading: 'plan' | 'today') => says(m, reading).map((text) => text.replaceAll('\u00A0', ' '));
    for (const reading of ['plan', 'today'] as const) {
      const whole = 'Delivered on 10 Mar, 3 days after its date, waiting for the client';
      expect(plain(reading)).toEqual([`${whole} · Yousef Karim`, whole, 'Delivered on 10 Mar, waiting for the client', 'Delivered on 10 Mar']);
      expect(sayingsOf(only(m), reading, today, scheduleWords('en', today), { names: true }).flatMap((s) => s.parts).some((p) => p.tone === 'lateInk')).toBe(false);
    }
    expect(only(m).work).toMatchObject({ now: null, own: null, ended: null, done: false, late: false });
    expect(only(m).work.delivered).toBe(only(m).work.dues[0]! + 3);
    expect(daysOf(only(m), 'plan')).toEqual([today, today]);
  });
  it('has the day it began, unless that is past the day it was to end by', () => {
    const begun = (finish: string) => daysOf({ task: task({ start: '2027-02-01', finish, actualStartOn: '2027-02-08', percentComplete: 20 }), now: null } as unknown as ScheduleRow, 'plan');
    expect(begun('2027-02-10')).toEqual(['2027-02-08', '2027-02-10']);
    expect(begun('2027-02-04')).toEqual(['2027-02-01', '2027-02-04']);
  });
  it('says nothing of a phase or of finished work but who had it', () => {
    expect(says({ summary: true })).toEqual([]);
    expect(says({ status: 'done', percentComplete: 100, assignees: [{ personId: 'p', allocation: 100 }] })[0]).toBe('Yousef Karim');
  });
});

it('counts what each filter leaves, and names each row the plan can’t keep', () => {
  const p = plan([task({ late: true, assignees: [{ personId: 'p', allocation: 100 }] }), task({ id: 'b', behind: true, start: '2027-03-01', deadlines: [{ date: '2027-04-18', source: null }] }), task({ id: 'c', status: 'done' })], {
    issues: [
      { code: 'link_conflict', taskId: 'b', linkId: 'l' },
      // Done before its links allowed: nothing to fix.
      { code: 'link_conflict', taskId: 'c', linkId: 'k' },
    ],
  } as Partial<PlanSnapshot>);
  const conflicts = conflictsOf(p);
  expect(conflicts.get('b')).toEqual({ why: 'link', linkId: null });
  expect(countsOf(p, new Set(conflicts.keys()))).toEqual({ all: 3, mine: 1, late: 1, behind: 1, critical: 0, dates: 1, conflicts: 1 });
  // What the end of the plan rests on holds go-live only where work leads there.
  const held = (unlinked?: object) => countsOf(plan([task({ critical: true })], { keyDate: { taskId: 'live', ...(unlinked ? { unlinked } : {}) } as PlanSnapshot['keyDate'] }), new Set()).critical;
  expect([held(), held({ workEnds: '2027-04-30', work: true })]).toEqual([1, 0]);
  expect(onlyToStart(p)).toBe(true);
});

describe('a phone’s list by date', () => {
  const b = task({ id: 'b', name: 'Client review', start: '2027-04-04', finish: '2027-04-10', expected: '2027-04-10' });
  const tasks = [
    task({ id: 'top', summary: true }),
    task({ id: 'late', late: true, due: '2027-02-14', start: '2027-02-01', finish: '2027-02-14', status: 'in_progress', percentComplete: 60, expected: '2027-03-17' }),
    task({ id: 'start', start: '2027-03-01', behind: true }),
    task({ id: 'waits', start: '2027-02-22', waiting: true, waitingOn: ['b'], duration: 15, canStartOn: '2027-04-11', expected: '2027-04-29' }),
    b,
    task({ id: 'done', status: 'done', percentComplete: 100, doneOn: '2027-02-04' }),
  ];
  const all = plan(tasks);
  const rows = tasks.map((x) => ({ ...rowsOf(all).get(x.id)!, folded: false }));
  const told = (reading: 'plan' | 'today') => byDate(rows, reading, today).map((s) => `${s.id}: ${s.rows.map(({ row, on, what }) => `${row.task.id} ${what} ${on}`).join(', ')}`);
  it('begins with what is late, then what should have started, then what waits though its day has come', () => {
    expect(told('plan').slice(0, 4)).toEqual(['late: late due 2027-02-14', 'toStart: start planned 2027-03-01', 'waiting: waits planned 2027-02-22', '2027-04: b starts 2027-04-04']);
  });
  it('says what has started as under way, whichever dates are shown, and not under the month it began in', () => {
    const begun = task({ id: 'begun', start: '2027-02-22', finish: '2027-03-21', status: 'in_progress', percentComplete: 30 });
    const row = { ...rowsOf(plan([begun])).get('begun')!, folded: false };
    for (const reading of ['plan', 'today'] as const) expect(byDate([row], reading, today).map((s) => s.id)).toEqual(['progress']);
  });
  it('keeps a milestone that was delivered under what waits, on the day it was delivered, whichever dates are shown', () => {
    const m2 = task({ id: 'm2', milestone: true, start: '2027-04-04', finish: '2027-04-04', expected: null, delivered: { on: today, daysAfter: 0, to: 'client' } });
    const row = { ...rowsOf(plan([m2])).get('m2')!, folded: false };
    for (const reading of ['plan', 'today'] as const) expect(byDate([row], reading, today)).toEqual([{ id: 'waiting', month: null, rows: [{ row, on: today, what: 'delivered' }] }]);
  });
  it('begins from today with what is under way, and gives the rest under the month it starts in', () => {
    const [first, ...rest] = told('today');
    expect(first).toBe('progress: late ends 2027-03-17');
    expect(rest).toContain('2027-04: b starts 2027-04-04, waits starts 2027-04-11');
  });
  it('ends with what is done, and leaves the phases out', () => {
    for (const reading of ['plan', 'today'] as const) {
      expect(told(reading).at(-1)).toMatch(/^done: done ends/);
      expect(told(reading).join()).not.toContain('top');
    }
  });
});

describe('how a row stands', () => {
  const w = scheduleWords('en', today);
  const stands = (more: Partial<PlanTask>, waits: string[] = []) => {
    const { stone, words, why } = standingOf({ task: task(more), waits }, today, w);
    return [stone, words, why];
  };
  it('is late before all else, with what it waits for', () => {
    expect(stands({ late: true, due: '2027-02-28', waiting: true }, ['Client review'])).toEqual(['late', '10 days late', 'waits for Client review']);
  });
  it('waits, and always names what for, in ink once its planned day has come', () => {
    expect(stands({ waiting: true, start: '2027-03-01' }, ['Client review'])).toEqual(['open', 'Waits for Client review', '']);
    expect(stands({ waiting: true, start: '2027-04-01' }, ['Client review'])).toEqual(['open', 'Waits for Client review', '']);
    expect(stands({ waiting: true, start: '2027-04-01' })).toEqual(['open', 'Waiting', '']);
    const tone = (start: string) => standingOf({ task: task({ waiting: true, start }), waits: ['Client review'] }, today, w).tone;
    expect([tone('2027-03-01'), tone('2027-04-01')]).toEqual(['ink', 'mute']);
  });
  it('should have started where nothing holds it up', () => {
    expect(stands({ start: '2027-03-01', behind: true })[1]).toBe('Should have started 1 Mar');
  });
  it('was delivered and waits, open and in ink, and is late again once it is sent back', () => {
    const m = { milestone: true, late: false, due: '2027-03-07', delivered: { on: today, daysAfter: 3, to: 'client' } } as Partial<PlanTask>;
    expect(stands(m, ['Client review']).map((x) => x!.replaceAll('\u00A0', ' '))).toEqual(['open', 'Delivered on 10 Mar', 'waiting for the client']);
    expect(stands({ ...m, delivered: null, late: true })[0]).toBe('late');
  });
  it('can’t start while no work leads to it: that is what is said, and late still comes first', () => {
    const m = { milestone: true, ready: true, unlinked: true } as Partial<PlanTask>;
    expect(stands(m)).toEqual(['open', 'No work leads to it yet', '']);
    expect(stands({ ...m, late: true, due: '2027-03-07' })[0]).toBe('late');
  });
  it('is done once it is done', () => {
    expect(stands({ status: 'done', late: true })[0]).toBe('done');
  });
});

describe('what today asks of a row', () => {
  const begun = { status: 'in_progress', progress: 'on_track', start: '2027-03-01', finish: '2027-03-21', percentComplete: 40 } as const;
  it.each([
    ['en', 'Under way today', 'Behind plan'],
    ['ar', 'قيد التنفيذ اليوم', 'دون المخطط'],
  ] as const)('says in words, %s, what its wash says of work that is on today, and beside what else there is to know of it', (locale, words, behind) => {
    const w = scheduleWords(locale, today);
    expect(standingToday(only(begun), today, w)).toMatchObject({ words, also: null });
    expect(standingToday(only({ ...begun, progress: 'behind', behind: true }), today, w)).toMatchObject({ words: behind, also: words });
  });
  it('says no such thing of late work, or of work that isn’t on today', () => {
    const w = scheduleWords('en', today);
    expect(standingToday(only({ ...begun, late: true, due: '2027-03-07' }), today, w)).toMatchObject({ words: '3 days late', also: null });
    expect(standingToday(only({ ...begun, start: '2027-03-14' }), today, w)).toMatchObject({ words: 'In progress', also: null });
  });

  const starts = { start: today, progress: 'not_started' } as const;
  const missed = { start: '2027-03-01' } as const;
  const milestone = { milestone: true, start: today, finish: today } as const;
  it.each<[string, Partial<PlanTask>, plan: 'now' | 'due' | null, fromToday: 'now' | null]>([
    ['work under way', begun, 'now', 'now'],
    ['work that starts today', starts, 'now', null],
    ['work that should have started', missed, 'due', null],
    ['a milestone due today', milestone, 'due', null],
    ['late work', { ...begun, late: true }, null, null],
    ['work that waits', { ...missed, waiting: true }, null, null],
    ['a milestone that was reached', { ...milestone, status: 'done' }, null, null],
    ['a phase over today', { ...begun, summary: true }, null, null],
    ['work to come', {}, null, null],
  ])('gives %s its wash, or none, and from today only to what is under way', (_, more, plan, fromToday) => {
    expect(washOf(task(more), today)).toBe(plan);
    expect(washOver(task(more), today, 'plan')).toBe(plan);
    expect(washOver(task(more), today, 'today')).toBe(fromToday);
  });
});

describe('a row as it is heard on a phone', () => {
  it('holds every line it shows, whole and in its order, and says nothing twice', () => {
    expect(heardRow('Client review', ['4 Feb'], '17 Jan to 4 Feb. Done. Layla Haddad')).toBe('Client review. 17 Jan to 4 Feb. Done. Layla Haddad');
    expect(heardRow('Client review', ['4 Feb, 24\u00A0days late', 'Sprint\u00A03'], '17 Jan to 4 Feb. 24 days late. Sprint 3. Layla Haddad')).toBe('Client review. 4 Feb, 24 days late. 17 Jan to 4 Feb. Sprint 3. Layla Haddad');
  });
});
