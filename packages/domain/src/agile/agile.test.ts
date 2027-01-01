import { createCalendar, SAUDI_WEEK } from '@almodeer/schedule';
import { describe, expect, it } from 'vitest';
import { backlogGroups, backlogSentence, kindsToAdd } from './backlog';
import { columnsProblems, columnsToMoveTo, limitState, moveAsks, openingColumn, type BoardColumn } from './board';
import { burndown, type BurndownSprint } from './burndown';
import { answersInOrder, lastTries, noteBecomes, retroView, reviewFigures, type ItemAcceptance } from './ceremonies';
import type { ItemStateRow } from './history';
import { itemAcceptedBy } from './itemCommitments';
import { estimateTenths, tally } from './model';
import { againstDue, likelyAfterDue, releaseBars, releaseForecasts, releaseProgress, type ForecastItem, type ReleaseRow } from './releaseForecast';
import { activeSprint, closeSheet, firstItemsUpTo, nextSprint, planningGuide, sprintsAhead, withNewDays, workingDaysToGo, type SprintRow } from './sprints';
import { recordedTotals, sprintCount, velocity } from './velocity';

const cal = createCalendar({ workingWeekdays: SAUDI_WEEK });

describe('estimates', () => {
  it('keep 0 to 100 points with one decimal, as tenths', () => {
    expect([estimateTenths(0.5), estimateTenths(13), estimateTenths(100), estimateTenths(0)]).toEqual([5, 130, 1000, 0]);
    expect([estimateTenths(0.25), estimateTenths(-1), estimateTenths(100.1), estimateTenths(Number.NaN)]).toEqual([null, null, null, null]);
  });

  it('count points only when every item has an estimate, and say how many have none (E48)', () => {
    expect(tally([{ estimateTenths: 25 }, { estimateTenths: 30 }], 'points')).toEqual({ unit: 'points', amount: 5.5, unestimated: 0 });
    expect(tally([{ estimateTenths: 25 }, { estimateTenths: null }], 'points')).toEqual({ unit: 'items', amount: 2, unestimated: 1 });
    expect(tally([{ estimateTenths: 25 }], 'items')).toEqual({ unit: 'items', amount: 1, unestimated: 0 });
  });
});

describe('the backlog’s order', () => {
  it('lets team members add bugs only', () => {
    expect(kindsToAdd({ manager: false, teamLead: false, productOwner: false, teamMember: true })).toEqual(['bug']);
    expect(kindsToAdd({ manager: false, teamLead: true, productOwner: false, teamMember: true })).toEqual(['story', 'bug', 'task']);
    expect(kindsToAdd({ manager: false, teamLead: false, productOwner: false, teamMember: false })).toEqual([]);
  });

  it('groups the current sprint, the next, the rest, and the done, each in order; and counts items for its sentence', () => {
    const rows = [
      { id: 'a', rank: 'a', kind: 'story' as const, sprintId: 's5', category: 'not_started' as const },
      { id: 'b', rank: 'b', kind: 'story' as const, sprintId: 's4', category: 'in_progress' as const },
      { id: 'c', rank: 'c', kind: 'bug' as const, sprintId: null, category: 'not_started' as const },
      { id: 'd', rank: 'd', kind: 'story' as const, sprintId: 's4', category: 'done' as const },
    ];
    const g = backlogGroups(rows, { current: 's4', next: 's5' });
    expect([g.current, g.next, g.notInSprint, g.done].map((l) => l.map((r) => r.id))).toEqual([['b'], ['a'], ['c'], ['d']]);
    expect(backlogSentence(rows, { name: 'Release 1', likely: '2027-04-22' })).toEqual({ case: 'open', open: 3, total: 4, release: { name: 'Release 1', likely: '2027-04-22' } });
    expect(backlogSentence(rows, { name: 'Release 1', likely: null })).toMatchObject({ case: 'open', release: null });
    expect(backlogSentence([], null)).toEqual({ case: 'empty' });
    expect(backlogSentence([{ category: 'done' }], null)).toEqual({ case: 'all_done' });
  });
});

const sprint = (number: number, state: SprintRow['state'], done: number | null = null, planned: number | null = null): SprintRow => {
  const starts = cal.addWorkdays('2027-01-17', (number - 1) * 10);
  return {
    id: `s${number}`,
    number,
    startsOn: starts,
    endsOn: cal.addWorkdays(starts, 9),
    state,
    phaseId: null,
    planned: planned === null ? null : { pointsTenths: planned * 10, items: 4 },
    done: done === null ? null : { pointsTenths: done * 10, items: 3 },
  };
};

describe('sprints', () => {
  const sprints = [sprint(1, 'closed', 13, 16), sprint(2, 'closed', 18, 18), sprint(3, 'closed', 17, 20), sprint(4, 'active'), sprint(5, 'planned')];

  it('find the active and the next sprint, and lay out the sprints ahead past those planned', () => {
    expect(activeSprint(sprints)?.number).toBe(4);
    expect(nextSprint(sprints)?.number).toBe(5);
    expect(sprintsAhead(sprints, 3, 2, '2027-03-10', cal)).toEqual([
      { startsOn: '2027-03-14', endsOn: '2027-03-25' },
      { startsOn: '2027-03-28', endsOn: '2027-04-08' },
      { startsOn: '2027-04-11', endsOn: '2027-04-22' },
    ]);
    // Long after the last sprint ended, the sprints ahead start from the week after today, never in the past.
    expect(sprintsAhead([sprint(1, 'closed', 13)], 1, 2, '2027-06-02', cal)).toEqual([{ startsOn: '2027-06-06', endsOn: '2027-06-17' }]);
  });

  it('count the working days to go with today and the last day', () => {
    expect([workingDaysToGo('2027-03-10', '2027-03-11', cal), workingDaysToGo('2027-03-11', '2027-03-11', cal), workingDaysToGo('2027-03-12', '2027-03-11', cal), workingDaysToGo('2027-03-05', '2027-03-11', cal)]).toEqual([2, 1, 0, 5]);
  });

  it('guide planning against the last three sprints and never refuse more', () => {
    const lastThree = sprints.slice(0, 3).map((s) => s.done!);
    const chosen = [5, 8, 5, 3].map((p, i) => ({ id: `c${i}`, estimateTenths: p * 10, category: 'not_started' as const }));
    expect(planningGuide(chosen, lastThree, 'points')).toEqual({ unit: 'points', chosen: 21, unestimated: 0, average: 16, best: 18, moreThanBest: true });
    expect(planningGuide(chosen.slice(0, 2), lastThree, 'points')).toMatchObject({ chosen: 13, moreThanBest: false });
    expect(planningGuide([...chosen, { id: 'x', estimateTenths: null, category: 'not_started' }], lastThree, 'points')).toMatchObject({ unit: 'items', unestimated: 1, average: 3, best: 3, moreThanBest: true });
    expect(planningGuide(chosen, lastThree.slice(0, 2), 'points')).toMatchObject({ average: null, best: null, moreThanBest: false });
  });

  it('offer the backlog’s first items up to the average, an unestimated one adding nothing', () => {
    const ordered = [{ estimateTenths: 50 }, { estimateTenths: null }, { estimateTenths: 80 }, { estimateTenths: 50 }, { estimateTenths: 30 }];
    expect(firstItemsUpTo(ordered, 160)).toEqual({ items: ordered.slice(0, 4), unestimated: 1, filled: true });
    expect(firstItemsUpTo(ordered.slice(0, 2), 160)).toMatchObject({ filled: false });
  });

  it('prepare the close: each unfinished item for the next sprint, the done ones waiting for an answer listed', () => {
    const items = [
      { id: 'a', estimateTenths: 50, category: 'done' as const, answered: true },
      { id: 'b', estimateTenths: 30, category: 'done' as const, answered: false },
      { id: 'c', estimateTenths: 20, category: 'in_progress' as const, answered: false },
    ];
    expect(closeSheet(sprints[3]!, items, sprints[4]!, '2027-03-11')).toEqual({
      unfinished: [{ itemId: 'c', choice: 'next' }],
      waitingForAnswer: ['b'],
      nextSprintId: 's5',
      canClose: true,
    });
    expect(closeSheet(sprints[3]!, items, null, '2027-03-10')).toMatchObject({ unfinished: [{ itemId: 'c', choice: 'backlog' }], canClose: false });
  });
});

describe('done per sprint', () => {
  it('draws nothing before a sprint closes, and asks for three before an average', () => {
    expect(velocity([sprint(1, 'active')], 'points')).toMatchObject({ case: 'none', closed: 0, average: null });
    expect(velocity([sprint(1, 'closed', 13, 16), sprint(2, 'closed', 18, 18)], 'points')).toMatchObject({ case: 'too_few', closed: 2, lastThree: [], average: null });
  });

  it('draws the last six, and counts items when a sprint was recorded with an item without an estimate', () => {
    const many = Array.from({ length: 8 }, (_, i) => sprint(i + 1, 'closed', 10 + i, 12));
    const v = velocity(many, 'points');
    expect(v.sprints.map((s) => s.number)).toEqual([3, 4, 5, 6, 7, 8]);
    expect(v).toMatchObject({ lastThree: [15, 16, 17], average: 16 });
    const mixed = [...many.slice(0, 2), { ...sprint(3, 'closed'), done: { pointsTenths: null, items: 4 } }];
    expect(velocity(mixed, 'points')).toMatchObject({ unit: 'items', lastThree: [3, 3, 4], average: 3.3 });
  });
});

describe('the release forecast', () => {
  const releases: ReleaseRow[] = [
    { id: 'r1', number: 1, name: 'Release 1', milestoneId: 'm1', plannedOn: '2027-04-08', deliveredOn: null },
    { id: 'r2', number: 2, name: 'Release 2', milestoneId: 'm2', plannedOn: '2027-06-03', deliveredOn: null },
  ];
  const items: ForecastItem[] = [
    { id: 'a', releaseId: 'r1', estimateTenths: 200, done: true },
    { id: 'b', releaseId: 'r1', estimateTenths: 160, done: false },
    { id: 'c', releaseId: 'r2', estimateTenths: 330, done: false },
  ];
  const base = { today: '2027-03-10', releases, items, estimates: 'points' as const, sprintWeeks: 2, calendar: cal };
  const closed = [sprint(1, 'closed', 13), sprint(2, 'closed', 18), sprint(3, 'closed', 17), sprint(4, 'active')];

  it('gives no likely date before three sprints have closed', () => {
    expect(releaseForecasts({ ...base, sprints: closed.slice(1) }).map((f) => [f.case, f.likely, f.perSprint])).toEqual([
      ['too_early', null, null],
      ['too_early', null, null],
    ]);
  });

  it('counts the releases before, rounds the sprints up and counts them from the next sprint', () => {
    const [r1, r2] = releaseForecasts({ ...base, sprints: closed });
    expect(r1).toMatchObject({ case: 'forecast', scope: 36, done: 20, left: 16, leftWithBefore: 16, sprintsNeeded: 1, likely: '2027-03-25' });
    expect(r2).toMatchObject({ case: 'forecast', leftWithBefore: 49, sprintsNeeded: 4, likely: '2027-05-06' });
  });

  it('gives no date when the last three sprints finished nothing, which counts as after the due date', () => {
    const nothing = [sprint(1, 'closed', 0), sprint(2, 'closed', 0), sprint(3, 'closed', 0)];
    const [r1] = releaseForecasts({ ...base, sprints: nothing });
    expect(r1).toMatchObject({ case: 'nothing_done', likely: null });
    expect(likelyAfterDue(r1!, '2027-04-29')).toBe(true);
  });

  it('counts items when an item it counts has no estimate, and says how many', () => {
    const [r1] = releaseForecasts({ ...base, items: [...items, { id: 'd', releaseId: 'r1', estimateTenths: null, done: false }], sprints: closed });
    expect(r1).toMatchObject({ unit: 'items', unestimated: 1, scope: 3, left: 2, perSprint: 3, sprintsNeeded: 1 });
  });

  it('sets a delivered release apart; what it left open is still counted by the releases after it, so delivering brings no date forward', () => {
    const delivered = releases.map((r) => (r.id === 'r1' ? { ...r, deliveredOn: '2027-03-01' } : r));
    const before = releaseForecasts({ ...base, sprints: closed })[1]!;
    const [r1, r2] = releaseForecasts({ ...base, releases: delivered, sprints: closed });
    expect(r1!.case).toBe('delivered');
    expect(before.leftWithBefore).toBeGreaterThan(before.left);
    expect(r2).toEqual(before);
    // Once that work is done, or taken out of the release, only its own is left.
    const finished = items.map((i) => (i.releaseId === 'r1' ? { ...i, done: true } : i));
    expect(releaseForecasts({ ...base, releases: delivered, items: finished, sprints: closed })[1]).toMatchObject({ leftWithBefore: 33, sprintsNeeded: 3 });
  });

  it('places a likely date against the due date, and draws a bar for each release not delivered', () => {
    expect([againstDue('2027-04-22', '2027-04-29'), againstDue('2027-04-29', '2027-04-29'), againstDue('2027-05-06', '2027-04-29'), againstDue(null, '2027-04-29')]).toEqual(['before', 'on', 'after', null]);
    const bars = releaseBars(releaseForecasts({ ...base, sprints: closed }), (m) => (m === 'm1' ? '2027-03-18' : '2027-07-01'));
    expect(bars.map((b) => [b.name, b.done, b.scope, b.afterDue])).toEqual([
      ['Release 1', 20, 36, true],
      ['Release 2', 0, 33, false],
    ]);
  });

  it('draws the release’s progress sprint by sprint from the history', () => {
    const rows: ItemStateRow[] = [
      { itemId: 'a', on: '2027-01-14', at: '2027-01-14T09:00:00Z', sprintId: null, releaseId: 'r1', category: 'not_started', estimateTenths: 50 },
      { itemId: 'b', on: '2027-01-14', at: '2027-01-14T09:00:01Z', sprintId: null, releaseId: 'r1', category: 'not_started', estimateTenths: 30 },
      { itemId: 'a', on: '2027-01-20', at: '2027-01-20T12:00:00Z', sprintId: 's1', releaseId: 'r1', category: 'done', estimateTenths: 50 },
      { itemId: 'c', on: '2027-02-02', at: '2027-02-02T12:00:00Z', sprintId: null, releaseId: 'r1', category: 'not_started', estimateTenths: 20 },
    ];
    expect(releaseProgress('r1', rows, [sprint(1, 'closed'), sprint(2, 'active')], '2027-02-03', 'points', cal)).toEqual([
      { day: '2027-01-17', scope: 8, done: 0, today: false },
      { day: '2027-01-28', scope: 8, done: 5, today: false },
      { day: '2027-02-03', scope: 10, done: 5, today: true },
    ]);
  });
});

describe('the burndown’s other cases', () => {
  const s: BurndownSprint = { id: 'S', number: 2, startsOn: '2027-01-31', endsOn: '2027-02-11', state: 'active', startedAt: '2027-01-31T06:00:00Z', closedAt: null, closedOn: null };
  const row = (itemId: string, on: string, hour: number, change: Partial<ItemStateRow>): ItemStateRow => ({ itemId, on, at: `${on}T${String(hour).padStart(2, '0')}:00:00Z`, sprintId: 'S', releaseId: null, category: 'not_started', estimateTenths: 30, ...change });
  const rows = [row('a', '2027-01-31', 5, {}), row('b', '2027-01-31', 5, { estimateTenths: 20 }), row('a', '2027-02-03', 12, { category: 'done' })];

  it('draws nothing before the sprint starts, and says when it holds nothing', () => {
    expect(burndown({ ...s, state: 'planned', startedAt: null }, rows, '2027-01-28', 'points', cal).case).toBe('not_started');
    expect(burndown(s, [], '2027-02-02', 'points', cal).case).toBe('no_items');
  });

  it('reads its last day, nothing left, and past its last day, the line late with work left', () => {
    expect(burndown(s, rows, '2027-02-11', 'points', cal)).toMatchObject({ case: 'last_day', now: 2, daysToGo: 1 });
    expect(burndown(s, [...rows, row('b', '2027-02-08', 12, { category: 'done', estimateTenths: 20 })], '2027-02-09', 'points', cal)).toMatchObject({ case: 'nothing_left', now: 0 });
    expect(burndown(s, rows, '2027-02-14', 'points', cal)).toMatchObject({ case: 'past_end', late: true, daysToGo: null, ideal: null });
  });

  it('keeps a closed sprint as it stood at its close, before its unfinished items moved on', () => {
    const closed = { ...s, state: 'closed' as const, closedAt: '2027-02-11T15:00:00Z', closedOn: '2027-02-11' };
    const moved = [...rows, row('b', '2027-02-11', 15, { sprintId: 'next', estimateTenths: 20 })];
    expect(burndown(closed, moved, '2027-03-10', 'points', cal)).toMatchObject({ case: 'closed', done: 3, scope: 5, start: 5 });
    expect(burndown(closed, moved, '2027-03-10', 'points', cal).left.at(-1)).toEqual({ day: '2027-02-11', left: 2 });
  });

  it('counts items when an item it counts has no estimate', () => {
    expect(burndown(s, [...rows, row('c', '2027-02-02', 10, { estimateTenths: null })], '2027-02-04', 'points', cal)).toMatchObject({ unit: 'items', unestimated: 1, start: 2, now: 2, addedTotal: 1 });
  });

  it('decides points or items from what it counts alone: an item unestimated only while the sprint was planned still counts in points, as the start records it', () => {
    // Planning, 28 January: c goes into the sprint with no estimate, then is estimated at 5.
    const planned = [row('c', '2027-01-28', 9, { estimateTenths: null }), row('c', '2027-01-28', 10, { estimateTenths: 50 }), ...rows];
    expect(burndown(s, planned, '2027-02-04', 'points', cal)).toMatchObject({ unit: 'points', unestimated: 0, start: 10, now: 7 });
    // An item unestimated at the end of a day drawn, or now, still turns it to items.
    const unestimatedOnADay = [...planned, row('c', '2027-02-01', 9, { estimateTenths: null }), row('c', '2027-02-03', 9, { estimateTenths: 50 })];
    expect(burndown(s, unestimatedOnADay, '2027-02-04', 'points', cal)).toMatchObject({ unit: 'items', unestimated: 1 });
    // So does one unestimated at the close, for a closed sprint; and one unestimated only after its close does not.
    const closed = { ...s, state: 'closed' as const, closedAt: '2027-02-11T15:00:00Z', closedOn: '2027-02-11' };
    expect(burndown(closed, [...planned, row('c', '2027-02-11', 14, { estimateTenths: null })], '2027-03-10', 'points', cal)).toMatchObject({ unit: 'items' });
    expect(burndown(closed, [...planned, row('c', '2027-02-11', 16, { sprintId: null, estimateTenths: null })], '2027-03-10', 'points', cal)).toMatchObject({ unit: 'points', start: 10 });
  });
});

describe('what a sprint came to, in one count', () => {
  const closed = { id: 'S', state: 'closed' as const, startedAt: '2027-01-31T06:00:00Z', closedAt: '2027-02-11T15:00:00Z' };
  const row = (itemId: string, at: string, change: Partial<ItemStateRow> = {}): ItemStateRow => ({ itemId, on: at.slice(0, 10), at: `${at}:00Z`, sprintId: 'S', releaseId: null, category: 'not_started', estimateTenths: 50, ...change });
  // Planned at 13: a at 5 and b at 8. a is done during the sprint, and b moves on as it closes.
  const [a, b] = [row('a', '2027-01-28T09:00'), row('b', '2027-01-28T09:00', { estimateTenths: 80 })];
  const kept = [a, b, row('a', '2027-02-03T12:00', { category: 'done' }), row('b', '2027-02-11T15:00', { sprintId: 'next', estimateTenths: 80 })];
  const count = (...more: ItemStateRow[]) => sprintCount([...kept, ...more], closed, 'points');

  it('with nothing added, is done of what was planned', () => {
    expect(count()).toEqual({ unit: 'points', done: 5, total: 13, added: 0, planned: 13 });
  });

  it('with something added, counts it in the total, says how much came in, and keeps the plan as it was', () => {
    const c = row('c', '2027-02-03T10:00', { estimateTenths: 20 });
    expect(count(c)).toEqual({ unit: 'points', done: 5, total: 15, added: 2, planned: 13 });
    expect(count(c, row('c', '2027-02-04T10:00', { estimateTenths: 20, category: 'done' }))).toMatchObject({ done: 7, total: 15, added: 2 });
    // One that came in after the close, and one that only passed through, are in none of it.
    expect(count(row('late', '2027-02-14T10:00'), c, row('d', '2027-02-04T10:00'), row('d', '2027-02-04T11:00', { sprintId: null }))).toEqual({ unit: 'points', done: 5, total: 15, added: 2, planned: 13 });
  });

  it('with something taken out, is of what was left in it, and one taken out and put back never came in', () => {
    const out = row('b', '2027-02-02T10:00', { sprintId: null, estimateTenths: 80 });
    expect(sprintCount([a, b, kept[2]!, out], closed, 'points')).toEqual({ unit: 'points', done: 5, total: 5, added: 0, planned: 13 });
    expect(count(out, row('b', '2027-02-02T11:00', { estimateTenths: 80 }))).toEqual({ unit: 'points', done: 5, total: 13, added: 0, planned: 13 });
  });

  it('with an item estimated anew during it, counts the item at its size at the close, and nothing as added', () => {
    expect(count(row('b', '2027-02-02T10:00', { estimateTenths: 130 }))).toEqual({ unit: 'points', done: 5, total: 18, added: 0, planned: 13 });
    expect(count(row('a', '2027-02-02T10:00', { estimateTenths: 30 }), row('a', '2027-02-03T13:00', { estimateTenths: 30, category: 'done' }))).toEqual({ unit: 'points', done: 3, total: 11, added: 0, planned: 13 });
  });

  it('counts items where one had no estimate at the close, or the project counts items', () => {
    expect(count(row('c', '2027-02-03T10:00', { estimateTenths: null }))).toEqual({ unit: 'items', done: 1, total: 3, added: 1, planned: 2 });
    expect(sprintCount(kept, closed, 'items')).toEqual({ unit: 'items', done: 1, total: 2, added: 0, planned: 2 });
    // One without an estimate at the start alone: the count is in points, and the plan has no number of them.
    expect(count(row('b', '2027-01-29T09:00', { estimateTenths: null }), row('b', '2027-02-02T10:00', { estimateTenths: 80 }))).toEqual({ unit: 'points', done: 5, total: 13, added: 0, planned: null });
  });

  it('says of a sprint that runs what closing it now would record, and nothing of one that never started or was cancelled', () => {
    expect(sprintCount(kept.slice(0, 3), { ...closed, state: 'active', closedAt: null }, 'points')).toEqual({ unit: 'points', done: 5, total: 13, added: 0, planned: 13 });
    expect(sprintCount([a, b], { ...closed, state: 'planned', startedAt: null, closedAt: null }, 'points')).toBeNull();
    expect(sprintCount(kept, { ...closed, state: 'cancelled', closedAt: null }, 'points')).toBeNull();
  });

  it('is done as the close records it, which is what the average and the forecasts go on counting', () => {
    const more = [row('c', '2027-02-03T10:00', { estimateTenths: 20 }), row('c', '2027-02-04T10:00', { estimateTenths: 20, category: 'done' })];
    expect(recordedTotals([...kept, ...more], closed)).toEqual({ planned: { pointsTenths: 130, items: 2 }, done: { pointsTenths: 70, items: 2 } });
    expect(count(...more)).toMatchObject({ done: 7, planned: 13 });
  });
});

describe('the board', () => {
  const columns: BoardColumn[] = [
    { id: 'todo', name: 'To do', category: 'not_started', limit: null },
    { id: 'doing', name: 'In progress', category: 'in_progress', limit: null },
    { id: 'review', name: 'In review', category: 'in_progress', limit: 3 },
    { id: 'done', name: 'Done', category: 'done', limit: null },
  ];

  it('keeps two to eight columns, the first not started and the last done, one of each category', () => {
    expect(columnsProblems(columns)).toEqual([]);
    expect(columnsProblems([columns[3]!])).toEqual(['too_few', 'first_not_started', 'missing_category']);
    expect(columnsProblems([columns[0]!, columns[3]!])).toEqual(['missing_category']);
    expect(columnsProblems([...columns.slice(0, 3), { ...columns[3]!, limit: 0 }])).toEqual(['limit']);
  });

  it('warns at a full column and never refuses: "Over its limit: 4 of 3"', () => {
    expect([limitState(2, 3), limitState(3, 3), limitState(4, 3), limitState(9, null)]).toEqual(['under', 'at', 'over', 'none']);
    expect([moveAsks(columns[2]!, 2), moveAsks(columns[2]!, 3), moveAsks(columns[1]!, 30)]).toEqual([false, true, false]);
  });

  it('opens a phone on the first column in progress with anything, and offers the columns an item may move to', () => {
    expect(openingColumn(columns, new Map([['review', 1]]))?.id).toBe('review');
    expect(openingColumn(columns, new Map())?.id).toBe('todo');
    expect(columnsToMoveTo(columns, 'review').map((c) => c.id)).toEqual(['doing']);
  });
});

describe('the review, the retrospective and items as commitments', () => {
  const answer = (itemId: string, outcome: ItemAcceptance['outcome'], at: string): ItemAcceptance => ({ itemId, outcome, reason: outcome === 'returned' ? 'The card payment step is missing.' : null, evidence: 'in_app', recordedBy: null, at });

  it('counts the product owner’s latest answers on the done items', () => {
    const answers = [answer('a', 'returned', '2027-03-11T09:00:00Z'), answer('a', 'accepted', '2027-03-11T10:00:00Z'), answer('b', 'returned', '2027-03-11T10:00:00Z')];
    expect(reviewFigures(4, 12, 21, ['a', 'b', 'c'], answers)).toEqual({ number: 4, done: 12, scope: 21, accepted: 1, returned: 1, unanswered: 1, case: 'answered' });
    expect(reviewFigures(4, 12, 21, ['a'], [])).toMatchObject({ case: 'none_answered', unanswered: 1 });
  });

  it('shows notes with no author, marks the reader’s own, and counts each list', () => {
    const notes = [
      { id: 'n1', list: 'helped' as const, text: 'Pairing on the review queue.', became: null },
      { id: 'n2', list: 'try' as const, text: 'Write criteria before planning.', became: { kind: 'task' as const, id: 't9' } },
      { id: 'n3', list: 'held_back' as const, text: 'Branch hours came late.', became: null },
    ];
    const view = retroView(notes, ['n2']);
    expect(view.counts).toEqual({ helped: 1, held_back: 1, try: 1 });
    expect(view.lists.try[0]).toEqual({ ...notes[1], yours: true });
    expect(JSON.stringify(view)).not.toMatch(/author|person|lina/i);
    expect([noteBecomes('try'), noteBecomes('held_back'), noteBecomes('helped')]).toEqual([['task', 'lesson'], ['lesson'], []]);
    expect(lastTries(notes, new Map([['t9', 'done']]))).toEqual([{ noteId: 'n2', text: 'Write criteria before planning.', state: 'done' }]);
  });

  it('puts stuck answers first', () => {
    const a = [
      { personId: 'p1', stuck: [], today: null, recordedBy: null, at: '2027-03-10T07:00:00Z' },
      { personId: 'p2', stuck: [{ itemId: 'x', line: 'Waiting.' }], today: null, recordedBy: 'Yousef Karim', at: '2027-03-10T08:00:00Z' },
    ];
    expect(answersInOrder(a).map((x) => x.personId)).toEqual(['p2', 'p1']);
  });

  it('has the product owner accept an item, and one of the client’s only what is shared with their party', () => {
    const ours = { personId: 'maya', partyId: 'us', ours: true };
    const theirs = { personId: 'reem', partyId: 'client', ours: false };
    expect([itemAcceptedBy(ours, []), itemAcceptedBy(theirs, ['client']), itemAcceptedBy(theirs, ['vendor']), itemAcceptedBy(theirs, []), itemAcceptedBy(null, ['client'])]).toEqual(['maya', 'reem', null, null, null]);
  });
});

describe('new days for a sprint that is still to start', () => {
  const later = [
    { id: 'six', startsOn: '2027-03-28', endsOn: '2027-04-08' },
    { id: 'seven', startsOn: '2027-04-11', endsOn: '2027-04-22' },
  ];

  it('make those after it start later by the whole weeks that clear it, each as long as before', () => {
    expect(withNewDays({ startsOn: '2027-03-14', endsOn: '2027-03-28' }, later)).toEqual({
      weeks: 1,
      later: [
        { id: 'six', startsOn: '2027-04-04', endsOn: '2027-04-15' },
        { id: 'seven', startsOn: '2027-04-18', endsOn: '2027-04-29' },
      ],
    });
    expect(withNewDays({ startsOn: '2027-03-21', endsOn: '2027-04-04' }, later).weeks).toBe(2);
  });

  it('leave them where they are when it keeps clear of them, and where it ends sooner', () => {
    expect(withNewDays({ startsOn: '2027-03-14', endsOn: '2027-03-27' }, later)).toEqual({ weeks: 0, later: [] });
    expect(withNewDays({ startsOn: '2027-03-14', endsOn: '2027-03-18' }, later).later).toEqual([]);
    expect(withNewDays({ startsOn: '2027-03-14', endsOn: '2027-04-30' }, [])).toEqual({ weeks: 0, later: [] });
  });
});
