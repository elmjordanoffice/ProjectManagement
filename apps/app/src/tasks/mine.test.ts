import { describe, expect, it } from 'vitest';
import type { CommitmentsData } from '../commitments/data';
import type { PlanTask } from '../plan/data';
import { plan, task, today } from './fixture';
import { chainOf, mineOf, toldLate, waitersOf } from './mine';

const me = 'p';
const own = (id: string, more: Partial<PlanTask> = {}) => task(id, { assignees: [{ personId: me, allocation: 100 }], ...more });
/** What the project holds of a piece of theirs, as the server says it of the plan above. */
const said = (x: PlanTask, more: { expectedOn?: string; checkedOn?: string; confidence?: string } = {}) => ({
  taskId: x.id,
  kept: x.status === 'done',
  overdue: x.late,
  heldUp: x.late && x.waiting,
  delivered: x.delivered,
  due: x.due!,
  waitsOn: x.waitingOn,
  waiting: [],
  waitingSource: 'linked',
  owedToPartyId: null,
  percentComplete: x.percentComplete,
  owners: [{ personId: me, confidence: more.confidence ?? null, checkedOn: more.checkedOn ?? null, expectedOn: more.expectedOn ?? null }],
});
const read = (tasks: PlanTask[], { canEdit = false, more = {}, held = null }: { canEdit?: boolean; more?: Record<string, Parameters<typeof said>[1]>; held?: string | null } = {}) =>
  mineOf(plan(tasks, { myPersonId: me, canEdit }), { commitments: tasks.map((x) => said(x, more[x.id])), mine: { mine: tasks.map((x) => x.id) } } as unknown as CommitmentsData, held);

const late = own('late', { late: true, due: '2027-03-01', finish: '2027-03-01', status: 'in_progress', ready: true });
const held = own('held', { late: true, due: '2027-03-05', finish: '2027-03-05', waitingOn: ['x'] });
const far = own('far', { due: '2027-08-31', finish: '2027-08-31' });
const near = own('near', { due: '2027-03-20', finish: '2027-03-20' });

describe('what waits for a word', () => {
  it('is what is late first, asked for its day, then what is near, asked how sure', () => {
    const mine = read([late, near, far]);
    expect(mine.lead).toEqual({ id: 'late', asks: 'day' });
    expect(mine.also).toEqual(['near']);
    expect(mine.later).toEqual(['far']);
    expect(read([near, far]).lead).toEqual({ id: 'near', asks: 'sure' });
  });

  it('is nothing once a day to come was given, which it then says', () => {
    const mine = read([late, near], { more: { late: { expectedOn: '2027-04-04' } } });
    expect(mine.lead).toEqual({ id: 'near', asks: 'sure' });
    expect(mine.later).toEqual(['late']);
    expect(read([late, far], { more: { late: { expectedOn: '2027-04-04' } } }).lead).toEqual({ id: 'late', asks: 'told' });
    // A day that has passed too is asked again.
    expect(read([late], { more: { late: { expectedOn: '2027-03-08' } } }).lead).toEqual({ id: 'late', asks: 'day' });
  });

  it('stays in hand once it was answered, until another is taken up', () => {
    const answered = { near: { checkedOn: today, confidence: 'sure' } };
    expect(read([late, near, far], { more: answered, held: 'near' }).lead!.id).toBe('near');
    expect(read([late, near, far], { held: 'far' })).toMatchObject({ lead: { id: 'far', asks: 'sure' }, also: ['late', 'near'] });
  });
});

describe('work that only waits for others', () => {
  it('is never told to its owner as late, and asks nothing of them', () => {
    const mine = read([held, far]);
    expect(mine).toMatchObject({ lead: null, waiting: ['held'], later: ['far'], count: { late: 0, later: 1, waiting: 1 } });
    expect(toldLate(held, false)).toBe(false);
  });

  it('is told as it stands to a manager, who says when it lands', () => {
    const mine = read([held, far], { canEdit: true });
    expect(mine).toMatchObject({ lead: { id: 'held', asks: 'day' }, waiting: [], count: { late: 1, later: 1, waiting: 0 } });
  });

  it('is a milestone that was delivered, for everybody (E168)', () => {
    const given = own('given', { milestone: true, due: '2027-03-07', delivered: { on: '2027-03-10', daysAfter: 3, to: 'client' } });
    for (const canEdit of [false, true]) expect(read([given, far], { canEdit, held: 'given' })).toMatchObject({ lead: null, waiting: ['given'], later: ['far'], count: { late: 0, later: 1, waiting: 1 } });
  });
});

it('keeps what is done apart, the last first', () => {
  expect(read([own('a', { status: 'done', doneOn: '2027-01-20' }), own('b', { status: 'done', doneOn: '2027-02-20' })]).done).toEqual(['b', 'a']);
});

it('names what is before a piece, the late work further back among it, and what is after', () => {
  const tasks = [task('doc'), task('look'), task('review', { waitingOn: ['doc', 'look'] }), task('accept', { waitingOn: ['review'] }), task('build', { waitingOn: ['accept'] })];
  const all = new Map(tasks.map((x) => [x.id, x]));
  expect(chainOf(all.get('accept')!, [{ taskId: 'look' }, { taskId: 'doc' }], all).map((x) => x.id)).toEqual(['doc', 'look', 'review']);
  expect(waitersOf('review', tasks).map((x) => x.id)).toEqual(['accept']);
});
