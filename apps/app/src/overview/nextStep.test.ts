import { describe, expect, it } from 'vitest';
import { ar, en } from '@almodeer/i18n';
import type { BriefListItem, Commitment, CommitmentsData } from '../commitments/data';
import type { PlanList } from '../plans/data';
import { nextStep, setupStep } from './nextStep';

const today = '2027-03-10';

function commitment(taskId: string, extra: Partial<Commitment> = {}): Commitment {
  return {
    taskId,
    name: `Task ${taskId}`,
    row: 1,
    due: '2027-03-20',
    dueSource: 'plan',
    milestone: false,
    overdue: false,
    kept: false,
    lateBy: 0,
    owners: [],
    owedToPartyId: null,
    reasons: [],
    downstream: 0,
    ...extra,
  } as unknown as Commitment;
}

function data(commitments: Commitment[], extra: Partial<CommitmentsData> = {}): CommitmentsData {
  return { today, myPersonId: 'me', commitments, chains: [], mine: null, ...extra } as unknown as CommitmentsData;
}

const brief = (id: string, meetsOn: string): BriefListItem => ({ id, meetsOn, past: false, title: null, with: 'client', partyName: 'Qamar Health Cluster', topic: null }) as unknown as BriefListItem;

describe('the Overview’s next step for the manager and co-manager', () => {
  it('puts their own overdue contract milestone first, opening the task', () => {
    const own = commitment('m1', { milestone: true, overdue: true, lateBy: 4, name: 'Go-live', owners: [{ personId: 'me' }], dueSource: 'deadline' } as Partial<Commitment>);
    const step = nextStep(en, 'en', { role: 'manager', today, commitments: data([own]), contract: { id: 'c', opened: false } });
    expect(step.rule).toBe('ownMilestone');
    expect(step.why).toBe('Go-live is yours and is 4 days past its due date.');
    expect(step.action).toEqual({ label: 'Open the task', target: { task: 'm1' } });
  });

  it('ignores a milestone owed to no one, then names the root of the largest blocked chain', () => {
    const internal = commitment('m2', { milestone: true, overdue: true, lateBy: 9, owners: [{ personId: 'me' }] } as Partial<Commitment>);
    const root = commitment('root', { name: 'Write the solution design document', overdue: true, lateBy: 24 });
    const step = nextStep(en, 'en', { role: 'co_manager', today, commitments: data([internal, root], { chains: [{ steps: ['root', 'x'], downstream: 19 }] } as unknown as Partial<CommitmentsData>) });
    expect(step.rule).toBe('chain');
    expect(step.why).toBe('Write the solution design document is 24 days late. 19 commitments wait on it.');
    expect(step.action?.target).toEqual({ href: '/run/commitments?view=chains' });
  });

  it('then a meeting in the next two days, then a stage ready to move on, then the setup work', () => {
    const briefs = [brief('later', '2027-03-20'), brief('soon', '2027-03-11')];
    const meeting = nextStep(en, 'en', { role: 'manager', today, commitments: data([]), briefs });
    expect(meeting.why).toBe('You meet Qamar Health Cluster tomorrow. The brief is ready.');
    expect(meeting.action?.target).toEqual({ href: '/today/brief/soon' });

    const stage = nextStep(en, 'en', { role: 'manager', today, commitments: data([]), briefs: [briefs[0]!], stageReady: { stage: 'initiating', next: 'planning' } });
    expect(stage.why).toBe('Everything for Starting up is ready. The project can move to Planning.');
    expect(stage.action?.label).toBe('Move to Planning');

    const setup = nextStep(en, 'en', { role: 'manager', today, commitments: data([]), setup: { title: 'Answer the second opinion', why: 'Why', href: '/plan/plans' } });
    expect(setup.rule).toBe('setup');
  });

  it('offers the contract only until it has been opened, and otherwise says nothing needs them', () => {
    expect(nextStep(en, 'en', { role: 'manager', today, commitments: data([]), contract: { id: 'c1', opened: false } }).action?.target).toEqual({ href: '/plan/documents/c1' });
    const calm = nextStep(en, 'en', { role: 'manager', today, commitments: data([]), contract: { id: 'c1', opened: true } });
    expect(calm).toEqual({ rule: 'nothing', why: 'Nothing needs you today.', action: null });
  });
});

describe('the next step for the other roles', () => {
  it('sends a team member to their next commitment', () => {
    const next = commitment('t1', { name: 'Train forty client staff', due: '2027-07-18' });
    const step = nextStep(en, 'en', { role: 'team', today, commitments: data([next], { mine: { next: 't1' } } as unknown as Partial<CommitmentsData>) });
    expect(step.why).toBe('Your next commitment is Train forty client staff, due 18 Jul 2027.');
    expect(step.action?.target).toEqual({ task: 't1' });
  });

  it('shows the sponsor the key date against its deadline, or the commitment most at risk', () => {
    const late = nextStep(en, 'en', { role: 'sponsor', today, keyDate: { name: 'Go-live', deadline: '2027-06-30', planned: '2027-07-14', late: true } });
    expect(late.rule).toBe('keyDate');
    expect(late.action?.target).toEqual({ href: '/plan/schedule' });
    const risky = commitment('r', { name: 'Data migration', reasons: ['at_risk'], due: '2027-04-01' } as Partial<Commitment>);
    const atRisk = nextStep(en, 'en', { role: 'sponsor', today, keyDate: { name: 'Go-live', deadline: '2027-06-30', planned: '2027-06-20', late: false }, commitments: data([risky]) });
    expect(atRisk.rule).toBe('atRisk');
    expect(atRisk.action?.target).toEqual({ href: '/run/commitments?view=list&filter=risk' });
  });

  it('sends a client or vendor to what their side owes, and an observer to the contract once', () => {
    expect(nextStep(en, 'en', { role: 'client_rep', today, guestWhy: 'Approve the design.' }).rule).toBe('guest');
    expect(nextStep(en, 'en', { role: 'observer', today, contract: { id: 'c', opened: false } }).rule).toBe('contract');
    expect(nextStep(en, 'en', { role: null, today }).rule).toBe('nothing');
  });

  it('is worded in Arabic with Western digits', () => {
    const own = commitment('m1', { milestone: true, overdue: true, lateBy: 4, name: 'الإطلاق', owners: [{ personId: 'me' }], dueSource: 'deadline' } as Partial<Commitment>);
    const step = nextStep(ar, 'ar', { role: 'manager', today, commitments: data([own]) });
    expect(step.why).toContain('4');
    expect(step.why).not.toMatch(/[٠-٩]/);
    expect(nextStep(ar, 'ar', { role: 'team', today }).why).not.toMatch(/[A-Za-z]/);
  });
});

describe('the setup step on the plan set', () => {
  const reading = { canManage: true, run: { status: 'succeeded' }, counts: { proposed: 0, findingsOpen: 0, questionsOpen: 0 }, ai: { available: true }, documents: { parsed: 1, pending: 0 } };
  const docs = [{ kind: 'contract', status: 'parsed' }];
  const plan = (kind: string, open: number) => ({ kind, current: { status: 'draft' }, approved: null, draftRun: null, review: { status: 'succeeded', open, stale: false } });

  it('counts a plan’s open points against all of them, so the step and the decision rows agree', () => {
    const plans = { visible: true, canManage: true, canApprove: true, factCount: 3, plans: [plan('scope', 6), plan('responsibilities', 1)] } as unknown as PlanList;
    const step = setupStep(en, 'en', { reading: reading as never, docs, plans });
    expect(step?.title).toBe('Review 6 points on the scope statement');
    expect(step?.why).toBe('Your plans have 7 review points in all. Answer these before the scope statement can be approved.');
    expect(step?.href).toBe('/plan/plans/scope?focus=second-opinion');
  });

  it('names the review points in Arabic with the word used on the plan page (UX-24)', () => {
    const plans = { visible: true, canManage: true, canApprove: true, factCount: 3, plans: [plan('scope', 2)] } as unknown as PlanList;
    const step = setupStep(ar, 'ar', { reading: reading as never, docs, plans });
    expect(step?.title).toBe('مراجعة ملاحظتين على بيان النطاق');
    expect(step?.why).toBe('يُعتمد بيان النطاق بعد أن تقبل كلًّا من الملاحظتين أو تعدّلها أو ترفضها.');
  });

  it('is nothing for someone who does not manage the reading', () => {
    expect(setupStep(en, 'en', { reading: { ...reading, canManage: false } as never, docs, plans: undefined })).toBeNull();
  });
});
