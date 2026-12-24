import { describe, expect, it } from 'vitest';
import { READINESS_KEYS } from '../readiness';
import type { RingRecords } from '../rings';
import { SINCE_KINDS_FOR } from '../since';
import { ITEMS, RELEASES, wadiGhaim, wgCalendar, WG_TODAY } from '../test/wadiGhaim';
import { agileNav, approachOf, approachPassages, projectShape, type AgileWho } from './approach';
import { assessAgileReadiness, type AgileReadinessEvidence } from './readiness';
import { releaseForecasts } from './releaseForecast';
import { budgetTasksWithSprints, type BudgetTaskInSprints } from './budget';
import { AGILE_REPORT_BLOCKS, entryInclusion, offeredBlocks, type ReportAudience, type ReportKind } from '../reports';
import { agileApprovalRefusals, agileFlaggedParts, AGILE_TEMPLATE_FIELDS } from './reports';
import { agileRingChecks, healthRingsWithSprints, type AgileRingRecords } from './rings';
import { agileSinceKindsFor, readsAgileLine } from './since';

/** Records with nothing in them, as an empty project gives step 3c's rings. */
function emptyRecords(today = WG_TODAY): RingRecords {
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

/** The demo's agile ring records on 10 March 2027: every done item of Sprints 1 to 3 accepted, both records kept, In review holding 1 of its limit of 3. */
function demoRingRecords(slow = false): AgileRingRecords {
  const wg = wadiGhaim(slow ? 'slow' : 'demo');
  const e = wg.evidenceOn(WG_TODAY).agile!;
  const forecasts = releaseForecasts({ today: WG_TODAY, releases: RELEASES, items: e.items.filter((i) => i.kind !== 'epic'), sprints: wg.sprintsOn(WG_TODAY), estimates: 'points', sprintWeeks: 2, calendar: wgCalendar });
  const due: Record<string, [string, string]> = { m1: ['2027-04-29', 'Clause 3.2'], m2: ['2027-07-01', 'Clause 3.3'] };
  const inSprint4 = e.items.filter((i) => i.sprintId === 'sprint4').map((i) => ITEMS.find((x) => x.id === i.id)!);
  return {
    releases: forecasts.map((f) => ({ forecast: f, due: due[f.milestoneId!]![0], source: due[f.milestoneId!]![1] })),
    closedSprints: 3,
    unanswered: [],
    activeSprint: true,
    withoutCriteria: inSprint4.filter((i) => i.criteria === 0).map((i) => ({ id: i.id, name: i.name })),
    overLimit: [],
    unrecorded: [],
  };
}

describe('the rings on a project with sprints', () => {
  it('read fine on the demo but for the scope check of items without criteria: "Pay on pick-up or online"', () => {
    const checks = agileRingChecks(demoRingRecords());
    expect(Object.values(checks).flat().map((c) => [c.key, c.state, c.count])).toEqual([
      ['releases_after_due', 'fine', 0],
      ['items_unanswered', 'fine', 0],
      ['items_without_criteria', 'attention', 1],
      ['columns_over_limit', 'fine', 0],
      ['sprints_unrecorded', 'fine', 0],
    ]);
    expect(checks.scope[1]!.items).toEqual([{ kind: 'item', id: 's4d', name: 'Pay on pick-up or online' }]);
    const scope = healthRingsWithSprints(emptyRecords(), demoRingRecords()).find((r) => r.domain === 'scope')!;
    expect(scope.attention).toBe(1);
    expect(scope.checks.map((c) => c.key)).toEqual(['no_criteria', 'checks_not_passed', 'requests_late', 'items_unanswered', 'items_without_criteria']);
  });

  it('fire each check on a fixture with the gap, and say "no data" where nothing feeds it', () => {
    const r = demoRingRecords(true);
    const gaps = agileRingChecks({
      ...r,
      unanswered: [{ id: 's3d', name: 'Refill reminders' }],
      withoutCriteria: [{ id: 's4d', name: 'Pay on pick-up or online' }],
      overLimit: [{ id: 'review', name: 'In review', count: 4, limit: 3 }],
      unrecorded: [{ id: 'sprint3', number: 3, review: true, retrospective: false }],
    });
    expect(Object.values(gaps).flat().map((c) => [c.key, c.state])).toEqual([
      ['releases_after_due', 'late'],
      ['items_unanswered', 'attention'],
      ['items_without_criteria', 'attention'],
      ['columns_over_limit', 'attention'],
      ['sprints_unrecorded', 'attention'],
    ]);
    expect(gaps.schedule[0]!.items.map((i) => [i.name, i.likely, i.due])).toEqual([
      ['Release 1', '2027-07-15', '2027-04-29'],
      ['Release 2', '2027-10-21', '2027-07-01'],
    ]);
    expect(gaps.governance[0]!.items[0]).toMatchObject({ number: 3, lacks: ['retrospective'] });
    const nothing = agileRingChecks({ releases: [], closedSprints: 0, unanswered: [], activeSprint: false, withoutCriteria: [], overLimit: null, unrecorded: [] });
    expect(Object.values(nothing).flat().every((c) => c.state === 'no_data')).toBe(true);
  });

  it('leave a Step by step project’s rings as step 3c drew them', () => {
    const plain = healthRingsWithSprints(emptyRecords(), null);
    expect(plain.flatMap((r) => r.checks.map((c) => c.key))).not.toContain('items_without_criteria');
  });
});

describe('the report blocks', () => {
  const offeredAgileBlocks = (kind: ReportKind, audience: ReportAudience) => offeredBlocks(kind, audience, true).filter((b) => (AGILE_REPORT_BLOCKS as readonly string[]).includes(b.block));

  it('are held where section 17.5 says, for each audience, and never on a Step by step project', () => {
    expect(offeredBlocks('monthly', 'sponsor').map((b) => b.block)).not.toContain('releases');
    expect(offeredAgileBlocks('weekly_status', 'team')).toEqual([{ block: 'sprints', rule: 'yes' }]);
    expect(offeredAgileBlocks('monthly', 'sponsor')).toEqual([{ block: 'releases', rule: 'yes' }, { block: 'velocity', rule: 'yes' }]);
    expect(offeredAgileBlocks('client_progress', 'client')).toEqual([{ block: 'sprints', rule: 'shared_items' }, { block: 'releases', rule: 'party_releases' }]);
    expect(offeredAgileBlocks('steering_pack', 'client')).toEqual([{ block: 'releases', rule: 'party_releases' }]);
    expect(offeredAgileBlocks('sponsor_summary', 'sponsor')).toEqual([]);
    expect(AGILE_TEMPLATE_FIELDS['chart.burnup']).toBe('releases');
  });

  it('give a client only their party’s items and releases, flag the forecast, and refuse approval otherwise', () => {
    expect(entryInclusion('sprints', 'client', { sharedWith: ['wg'] }, 'wg')).toBe('in');
    expect(entryInclusion('sprints', 'client', { sharedWith: [] }, 'wg')).toBe('never');
    expect(entryInclusion('releases', 'client', { partyId: 'wg' }, 'wg')).toBe('in');
    expect(entryInclusion('releases', 'client', { partyId: 'other' }, 'wg')).toBe('never');
    expect(entryInclusion('velocity', 'client', { partyId: 'wg' }, 'wg')).toBe('flagged');
    expect(agileFlaggedParts('releases', 'client')).toEqual(['likely_date', 'forecast']);
    expect(agileFlaggedParts('releases', 'sponsor')).toEqual([]);
    const report = [{ block: 'releases' as const, entries: [{ partyId: 'wg' }], parts: ['likely_date' as const] }];
    expect(agileApprovalRefusals(report, 'client', 'wg', [])).toEqual(['flaggedNotIncluded']);
    expect(agileApprovalRefusals(report, 'client', 'wg', ['likely_date'])).toEqual([]);
    expect(agileApprovalRefusals([{ block: 'sprints', entries: [{ sharedWith: [] }], parts: [] }], 'client', 'wg', [])).toEqual(['notForAudience']);
    expect(agileApprovalRefusals(report, 'sponsor', null, [])).toEqual([]);
  });
});

describe('"Since you last looked"', () => {
  const who = (reader: Parameters<typeof agileSinceKindsFor>[0]['reader'], extra: Partial<AgileWho & { productOwner: boolean; teamLead: boolean }> = {}) => ({ reader, productOwner: false, teamLead: false, ...extra });

  it('gives each reader the kinds of section 17.6', () => {
    expect(agileSinceKindsFor(who('manager'))).toEqual(['sprint_started', 'sprint_closed', 'item_answered', 'added_after_start', 'release_delivered', 'release_accepted', 'release_likely_late', 'client_reordered', 'client_asked', 'item_stuck', 'rule_changed']);
    expect(agileSinceKindsFor(who('sponsor'))).toEqual(['sprint_started', 'sprint_closed', 'release_delivered', 'release_accepted', 'release_likely_late', 'rule_changed']);
    expect(agileSinceKindsFor(who('team', { teamLead: true }))).toEqual(['sprint_started', 'sprint_closed', 'item_answered', 'added_after_start', 'item_stuck', 'rule_changed']);
    expect(agileSinceKindsFor(who('client_rep', { productOwner: true }))).toEqual(['sprint_started', 'sprint_closed', 'item_answered', 'newly_shared']);
    expect(agileSinceKindsFor(who('leader'))).toEqual(['rule_changed']);
    expect(SINCE_KINDS_FOR.client_rep).not.toContain('status');
  });

  it('reaches an item’s owner and a party only for what is theirs, and the likely date only those who read it', () => {
    const lina = { ...who('team'), personId: 'lina', partyId: null, readsLikely: true };
    const reem = { ...who('client_rep', { productOwner: true }), personId: 'reem', partyId: 'wg', readsLikely: false };
    expect(readsAgileLine(lina, { kind: 'item_answered', ownerIds: ['lina'], sharedWith: [] })).toBe(true);
    expect(readsAgileLine(lina, { kind: 'item_answered', ownerIds: ['dana'], sharedWith: [] })).toBe(false);
    expect(readsAgileLine(reem, { kind: 'item_answered', ownerIds: ['dana'], sharedWith: ['wg'] })).toBe(true);
    expect(readsAgileLine(reem, { kind: 'newly_shared', sharedWith: ['other'] })).toBe(false);
    expect(readsAgileLine({ ...who('sponsor'), personId: 'omar', partyId: null, readsLikely: false }, { kind: 'release_likely_late' })).toBe(false);
  });
});

describe('readiness on a project with sprints', () => {
  const evidence: AgileReadinessEvidence = { productOwnerNamed: true, doneLines: 2, estimates: 'points', firstRelease: { name: 'Release 1', unestimated: 0 }, closedSprints: 3, closedWithoutRecords: 0 };

  it('checks its four keys from the records, at their stages', () => {
    expect(assessAgileReadiness('initiating', evidence, []).map((i) => [i.key, i.status])).toEqual([['productOwnerNamed', 'ready']]);
    expect(assessAgileReadiness('planning', evidence, []).map((i) => [i.key, i.status, i.reason])).toEqual([
      ['doneDefined', 'ready', 'done_defined'],
      ['firstReleaseEstimated', 'ready', 'release_estimated'],
    ]);
    expect(assessAgileReadiness('executing', evidence, []).map((i) => [i.key, i.status, i.count])).toEqual([['sprintsReviewed', 'ready', 3]]);
    expect(assessAgileReadiness('monitoring', evidence, [])).toEqual([]);
    expect(assessAgileReadiness('closing', evidence, [])).toEqual([]);
    expect(READINESS_KEYS).toContain('sprintsReviewed');
  });

  it('says what is missing, with the count and the release it names', () => {
    const gaps = { ...evidence, productOwnerNamed: false, doneLines: 0, firstRelease: { name: 'Release 1', unestimated: 2 }, closedWithoutRecords: 1 };
    expect([...assessAgileReadiness('initiating', gaps, []), ...assessAgileReadiness('planning', gaps, []), ...assessAgileReadiness('executing', gaps, [])].map((i) => [i.reason, i.count, i.release])).toEqual([
      ['product_owner_missing', null, null],
      ['done_empty', null, null],
      ['release_unestimated', 2, 'Release 1'],
      ['sprints_unreviewed', 1, null],
    ]);
    expect(assessAgileReadiness('planning', { ...gaps, firstRelease: null }, [])[1]).toMatchObject({ status: 'missing', reason: 'no_release' });
    expect(assessAgileReadiness('planning', { ...gaps, estimates: 'items' }, [])[1]).toMatchObject({ status: 'ready', reason: 'items_counted' });
    expect(assessAgileReadiness('executing', { ...gaps, closedSprints: 0 }, [])[0]).toMatchObject({ status: 'missing', reason: 'no_sprint_closed' });
    expect(assessAgileReadiness('executing', gaps, [{ key: 'sprintsReviewed', status: 'not_applicable', note: 'One sprint only.' }])[0]).toMatchObject({ status: 'not_applicable', note: 'One sprint only.' });
  });
});

describe('the approach', () => {
  it('reads as Step by step until chosen, and gives each approach its shape', () => {
    expect(approachOf({ approach: 'hybrid', chosenAt: null })).toEqual({ choice: 'step_by_step', chosen: false });
    expect(approachOf({ approach: 'hybrid', chosenAt: '2026-12-31' })).toEqual({ choice: 'mixed', chosen: true });
    expect(approachOf({ approach: 'agile', chosenAt: '2026-12-31' }).choice).toBe('sprints');
    expect(projectShape('mixed')).toEqual({ schedule: 'phases_and_sprints', planned: 'both', board: 'both', forecast: 'mixed', ceremonies: 'sprint', ruleVersion: 2 });
    expect(projectShape('step_by_step')).toMatchObject({ board: 'tasks', ceremonies: false, ruleVersion: 1 });
    expect(projectShape('sprints')).toMatchObject({ board: 'sprint', planned: 'backlog' });
    // Continuous flow (3f-b): agile work with the cadence `flow`, its board on Run → Flow, no sprint, and the release forecast by the week.
    expect(approachOf({ approach: 'agile', chosenAt: '2026-12-31', cadence: 'flow' })).toEqual({ choice: 'flow', chosen: true });
    expect(approachOf({ approach: 'agile', chosenAt: null, cadence: 'flow' }).choice).toBe('step_by_step');
    expect(projectShape('flow')).toEqual({ schedule: 'releases', planned: 'backlog', board: 'flow', forecast: 'releases_by_week', ceremonies: 'flow', ruleVersion: 2 });
  });

  it('offers Run → Flow on a project in continuous flow, as Run → Sprint is offered in sprints, and never a sprint or its lane', () => {
    const nav = (role: AgileWho['role'], extra: Partial<AgileWho> = {}) => agileNav('flow', { role, teamLead: false, productOwner: false, sharedWithParty: false, ...extra }, { phaseInSprints: false });
    for (const role of ['manager', 'co_manager'] as const) expect(nav(role).flow).toEqual({ views: ['board', 'over-time', 'age'], runs: true, move: 'any', standup: true, retrospective: true });
    expect(nav('team').flow).toEqual({ views: ['board', 'over-time', 'age'], runs: false, move: 'own', standup: true, retrospective: true });
    expect(nav('team', { teamLead: true }).flow).toMatchObject({ runs: true, move: 'any' });
    expect(nav('sponsor').flow).toEqual({ views: ['board', 'over-time', 'age'], runs: false, move: 'none', standup: false, retrospective: false });
    for (const role of ['manager', 'team', 'sponsor'] as const) expect(nav(role)).toMatchObject({ sprint: null, sprintLane: false, tasksBoard: false });
    expect(nav('manager').backlog?.views).toEqual(['backlog', 'epics', 'releases']);
    for (const role of ['client_rep', 'vendor_rep', 'observer', null] as const) expect(nav(role).flow).toBeNull();
    expect(nav('client_rep', { sharedWithParty: true }).backlog?.sharedOnly).toBe(true);
  });

  it('offers each role the backlog and the sprint of section 3.4, and nothing of them on a Step by step project', () => {
    const nav = (role: AgileWho['role'], extra: Partial<AgileWho> = {}, choice: 'step_by_step' | 'sprints' | 'mixed' = 'mixed') => agileNav(choice, { role, teamLead: false, productOwner: false, sharedWithParty: false, ...extra }, { phaseInSprints: true });
    for (const role of ['manager', 'co_manager', 'team', 'sponsor', 'client_rep', 'observer', null] as const) expect(nav(role, {}, 'step_by_step')).toEqual({ backlog: null, sprint: null, flow: null, tasksBoard: true, sprintLane: false });
    expect(nav('manager')).toMatchObject({ backlog: { views: ['backlog', 'epics', 'releases'], order: true, share: true }, sprint: { views: ['sprint', 'board', 'standup'], runs: true, move: 'any' }, tasksBoard: true });
    expect(nav('co_manager')!.backlog!.share).toBe(false);
    expect(nav('team')).toMatchObject({ backlog: { order: false, add: ['bug'] }, sprint: { runs: false, move: 'own', review: 'read', retrospective: true } });
    expect(nav('team', { teamLead: true })).toMatchObject({ backlog: { order: true }, sprint: { runs: true, move: 'any', review: 'record' } });
    expect(nav('sponsor')).toMatchObject({ backlog: { add: [], order: false }, sprint: { views: ['sprint', 'board'], retrospective: false, move: 'none' } });
    expect(nav('client_rep')).toMatchObject({ backlog: null, sprint: null });
    expect(nav('client_rep', { sharedWithParty: true, productOwner: true })).toMatchObject({ backlog: { views: ['backlog', 'releases'], sharedOnly: true, estimates: true, order: true }, sprint: null });
    expect(nav('vendor_rep', { sharedWithParty: true })).toMatchObject({ backlog: { estimates: false, order: false } });
    expect(nav('observer')).toMatchObject({ backlog: null, sprint: null });
    expect(nav(null)).toMatchObject({ backlog: null, sprint: null });
    expect(nav('manager', {}, 'sprints').tasksBoard).toBe(false);
    expect(agileNav('mixed', { role: 'manager', teamLead: false, productOwner: false, sharedWithParty: false }, { phaseInSprints: false }).sprint).toBeNull();
  });

  it('lists, with Deputy off, the contract’s passages that use the list’s words, in either language', () => {
    const contract = [
      { id: 'P1', clause: '2.1', text: 'The Agreement starts on 3 January 2027.' },
      { id: 'P2', clause: '3.1', text: 'The Supplier shall build each release in two-week iterations, working with the Customer’s product owner, who sets the order of the work.' },
      { id: 'P3', clause: '3.2', text: 'The first release shall be accepted by 29 April 2027.' },
      { id: 'P4', clause: '3.3', text: 'The full release shall be accepted by 1 July 2027.' },
      { id: 'P5', clause: '3.4', text: 'The Supplier shall complete the rollout to every branch by 29 July 2027.' },
      { id: 'P6', clause: '5.1', text: 'The Customer shall name its product owner within five working days of the start.' },
      { id: 'P7', clause: '7.1', text: 'The Customer shall accept a release, or list its defects, within ten working days of its delivery.' },
    ];
    expect(approachPassages(contract).map((p) => [p.passage.clause, p.words])).toEqual([
      ['3.1', ['release', 'iterations', 'product owner']],
      ['3.2', ['release']],
      ['3.3', ['release']],
      ['5.1', ['product owner']],
      ['7.1', ['release']],
    ]);
    const arabic = [
      { id: 'P1', clause: '3.1', text: 'يبني المورد كل إصدار في دورات مدتها أسبوعان بالتعاون مع مالك المنتج لدى العميل.' },
      { id: 'P2', clause: '4.1', text: 'تُدفع الدفعة الأولى عند التوقيع.' },
      { id: 'P3', clause: '4.2', text: 'وبالإصدار الثاني تكتمل الأعمال.' },
    ];
    expect(approachPassages(arabic).map((p) => [p.passage.clause, p.words])).toEqual([
      ['3.1', ['اصدار', 'دورات', 'مالك المنتج']],
      ['4.2', ['اصدار']],
    ]);
    // The first of the words is quoted as the contract writes it, with the marks and prefixes that finding it leaves out.
    expect([...approachPassages(contract), ...approachPassages(arabic)].map((p) => p.quote)).toEqual(['release', 'release', 'release', 'product owner', 'release', 'إصدار', 'وبالإصدار']);
    expect(approachPassages([{ id: 'P1', clause: null, text: 'يُسمّى مالكُ المُنتَج، ثم تبدأ الأعمال.' }]).map((p) => p.quote)).toEqual(['مالكُ المُنتَج']);
  });
});

describe('the budget counts a phase that runs in sprints at its points done of its scope (section 17.9)', () => {
  const task = (id: string, parentId: string | null, over: Partial<BudgetTaskInSprints> = {}): BudgetTaskInSprints => ({ id, parentId, duration: 1, percentComplete: 0, inSprints: false, epic: false, estimateTenths: null, done: false, ...over });
  const outline = [
    task('discovery', null, { duration: 10, percentComplete: 100 }),
    task('build', null, { duration: 100, inSprints: true }),
    task('epic', 'build', { epic: true }),
    task('a', 'epic', { estimateTenths: 50, done: true }),
    task('b', 'epic', { estimateTenths: 30 }),
    task('c', 'build', { estimateTenths: 20, done: true }),
  ];

  it('makes the phase one task of its own duration at 70%, and leaves out the items under it', () => {
    expect(budgetTasksWithSprints(outline, 'points')).toEqual([
      { id: 'discovery', parentId: null, duration: 10, percentComplete: 100 },
      { id: 'build', parentId: null, duration: 100, percentComplete: 70 },
    ]);
  });

  it('counts items when one has no estimate or the project counts items, and nothing in an empty phase', () => {
    const unestimated = [...outline, task('d', 'build')];
    expect(budgetTasksWithSprints(unestimated, 'points').find((t) => t.id === 'build')!.percentComplete).toBe(50);
    expect(budgetTasksWithSprints(outline, 'items').find((t) => t.id === 'build')!.percentComplete).toBe(67);
    expect(budgetTasksWithSprints([task('build', null, { inSprints: true })], 'points')[0]!.percentComplete).toBe(0);
  });

  it('leaves a step-by-step outline as it is', () => {
    const steps = [task('p', null, { duration: 0 }), task('q', 'p', { duration: 5, percentComplete: 40 })];
    expect(budgetTasksWithSprints(steps, 'points')).toEqual(steps.map(({ id, parentId, duration, percentComplete }) => ({ id, parentId, duration, percentComplete })));
  });
});
