import { describe, expect, it } from 'vitest';
import type { WhatIfPlan } from '@almodeer/domain';
import type { Sign } from '../data';
import type { Item } from './items';
import { pictureOf } from './picture';
import { at, plan, tasks } from './planForTests';
import { asIsOf } from './reach';

const sign = (key: string, facts: object = {}, sources: object[] = []) => ({ id: key, ref: 'S1', key, facts, sources, options: [], tryChange: null, answer: null }) as unknown as Sign;
const item = (signs: Sign[], over: object = {}) => ({ id: 'i', way: null, signs, lead: signs[0] ?? null, changes: [], tries: null, answer: null, ...over }) as unknown as Item;

describe('what an open way to fail is drawn as', () => {
  it('is the work a slip moves, bent by the change that starts later work sooner', () => {
    const slip = sign('no_room_before_date', { taskIds: ['review'] });
    const got = pictureOf(item([slip]), at, tasks);
    expect(got).toMatchObject({ kind: 'reach', sooner: null });
    expect(pictureOf(item([slip], { changes: [{ tries: { kind: 'side_by_side', taskId: 'review' } }] }), at, tasks)).toMatchObject({ kind: 'reach', sooner: { starts: 'booking' } });
  });

  it('is the wait for what is needed, as long as it took on the project a lesson comes from, and a week where nothing says how long', () => {
    const waiting = asIsOf({ ...plan, dependencies: [{ id: 'd1', number: 'D1', title: 'An approval.', taskId: 'testing', neededBy: '2027-04-20' }] } as unknown as WhatIfPlan);
    const needed = sign('dependency_soon', { entryIds: ['d1'], date: '2027-04-20' });
    const learned = sign('lesson_offered', {}, [{ kind: 'lesson', id: 'l1', label: 'Lab results app' }]);
    expect(pictureOf(item([needed, learned], { tries: { kind: 'dependency', taskId: 'testing', entryId: 'd1', on: '2027-06-08' } }), waiting, tasks)).toMatchObject({ kind: 'wait', of: { task: { id: 'testing' }, neededBy: '2027-04-20', again: { comes: '2027-06-08', supposed: false } }, lesson: { id: 'l1', project: 'Lab results app' } });
    expect(pictureOf(item([needed]), waiting, tasks)).toMatchObject({ kind: 'wait', of: { again: { comes: '2027-04-27', waited: 7, supposed: true } }, lesson: null });
  });

  it('is the two dates of the contract, the earlier first, each against the day the work lands', () => {
    const two = sign('two_dates', { taskIds: ['released'], task: 'released', date: '2027-05-27', source: 'Annex B, M4', altDate: '2027-05-20', altSource: 'Clause 4.3' });
    const lands = at.of.dates.get('released')!.finish;
    expect(pictureOf(item([two]), at, tasks)).toEqual({ kind: 'far', of: 'dates', rows: [
      { what: 'released', due: '2027-05-20', source: 'Clause 4.3', plan: lands, pace: null, goLive: false },
      { what: 'released', due: '2027-05-27', source: 'Annex B, M4', plan: lands, pace: null, goLive: false },
    ] });
  });

  it('is go-live against its day in the contract, until it is delivered', () => {
    const paced = sign('forecast_after_date', { likely: '2027-08-01' });
    expect(pictureOf(item([paced]), at, tasks)).toMatchObject({ kind: 'far', of: 'pace', rows: [{ what: 'live', due: '2027-06-01', goLive: true }] });
    const done = asIsOf({ ...plan, schedule: { ...plan.schedule, tasks: plan.schedule.tasks.map((t) => (t.id === 'live' ? { ...t, milestone: true, deliveredOn: '2027-03-09' } : t)) } } as WhatIfPlan);
    expect(pictureOf(item([paced]), done, tasks)).toBeNull();
  });

  it('is nothing where a sign gives nothing to measure, or holds up nothing', () => {
    expect(pictureOf(item([sign('one_person_many_critical', { name: 'Yousef Karim', count: 4 })]), at, tasks)).toBeNull();
    expect(pictureOf(item([sign('no_room_before_date', { taskIds: ['live'] })]), at, tasks)).toBeNull();
    expect(pictureOf(item([]), at, tasks)).toBeNull();
  });
});
