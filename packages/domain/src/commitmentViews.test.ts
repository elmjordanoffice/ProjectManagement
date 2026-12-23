import { describe, expect, it } from 'vitest';
import { byCause, holdingUp, inTheWayOf, promisesOf, shouldHaveStarted } from './commitmentViews';
import { buildCommitments, type CommitmentLinkInput, type CommitmentTaskInput } from './commitments';
import { waitingOnOf } from './trouble';

const TODAY = '2027-03-10';

function task(id: string, over: Partial<CommitmentTaskInput> = {}): CommitmentTaskInput {
  return { id, name: `Task ${id}`, row: id.charCodeAt(0), summary: false, milestone: false, start: '2027-03-01', finish: '2027-03-20', deadline: null, baselineFinish: null, percentComplete: 0, status: 'not_started', progress: 'on_track', critical: false, totalSlack: 5, waitingOn: [], assignees: [], owedToPartyId: null, notes: null, ...over };
}

function built(tasks: CommitmentTaskInput[], links: readonly [string, string][]) {
  const all: CommitmentLinkInput[] = links.map(([predecessorId, successorId]) => ({ predecessorId, successorId, type: 'FS' }));
  const status = new Map(tasks.map((t) => [t.id, t.status]));
  return buildCommitments({ today: TODAY, links: all, checkins: [], managerPersonId: 'layla', tasks: tasks.map((t) => ({ ...t, waitingOn: waitingOnOf(all.filter((l) => l.successorId === t.id), (id) => status.get(id)) })) });
}

// Yousef's document (a) and Dana's prototype (b) are late by themselves. Salma's review (c) waits for both, Layla's
// milestone (d) for the review, Tariq's build (e) for the milestone. Lina's test plan (f) can start; Hana's set-up (g) is done.
const list = built(
  [
    task('a', { assignees: ['yousef'], finish: '2027-02-14', percentComplete: 60, status: 'in_progress', progress: 'late' }),
    task('b', { assignees: ['dana'], finish: '2027-02-10', percentComplete: 50, status: 'in_progress', progress: 'late' }),
    task('c', { assignees: ['salma'], start: '2027-02-15', finish: '2027-02-28' }),
    task('d', { assignees: ['layla'], milestone: true, finish: '2027-03-07' }),
    task('e', { assignees: ['tariq'], finish: '2027-04-11' }),
    task('f', { assignees: ['lina'], start: '2027-05-01', finish: '2027-05-20' }),
    task('g', { assignees: ['hana'], status: 'done', percentComplete: 100, progress: 'done', finish: '2027-02-01', doneOn: '2027-02-02' }),
    task('h', { assignees: ['hana'], status: 'done', percentComplete: 100, progress: 'done', finish: '2027-02-05', doneOn: '2027-02-05' }),
  ],
  [['a', 'c'], ['b', 'c'], ['c', 'd'], ['d', 'e']],
);
const ids = (rows: readonly { taskId: string }[]) => rows.map((c) => c.taskId);

describe('the list by cause', () => {
  it('puts what is late by itself first, then what waits behind it, then what is not due and what was kept', () => {
    expect(byCause(list).map((g) => [g.key, ids(g.rows)])).toEqual([
      ['own', ['b', 'a']],
      ['behind', ['c', 'd', 'e']],
      ['open', ['f']],
      ['kept', ['h', 'g']],
    ]);
  });

  it('keeps work that lands late by itself apart from work held up', () => {
    const late = built([task('a', { assignees: ['yousef'], deadline: '2027-03-15', status: 'in_progress', percentComplete: 10 })], []);
    expect(byCause(late).map((g) => g.key)).toEqual(['risk']);
  });
});

describe('a milestone delivered and waiting for its party', () => {
  // Yousef's document (a) is late, Layla's milestone (d) was delivered all the same, and Tariq's build (e) waits for its answer.
  const waiting = built(
    [
      task('a', { assignees: ['yousef'], finish: '2027-02-14', status: 'in_progress', progress: 'late' }),
      task('d', { assignees: ['layla'], milestone: true, deadline: '2027-03-07', finish: '2027-04-04', deliveredOn: '2027-03-09', deliveredTo: 'client' }),
      task('e', { assignees: ['tariq'], finish: '2027-04-11' }),
    ],
    [['a', 'd'], ['d', 'e']],
  );
  it('stands by itself, between what is at risk and what is not due, and nobody is asked for a day', () => {
    expect(byCause(waiting).map((g) => [g.key, ids(g.rows)])).toEqual([['own', ['a']], ['delivered', ['d']], ['open', ['e']]]);
    expect(inTheWayOf(waiting, 'tariq')).toBeNull();
  });
  it('is not held up by the work before it, and what waits for it waits for an answer', () => {
    expect(ids(holdingUp(waiting).behind)).toEqual([]);
  });
});

describe('whom to ask', () => {
  it('asks whoever holds the first late task on the way, never the person who waits for it', () => {
    expect(inTheWayOf(list, 'layla')).toMatchObject({ taskId: 'a', owners: ['yousef'], own: false });
    expect(inTheWayOf(list, 'tariq')).toMatchObject({ taskId: 'a', own: false });
  });

  it('says a person’s own late work is theirs', () => {
    expect(inTheWayOf(list, 'dana')).toMatchObject({ taskId: 'b', owners: ['dana'], daysLate: 28, own: true });
  });

  it('asks nobody for a person with nothing late before them', () => {
    expect(inTheWayOf(list, 'lina')).toBeNull();
    expect(inTheWayOf(list, 'hana')).toBeNull();
  });
});

describe('what holds others up', () => {
  it('names the late pieces everything hangs from and what waits behind them once, in the plan’s order', () => {
    const { roots, behind } = holdingUp(list);
    expect(ids(roots)).toEqual(['a', 'b']);
    expect(ids(behind)).toEqual(['c', 'd', 'e']);
  });

  it('is empty when nothing late holds anyone up', () => {
    expect(holdingUp(built([task('f', { assignees: ['lina'], finish: '2027-05-20' })], []))).toEqual({ roots: [], behind: [] });
  });
});

describe('one person’s promises', () => {
  const many = built(
    ['2027-03-20', '2027-04-01', '2027-04-20', '2027-06-20', '2027-07-20', '2027-08-20'].map((finish, i) => task(String.fromCharCode(97 + i), { assignees: ['yousef'], start: '2027-03-15', finish })),
    [],
  );

  it('folds what is due later than eight weeks when there are more than five', () => {
    const { now, later } = promisesOf(many, 'yousef', TODAY);
    expect([ids(now), ids(later)]).toEqual([['a', 'b', 'c'], ['d', 'e', 'f']]);
  });

  it('shows five or fewer in full, and leaves out what was kept', () => {
    expect(promisesOf(many.slice(1), 'yousef', TODAY).later).toEqual([]);
    expect(promisesOf(list, 'hana', TODAY)).toEqual({ now: [], later: [] });
  });
});

describe('work that should have started', () => {
  const c = { kept: false, overdue: false, milestone: false, waitsToStart: false, start: '2027-03-01', percentComplete: 0 };
  it('is past its start with nothing done, and neither under way, late nor a milestone', () => {
    expect(shouldHaveStarted(c, false, TODAY)).toBe(true);
    expect(shouldHaveStarted(c, true, TODAY)).toBe(false);
    expect(shouldHaveStarted({ ...c, start: TODAY }, false, TODAY)).toBe(false);
    expect(shouldHaveStarted({ ...c, overdue: true }, false, TODAY)).toBe(false);
    expect(shouldHaveStarted({ ...c, milestone: true }, false, TODAY)).toBe(false);
    expect(shouldHaveStarted({ ...c, waitsToStart: true }, false, TODAY)).toBe(false);
  });
});
