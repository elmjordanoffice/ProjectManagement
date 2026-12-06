import { describe, expect, it } from 'vitest';
import { checkPlan, composePlan, scheduleMatchesPlan, summarisePlan, type BriefFact, type ComposeWords, type PlanningBrief, type TableSection } from './index';

const words: ComposeWords = {
  percent: (v) => `${v}%`,
  amount: (v, c) => `${c ?? ''} ${v}`.trim(),
  daysToPay: (d) => `within ${d} days`,
  role: (r) => r,
};

const uuid = (n: number) => `00000000-0000-7000-8000-${String(n).padStart(12, '0')}`;
const fact = (n: number, f: Omit<BriefFact, 'id' | 'label'>): BriefFact => ({ id: uuid(n), label: `Clause ${n}`, ...f }) as BriefFact;
const deliverable = (n: number, title: string) => fact(n, { kind: 'deliverable', fields: { title, description: null, dueDate: null, dueRule: null } });
const criterion = (n: number, forDeliverable: string, text: string) => fact(n, { kind: 'acceptance_criterion', fields: { deliverable: forDeliverable, criterion: text, measurable: true } });
const brief = (language: 'en' | 'ar', facts: BriefFact[]): PlanningBrief => ({ language, facts, people: [], milestones: [] });

let next = 0;
const newId = () => `e${++next}`;
const acceptance = (b: PlanningBrief) => {
  const scope = composePlan('scope', b, words, newId);
  const rows = (scope.sections.deliverables as TableSection).rows;
  return { scope, rows: rows.map((r) => [r.cells.deliverable, r.cells.acceptance, r.refs.map((ref) => ref.label)]) };
};

describe('tying acceptance criteria to deliverables', () => {
  it('gives a criterion to the deliverable it names exactly, not to one whose name is part of it', () => {
    const b = brief('en', [deliverable(1, 'Mobile app'), deliverable(2, 'Mobile app user guide'), criterion(3, 'Mobile app user guide', 'Reviewed by the client training lead')]);
    const { scope, rows } = acceptance(b);
    expect(rows).toEqual([
      ['Mobile app', '', ['Clause 1']],
      ['Mobile app user guide', 'Reviewed by the client training lead', ['Clause 2', 'Clause 3']],
    ]);
    // The app has no acceptance terms of its own, so the plan says so instead of borrowing the guide's.
    expect(summarisePlan('scope', scope).deliverablesWithoutAcceptance).toBe(1);
    expect(checkPlan('scope', scope).filter((c) => c.code === 'deliverable_without_acceptance').map((c) => c.subject)).toEqual(['Mobile app']);
  });

  it('does the same with Arabic names', () => {
    const b = brief('ar', [deliverable(1, 'تطبيق الجوال'), deliverable(2, 'دليل مستخدم تطبيق الجوال'), criterion(3, 'دليل مستخدم تطبيق الجوال', 'يراجعه مسؤول التدريب لدى العميل')]);
    expect(acceptance(b).rows).toEqual([
      ['تطبيق الجوال', '', ['Clause 1']],
      ['دليل مستخدم تطبيق الجوال', 'يراجعه مسؤول التدريب لدى العميل', ['Clause 2', 'Clause 3']],
    ]);
  });

  it('without an exact name, takes the closest name and leaves out a criterion that could belong to two', () => {
    const b = brief('en', [
      deliverable(1, 'Mobile app'),
      deliverable(2, 'Mobile app user guide'),
      deliverable(3, 'Training plan'),
      deliverable(4, 'Training plan (Arabic)'),
      criterion(5, 'the Mobile app user guide, second edition', 'Approved by the client'),
      criterion(6, 'app', 'Passes the test scripts'),
      criterion(7, 'Training plan for clinic staff', 'Signed by the training lead'),
    ]);
    expect(acceptance(b).rows.map(([name, accepted]) => [name, accepted])).toEqual([
      ['Mobile app', 'Passes the test scripts'],
      ['Mobile app user guide', 'Approved by the client'],
      ['Training plan', 'Signed by the training lead'],
      ['Training plan (Arabic)', ''],
    ]);
    // One name lies inside the criterion's and the other contains it: neither is closer, so neither gets it.
    const unclear = brief('en', [deliverable(1, 'Mobile app'), deliverable(2, 'Mobile app user guide (Arabic)'), criterion(3, 'Mobile app user guide', 'Approved by the client')]);
    expect(acceptance(unclear).rows.map(([, accepted]) => accepted)).toEqual(['', '']);
    const two = brief('en', [deliverable(1, 'Web portal'), deliverable(2, 'Mobile portal'), criterion(3, 'portal', 'Passes the test scripts')]);
    expect(acceptance(two).rows.map(([, accepted]) => accepted)).toEqual(['', '']);
  });

  it('reads a shortened name as part of the longer one, so it is not handed to the shorter name inside it', () => {
    // "Mobile app guide" holds "Mobile app", but it is also "Mobile app user guide" with a word left out.
    const shortened = brief('en', [deliverable(1, 'Mobile app'), deliverable(2, 'Mobile app user guide'), criterion(3, 'Mobile app guide', 'Reviewed by the client training lead')]);
    expect(acceptance(shortened).rows.map(([name, accepted]) => [name, accepted])).toEqual([
      ['Mobile app', ''],
      ['Mobile app user guide', ''],
    ]);
    // With only the guide to choose, the shortened name finds it.
    const guideOnly = brief('en', [deliverable(1, 'Mobile app user guide'), deliverable(2, 'Training plan'), criterion(3, 'Mobile app guide', 'Reviewed by the client training lead')]);
    expect(acceptance(guideOnly).rows.map(([name, accepted]) => [name, accepted])).toEqual([
      ['Mobile app user guide', 'Reviewed by the client training lead'],
      ['Training plan', ''],
    ]);
  });
});

describe('a schedule against the Project plan', () => {
  const plan = [
    { name: 'Go-live', deadline: '2027-08-31', planned: '2027-08-20' },
    { name: 'Acceptance', deadline: '2027-09-30', planned: '2027-09-15' },
  ];
  const drafted = composePlan('schedule', { ...brief('en', []), milestones: plan }, words, newId);

  it('agrees while the plan’s milestones keep the dates the schedule shows, whatever the schedule calls them', () => {
    expect(scheduleMatchesPlan(drafted, plan)).toBe(true);
    const rows = (drafted.sections.milestones as TableSection).rows;
    const renamedRows = rows.map((r, i) => (i === 0 ? { ...r, cells: { ...r.cells, milestone: 'Portal live in every clinic' } } : r));
    const renamed = { ...drafted, sections: { ...drafted.sections, milestones: { block: 'table' as const, rows: renamedRows } } };
    expect(scheduleMatchesPlan(renamed, [...plan].reverse())).toBe(true);
  });

  it('disagrees once a milestone moves, is added or is taken out of the plan', () => {
    expect(scheduleMatchesPlan(drafted, [{ ...plan[0]!, planned: '2027-09-10' }, plan[1]!])).toBe(false);
    expect(scheduleMatchesPlan(drafted, [plan[0]!])).toBe(false);
    expect(scheduleMatchesPlan(drafted, [...plan, { name: 'Handover', deadline: null, planned: '2027-10-01' }])).toBe(false);
  });

  it('with no milestones in the plan, agrees only while the schedule gives no planned dates', () => {
    const fromContract = composePlan('schedule', brief('en', [fact(1, { kind: 'milestone', fields: { title: 'Go-live', date: '2027-08-31', dateRule: null } })]), words, newId);
    expect(scheduleMatchesPlan(fromContract, [])).toBe(true);
    expect(scheduleMatchesPlan(drafted, [])).toBe(false);
  });
});
