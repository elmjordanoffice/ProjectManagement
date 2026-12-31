import { describe, expect, it } from 'vitest';
import {
  assessReadiness,
  NO_REGISTER_EVIDENCE,
  checkPlan,
  composePlan,
  emptyPlan,
  gapRemains,
  isAutoReadiness,
  GAP_CELLS,
  isGapCheck,
  parsePlanContent,
  readyToMove,
  PLAN_KINDS,
  sectionsOf,
  STAGES,
  summarisePlan,
  type BriefFact,
  type ComposeWords,
  type PlanContent,
  type PlanningBrief,
  type ReadinessEvidence,
  type TableSection,
} from './index';

const words: ComposeWords = {
  percent: (v) => `${v}%`,
  amount: (v, c) => `${c ?? ''} ${v}`.trim(),
  daysToPay: (d) => `within ${d} days`,
  role: (r) => ({ manager: 'Project manager', co_manager: 'Co-manager', team: 'Team member', sponsor: 'Sponsor', client_rep: 'Client representative', vendor_rep: 'Vendor representative', observer: 'Observer' })[r],
};

const uuid = (n: number) => `00000000-0000-7000-8000-${String(n).padStart(12, '0')}`;
const fact = (n: number, f: Omit<BriefFact, 'id' | 'label'>): BriefFact => ({ id: uuid(n), label: `Clause ${n}`, ...f }) as BriefFact;

const brief: PlanningBrief = {
  language: 'en',
  facts: [
    fact(1, { kind: 'scope', fields: { statement: 'Build the portal', boundary: 'included' } }),
    fact(2, { kind: 'scope', fields: { statement: 'Hardware', boundary: 'excluded' } }),
    fact(3, { kind: 'deliverable', fields: { title: 'Design document', description: null, dueDate: null, dueRule: '45 days after the start date' } }),
    fact(4, { kind: 'deliverable', fields: { title: 'Release', description: null, dueDate: '2027-06-15', dueRule: null } }),
    fact(5, { kind: 'acceptance_criterion', fields: { deliverable: 'Design document', criterion: 'Signed off by the client', measurable: true } }),
    fact(6, { kind: 'acceptance_criterion', fields: { deliverable: null, criterion: 'Deemed accepted after ten days', measurable: true } }),
    fact(7, { kind: 'milestone', fields: { title: 'Go-live', date: '2027-08-31', dateRule: null } }),
    fact(8, { kind: 'payment_term', fields: { trigger: 'On signature', amount: null, currency: null, percentage: 10, daysToPay: null } }),
    fact(9, { kind: 'payment_term', fields: { trigger: 'Each invoice', amount: null, currency: null, percentage: null, daysToPay: 45 } }),
  ],
  people: [
    { id: uuid(101), name: 'Layla Haddad', organisation: 'Sarab Systems', partyKind: 'internal', roleTitle: 'Project manager', projectRole: 'manager' },
    { id: uuid(102), name: 'Omar Saleh', organisation: 'Sarab Systems', partyKind: 'internal', roleTitle: 'Delivery director', projectRole: 'sponsor' },
    { id: uuid(103), name: 'Tariq Habib', organisation: 'Sarab Systems', partyKind: 'internal', roleTitle: 'Software engineer', projectRole: null },
  ],
  milestones: [],
};

let next = 0;
const newId = () => `e${++next}`;
const table = (content: PlanContent, key: string) => content.sections[key] as TableSection;

describe('the plan set', () => {
  it('has seven plans, each with its sections, and an empty plan meets its own schema', () => {
    expect(PLAN_KINDS).toHaveLength(7);
    for (const kind of PLAN_KINDS) {
      expect(sectionsOf(kind).length).toBeGreaterThan(0);
      expect(() => parsePlanContent(kind, emptyPlan(kind, 'ar'))).not.toThrow();
    }
  });

  it('refuses content that does not fit: a bad date, an unknown level, a cell from another column, a matrix letter for no column', () => {
    const schedule = composePlan('schedule', brief, words, newId);
    table(schedule, 'milestones').rows[0]!.cells.planned = '31/08/2027';
    expect(() => parsePlanContent('schedule', schedule)).toThrow();

    const risks = emptyPlan('risks', 'en');
    const row = { id: 'r1', cells: { risk: 'Late data', likelihood: 'very high', impact: 'high', owner: '', response: '', trigger: '' }, origin: 'manager', refs: [], why: null, check: null };
    expect(() => parsePlanContent('risks', { ...risks, sections: { register: { block: 'table', rows: [row] } } })).toThrow();
    expect(() => parsePlanContent('risks', { ...risks, sections: { register: { block: 'table', rows: [{ ...row, cells: { ...row.cells, likelihood: 'high', colour: 'red' } }] } } })).toThrow();

    const matrix = composePlan('responsibilities', brief, words, newId);
    const m = matrix.sections.matrix!;
    if (m.block !== 'matrix') throw new Error('expected a matrix');
    m.rows[0]!.cells = { [uuid(101)]: 'A' };
    expect(() => parsePlanContent('responsibilities', matrix)).not.toThrow();
    m.rows[0]!.cells = { someone: 'A' };
    expect(() => parsePlanContent('responsibilities', matrix)).toThrow('matrix.unknown_column');
  });
});

describe('composing a plan from what the project holds', () => {
  it('fills the charter from the facts and the people who lead, and leaves the judgement to Deputy', () => {
    const charter = composePlan('charter', brief, words, newId);
    expect(table(charter, 'deliverables').rows.map((r) => r.cells)).toEqual([
      { deliverable: 'Design document', due: '45 days after the start date' },
      { deliverable: 'Release', due: '2027-06-15' },
    ]);
    expect(table(charter, 'deliverables').rows[0]!.refs).toEqual([{ kind: 'fact', id: uuid(3), label: 'Clause 3' }]);
    expect(table(charter, 'payments').rows.map((r) => r.cells.share)).toEqual(['10%', 'within 45 days']);
    expect(table(charter, 'people').rows.map((r) => [r.cells.name, r.cells.role])).toEqual([
      ['Layla Haddad', 'Project manager'],
      ['Omar Saleh', 'Delivery director · Sponsor'],
    ]);
    expect(charter.sections.purpose).toMatchObject({ block: 'text', text: '' });
    expect(() => parsePlanContent('charter', charter)).not.toThrow();
  });

  it('ties acceptance criteria to the deliverable they name, and leaves the rest for the acceptance section', () => {
    const scope = composePlan('scope', brief, words, newId);
    const rows = table(scope, 'deliverables').rows;
    expect(rows.map((r) => r.cells.acceptance)).toEqual(['Signed off by the client', '']);
    expect(rows[0]!.refs.map((r) => r.id)).toEqual([uuid(3), uuid(5)]);
    expect(scope.sections.included).toMatchObject({ items: [{ text: 'Build the portal' }] });
    expect(scope.sections.excluded).toMatchObject({ items: [{ text: 'Hardware' }] });
  });

  it('takes the schedule’s milestones from the Project plan, or from the contract when the plan is empty', () => {
    const fromContract = composePlan('schedule', brief, words, newId);
    expect(table(fromContract, 'milestones').rows.map((r) => [r.origin, r.cells])).toEqual([['contract', { milestone: 'Go-live', contract: '2027-08-31', planned: '' }]]);
    const fromPlan = composePlan('schedule', { ...brief, milestones: [{ name: 'Go-live', deadline: '2027-08-31', contract: '2027-08-31', source: 'Clause 4.4', other: null, planned: '2027-09-26', done: false }] }, words, newId);
    expect(table(fromPlan, 'milestones').rows.map((r) => [r.origin, r.cells])).toEqual([['plan', { milestone: 'Go-live', contract: '2027-08-31', planned: '2027-09-26' }]]);
  });

  it('starts the stakeholder register and the matrix from the team list', () => {
    const register = composePlan('stakeholders', brief, words, newId);
    expect(table(register, 'register').rows.map((r) => r.id)).toEqual([uuid(101), uuid(102), uuid(103)]);
    const matrix = composePlan('responsibilities', brief, words, newId).sections.matrix!;
    expect(matrix).toMatchObject({ block: 'matrix', columns: [{ name: 'Layla Haddad' }, { name: 'Omar Saleh' }, { name: 'Tariq Habib' }], rows: [{ activity: 'Design document' }, { activity: 'Release' }] });
  });
});

describe('checking a plan', () => {
  it('names what is missing: empty sections, deliverables with no way to accept them, late milestones', () => {
    const scope = composePlan('scope', brief, words, newId);
    const codes = checkPlan('scope', scope).map((c) => `${c.section}:${c.code}:${c.subject ?? ''}`);
    expect(codes).toContain('summary:empty_section:');
    expect(codes).toContain('deliverables:deliverable_without_acceptance:Release');
    expect(codes).not.toContain('deliverables:deliverable_without_acceptance:Design document');

    const schedule = composePlan('schedule', { ...brief, milestones: [{ name: 'Go-live', deadline: '2027-08-31', contract: '2027-08-31', source: 'Clause 4.4', other: null, planned: '2027-09-26', done: false }] }, words, newId);
    expect(checkPlan('schedule', schedule).map((c) => c.code)).toContain('milestone_late');
    expect(summarisePlan('schedule', schedule)).toMatchObject({ milestonesLate: 1, bufferDescribed: false });
  });

  it('wants exactly one person accountable for each row of the matrix', () => {
    const plan = composePlan('responsibilities', brief, words, newId);
    const m = plan.sections.matrix!;
    if (m.block !== 'matrix') throw new Error('expected a matrix');
    m.rows[0]!.cells = { [uuid(101)]: 'A', [uuid(103)]: 'R' };
    m.rows[1]!.cells = { [uuid(101)]: 'A', [uuid(102)]: 'A' };
    expect(checkPlan('responsibilities', plan).map((c) => `${c.code}:${c.subject}`)).toEqual(['row_with_several_accountable:Release']);
    expect(summarisePlan('responsibilities', plan).rowsWithoutOneAccountable).toBe(1);
  });

  it('knows which checks name a missing cell, and whether the gap is still there', () => {
    expect(['empty_section', 'row_without_accountable', 'deliverable_without_acceptance', 'risk_without_owner'].every((c) => isGapCheck(c as never))).toBe(true);
    expect(isGapCheck('milestone_late')).toBe(false);
    expect(isGapCheck('number_not_in_sources')).toBe(false);
    expect(isGapCheck(null)).toBe(false);
    expect(GAP_CELLS.deliverable_without_acceptance).toBe('acceptance');

    const scope = composePlan('scope', brief, words, newId);
    const gap = checkPlan('scope', scope).find((c) => c.code === 'deliverable_without_acceptance')!;
    expect(gapRemains('scope', scope, gap)).toBe(true);
    const row = table(scope, 'deliverables').rows.find((r) => r.id === gap.entryId)!;
    row.cells.acceptance = 'Signed off by the client';
    expect(gapRemains('scope', scope, gap)).toBe(false);
  });
});

const evidence = (over: Partial<ReadinessEvidence> = {}): ReadinessEvidence => ({
  reading: { finished: true, proposed: 0, confirmed: 30 },
  findings: { open: 0, total: 4 },
  questions: { open: 0, total: 3 },
  sponsorNamed: true,
  clientEmailSent: false,
  approved: {},
  acceptances: { recorded: 0, waiting: 0 },
  payments: { due: 0, sent: 0 },
  registers: NO_REGISTER_EVIDENCE,
  ...over,
});

describe('readiness', () => {
  it('names the stage that can start once nothing in the list of this one is missing', () => {
    const lists = (...statuses: ('ready' | 'missing' | 'not_applicable')[]) => STAGES.map((stage) => ({ stage, items: stage === 'initiating' || stage === 'closing' ? statuses.map((status) => ({ status })) : [{ status: 'missing' as const }] }));
    expect(readyToMove(lists('ready', 'not_applicable'), 'initiating')).toBe('planning');
    expect(readyToMove(lists('ready', 'missing'), 'initiating')).toBeNull();
    expect(readyToMove(lists('ready'), 'planning')).toBeNull();
    // Nothing follows the last one, and a list that isn't there says nothing.
    expect(readyToMove(lists('ready'), 'closing')).toBeNull();
    expect(readyToMove([], 'initiating')).toBeNull();
  });

  it('checks starting up against the project’s own evidence', () => {
    const items = assessReadiness('initiating', evidence({ reading: { finished: true, proposed: 3, confirmed: 30 }, findings: { open: 2, total: 4 } }), []);
    expect(items.map((i) => [i.key, i.status, i.reason, i.count])).toEqual([
      ['contractUnderstood', 'missing', 'facts_waiting', 3],
      ['objectiveStated', 'missing', 'plan_not_approved', null],
      ['sponsorNamed', 'ready', 'sponsor_named', null],
      ['partiesKnown', 'missing', 'plan_not_approved', null],
      ['gapsRaised', 'missing', 'issues_open', 2],
    ]);
    expect(items.every((i) => i.auto)).toBe(true);
  });

  it('leaves the contract to the project manager’s word while its facts were added by hand, and to the reading once there is one', () => {
    const marks = (['contractUnderstood', 'gapsRaised'] as const).map((key) => ({ key, status: 'ready' as const, note: 'I read it through with the client' }));
    const said = (e: Parameters<typeof evidence>[0], marked: typeof marks = []) =>
      assessReadiness('initiating', evidence(e), marked).filter((i) => i.key === 'contractUnderstood' || i.key === 'gapsRaised').map((i) => [i.status, i.reason, i.count, i.auto]);
    const nothing = { finished: false, proposed: 0, confirmed: 0 };
    // Nothing there: there is nothing to vouch for, and a mark says nothing.
    expect(said({ reading: nothing }, marks)).toEqual([['missing', 'reading_not_done', null, true], ['missing', 'reading_not_done', null, true]]);
    // Where no Deputy is there to read it, that is what is said, and what to do instead.
    expect(said({ reading: nothing, deputy: false }, marks)).toEqual([['missing', 'contract_by_hand', null, true], ['missing', 'contract_by_hand', null, true]]);
    const byHand = { ...nothing, confirmed: 4 };
    expect(said({ reading: byHand })).toEqual([['missing', 'facts_by_hand', 4, false], ['missing', 'needs_your_mark', null, false]]);
    // Their word is the same with Deputy or without, and for whoever only counts.
    for (const deputy of [{}, { deputy: false }, { deputy: true }]) expect(said({ reading: byHand, ...deputy }, marks)).toEqual([['ready', 'marked_ready', null, false], ['ready', 'marked_ready', null, false]]);
    const read = { reading: { finished: true, proposed: 3, confirmed: 4 }, findings: { open: 2, total: 2 } };
    expect(said(read, marks)).toEqual([['missing', 'facts_waiting', 3, true], ['missing', 'issues_open', 2, true]]);
    expect([isAutoReadiness('gapsRaised'), isAutoReadiness('gapsRaised', { reading: byHand }), isAutoReadiness('sponsorNamed', { reading: byHand })]).toEqual([true, false, true]);
  });

  it('counts an approved plan, and only what it actually says', () => {
    const charter = composePlan('charter', brief, words, newId);
    const withoutPurpose = assessReadiness('initiating', evidence({ approved: { charter: summarisePlan('charter', charter) } }), []);
    expect(withoutPurpose.find((i) => i.key === 'objectiveStated')).toMatchObject({ status: 'missing', reason: 'purpose_missing' });
    charter.sections.purpose = { block: 'text', text: 'Patients book and see results online.', origin: 'manager', refs: [], why: null, check: null };
    const withPurpose = assessReadiness('initiating', evidence({ approved: { charter: summarisePlan('charter', charter) } }), []);
    expect(withPurpose.find((i) => i.key === 'objectiveStated')).toMatchObject({ status: 'ready', reason: 'purpose_stated' });
  });

  it('treats gaps as raised once the first email to the client is marked as sent', () => {
    const e = evidence({ findings: { open: 2, total: 4 }, clientEmailSent: true });
    expect(assessReadiness('initiating', e, []).find((i) => i.key === 'gapsRaised')).toMatchObject({ status: 'ready', reason: 'email_sent' });
  });

  it('does not call the issues settled while the contract still gives two dates for a deadline', () => {
    const gaps = (e: Parameters<typeof evidence>[0]) => assessReadiness('initiating', evidence(e), []).find((i) => i.key === 'gapsRaised');
    const read = { reading: { finished: true, proposed: 0, confirmed: 30 } };
    expect(gaps({ ...read, dateConflicts: 0 })).toMatchObject({ status: 'ready', reason: 'issues_settled' });
    expect(gaps({ ...read, dateConflicts: 1 })).toMatchObject({ status: 'missing', reason: 'issues_open', count: 1, questions: 0 });
    // The second date comes from an issue the reading raised, so the two are one matter, counted once.
    expect(gaps({ ...read, findings: { open: 1, total: 4 }, dateConflicts: 1 })).toMatchObject({ reason: 'issues_open', count: 1, questions: 0 });
    expect(gaps({ ...read, findings: { open: 1, total: 4 }, dateConflicts: 2 })).toMatchObject({ reason: 'issues_open', count: 2, questions: 0 });
  });

  it('gives open issues and open questions apart, never as one total', () => {
    const gaps = assessReadiness('initiating', evidence({ findings: { open: 4, total: 4 }, questions: { open: 3, total: 3 }, dateConflicts: 1 }), []).find((i) => i.key === 'gapsRaised');
    expect(gaps).toMatchObject({ status: 'missing', reason: 'issues_open', count: 4, questions: 3 });
    const questions = assessReadiness('initiating', evidence({ questions: { open: 3, total: 3 } }), []).find((i) => i.key === 'gapsRaised');
    expect(questions).toMatchObject({ status: 'missing', reason: 'issues_open', count: 0, questions: 3 });
  });

  it('says what a scope still in draft lacks, and not only that it waits to be approved', () => {
    const scope = { ...summarisePlan('scope', composePlan('scope', brief, words, newId)), deliverablesWithoutAcceptance: 5 };
    const item = (over: Partial<ReadinessEvidence>) => assessReadiness('planning', evidence(over), []).find((i) => i.key === 'acceptanceCriteria');
    expect(item({ draftScope: scope })).toMatchObject({ status: 'missing', reason: 'scope_draft_without_acceptance', count: 5, plan: 'scope' });
    expect(item({ draftScope: { ...scope, deliverablesWithoutAcceptance: 0 } })).toMatchObject({ reason: 'plan_not_approved', count: null, plan: 'scope' });
    expect(item({})).toMatchObject({ reason: 'plan_not_approved', plan: 'scope' });
    expect(item({ approved: { scope: { ...scope, deliverablesWithoutAcceptance: 0 } }, draftScope: scope })).toMatchObject({ status: 'ready' });
  });

  it('leaves what Almodeer cannot see to the manager, and lets any item be marked as not applying, with a note', () => {
    // From step 3b decisions, changes, requests and risk reviews are checked; early warning is still the manager's mark.
    const items = assessReadiness('monitoring', evidence(), [
      { key: 'earlyWarning', status: 'ready', note: 'Slips are raised at the weekly plan review' },
      { key: 'scopeChecked', status: 'not_applicable', note: 'The client sends no change requests under this contract' },
    ]);
    expect(items.map((i) => [i.key, i.status, i.reason, i.auto])).toEqual([
      ['earlyWarning', 'ready', 'marked_ready', false],
      ['scopeChecked', 'not_applicable', 'marked_not_applicable', true],
      ['risksReviewed', 'missing', 'no_risks', true],
    ]);
    // A manager cannot mark as ready what Almodeer checks itself.
    const planning = assessReadiness('planning', evidence(), [{ key: 'topRisks', status: 'ready', note: 'Trust me' }]);
    expect(planning.find((i) => i.key === 'topRisks')).toMatchObject({ status: 'missing', reason: 'plan_not_approved' });
  });

  it('checks acceptance evidence from the deliveries recorded and their answers', () => {
    const item = (acceptances: ReadinessEvidence['acceptances']) => assessReadiness('closing', evidence({ acceptances }), []).find((i) => i.key === 'acceptanceEvidence');
    expect(item({ recorded: 0, waiting: 0 })).toMatchObject({ status: 'missing', reason: 'no_acceptance_yet', count: null, auto: true });
    expect(item({ recorded: 3, waiting: 2 })).toMatchObject({ status: 'missing', reason: 'acceptance_waiting', count: 2 });
    expect(item({ recorded: 3, waiting: 0 })).toMatchObject({ status: 'ready', reason: 'acceptance_recorded', count: 3 });
  });

  it('checks that every payment due has its payment request sent', () => {
    const item = (payments: ReadinessEvidence['payments']) => assessReadiness('closing', evidence({ payments }), []).find((i) => i.key === 'finalPayments');
    expect(item({ due: 0, sent: 0 })).toMatchObject({ status: 'missing', reason: 'no_payments_yet', count: null, auto: true });
    expect(item({ due: 2, sent: 1 })).toMatchObject({ status: 'missing', reason: 'payments_unclaimed', count: 1 });
    expect(item({ due: 2, sent: 2 })).toMatchObject({ status: 'ready', reason: 'payments_claimed', count: 2 });
  });

  it('lets a not-applying mark win over the new checks, and ignores a ready mark on them', () => {
    const items = assessReadiness('closing', evidence({ acceptances: { recorded: 1, waiting: 1 } }), [
      { key: 'acceptanceEvidence', status: 'not_applicable', note: 'Accepted on paper before Almodeer was used' },
      { key: 'finalPayments', status: 'ready', note: 'Claimed by finance' },
    ]);
    expect(items.map((i) => [i.key, i.status, i.reason, i.auto])).toEqual([
      ['acceptanceEvidence', 'not_applicable', 'marked_not_applicable', true],
      ['finalPayments', 'missing', 'no_payments_yet', true],
      ['handover', 'missing', 'needs_your_mark', false],
      ['lessons', 'missing', 'needs_your_mark', false],
    ]);
  });
});
