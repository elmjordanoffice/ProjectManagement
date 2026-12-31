import { moveUnfinishedWork } from '@almodeer/schedule';
import { describe, expect, it } from 'vitest';
import { DESIGN_REVIEW } from '../../db/seed/registers';
import { budgetForecast } from './budgetForecast';
import { buildCommitments } from './commitments';
import { waitingOnOf } from './trouble';
import { calendarFor, finishForecast, moveInputOf } from './forecast';
import { healthRings, RING_CHECKS, RING_DOMAINS, type Ring, type RingRecords } from './rings';
import { contractDates } from './status';
import { planId, SEED_IDS, seedEvidence, seedProject, type SeedProject } from './test/seedProject';

/** Records with nothing in them: what an empty project gives. */
function empty(today = '2027-03-10'): RingRecords {
  return {
    today,
    decisions: [],
    requests: [],
    deliverables: null,
    qualityChecks: [],
    contractDates: [],
    criticalPath: [],
    commitments: [],
    forecast: { case: 'no_schedule', today, key: null, contract: null, earliest: null, likely: null, latest: null, pace: null, remaining: null, needed: null, baselineSavedOn: null, finish: null, against: null, oneDate: false, done: null },
    dependencies: null,
    duties: null,
    lines: [],
    budget: null,
    acceptances: [],
    payments: [],
    reports: { rules: 0, late: [] },
    owedToClient: [],
    communication: { items: 0, unreached: [] },
    engagement: { set: 0, gaps: 0 },
    overCapacity: null,
    tasks: { count: 0, unassigned: [] },
    accountability: { rows: 0, gaps: [] },
    risks: null,
    assumptions: null,
    issues: null,
  };
}

const ring = (rings: Ring[], domain: Ring['domain']) => rings.find((r) => r.domain === domain)!;
const states = (r: Ring) => Object.fromEntries(r.checks.map((c) => [c.key, c.state]));

describe('the health rings', () => {
  it('are seven, in the fixed order, one segment per check, with no score', () => {
    const rings = healthRings(empty());
    expect(rings.map((r) => r.domain)).toEqual(['governance', 'scope', 'schedule', 'finance', 'stakeholders', 'resources', 'risk']);
    expect(rings.map((r) => r.checks.length)).toEqual(RING_DOMAINS.map((d) => RING_CHECKS[d].length));
    expect(JSON.stringify(rings)).not.toMatch(/score/i);
  });

  it('draw a ring whose checks all have no data as an outline, with what would feed it', () => {
    const rings = healthRings(empty());
    // Nothing recorded is nowhere in order: it isn't known yet, in any of the seven.
    expect(rings.filter((r) => r.tooLittleData).map((r) => [r.domain, r.feed])).toEqual([
      ['governance', 'decision_log'],
      ['scope', 'quality_checklist'],
      ['schedule', 'contract_dates'],
      ['finance', 'budget'],
      ['stakeholders', 'communication'],
      ['resources', 'responsibilities'],
      ['risk', 'risk_register'],
    ]);
    // One thing recorded is enough to judge its own check by, and says nothing of the others.
    const asked = healthRings({ ...empty(), requests: [{ id: 'q1', title: 'Add a pharmacy page', status: 'assessing', assessBy: '2027-03-10' }] });
    expect(states(ring(asked, 'governance'))).toEqual({ decisions_late: 'no_data', changes_unsent: 'fine' });
    expect(states(ring(asked, 'scope'))).toEqual({ no_criteria: 'no_data', checks_not_passed: 'no_data', requests_late: 'fine' });
    const billed = healthRings({
      ...empty(),
      acceptances: [{ id: 'a1', name: 'Solution design accepted', acceptedOn: '2027-03-08', paymentRequestSent: true }],
      payments: [{ id: 'p1', label: 'Payment request 1', amountMinor: 96_000_000n, dueOn: '2027-04-09', paid: false }],
    });
    expect(states(ring(billed, 'finance'))).toEqual({ lines_over: 'no_data', forecast_over: 'no_data', acceptances_unbilled: 'fine', payments_overdue: 'fine' });
  });

  it('governance: decisions past their date are late, one addressed to the sponsor says who it waits for', () => {
    const r = healthRings({
      ...empty(),
      decisions: [
        { id: 'd1', question: 'Add a second developer?', status: 'open', decideBy: '2027-03-09', raisedOn: '2027-03-02', addressedTo: 'Omar Saleh' },
        { id: 'd2', question: 'Which review format?', status: 'open', decideBy: '2027-03-10', raisedOn: '2027-03-01', addressedTo: null },
      ],
      requests: [{ id: 'q1', title: 'Add a pharmacy page', status: 'drafted', assessBy: null }],
    });
    const g = ring(r, 'governance');
    expect(states(g)).toEqual({ decisions_late: 'late', changes_unsent: 'attention' });
    expect(g.checks[0]!.items).toEqual([{ kind: 'decision', id: 'd1', name: 'Add a second developer?', date: '2027-03-09', waitingFor: { name: 'Omar Saleh', since: '2027-03-02' } }]);
  });

  it('scope: deliverables without criteria, checks not passed, and client requests past their assessment date', () => {
    const r = healthRings({
      ...empty(),
      deliverables: [{ id: 'f1', name: 'Solution design document', criteria: 0 }, { id: 'f2', name: 'Training', criteria: 2 }],
      qualityChecks: [{ id: 'c1', name: 'Accessibility', status: 'passed' }, { id: 'c2', name: 'Load test', status: 'not_checked' }, { id: 'c3', name: 'N/A', status: 'not_applicable' }],
      requests: [{ id: 'q1', title: 'Add a pharmacy page', status: 'assessing', assessBy: '2027-03-09' }, { id: 'q2', title: 'Export to PDF', status: 'assessing', assessBy: '2027-03-10' }],
    });
    const s = ring(r, 'scope');
    expect(states(s)).toEqual({ no_criteria: 'attention', checks_not_passed: 'attention', requests_late: 'late' });
    expect(s.checks.map((c) => c.items.map((i) => i.id))).toEqual([['f1'], ['c2'], ['q1']]);
  });

  it('finance: lines over their budget, the forecast above it, unbilled acceptances and overdue payments', () => {
    const budget = budgetForecast({ lines: 1, plannedMinor: 10_000_000n, spentMinor: 3_000_000n, earnedMinor: 2_000_000n, costs: 1, costsTo: '2027-02-28', digits: 2 });
    const r = healthRings({
      ...empty(),
      lines: [{ id: 'l1', name: 'Hosting', plannedMinor: 100n, spentMinor: 150n }],
      budget,
      acceptances: [{ id: 'a1', name: 'Solution design accepted', acceptedOn: '2027-03-08', paymentRequestSent: false }],
      payments: [{ id: 'p1', label: 'Payment request 1', amountMinor: 96_000_000n, dueOn: '2027-03-09', paid: false }],
    });
    const f = ring(r, 'finance');
    expect(states(f)).toEqual({ lines_over: 'attention', forecast_over: 'late', acceptances_unbilled: 'attention', payments_overdue: 'late' });
    expect(f.checks[0]!.items[0]!.amountMinor).toBe(50n);
    expect(f.checks[1]!.items[0]!.amountMinor).toBe(5_000_000n);
    // With too little to forecast, the forecast check has no data.
    expect(states(ring(healthRings({ ...empty(), budget: budgetForecast({ lines: 1, plannedMinor: 100n, spentMinor: 0n, earnedMinor: 0n, costs: 0, costsTo: null, digits: 2 }) }), 'finance')).forecast_over).toBe('no_data');
  });

  it('schedule: critical-path work past its date is late, whatever its owner says of it, and only the rest can be at risk', () => {
    const owner = (confidence: 'likely' | 'at_risk' | null) => [{ name: 'Dana Yassin', confidence, on: confidence ? '2027-03-04' : null }];
    const work = (taskId: string, late: boolean, confidence: 'likely' | 'at_risk' | null) => ({ taskId, name: taskId, done: false, late, due: late ? '2027-02-28' : '2027-04-01', otherDue: null, owners: owner(confidence) });
    const of = (commitments: RingRecords['commitments']) => ring(healthRings({ ...empty(), criticalPath: ['a', 'b', 'c', 'd'], commitments }), 'schedule').checks.find((c) => c.key === 'critical_at_risk')!;
    const both = of([work('a', false, 'at_risk'), work('b', true, 'at_risk'), work('c', true, 'likely'), work('d', false, 'likely')]);
    expect([both.state, both.items.map((i) => [i.id, i.late ?? false, i.owners!.length])]).toEqual(['late', [['b', true, 1], ['c', true, 0], ['a', false, 1]]]);
    expect(of([work('a', false, 'at_risk')]).state).toBe('attention');
    // Late is told by its date, so it needs no check-in; with neither, nothing is known.
    expect([of([work('a', true, null)]).state, of([work('a', false, null)]).state]).toEqual(['late', 'no_data']);
  });

  it('schedule: a contract date on a day off keeps the contract’s own day beside the one it counts by', () => {
    const off = { on: '2027-05-15', by: '2027-05-13', holiday: false };
    const day = { taskId: 'env', name: 'Production environment ready', due: '2027-05-13', source: 'Annex B, B.5', off, other: null, owedToParty: false, key: false, done: false, accepted: false, met: false, expected: '2027-05-30' };
    const { off: _, ...plain } = day;
    const [missed, ahead] = ring(healthRings({ ...empty(), contractDates: [day, { ...plain, taskId: 'other' }] }), 'schedule').checks;
    expect(missed!.items).toEqual([]);
    expect(ahead!.items.map((item) => [item.date, item.off])).toEqual([['2027-05-13', off], ['2027-05-13', undefined]]);
  });

  it('keeps that day beside late work, go-live, our duties, our reports and what is owed to the client too, and counts each as it did', () => {
    const off = { on: '2027-05-15', by: '2027-05-13', holiday: false };
    const work = { taskId: 'env', name: 'Production environment ready', late: true, due: '2027-05-13', otherDue: null };
    const records = (more: { off?: typeof off }): RingRecords => ({
      ...empty('2027-05-20'),
      criticalPath: ['env'],
      commitments: [{ ...work, ...more, done: false, owners: [] }],
      owedToClient: [{ ...work, ...more, reasons: ['overdue'] }],
      duties: [{ id: 'd', label: 'Hand over the runbook', on: '2027-05-13', clause: 'Annex B, B.5', ...more }],
      reports: { rules: 1, late: [{ id: 'r', name: 'Monthly report', due: '2027-05-13', ...more }] },
      forecast: { ...empty().forecast, case: 'range', key: { taskId: 'live', name: 'Go-live' }, contract: { date: '2027-05-13', source: 'Annex B, B.5', ...more }, likely: '2027-06-01', against: { side: 'after', days: 19, workingDays: 12 } },
    });
    const of = (r: RingRecords) => healthRings(r).flatMap(({ checks }) => checks.filter(({ items }) => items.length).map(({ key, state, count, items }) => ({ key, state, count, date: items[0]!.date, off: items[0]!.off })));
    expect(of(records({ off })).map(({ key, date, off: day }) => [key, date, day])).toEqual((['critical_at_risk', 'finish_after_contract', 'duties_late', 'reports_late', 'owed_to_client_at_risk'] as const).map((key) => [key, '2027-05-13', off]));
    const bare = (r: RingRecords) => of(r).map(({ off: _, ...rest }) => rest);
    expect(bare(records({ off }))).toEqual(bare(records({})));
    expect(of(records({})).every((one) => one.off === undefined)).toBe(true);
  });

  it('schedule: while no work leads to go-live, nothing is said to be in order for want of a day', () => {
    const base = empty();
    const date = (taskId: string, due: string, expected: string | null, key = false) => ({ taskId, name: taskId, due, source: null, other: null, owedToParty: true, key, done: false, accepted: false, met: false, expected });
    const golive = { taskId: 'golive', name: 'golive', done: false, late: false, due: '2027-08-31', otherDue: null, owners: [{ name: 'Dana Yassin', confidence: 'likely' as const, on: '2027-03-04' }] };
    const of = (design: string) =>
      states(
        ring(
          healthRings({
            ...base,
            forecast: { ...base.forecast, case: 'unlinked', key: { taskId: 'golive', name: 'golive' }, contract: { date: '2027-08-31', source: null } },
            contractDates: [date('design', '2027-04-07', design), date('golive', '2027-08-31', null, true)],
            criticalPath: ['golive'],
            commitments: [golive],
          }),
          'schedule',
        ),
      );
    expect(of('2027-04-01')).toMatchObject({ dates_missed: 'fine', dates_expected_missed: 'no_data', dates_unlinked: 'attention', critical_at_risk: 'no_data', finish_after_contract: 'no_data' });
    // One that is expected late is still said.
    expect(of('2027-04-20')).toMatchObject({ dates_expected_missed: 'attention' });
  });

  it('schedule: names each milestone of the contract ahead that no work leads to, but none that is met, delivered or past its date', () => {
    const date = (taskId: string, due: string, more: object = {}) => ({ taskId, name: taskId, due, source: 'Annex B', other: null, owedToParty: true, key: false, done: false, accepted: false, met: false, expected: null, ...more });
    const of = (...contractDates: ReturnType<typeof date>[]) => ring(healthRings({ ...empty(), contractDates }), 'schedule').checks.find((c) => c.key === 'dates_unlinked')!;
    const some = of(date('later', '2099-05-02'), date('sooner', '2099-04-01'), date('met', '2099-04-02', { met: true }), date('handed', '2099-04-03', { delivered: { on: '2027-03-09', daysAfter: 0 } }), date('past', '2020-01-01'), date('led', '2099-04-04', { expected: '2099-04-01' }));
    expect([some.state, some.items.map((item) => [item.id, item.date, item.expected])]).toEqual(['attention', [['sooner', '2099-04-01', null], ['later', '2099-05-02', null]]]);
    expect([of(date('led', '2099-04-04', { expected: '2099-04-01' })).state, of().state]).toEqual(['fine', 'no_data']);
  });

  it('stakeholders and resources count people only as numbers', () => {
    const r = healthRings({
      ...empty(),
      reports: { rules: 1, late: [{ id: 'r1', name: 'Client progress report', due: '2027-03-11' }] },
      owedToClient: [
        { taskId: 't0', name: 'Go-live', late: false, due: '2027-08-31', otherDue: null, reasons: ['lands_late'] },
        { taskId: 't1', name: 'Solution design accepted', late: true, due: '2027-03-07', otherDue: null, reasons: ['overdue'] },
        { taskId: 't2', name: 'Integration complete', late: false, due: '2027-04-30', otherDue: null, reasons: [] },
      ],
      communication: { items: 2, unreached: [{ id: 'v', name: 'Bayan Hosting' }] },
      engagement: { set: 2, gaps: 1 },
      partiesQuiet: [{ id: 'q', name: 'Qamar Health Cluster', since: '2027-02-17' }],
      overCapacity: 2,
      tasks: { count: 3, unassigned: [{ id: 't3', name: 'Write the handbook' }] },
      accountability: { rows: 4, gaps: [{ id: 'row1', name: 'Training materials', gap: 'two' }] },
    });
    expect(states(ring(r, 'stakeholders'))).toEqual({
      reports_late: 'late',
      owed_to_client_at_risk: 'late',
      parties_unreached: 'attention',
      engagement_gaps: 'attention',
      parties_quiet: 'attention',
    });
    // What is late comes first and is told from what is at risk; late is never at risk (trouble.ts).
    expect(ring(r, 'stakeholders').checks[1]!.items.map((i) => [i.id, i.late ?? false])).toEqual([['t1', true], ['t0', false]]);
    expect(ring(r, 'stakeholders').checks[3]).toEqual({ key: 'engagement_gaps', state: 'attention', count: 1, items: [] });
    // Parties gone quiet names each party and opens its Not heard yet line (docs/foresight.md section 8.5).
    expect(ring(r, 'stakeholders').checks[4]).toEqual({
      key: 'parties_quiet',
      state: 'attention',
      count: 1,
      items: [{ kind: 'party', id: 'q', name: 'Qamar Health Cluster', date: '2027-02-17' }],
    });
    expect(states(ring(r, 'resources'))).toEqual({ over_capacity: 'attention', unassigned: 'attention', accountability: 'attention' });
    expect(ring(r, 'resources').checks[0]).toEqual({ key: 'over_capacity', state: 'attention', count: 2, items: [] });
  });

  it('risk: open risks that lack an owner, a response or a review date, needing attention or not; past review; assumptions; issues', () => {
    const r = healthRings({
      ...empty(),
      risks: [
        { id: 'r1', title: 'Hosting late', open: true, needsAttention: true, ownerOnProject: true, hasResponse: true, reviewOn: null },
        { id: 'r4', title: 'Test data late', open: true, needsAttention: false, ownerOnProject: true, hasResponse: true, reviewOn: null },
        { id: 'r2', title: 'Scope disputes', open: true, needsAttention: true, ownerOnProject: false, hasResponse: true, reviewOn: '2027-03-01' },
        { id: 'r3', title: 'Closed', open: false, needsAttention: false, ownerOnProject: false, hasResponse: false, reviewOn: '2027-01-01' },
      ],
      assumptions: [{ id: 'a1', title: 'Test data in time', open: true, verifyBy: null }],
      issues: [{ id: 'i1', title: 'No interface specification', open: true, ownerOnProject: false, reviewOn: null }],
    });
    const k = ring(r, 'risk');
    expect(states(k)).toEqual({ risks_incomplete: 'attention', risks_past_review: 'late', assumptions_unverified: 'attention', issues: 'attention' });
    expect(k.checks[0]!.items.map((i) => [i.id, i.lacks])).toEqual([['r1', ['review_date']], ['r4', ['review_date']], ['r2', ['owner']]]);
    expect(k.checks[1]!.items.map((i) => i.id)).toEqual(['r2']);
    const late = healthRings({
      ...empty(),
      assumptions: [{ id: 'a1', title: 'x', open: true, verifyBy: null }, { id: 'a2', title: 'y', open: true, verifyBy: '2027-03-01' }],
      issues: [{ id: 'i1', title: 'x', open: true, ownerOnProject: true, reviewOn: '2027-03-01' }],
    });
    // An assumption with no date to check it by needs attention; one past that date is late.
    expect(ring(late, 'risk').checks[2]).toMatchObject({ state: 'late', count: 2 });
    expect(ring(late, 'risk').checks[3]).toMatchObject({ state: 'late', items: [{ issue: 'past_review' }] });
  });
});

/** The rings' records for the seed on 10 March 2027, before the journeys confirm anything. */
function seedRecords(seed: SeedProject): RingRecords {
  const { plan } = seed;
  const evidence = seedEvidence(seed);
  const cal = calendarFor(seed.schedule);
  const moved = moveUnfinishedWork(moveInputOf(seed.schedule, plan.today, cal));
  const forecast = finishForecast(seed.schedule, plan.today, { moved, calendar: cal });
  const parents = new Set(plan.tasks.map((t) => t.parentId));
  const assignees = (id: string) => plan.assignments.filter((a) => a.taskId === id).map((a) => a.personId);
  const commitments = buildCommitments({
    today: plan.today,
    tasks: moved.before.tasks.map((s, i) => {
      const t = plan.tasks.find((x) => x.id === s.id)!;
      return { id: s.id, name: t.name, row: i + 1, summary: s.summary, milestone: s.milestone, start: s.start, finish: s.finish, deadline: t.deadline, baselineFinish: plan.baseline.tasks[s.id]?.finish ?? null, percentComplete: s.percentComplete, status: t.status, progress: s.progress, critical: s.critical, totalSlack: s.totalSlack, waitingOn: waitingOnOf(plan.links.filter((l) => l.successorId === s.id), (id) => plan.tasks.find((x) => x.id === id)?.status), assignees: assignees(s.id), owedToPartyId: t.owedToPartyId, notes: null };
    }),
    links: plan.links,
    checkins: plan.checkins.map((k, i) => ({ id: `c${i}`, taskId: k.taskId, personId: k.personId, confidence: k.confidence, percent: k.percent, note: null, noteSource: null, checkedOn: k.checkedOn, createdAt: `${k.checkedOn}T09:00:00Z`, recordedBy: null })),
    managerPersonId: SEED_IDS.people.layla,
  });
  // The person rows' names, as packages/db/seed/demo.ts writes them.
  const names: Record<string, string> = { [SEED_IDS.people.dana]: 'Dana Yassin', [SEED_IDS.people.yousef]: 'Yousef Karim', [SEED_IDS.people.tariq]: 'Tariq Habib', [SEED_IDS.people.salma]: 'Salma Rahman', [SEED_IDS.people.rami]: 'Rami Aoun' };
  return {
    ...empty(plan.today),
    decisions: [{ id: DESIGN_REVIEW.id, question: DESIGN_REVIEW.question, status: 'decided', decideBy: null, raisedOn: DESIGN_REVIEW.decidedOn, addressedTo: null }],
    contractDates: contractDates(evidence, forecast, moved),
    criticalPath: moved.after.criticalPath,
    commitments: commitments.map((c) => ({ taskId: c.taskId, name: c.name, done: c.kept, late: c.overdue, due: c.due, otherDue: c.otherDue, owners: c.owners.map((o) => ({ name: names[o.personId] ?? o.personId, confidence: o.confidence, on: o.checkedOn })) })),
    forecast,
    lines: seed.lines,
    budget: budgetForecast({ ...seed.budget, digits: 2 }),
    owedToClient: commitments.filter((c) => c.owedToPartyId === SEED_IDS.clientParty && !c.kept).map((c) => ({ taskId: c.taskId, name: c.name, late: c.overdue, due: c.due, otherDue: c.otherDue, reasons: c.reasons })),
    tasks: { count: plan.tasks.filter((t) => !parents.has(t.id) && t.status !== 'done').length, unassigned: plan.tasks.filter((t) => !parents.has(t.id) && t.status !== 'done' && assignees(t.id).length === 0).map((t) => ({ id: t.id, name: t.name })) },
  };
}

describe('the seeded patient portal on 10 March 2027 (section 5.4)', () => {
  it('the schedule ring: 4 need attention, 2 without data', async () => {
    const rings = healthRings(seedRecords(await seedProject()));
    const s = ring(rings, 'schedule');
    expect([s.attention, s.noData]).toEqual([4, 2]);
    expect(states(s)).toEqual({ dates_missed: 'late', dates_expected_missed: 'attention', dates_unlinked: 'fine', critical_at_risk: 'late', finish_after_contract: 'late', dependencies_late: 'no_data', duties_late: 'no_data' });
    const items = (key: string) => s.checks.find((c) => c.key === key)!.items;
    expect(items('dates_missed')).toEqual([{ kind: 'task', id: planId('m2'), name: 'Solution design accepted', date: '2027-03-07', source: 'Annex B, M2', other: null, expected: '2027-04-04' }]);
    expect(items('dates_expected_missed').map((i) => [i.name, i.expected, i.date, i.source])).toEqual([
      ['Integration complete', '2027-05-30', '2027-04-30', 'Annex B, M3'],
      ['Production environment ready', '2027-05-30', '2027-05-13', 'Annex B, B.5'],
      ['Release for user acceptance testing', '2027-07-11', '2027-06-15', 'Clause 4.3'],
      ['User acceptance testing complete', '2027-08-29', '2027-08-03', 'Annex B, M5'],
      ['Go-live', '2027-09-26', '2027-08-31', 'Clause 4.4'],
    ]);
    // The contract gives two dates for the release: the earlier counts, and the second stays beside it.
    expect(items('dates_expected_missed').filter((i) => i.other).map((i) => [i.name, i.other])).toEqual([['Release for user acceptance testing', { date: '2027-06-22', source: 'Annex B, M4' }]]);
    // Four of the five late pieces are on the critical path, each by its due date; what an owner said of one stays with it.
    expect(items('critical_at_risk').map((i) => [i.name, i.date, i.late, i.owners])).toEqual([
      ['UX design and clickable prototype', '2027-02-10', true, [{ name: 'Dana Yassin', confidence: 'at_risk', on: '2027-03-04' }]],
      ['Write the solution design document', '2027-02-14', true, []],
      ['Client review of the design', '2027-02-28', true, []],
      ['Solution design accepted', '2027-03-07', true, []],
    ]);
    expect(items('finish_after_contract')).toEqual([{ kind: 'forecast', id: planId('m6'), name: 'Go-live', date: '2027-08-31', source: 'Clause 4.4', expected: '2027-12-08' }]);
  });

  it('the schedule ring counts no date as missed, or going to be, once its milestone is delivered and waits for its party (E168)', async () => {
    const records = seedRecords(await seedProject());
    const delivered = { on: '2027-03-09', daysAfter: 2 };
    const waits = (id: string) => ({ ...records, contractDates: records.contractDates.map((d) => (d.taskId === id ? { ...d, delivered } : d)) });
    const names = (r: RingRecords, key: string) => ring(healthRings(r), 'schedule').checks.find((c) => c.key === key)!.items.map((i) => i.name);
    expect([names(records, 'dates_missed'), names(waits(planId('m2')), 'dates_missed')]).toEqual([['Solution design accepted'], []]);
    expect(names(waits(planId('m6')), 'dates_expected_missed')).not.toContain('Go-live');
    expect(names({ ...records, forecast: { ...records.forecast, delivered } }, 'finish_after_contract')).toEqual([]);
  });

  it('the finance ring: 1 needs attention, the forecast at the rate so far above the budget', async () => {
    const f = ring(healthRings(seedRecords(await seedProject())), 'finance');
    expect([f.attention, f.noData]).toEqual([1, 2]);
    expect(states(f)).toEqual({ lines_over: 'fine', forecast_over: 'late', acceptances_unbilled: 'no_data', payments_overdue: 'no_data' });
    expect(f.checks[1]!.items[0]!.amountMinor).toBe(30_865_385n);
  });

  it('governance fine by its one decision; scope and risk with too little data', async () => {
    const rings = healthRings(seedRecords(await seedProject()));
    expect(ring(rings, 'governance')).toMatchObject({ attention: 0, noData: 1, tooLittleData: false });
    expect(ring(rings, 'scope')).toMatchObject({ tooLittleData: true, feed: 'quality_checklist' });
    expect(ring(rings, 'risk')).toMatchObject({ tooLittleData: true, feed: 'risk_register' });
  });

  it('stakeholders: Solution design accepted, owed to Qamar Health Cluster and overdue; the rest without data', async () => {
    const st = ring(healthRings(seedRecords(await seedProject())), 'stakeholders');
    // Parties gone quiet is read by the server from Not heard yet; the records alone hold none of it.
    expect(states(st)).toEqual({ reports_late: 'no_data', owed_to_client_at_risk: 'late', parties_unreached: 'no_data', engagement_gaps: 'no_data', parties_quiet: 'no_data' });
    // Overdue, and held up by the design work it waits for, as Run → Commitments says.
    expect(st.checks[1]!.items.map((i) => [i.name, i.reasons])).toEqual([['Solution design accepted', ['overdue', 'held_up']]]);
  });

  it('resources: every unfinished task has someone; accountability has no data', async () => {
    const res = ring(healthRings(seedRecords(await seedProject())), 'resources');
    expect(states(res)).toMatchObject({ unassigned: 'fine', accountability: 'no_data' });
  });
});
