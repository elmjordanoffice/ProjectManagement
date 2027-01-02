import { moveUnfinishedWork } from '@almodeer/schedule';
import { describe, expect, it } from 'vitest';
import { planId, seedMoveInput, seedPlanData, SEED_TIME_ZONE, type SeedPlan } from '../../../../packages/schedule/src/test/seedPlan';
import { offerOf, planMoveUnfinished } from './catchUp';
import { computePlan, type PlanData } from './snapshot';

/** The seed's plan as readPlan would return it to the project manager. */
function planData(seed: SeedPlan): PlanData {
  return {
    projectId: 'project',
    project: { starts_on: seed.startsOn, finishes_on: seed.finishesOn, working_weekdays: [0, 1, 2, 3, 4], holidays: [], time_zone: SEED_TIME_ZONE, version: 1, archived: false, manages: true, role: 'manager' },
    tasks: seed.tasks.map((t, i) => ({
      id: t.id,
      parent_id: t.parentId,
      position: t.position,
      name: t.name,
      duration: t.duration,
      mode: 'auto',
      manual_start: null,
      constraint_type: t.constraint.type,
      constraint_date: t.constraint.date,
      deadline: t.deadline,
      deadline_source: t.deadlineSource,
      alt_deadline: t.altDeadline,
      alt_deadline_source: t.altDeadlineSource,
      percent_complete: t.percentComplete,
      status: t.status,
      notes: null,
      owed_to_party_id: t.owedToPartyId,
      version: i + 1,
      comments: 0,
      kind: 'task' as const,
      in_sprints: false,
      planned_sprints: null,
      sprint_id: null,
      estimate: null,
      backlog_rank: null,
      release_id: null,
    })),
    links: seed.links.map((l) => ({ id: l.id, predecessor_id: l.predecessorId, successor_id: l.successorId, type: l.type, lag: l.lag, lag_unit: 'd', version: 1 })),
    assignments: [],
    people: [],
    parties: [],
    baseline: null,
    managerPersonId: null,
    myUserId: 'user-layla',
    doneDays: new Map(),
    delivered: new Map(),
    off: new Map(),
    agile: null,
  };
}

describe('the preview of "Move unfinished work to after today" (UX-40)', () => {
  it('gives the dates moveUnfinishedWork gives, on the seeded patient portal', async () => {
    const seed = await seedPlanData();
    const preview = planMoveUnfinished(planData(seed), seed.today);
    const move = moveUnfinishedWork(seedMoveInput(seed));
    expect(preview.moved.map(({ name: _name, ...m }) => m)).toEqual(move.moved);
    expect(preview.kept).toEqual([]);
    expect(preview.updates.map((u) => u.taskId)).toEqual(move.edits.map((e) => e.taskId));
    expect(preview.plannedBeforeToday).toBe(move.plannedBeforeToday);
    expect(preview.keyDate).toEqual({ name: 'Go-live', deadline: '2027-08-31', before: '2027-08-22', after: '2027-09-26' });
    expect(preview.planEnd).toEqual({ before: '2027-09-26', after: '2027-10-31' });
    const missed = new Map(preview.missed.map((m) => [m.taskId, m]));
    expect(missed.get(planId('m3'))).toMatchObject({ finish: '2027-05-30', deadline: '2027-04-30', newly: true });
    expect(missed.get(planId('m2'))).toMatchObject({ finish: '2027-04-04', newly: false });
  });

  it('writes each edit back in the stored fields', async () => {
    const seed = await seedPlanData();
    const preview = planMoveUnfinished(planData(seed), seed.today);
    const sdd = preview.updates.find((u) => u.taskId === planId('sdd'))!;
    // Written to the design document: 32 working days gone since it started on 25 January, and 6 of its 15 days left at 60% done.
    expect(sdd.before).toEqual({ constraintType: 'ASAP', constraintDate: null, manualStart: null, duration: 15 });
    expect(sdd.after).toEqual({ constraintType: 'ASAP', constraintDate: null, manualStart: null, duration: 38 });
    // Only the two documents under way are edited; everything else follows them through its links.
    expect(preview.updates.map((u) => u.taskId)).toEqual([planId('sdd'), planId('ux')]);
    expect(preview.moved.filter((m) => m.how !== 'follows').map((m) => m.name)).toEqual(['Write the solution design document', 'UX design and clickable prototype']);
  });
});

describe('what the managers are asked to move', () => {
  const TODAY = '2027-03-10';
  /** The design, its acceptance, done on a day of its own, and the build that waits for it, all from the plan's first day. */
  async function plan({ build = {}, acceptedOn, starts, design: length = 3 }: { build?: Partial<PlanData['tasks'][number]>; acceptedOn: string; starts: string; design?: number }): Promise<PlanData> {
    const data = planData(await seedPlanData());
    const [design, accepted, next] = data.tasks.slice(0, 3).map((t, i) => ({ ...t, parent_id: null, position: i, constraint_type: 'ASAP' as const, constraint_date: null, deadline: null, deadline_source: null, alt_deadline: null, alt_deadline_source: null }));
    const done = { percent_complete: 100, status: 'done' as const };
    const link = (predecessor: string, successor: string) => ({ ...data.links[0]!, id: `${predecessor}>${successor}`, predecessor_id: predecessor, successor_id: successor, type: 'FS' as const, lag: 0, lag_unit: 'd' as const });
    return {
      ...data,
      project: { ...data.project, starts_on: starts },
      tasks: [{ ...design!, duration: length, ...done }, { ...accepted!, duration: 0, ...done }, { ...next!, duration: 4, percent_complete: 0, status: 'not_started', ...build }],
      links: [link(design!.id, accepted!.id), link(accepted!.id, next!.id)],
      doneDays: new Map([[accepted!.id, acceptedOn]]),
    };
  }

  it('is nothing once all the work is done, whatever day a milestone was done on', async () => {
    const preview = planMoveUnfinished(await plan({ starts: '2027-02-07', acceptedOn: '2027-02-15', build: { percent_complete: 100, status: 'done' } }), TODAY);
    // The plan had the acceptance on 9 February, so it and the build would be held on their days; that is no work of anybody's to move.
    expect([preview.updates.map((u) => u.after.constraintType), preview.moved, preview.plannedBeforeToday]).toEqual([['MSO', 'MSO'], [], 0]);
    expect([preview.offered, offerOf(preview)]).toEqual([false, null]);
  });

  it('is nothing while no work is planned before today, where a milestone done early or late changes only what follows it', async () => {
    for (const { design, planned, goesOn } of [{ design: 3, planned: '2027-03-10', goesOn: '2027-03-11' }, { design: 10, planned: '2027-03-21', goesOn: TODAY }]) {
      const data = await plan({ starts: '2027-03-07', design, acceptedOn: design === 3 ? '2027-03-10' : '2027-03-08' });
      const preview = planMoveUnfinished(data, TODAY);
      expect(preview.moved).toMatchObject([{ startBefore: planned, startAfter: goesOn }]);
      expect([preview.plannedBeforeToday, offerOf(preview)]).toEqual([0, null]);
      // So whoever does that work is busy on the days it is planned for.
      const build = computePlan(data, TODAY).snapshot.tasks[2]!;
      expect(build.left).toEqual({ start: planned, finish: build.finish });
    }
  });

  it('is the work planned before today, as soon as any of it would move', async () => {
    const preview = planMoveUnfinished(await plan({ starts: '2027-02-07', acceptedOn: '2027-02-15' }), TODAY);
    expect(preview.moved).toMatchObject([{ startBefore: '2027-02-10', startAfter: TODAY, how: 'starts' }]);
    expect(offerOf(preview)).toMatchObject({ plannedBeforeToday: 1 });
  });
});
