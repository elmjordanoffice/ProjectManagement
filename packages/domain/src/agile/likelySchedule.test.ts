import { describe, expect, it } from 'vitest';
import { projectStatus } from '../status';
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
