import { createCalendar, SAUDI_WEEK } from '@almodeer/schedule';
import { describe, expect, it } from 'vitest';
import { finishedOn, finishedPerWeek, flowItemIsCommitment, flowOverTime, flowReleaseForecasts, flowRetrospectiveDue, itemAges, onFlowBoard, weekStartOnOrBefore, type FlowColumn } from './flow';
import type { ItemStateRow } from './history';

/** Sunday to Thursday, as Jabal Sahr clinics booking works. */
const cal = createCalendar({ workingWeekdays: SAUDI_WEEK });
const COLUMNS: FlowColumn[] = [
  { id: 'todo', category: 'not_started' },
  { id: 'doing', category: 'in_progress' },
  { id: 'review', category: 'in_progress' },
  { id: 'done', category: 'done' },
];
const CATEGORY = Object.fromEntries(COLUMNS.map((c) => [c.id, c.category])) as Record<string, FlowColumn['category']>;

/** A history written as moves: each item's column on each day, in the order given. */
function history(moves: readonly [item: string, on: string, column: string][]): ItemStateRow[] {
  return moves.map(([itemId, on, column], i) => ({
    itemId,
    on,
    at: new Date(Date.parse(`${on}T08:00:00Z`) + i * 1000).toISOString(),
    sprintId: null,
    releaseId: 'r1',
    category: CATEGORY[column]!,
    estimateTenths: null,
    columnId: column,
  }));
}

describe('flow over time (section 14.2)', () => {
  const start: [string, string, string][] = ['a', 'b', 'c', 'd'].map((id) => [id, '2027-03-07', 'todo']);

  it('is not drawn until five working days hold a move, and counts each column at each working day’s end', () => {
    const four = history([...start, ['a', '2027-03-07', 'doing'], ['b', '2027-03-08', 'doing'], ['a', '2027-03-09', 'review'], ['c', '2027-03-10', 'doing']]);
    const f = flowOverTime(four, COLUMNS, '2027-03-10', cal);
    expect([f.moveDays, f.drawn]).toEqual([4, false]);
    // Joining the board is not a move: the first rows of each item on 7 March leave it with a's own move only.
    expect(f.days.at(-1)).toEqual({ day: '2027-03-10', counts: [1, 2, 1, 0] });
    // A weekend is no gap: Friday 5 and Saturday 6 March are not days of the chart.
    expect(f.days.some((d) => d.day === '2027-03-05' || d.day === '2027-03-06')).toBe(false);
    const five = history([...start, ['a', '2027-03-07', 'doing'], ['b', '2027-03-08', 'doing'], ['a', '2027-03-09', 'review'], ['c', '2027-03-10', 'doing'], ['a', '2027-03-11', 'done']]);
    const g = flowOverTime(five, COLUMNS, '2027-03-11', cal);
    expect([g.moveDays, g.drawn]).toEqual([5, true]);
    expect(g.days.at(-1)!.counts).toEqual([1, 2, 0, 1]);
  });

  it('names the column, never done, whose count grew most over the last ten working days', () => {
    const rows = history([...start, ['a', '2027-03-08', 'doing'], ['b', '2027-03-09', 'doing'], ['c', '2027-03-10', 'doing'], ['a', '2027-03-11', 'done'], ['d', '2027-03-14', 'review']]);
    expect(flowOverTime(rows, COLUMNS, '2027-03-14', cal).growth).toEqual({ columnId: 'doing', from: 0, to: 2 });
    // Items that joined the board before the last ten working days and never moved: nothing grew.
    const still = history(['a', 'b', 'c', 'd'].map((id) => [id, '2027-02-01', 'todo']));
    expect(flowOverTime(still, COLUMNS, '2027-03-14', cal).growth).toBeNull();
  });

  it('counts in done only the items done since the window’s start', () => {
    const rows = history([['old', '2026-12-01', 'todo'], ['old', '2026-12-02', 'done'], ['new', '2027-03-01', 'todo'], ['new', '2027-03-02', 'done']]);
    expect(flowOverTime(rows, COLUMNS, '2027-03-10', cal).days.at(-1)!.counts).toEqual([0, 0, 0, 1]);
  });
});

describe('item age (section 14.3)', () => {
  it('shows each item in progress by item, oldest first, in working days since it first entered progress', () => {
    const rows = history([['a', '2027-03-01', 'todo'], ['a', '2027-03-02', 'doing'], ['a', '2027-03-08', 'review'], ['b', '2027-03-04', 'doing'], ['c', '2027-03-04', 'todo']]);
    const ages = itemAges(rows, '2027-03-10', cal);
    expect(ages.items.map((i) => [i.itemId, i.since, i.days, i.columnId])).toEqual([
      ['a', '2027-03-02', 7, 'review'],
      ['b', '2027-03-04', 5, 'doing'],
    ]);
    expect([ages.finished, ages.line, ages.usual]).toEqual([0, null, null]);
  });

  it('draws the line at the age 85 of every 100 finished items took, once ten have finished, marks what is older, and takes the age of half of them as usual', () => {
    const moves: [string, string, string][] = [];
    // Ten items finished, taking 1 to 10 working days each.
    for (let n = 1; n <= 10; n++) {
      moves.push([`f${n}`, '2027-02-01', 'doing']);
      moves.push([`f${n}`, cal.addWorkdays('2027-02-01', n - 1), 'done']);
    }
    moves.push(['old', '2027-02-21', 'doing'], ['young', '2027-03-08', 'doing']);
    const ages = itemAges(history(moves), '2027-03-10', cal);
    expect([ages.finished, ages.line, ages.usual]).toEqual([10, 9, 5]);
    expect(ages.items.map((i) => [i.itemId, i.days, i.olderThanMost])).toEqual([
      ['old', 14, true],
      ['young', 3, false],
    ]);
  });
});

describe('the forecast in continuous flow (section 14.4, decision E61)', () => {
  const releases = [{ id: 'r1', number: 1, name: '', milestoneId: 'm1', plannedOn: '2027-05-06', deliveredOn: null }];
  const items = (done: number, left: number) => [
    ...Array.from({ length: done }, (_, i) => ({ id: `d${i}`, releaseId: 'r1', done: true })),
    ...Array.from({ length: left }, (_, i) => ({ id: `l${i}`, releaseId: 'r1', done: false })),
  ];

  it('counts the last six whole weeks, from the week’s first working day', () => {
    expect(weekStartOnOrBefore('2027-03-10', cal)).toBe('2027-03-07');
    expect(finishedPerWeek(['2027-02-28', '2027-03-04', '2027-01-24', '2027-03-08', '2027-01-23'], '2027-03-10', cal)).toEqual({ weeks: [1, 0, 0, 0, 0, 2], nextWeek: '2027-03-14' });
  });

  it('is too early until four of the last six weeks hold a finished item, then counts weeks from the start of next week', () => {
    const three = new Map([['d0', '2027-02-02'], ['d1', '2027-02-09'], ['d2', '2027-02-16']]);
    const early = flowReleaseForecasts({ today: '2027-03-10', releases, items: items(3, 5), finished: three, calendar: cal })[0]!;
    expect([early.case, early.likely, early.flow.perWeek]).toEqual(['too_early', null, null]);
    const four = new Map([...three, ['d3', '2027-02-23']]);
    const f = flowReleaseForecasts({ today: '2027-03-10', releases, items: items(4, 5), finished: four, calendar: cal })[0]!;
    // 4 items in six weeks: 0.7 a week; 5 left take ceil(6 × 5 ÷ 4) = 8 weeks from Sunday 14 March, ending Thursday 6 May 2027.
    expect([f.case, f.unit, f.flow.perWeek, f.flow.weeksNeeded, f.likely, f.leftWithBefore]).toEqual(['forecast', 'items', 0.7, 8, '2027-05-06', 5]);
  });

  it('still counts what a delivered release left open, for the releases after it', () => {
    const two = [{ ...releases[0]!, deliveredOn: '2027-03-01' }, { ...releases[0]!, id: 'r2', number: 2, milestoneId: null }];
    const later = { id: 'x', releaseId: 'r2', done: false };
    const [r1, r2] = flowReleaseForecasts({ today: '2027-03-10', releases: two, items: [...items(4, 5), later], finished: new Map(), calendar: cal });
    expect([r1!.case, r2!.left, r2!.leftWithBefore]).toEqual(['delivered', 1, 6]);
  });

  it('takes the day each done item last entered done from its history', () => {
    const rows = history([['a', '2027-03-01', 'doing'], ['a', '2027-03-02', 'done'], ['a', '2027-03-03', 'review'], ['a', '2027-03-04', 'done'], ['b', '2027-03-01', 'doing']]);
    expect([...finishedOn(rows)]).toEqual([['a', '2027-03-04']]);
  });
});

describe('the board and commitments in continuous flow (section 14.1)', () => {
  it('shows every item not done and the items done in the last two weeks', () => {
    expect(onFlowBoard({ category: 'in_progress', doneOn: null }, '2027-03-10')).toBe(true);
    expect(onFlowBoard({ category: 'done', doneOn: '2027-02-28' }, '2027-03-10')).toBe(true);
    expect(onFlowBoard({ category: 'done', doneOn: '2027-02-24' }, '2027-03-10')).toBe(false);
  });

  it('makes an item a commitment once it has an owner and is in progress, or has a deadline', () => {
    expect(flowItemIsCommitment({ ownerIds: ['p'], kind: 'task', category: 'in_progress', deadline: null })).toBe(true);
    expect(flowItemIsCommitment({ ownerIds: ['p'], kind: 'story', category: 'not_started', deadline: null })).toBe(false);
    expect(flowItemIsCommitment({ ownerIds: ['p'], kind: 'story', category: 'not_started', deadline: '2027-04-01' })).toBe(true);
    expect(flowItemIsCommitment({ ownerIds: [], kind: 'task', category: 'in_progress', deadline: null })).toBe(false);
    // A deadline alone makes it one, with no owner yet.
    expect(flowItemIsCommitment({ ownerIds: [], kind: 'story', category: 'not_started', deadline: '2027-04-01' })).toBe(true);
    expect(flowItemIsCommitment({ ownerIds: [], kind: 'epic', category: 'not_started', deadline: '2027-04-01' })).toBe(false);
  });

  it('never counts an item that came in from Jira already done as finished here: no forecast, no done column, no cycle (section 16)', () => {
    const days = ['2027-02-01', '2027-02-08', '2027-02-15', '2027-02-22', '2027-03-01'];
    const rows: ItemStateRow[] = days.map((on, n) => ({ itemId: `jira-${n}`, on, at: `${on}T09:00:00Z`, sprintId: null, releaseId: 'r1', category: 'done', columnId: 'done', estimateTenths: null, fromJira: true }));
    expect(finishedOn(rows).size).toBe(0);
    const items = [...days.map((_, n) => ({ id: `jira-${n}`, releaseId: 'r1', done: true })), { id: 'open', releaseId: 'r1', done: false }];
    const release = { id: 'r1', number: 1, name: null, milestoneId: null, plannedOn: null, deliveredOn: null };
    expect(flowReleaseForecasts({ today: '2027-03-10', releases: [release] as never, items, finished: finishedOn(rows), calendar: cal })[0]!.case).not.toBe('forecast');
    expect(itemAges(rows, '2027-03-10', cal).finished).toBe(0);
    // Changed here while still done, it has still not finished here; moved back and done again, it has.
    const later: ItemStateRow[] = [
      ...rows,
      { itemId: 'jira-0', on: '2027-03-02', at: '2027-03-02T09:00:00Z', sprintId: null, releaseId: 'r2', category: 'done', columnId: 'done', estimateTenths: null },
      { itemId: 'jira-1', on: '2027-03-02', at: '2027-03-02T09:00:00Z', sprintId: null, releaseId: 'r1', category: 'in_progress', columnId: 'doing', estimateTenths: null },
      { itemId: 'jira-1', on: '2027-03-03', at: '2027-03-03T09:00:00Z', sprintId: null, releaseId: 'r1', category: 'done', columnId: 'done', estimateTenths: null },
    ];
    expect([...finishedOn(later)]).toEqual([['jira-1', '2027-03-03']]);
  });

  it('offers the retrospective every four weeks from the start, or from the last one held', () => {
    expect(flowRetrospectiveDue('2027-03-01', [], '2027-03-28')).toEqual({ due: false, since: '2027-03-01' });
    expect(flowRetrospectiveDue('2027-03-01', [], '2027-03-29')).toEqual({ due: true, since: '2027-03-01' });
    expect(flowRetrospectiveDue('2027-03-01', ['2027-03-20'], '2027-04-10')).toEqual({ due: false, since: '2027-03-20' });
  });
});
