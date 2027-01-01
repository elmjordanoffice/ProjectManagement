import { describe, expect, it } from 'vitest';
import { checkPlan, composePlan, contractDays, planDateMarks, planGaps, scheduleMatchesPlan, summarisePlan, type BriefFact, type BriefMilestone, type ComposeWords, type PlanningBrief, type TableSection } from './index';
import { saudiCalendar } from './test/saudiCalendar';

const words: ComposeWords = {
  percent: (v) => `${v}%`,
  amount: (v, c) => `${c ?? ''} ${v}`.trim(),
  daysToPay: (d) => `within ${d} days`,
  role: (r) => r,
};

const uuid = (n: number) => `00000000-0000-7000-8000-${String(n).padStart(12, '0')}`;
const fact = (n: number, f: Omit<BriefFact, 'id' | 'label'>): BriefFact => ({ id: uuid(n), label: `Clause ${n}`, ...f }) as BriefFact;
const deliverable = (n: number, title: string, dueDate: string | null = null) => fact(n, { kind: 'deliverable', fields: { title, description: null, dueDate, dueRule: null } });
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
    // The section has rows, so it is written; with a gap in it, it is not complete.
    const gaps = planGaps('scope', scope);
    expect(gaps).toEqual([{ code: 'deliverable_without_acceptance', section: 'deliverables', count: 1 }]);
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

const cal = saudiCalendar();

describe('the day the contract gives for a milestone (contractDays)', () => {
  const confirmed = [
    { title: 'M1 Project kick-off', date: '2027-01-17' },
    { title: 'Release for user acceptance testing', date: '2027-06-15' },
    { title: 'M4 Release for user acceptance testing', date: '2027-06-22' },
    { title: 'Go-live', date: null },
  ];
  it('is the one its task has from the contract, or the confirmed milestone’s of its name, and none where the contract gives none, or two', () => {
    const days = (...milestones: [string, string | null][]) => contractDays(milestones.map(([name, given]) => ({ name, given })), confirmed);
    expect(days(['Project kick-off', null], ['Release for user acceptance testing', '2027-06-15'], ['Go-live', null], ['Design workshop held', null])).toEqual(['2027-01-17', '2027-06-15', null, null]);
    expect(days(['Release for user acceptance testing', null])).toEqual([null]);
  });
});

describe('what the Project plan says of a drafted date (planDateMarks)', () => {
  const at = '2027-03-10';
  const design = { name: 'Solution design accepted', deadline: '2027-03-07', contract: '2027-03-07', source: 'Annex B, M2', other: null, planned: '2027-02-28', done: false };
  const testing = { name: 'Release for user acceptance testing', deadline: '2027-06-15', contract: '2027-06-15', source: 'Clause 4.3', other: { date: '2027-06-22', source: 'Annex B, M4' }, planned: '2027-06-09', done: false };
  const settled = { ...testing, deadline: '2027-06-22', contract: '2027-06-22', source: 'Annex B, M4', other: null };
  const marksOn = (kind: 'charter' | 'scope' | 'schedule', milestones: BriefMilestone[], facts: BriefFact[] = []) => {
    const content = composePlan(kind, { ...brief('en', facts), milestones }, words, newId);
    return planDateMarks(kind, content, milestones, at, cal).map(({ entryId: _entry, ...m }) => m);
  };

  it('gives the testing release both of the contract’s dates while they are open, and one once they are settled', () => {
    expect(marksOn('schedule', [testing])).toEqual([
      { kind: 'two_dates', section: 'milestones', column: 'contract', name: testing.name, due: '2027-06-15', source: 'Clause 4.3', other: { date: '2027-06-22', source: 'Annex B, M4' } },
    ]);
    expect(marksOn('schedule', [settled])).toEqual([]);
  });

  it('marks the charter’s and the scope’s rows by the milestone their name holds, whichever of the two dates each was read with', () => {
    const facts = [
      fact(1, { kind: 'milestone', fields: { title: 'M4 Release for user acceptance testing', date: '2027-06-22', dateRule: null } }),
      deliverable(2, 'Release for user acceptance testing', '2027-06-15'),
      fact(3, { kind: 'milestone', fields: { title: 'M5 User acceptance testing complete', date: '2027-08-03', dateRule: null } }),
    ];
    expect(marksOn('charter', [testing], facts).map((m) => [m.section, m.column, m.due, m.kind === 'two_dates' && m.other.date])).toEqual([
      ['deliverables', 'due', '2027-06-15', '2027-06-22'],
      ['milestones', 'date', '2027-06-15', '2027-06-22'],
    ]);
    expect(marksOn('scope', [testing], facts).map((m) => [m.section, m.column])).toEqual([['deliverables', 'due']]);
    // Settled, every paper written from then on gives the day that holds, and nothing of it is open.
    const days = (kind: 'charter' | 'scope', milestones: BriefMilestone[]) =>
      Object.values(composePlan(kind, { ...brief('en', facts), milestones }, words, newId).sections).flatMap((s) => (s.block === 'table' ? s.rows.map((r) => [r.cells.deliverable ?? r.cells.milestone, r.cells.due ?? r.cells.date]) : []));
    expect(days('charter', [settled])).toEqual([
      ['Release for user acceptance testing', '2027-06-22'],
      ['M4 Release for user acceptance testing', '2027-06-22'],
      ['M5 User acceptance testing complete', '2027-08-03'],
    ]);
    expect(days('scope', [settled])).toEqual([['Release for user acceptance testing', '2027-06-22']]);
    expect(marksOn('charter', [settled], facts)).toEqual([]);
    // Open, each keeps the day its own clause gives; and a name that only begins alike is another thing.
    expect(days('scope', [testing])).toEqual([['Release for user acceptance testing', '2027-06-15']]);
    expect(days('scope', [{ ...settled, name: 'Release for user acceptance testing, second round' }])).toEqual([['Release for user acceptance testing', '2027-06-15']]);
    // A row whose date the manager wrote as neither of the two is theirs, and is left as it is.
    expect(marksOn('charter', [testing], [fact(1, { kind: 'milestone', fields: { title: 'M4 Release for user acceptance testing', date: '2027-07-01', dateRule: null } })])).toEqual([]);
  });

  it('marks a milestone whose contract date has passed and which is not done, by the one test of late', () => {
    expect(marksOn('schedule', [design])).toEqual([{ kind: 'late', section: 'milestones', column: 'contract', name: design.name, due: '2027-03-07', days: 3 }]);
    expect(marksOn('schedule', [{ ...design, done: true }])).toEqual([]);
    expect(marksOn('schedule', [{ ...design, deadline: '2027-03-10', contract: '2027-03-10' }])).toEqual([]);
    // Delivered and waiting for its party, it is not late (E168).
    expect(marksOn('schedule', [{ ...design, deliveredOn: '2027-03-09' }])).toEqual([]);
  });

  it('gives the contract’s own day where it is a day off, with the working day the Project plan is due by, and says it of a version that holds that one', () => {
    // "Ready by 15 May 2027", a Saturday: the task is due on Thursday 13 May.
    const ready = { ...design, name: 'Production environment ready', deadline: '2027-05-13', contract: '2027-05-15', source: 'Annex B, B.5', planned: '2027-05-01' };
    const off = { on: '2027-05-15', by: '2027-05-13', holiday: false };
    const drafted = composePlan('schedule', { ...brief('en', []), milestones: [ready] }, words, newId);
    const rows = (drafted.sections.milestones as TableSection).rows;
    expect(rows[0]!.cells).toEqual({ milestone: ready.name, contract: '2027-05-15', planned: '2027-05-01' });
    const mark = { kind: 'day_off', section: 'milestones', column: 'contract', name: ready.name, due: '2027-05-15', off };
    expect(marksOn('schedule', [ready])).toEqual([mark]);
    expect(scheduleMatchesPlan(drafted, [ready])).toBe(true);
    const older = { ...drafted, sections: { ...drafted.sections, milestones: { block: 'table' as const, rows: rows.map((r) => ({ ...r, cells: { ...r.cells, contract: '2027-05-13' } })) } } };
    expect(planDateMarks('schedule', older, [ready], at, cal).map(({ entryId: _entry, ...m }) => m)).toEqual([mark]);
    expect(scheduleMatchesPlan(older, [ready])).toBe(false);
    // The charter's rows are the contract's facts: the day off is told with no milestone of the Project plan behind it.
    expect(marksOn('charter', [], [fact(1, { kind: 'milestone', fields: { title: 'M3 Integration complete', date: '2027-04-30', dateRule: null } })])).toEqual([
      { kind: 'day_off', section: 'milestones', column: 'date', name: 'M3 Integration complete', due: '2027-04-30', off: { on: '2027-04-30', by: '2027-04-29', holiday: false } },
    ]);
  });

  it('holds in the contract’s column nothing that the contract doesn’t say', () => {
    const typed = { ...design, name: 'Design workshop held', deadline: '2027-04-01', contract: null, source: null };
    const drafted = composePlan('schedule', { ...brief('en', []), milestones: [typed] }, words, newId);
    expect((drafted.sections.milestones as TableSection).rows[0]!.cells).toEqual({ milestone: typed.name, contract: '', planned: typed.planned });
    expect(marksOn('schedule', [typed])).toEqual([]);
  });

  it('tells two milestones of one name apart by their dates', () => {
    expect(marksOn('schedule', [{ ...design, deadline: '2027-04-01', contract: '2027-04-01' }, design]).map((m) => [m.kind, m.due])).toEqual([['late', '2027-03-07']]);
  });
});

describe('a schedule against the Project plan', () => {
  const plan = [
    { name: 'Go-live', deadline: '2027-08-31', contract: '2027-08-31', source: 'Clause 4.4', other: null, planned: '2027-08-20', done: false },
    { name: 'Acceptance', deadline: '2027-09-30', contract: '2027-09-30', source: 'Clause 7.2', other: null, planned: '2027-09-15', done: false },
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
    expect(scheduleMatchesPlan(drafted, [...plan, { name: 'Handover', deadline: null, contract: null, source: null, other: null, planned: '2027-10-01', done: false }])).toBe(false);
  });

  it('with no milestones in the plan, agrees only while the schedule gives no planned dates', () => {
    const fromContract = composePlan('schedule', brief('en', [fact(1, { kind: 'milestone', fields: { title: 'Go-live', date: '2027-08-31', dateRule: null } })]), words, newId);
    expect(scheduleMatchesPlan(fromContract, [])).toBe(true);
    expect(scheduleMatchesPlan(drafted, [])).toBe(false);
  });
});
