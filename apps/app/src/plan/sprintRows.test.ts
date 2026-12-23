import { describe, expect, it } from 'vitest';
import { laneSprints, nextSprintStart, offersSprints, sprintHref, sprintRowsAt, type LaneSprint } from './sprintRows';

/** Work in sprints on Plan → Schedule (docs/delivery-and-agile.md sections 5.3 and 17.1). */
const sprint = (number: number, startsOn: string, endsOn: string, state: LaneSprint['state'], phaseId: string | null = null): LaneSprint => ({ id: `s${number}`, number, name: null, startsOn, endsOn, state, phaseId });
const row = (id: string, parentId: string | null, start: string, inSprints = false) => ({ id, parentId, start, inSprints, milestone: false });

describe('the lane of sprints', () => {
  it('draws every sprint but a cancelled one, and opens the running one on Run → Sprint and any other on its own page', () => {
    const agile = { sprints: [sprint(1, '2027-01-17', '2027-01-28', 'closed'), sprint(2, '2027-01-31', '2027-02-11', 'cancelled'), sprint(3, '2027-02-14', '2027-02-25', 'active')] };
    expect(laneSprints({ agile: agile as never }).map((s) => s.number)).toEqual([1, 3]);
    expect(laneSprints({ agile: null })).toEqual([]);
    expect(sprintHref({ number: 3, state: 'active' })).toBe('/run/sprint');
    expect(sprintHref({ number: 1, state: 'closed' })).toBe('/run/sprint/1');
    expect(sprintHref({ number: 5, state: 'planned' })).toBe('/run/sprint/5');
  });

  it('puts a phase’s sprints under the phase on a phone, and the sprints of a project in Sprints before the first row that starts after them', () => {
    const rows = [row('discovery', null, '2027-01-03'), row('build', null, '2027-01-17', true), row('rollout', null, '2027-06-06')];
    const inPhase = sprintRowsAt(rows, [sprint(1, '2027-01-17', '2027-01-28', 'closed', 'build'), sprint(2, '2027-01-31', '2027-02-11', 'active', 'build')]);
    expect([...inPhase.keys()]).toEqual(['after:build']);
    expect(inPhase.get('after:build')!.map((s) => s.number)).toEqual([1, 2]);
    const loose = sprintRowsAt([row('m1', null, '2027-02-15'), row('m2', null, '2027-04-29')], [sprint(1, '2027-01-17', '2027-01-28', 'closed'), sprint(2, '2027-03-14', '2027-03-25', 'planned'), sprint(3, '2027-05-02', '2027-05-13', 'planned')]);
    expect(Object.fromEntries([...loose].map(([k, v]) => [k, v.map((s) => s.number)]))).toEqual({ 'before:m1': [1], 'before:m2': [2], end: [3] });
  });
});

describe('“Runs in sprints” on a task sheet', () => {
  const plan = (approach: 'agile' | 'hybrid' | null, canEdit = true) => ({
    canEdit,
    agile: approach ? ({ approach } as never) : null,
    tasks: [row('discovery', null, '2027-01-03'), row('agree', 'discovery', '2027-01-03'), row('pilot', null, '2027-08-01'), row('build', null, '2027-01-17', true), row('story', 'build', '2027-02-28')] as never,
  });
  it('is offered to the managers of a Mixed project on a top-level row that holds nothing, or already runs in sprints', () => {
    expect(offersSprints(plan('hybrid'), row('pilot', null, '2027-08-01'))).toBe(true);
    expect(offersSprints(plan('hybrid'), row('build', null, '2027-01-17', true))).toBe(true);
    // A phase that already holds step-by-step tasks is moved into sprints by converting it, from step 3f-b.
    expect(offersSprints(plan('hybrid'), row('discovery', null, '2027-01-03'))).toBe(false);
    expect(offersSprints(plan('hybrid'), row('agree', 'discovery', '2027-01-03'))).toBe(false);
    expect(offersSprints(plan('hybrid'), { ...row('m1', null, '2027-04-29'), milestone: true })).toBe(false);
    expect(offersSprints(plan('hybrid', false), row('pilot', null, '2027-08-01'))).toBe(false);
    expect(offersSprints(plan('agile'), row('pilot', null, '2027-08-01'))).toBe(false);
    expect(offersSprints(plan(null), row('pilot', null, '2027-08-01'))).toBe(false);
  });
});

describe('adding sprints until a day', () => {
  it('says where the next sprint starts as the server lays it: after the last one still to end, else from today', () => {
    expect(nextSprintStart(null, '2027-03-10')).toBe('first');
    expect(nextSprintStart('2027-03-11', '2027-03-10')).toBe('afterLast');
    expect(nextSprintStart('2027-03-10', '2027-03-10')).toBe('afterLast');
    expect(nextSprintStart('2027-02-25', '2027-03-10')).toBe('afterLastEnded');
  });
});
