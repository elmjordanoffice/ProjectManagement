import { describe, expect, it } from 'vitest';
import { assessReadiness, NO_REGISTER_EVIDENCE, type ReadinessEvidence } from './readiness';
import { obligationMessages, qualityDrafts, stakeholderDrafts, unattachedCriteria, clausesOf } from './registerDrafts';
import { composeRegisterPlan, matrixRowId, planChanges, samePlanContent, type RegisterPlanData } from './registerPlans';
import { parsePlanContent, summarisePlan, type MatrixSection, type TableSection } from './plans';

const data = (over: Partial<RegisterPlanData> = {}): RegisterPlanData => ({
  language: 'en',
  risks: [
    {
      id: '00000000-0000-7000-8000-000000000001',
      title: 'The production environment is late because hosting is not approved.',
      ownerName: 'Yousef Karim',
      likelihood: 3,
      impact: 4,
      response: 'Ask for the written approval now.',
      earlySign: 'No approval a month before the environment is due.',
      origin: 'deputy',
      refs: [
        { kind: 'finding', id: '00000000-0000-7000-8000-0000000000aa', label: 'No date for the hosting approval' },
        { kind: 'answer', id: '00000000-0000-7000-8000-0000000000ac', label: 'Who approves the hosting company?' },
        { kind: 'fact', id: '00000000-0000-7000-8000-0000000000ad', label: 'Production release' },
        { kind: 'comment', id: '00000000-0000-7000-8000-0000000000bb', label: 'Comment' },
      ],
    },
    { id: '00000000-0000-7000-8000-000000000002', title: 'Scope disputes because Annex A is missing.', ownerName: null, likelihood: 'medium', impact: 'high', response: null, earlySign: null, origin: 'plan', refs: [] },
  ],
  stakeholders: [
    { id: '00000000-0000-7000-8000-000000000003', name: 'Salma Rahman', partyName: 'Qamar Health Cluster', ourSide: false, role: 'Client representative', influence: 'high', origin: 'team' },
    { id: '00000000-0000-7000-8000-000000000004', name: 'Hana Aziz', partyName: 'Sarab Systems', ourSide: true, role: 'Co-manager', influence: 'high', origin: 'team' },
  ],
  deliverables: [
    { factId: '00000000-0000-7000-8000-000000000005', key: 'deliverable:design', name: 'Solution design document' },
    { factId: '00000000-0000-7000-8000-000000000006', key: 'deliverable:handbook', name: 'Operations handbook' },
  ],
  letters: [
    { subjectKey: 'deliverable:deliverable:design', subjectKind: 'deliverable', subject: 'Solution design document', factId: '00000000-0000-7000-8000-000000000005', taskId: null, personId: 'p-layla', personName: 'Layla Haddad', letter: 'A', origin: 'deputy' },
    { subjectKey: 'activity:progress report every two weeks', subjectKind: 'activity', subject: 'Progress report every two weeks', factId: null, taskId: null, personId: 'p-hana', personName: 'Hana Aziz', letter: 'R', origin: 'deputy' },
  ],
  messages: [
    { id: '00000000-0000-7000-8000-000000000007', what: 'Send the Client a written progress report', audience: 'Qamar Health Cluster', purpose: null, frequency: 'Every two weeks', channel: 'Email', ownerName: 'Hana Aziz', origin: 'contract' },
  ],
  ...over,
});

describe('the four plans composed from the registers', () => {
  it('the risk register keeps each entry’s id, folds five-point ratings to the plan’s three levels and keeps only its confirmed facts as sources', () => {
    const content = composeRegisterPlan('risks', data());
    const rows = (content.sections.register as TableSection).rows;
    expect(rows.map((r) => [r.id, r.cells.likelihood, r.cells.impact, r.cells.owner, r.origin])).toEqual([
      ['00000000-0000-7000-8000-000000000001', 'medium', 'high', 'Yousef Karim', 'deputy'],
      ['00000000-0000-7000-8000-000000000002', 'medium', 'high', '', 'manager'],
    ]);
    // A version reaches the sponsor: the reading's issues and answers, and comments, stay out of it.
    expect(rows[0]!.refs.map((r) => [r.kind, r.label])).toEqual([['fact', 'Production release']]);
    expect(() => parsePlanContent('risks', content)).not.toThrow();
    // The plan's own check sees the risk with no owner and no response.
    expect(summarisePlan('risks', content).highRisksWithoutOwnerOrResponse).toBe(1);
  });

  it('the stakeholder register leaves out every assessment and the ratings of people on our side', () => {
    const rows = (composeRegisterPlan('stakeholders', data()).sections.register as TableSection).rows;
    expect(rows.map((r) => [r.cells.name, r.cells.influence, r.cells.needs, r.cells.engagement])).toEqual([
      ['Salma Rahman', 'high', '', ''],
      ['Hana Aziz', '', '', ''],
    ]);
  });

  it('the matrix has a row for every confirmed deliverable, with letters or without, and one for each activity with a letter', () => {
    const matrix = composeRegisterPlan('responsibilities', data()).sections.matrix as MatrixSection;
    expect(matrix.columns.map((c) => c.name)).toEqual(['Hana Aziz', 'Layla Haddad']);
    expect(matrix.rows.map((r) => [r.activity, r.cells])).toEqual([
      ['Solution design document', { 'p-layla': 'A' }],
      ['Operations handbook', {}],
      ['Progress report every two weeks', { 'p-hana': 'R' }],
    ]);
    expect(matrix.rows.every((r) => r.id.length <= 64)).toBe(true);
    expect(matrixRowId({ kind: 'activity', factId: null, taskId: null, subject: 'A'.repeat(200) })).toHaveLength(64);
  });

  it('the communication plan names its audience and owner', () => {
    const rows = (composeRegisterPlan('communication', data()).sections.plan as TableSection).rows;
    expect(rows[0]!.cells).toEqual({ what: 'Send the Client a written progress report', audience: 'Qamar Health Cluster', purpose: '', frequency: 'Every two weeks', channel: 'Email', owner: 'Hana Aziz' });
  });

  it('says what changed since approval, row by row, and nothing when the register is as it was', () => {
    const approved = composeRegisterPlan('risks', data());
    expect(planChanges('risks', approved, composeRegisterPlan('risks', data()))).toEqual([]);
    expect(samePlanContent(approved, JSON.parse(JSON.stringify(approved)))).toBe(true);
    const later = data();
    later.risks[0] = { ...later.risks[0]!, title: 'The production environment is late.' };
    later.risks.pop();
    later.risks.push({ ...later.risks[0]!, id: '00000000-0000-7000-8000-000000000009', title: 'Testers are not trained in time.' });
    expect(planChanges('risks', approved, composeRegisterPlan('risks', later)).map((c) => [c.kind, c.label])).toEqual([
      ['changed', 'The production environment is late.'],
      ['added', 'Testers are not trained in time.'],
      ['removed', 'Scope disputes because Annex A is missing.'],
    ]);
  });
});

describe('what code drafts without Deputy', () => {
  it('a stakeholder row for each person on the project but the project manager, and none for someone with a row', () => {
    const people = [
      { id: 'layla', partyId: 'ours', roleTitle: 'Project manager', projectRole: 'manager', onProject: true },
      { id: 'hana', partyId: 'ours', roleTitle: 'Delivery lead', projectRole: 'co_manager', onProject: true },
      { id: 'salma', partyId: 'client', roleTitle: null, projectRole: 'client_rep', onProject: true },
      { id: 'gone', partyId: 'ours', roleTitle: null, projectRole: null, onProject: false },
      { id: 'rami', partyId: 'vendor', roleTitle: 'Account manager', projectRole: 'vendor_rep', onProject: true },
    ];
    expect(stakeholderDrafts(people, new Set(['rami']))).toEqual([
      { personId: 'hana', partyId: 'ours', role: 'Delivery lead' },
      { personId: 'salma', partyId: 'client', role: null },
    ]);
  });

  it('a message for each reporting or notice obligation our side owes, with its frequency as written', () => {
    const o = (id: string, owedBy: 'supplier' | 'client', kind: 'report' | 'notice' | 'provide', description: string, recurrence: string | null, dueRule: string | null) => ({
      id,
      fields: { owedBy, kind, description, recurrence, dueRule, noticeDays: null },
    });
    const messages = obligationMessages(
      [
        o('6.2', 'supplier', 'report', 'Send the Client a written progress report', 'Every two weeks', null),
        o('B.3', 'supplier', 'report', 'Report progress to the steering committee', 'Monthly', null),
        o('11.3', 'supplier', 'notice', 'Notify the Client of any personal data breach', null, 'Within 24 hours of becoming aware of it'),
        o('5.2', 'client', 'provide', 'Provide test environments', null, null),
      ],
      new Set(['B.3']),
    );
    expect(messages).toEqual([
      { factId: '6.2', what: 'Send the Client a written progress report', frequency: 'Every two weeks', kind: 'report' },
      { factId: '11.3', what: 'Notify the Client of any personal data breach', frequency: 'Within 24 hours of becoming aware of it', kind: 'message' },
    ]);
  });

  it('a quality check for each criterion tied to one deliverable, and none for a criterion that matches neither release', () => {
    const d = (id: string, title: string) => ({ id, fields: { title, description: null, dueDate: null, dueRule: null } });
    const c = (id: string, deliverable: string | null, criterion: string) => ({ id, fields: { deliverable, criterion, measurable: true } });
    const deliverables = [d('uat', 'Release for user acceptance testing'), d('prod', 'Production release'), d('manuals', 'Training materials')];
    expect(qualityDrafts(deliverables, [c('c1', 'Portal release', 'Passes the acceptance tests'), c('c2', 'Training materials', 'Reviewed by the training lead'), c('c3', null, 'All of them')], new Set())).toEqual([
      { deliverableFactId: 'manuals', criterionFactId: 'c2', check: 'Reviewed by the training lead' },
    ]);
  });

  it('keeps the criteria tied to no deliverable, whether they name none or one nobody lists, until a check carries them', () => {
    const d = (id: string, title: string) => ({ id, fields: { title, description: null, dueDate: null, dueRule: null } });
    const c = (id: string, deliverable: string | null) => ({ id, fields: { deliverable, criterion: 'As the contract says', measurable: true } });
    const deliverables = [d('uat', 'Release for user acceptance testing'), d('prod', 'Production release'), d('manuals', 'Training materials')];
    const criteria = [c('c1', 'Portal release'), c('c2', 'Training materials'), c('c3', null)];
    expect(unattachedCriteria(deliverables, criteria, new Set()).map((x) => x.id)).toEqual(['c1', 'c3']);
    expect(unattachedCriteria(deliverables, criteria, new Set(['c3'])).map((x) => x.id)).toEqual(['c1']);
    // Their clauses in the contract's order, each once, and none when one of them cites no clause.
    expect(clausesOf([{ clause: '10.1' }, { clause: '7.2' }, { clause: '7.2' }])).toEqual(['7.2', '10.1']);
    expect(clausesOf([{ clause: '7.2' }, { clause: null }])).toEqual([]);
  });
});

describe('readiness read from the live registers', () => {
  const evidence = (registers: Partial<ReadinessEvidence['registers']>, approved: ReadinessEvidence['approved'] = {}): ReadinessEvidence => ({
    reading: { finished: true, proposed: 0, confirmed: 30 },
    findings: { open: 0, total: 0 },
    questions: { open: 0, total: 0 },
    sponsorNamed: true,
    clientEmailSent: false,
    approved,
    acceptances: { recorded: 0, waiting: 0 },
    payments: { due: 0, sent: 0 },
    registers: { ...NO_REGISTER_EVIDENCE, ...registers },
  });
  const summary = summarisePlan('risks', composeRegisterPlan('risks', data()));
  const item = (stage: 'initiating' | 'planning' | 'executing' | 'monitoring', key: string, e: ReadinessEvidence) => assessReadiness(stage, e, []).find((i) => i.key === key)!;

  it('still asks for the plan to be approved, then reads the register’s confirmed rows', () => {
    expect(item('planning', 'topRisks', evidence({ risks: 5 }))).toMatchObject({ status: 'missing', reason: 'plan_not_approved', plan: 'risks' });
    expect(item('planning', 'topRisks', evidence({ risks: 5, openRisksWithoutOwnerOrResponse: 1 }, { risks: summary }))).toMatchObject({ status: 'missing', reason: 'risks_without_owner', count: 1 });
    expect(item('planning', 'topRisks', evidence({ risks: 5 }, { risks: summary }))).toMatchObject({ status: 'ready', reason: 'risks_owned', count: 5 });
    expect(item('initiating', 'partiesKnown', evidence({ partiesWithoutStakeholder: 1 }, { stakeholders: summary }))).toMatchObject({ status: 'missing', reason: 'parties_unknown', count: 1 });
    expect(item('initiating', 'partiesKnown', evidence({}, { stakeholders: summary }))).toMatchObject({ status: 'ready', reason: 'parties_known' });
    expect(item('planning', 'responsibilities', evidence({ deliverables: 5, deliverablesWithoutOneAccountable: 2 }, { responsibilities: summary }))).toMatchObject({ reason: 'rows_without_accountable', count: 2 });
    expect(item('planning', 'responsibilities', evidence({ deliverables: 5 }, { responsibilities: summary }))).toMatchObject({ status: 'ready', count: 5 });
    expect(item('planning', 'communication', evidence({ partiesNotReached: 1 }, { communication: summary }))).toMatchObject({ reason: 'parties_unreached', count: 1 });
  });

  it('checks risks reviewed on their dates, decisions logged, changes handled and requests checked', () => {
    expect(item('monitoring', 'risksReviewed', evidence({}))).toMatchObject({ status: 'missing', reason: 'no_risks', auto: true });
    expect(item('monitoring', 'risksReviewed', evidence({ risks: 3, openRisksPastReview: 1, openRisksWithoutReviewDate: 2 }))).toMatchObject({ reason: 'risks_past_review', count: 1 });
    expect(item('monitoring', 'risksReviewed', evidence({ risks: 3, openRisksWithoutReviewDate: 2 }))).toMatchObject({ reason: 'risks_without_review', count: 2 });
    expect(item('monitoring', 'risksReviewed', evidence({ risks: 3 }))).toMatchObject({ status: 'ready', reason: 'risks_reviewed', count: 3 });
    expect(item('executing', 'decisionsLogged', evidence({}))).toMatchObject({ status: 'missing', reason: 'no_decision_yet' });
    expect(item('executing', 'decisionsLogged', evidence({ decisionsDecided: 1, decisionsOpenPastDate: 2 }))).toMatchObject({ reason: 'decisions_late', count: 2 });
    expect(item('executing', 'decisionsLogged', evidence({ decisionsDecided: 1 }))).toMatchObject({ status: 'ready', count: 1 });
    expect(item('executing', 'changesHandled', evidence({ changes: 2, changesSent: 1 }))).toMatchObject({ status: 'missing', reason: 'changes_unsent', count: 1 });
    expect(item('executing', 'changesHandled', evidence({ changes: 1, changesSent: 1 }))).toMatchObject({ status: 'ready', reason: 'changes_handled' });
    expect(item('monitoring', 'scopeChecked', evidence({ requestsOpenPastDate: 1, requestsOpenWithoutDate: 1 }))).toMatchObject({ reason: 'requests_late', count: 1 });
    expect(item('monitoring', 'scopeChecked', evidence({ requestsOpenWithoutDate: 1 }))).toMatchObject({ reason: 'requests_undated', count: 1 });
    expect(item('monitoring', 'scopeChecked', evidence({}))).toMatchObject({ status: 'ready', reason: 'requests_checked' });
  });
});
