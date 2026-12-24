import { describe, expect, it } from 'vitest';
import { projectStatus, type StatusEvidence } from '../status';
import { wadiGhaim, WG_FINISH, WG_TODAY } from '../test/wadiGhaim';
import { likelySchedule, type AgileEvidence } from './likelySchedule';

const demo = wadiGhaim('demo');

describe('the likely Schedule with too little data', () => {
  it('stands in the earliest finish, with both reasons, before three sprints have closed and before the pace can be measured', () => {
    const e = demo.evidenceOn('2027-01-17');
    const l = likelySchedule(e.schedule, e.agile!, '2027-01-17');
    expect(l.forecast).toMatchObject({ case: 'too_early', likely: null, finish: '2027-07-15', earliest: '2027-07-15', agile: { tooEarly: ['releases', 'pace'], stepPace: null } });
    expect(l.forecast.agile.releases.map((r) => r.case)).toEqual(['too_early', 'too_early']);
  });

  it('gives a likely date from the pace alone, releases at their planned dates, before three sprints have closed', () => {
    const e = demo.evidenceOn('2027-02-15');
    const l = likelySchedule(e.schedule, e.agile!, '2027-02-15');
    expect(l.forecast).toMatchObject({ case: 'range', likely: '2027-07-15', agile: { tooEarly: ['releases'], stepPace: { value: 1 } } });
  });
});

describe('a release whose last three sprints finished nothing', () => {
  it('gives no likely finish, which counts as after the contract date', () => {
    const e = demo.evidenceOn(WG_TODAY);
    const agile: AgileEvidence = { ...e.agile!, sprints: e.agile!.sprints.map((s) => (s.done ? { ...s, done: { pointsTenths: 0, items: 0 } } : s)) };
    const l = likelySchedule(e.schedule, agile, WG_TODAY);
    expect(l.forecast).toMatchObject({ case: 'too_slow', likely: null, finish: null, against: { side: 'after', days: null, workingDays: null } });
    expect(projectStatus({ day: WG_TODAY, evidence: { ...e, agile }, previous: null }).building).toEqual([expect.objectContaining({ key: 'likely_after_contract', likely: null })]);
  });
});

describe('a project in Sprints, with no phase', () => {
  it('finds the key date where the release that delivers it is likely done', () => {
    const e = demo.evidenceOn(WG_TODAY);
    // The same backlog run in Sprints: no outline, Release 2 delivering the contract's finish.
    const keep = new Set(['m1', 'm2']);
    const schedule = {
      ...e.schedule,
      tasks: e.schedule.tasks.filter((t) => keep.has(t.id) || e.agile!.items.some((i) => i.id === t.id)).map((t) => (t.id === 'm2' ? { ...t, deadline: WG_FINISH, deadlineSource: 'Clause 3.4' } : t.parentId === 'build' ? { ...t, parentId: null } : t)),
      links: [],
      baseline: null,
    };
    const agile: AgileEvidence = { ...e.agile!, approach: 'agile', phases: [], sprints: e.agile!.sprints.map((s) => ({ ...s, phaseId: null })) };
    const l = likelySchedule(schedule, agile, WG_TODAY);
    expect(l.forecast).toMatchObject({ case: 'range', key: { taskId: 'm2' }, likely: '2027-06-03', earliest: '2027-06-03', pace: null, agile: { method: 'sprints', tooEarly: [] } });
    expect(l.forecast.against).toEqual({ side: 'before', days: 56, workingDays: 40 });
  });
});

describe('delivering a release', () => {
  const slow = wadiGhaim('slow');
  const ways = [[], ['r1'], ['r2'], ['r1', 'r2']];
  /** The likely Schedule with those releases marked delivered today, and every item as it stands. */
  const delivering = (e: StatusEvidence, agile: AgileEvidence, day: string) => ways.map((ids) => likelySchedule(e.schedule, { ...agile, releases: agile.releases.map((r) => (ids.includes(r.id) ? { ...r, deliveredOn: day } : r)) }, day));
  /** The same work in continuous flow: each item done, on the day it was finished. */
  const inFlow = (played: typeof slow, agile: AgileEvidence, day: string): AgileEvidence => ({ ...agile, cadence: 'flow', finished: played.rows.filter((r) => r.category === 'done' && r.on <= day).map((r) => ({ id: r.itemId, on: r.on })) });

  it('never moves the finish earlier while the same items are open: none, the first, the last or both delivered', () => {
    const e = slow.evidenceOn(WG_TODAY);
    const inSprints = delivering(e, e.agile!, WG_TODAY);
    expect(inSprints.map((l) => [l.forecast.case, l.forecast.likely, l.forecast.agile.phases[0]!.finish])).toEqual(ways.map(() => ['range', '2027-12-02', '2027-10-21']));
    const flowing = delivering(e, inFlow(slow, e.agile!, WG_TODAY), WG_TODAY);
    expect(flowing[0]!.forecast).toMatchObject({ case: 'range', agile: { method: 'mixed', tooEarly: [] } });
    expect(flowing[0]!.forecast.likely! > flowing[0]!.forecast.earliest!).toBe(true);
    for (const list of [inSprints, flowing]) for (const l of list) expect([l.forecast.likely, l.forecast.earliest, l.forecast.against]).toEqual([list[0]!.forecast.likely, list[0]!.forecast.earliest, list[0]!.forecast.against]);
  });

  it('gives no likely finish still, while its last three sprints finished nothing and its work is open', () => {
    const e = slow.evidenceOn(WG_TODAY);
    const agile: AgileEvidence = { ...e.agile!, sprints: e.agile!.sprints.map((s) => (s.done ? { ...s, done: { pointsTenths: 0, items: 0 } } : s)) };
    expect(delivering(e, agile, WG_TODAY).map((l) => [l.forecast.case, l.forecast.likely])).toEqual(ways.map(() => ['too_slow', null]));
  });

  it('keeps the phase until its planned date before there is a pace, with the same reasons for too little data', () => {
    // Two sprints have closed on 15 February; in continuous flow two weeks hold a finished item on 1 February.
    for (const [day, cadence] of [['2027-02-15', 'sprints'], ['2027-02-01', 'flow']] as const) {
      const e = demo.evidenceOn(day);
      // Release 2 is planned after the last of the phase's own sprints.
      const agile: AgileEvidence = { ...e.agile!, releases: e.agile!.releases.map((r) => (r.id === 'r2' ? { ...r, plannedOn: '2027-08-05' } : r)) };
      const all = delivering(e, cadence === 'flow' ? inFlow(demo, agile, day) : agile, day);
      expect(all[0]!.forecast.agile.tooEarly).toContain('releases');
      for (const l of all) {
        expect(l.forecast.agile.phases[0]!.finish).toBe('2027-08-05');
        expect([l.forecast.case, l.forecast.finish, l.forecast.earliest, l.forecast.agile.tooEarly]).toEqual([all[0]!.forecast.case, all[0]!.forecast.finish, all[0]!.forecast.earliest, all[0]!.forecast.agile.tooEarly]);
      }
    }
  });

  it('holds no milestone, and no phase once its work is done', () => {
    const e = demo.evidenceOn(WG_TODAY);
    const milestone = (l: ReturnType<typeof likelySchedule>) => l.expected.after.tasks.find((t) => t.id === 'm1')!.finish;
    const [none, first] = delivering(e, e.agile!, WG_TODAY);
    expect(milestone(none!)).toBe('2027-04-22');
    expect(milestone(first!) < '2027-04-22').toBe(true);
    const finished: AgileEvidence = { ...e.agile!, items: e.agile!.items.map((i) => ({ ...i, done: i.kind !== 'epic' })) };
    const both = delivering(e, finished, WG_TODAY)[3]!;
    expect(both.forecast.agile.tooEarly).toEqual([]);
    expect(both.forecast.agile.releases.map((r) => r.case)).toEqual(['delivered', 'delivered']);
  });
});
