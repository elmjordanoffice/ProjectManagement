import { describe, expect, it } from 'vitest';
import { ar, en } from '@almodeer/i18n';
import type { BriefListItem, Commitment, CommitmentsData } from '../commitments/data';
import type { PlanList } from '../plans/data';
import { nextStep, setupStep, type StepSource } from './nextStep';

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
    heldUp: false,
    heldUpBy: [],
    lateBy: 0,
    owners: [],
    owedToPartyId: null,
    reasons: [],
    downstream: 0,
    ...extra,
  } as unknown as Commitment;
}

function data(commitments: Commitment[], extra: Partial<CommitmentsData> = {}): CommitmentsData {
  const people = [{ id: 'dana', name: 'Dana Yassin' }, { id: 'yousef', name: 'Yousef Karim' }];
  return { today, myPersonId: 'me', people, commitments, chains: [], mine: null, ...extra } as unknown as CommitmentsData;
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
    const root = commitment('root', { name: 'Write the solution design document', overdue: true, lateBy: 24, waitedOnBy: Array.from({ length: 19 }, (_, i) => `x${i}`) });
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

/** The demo's chain: two late design pieces, the client's review after them, and the milestone the review opens. */
const design = (() => {
  const late = (taskId: string, name: string, owner: string, lateBy: number, row: number, before: string) =>
    commitment(taskId, { name, overdue: true, lateBy, row, owners: [{ personId: owner }], waitedOnBy: [before] } as unknown as Partial<Commitment>);
  const sdd = late('sdd', 'Write the solution design document', 'yousef', 24, 7, 'review');
  const ux = late('ux', 'UX design and clickable prototype', 'dana', 28, 8, 'review');
  const review = commitment('review', { name: 'Client review of the design', overdue: true, heldUp: true, lateBy: 10, row: 9, waitedOnBy: ['m2'] } as unknown as Partial<Commitment>);
  const m2 = commitment('m2', { name: 'Solution design accepted', milestone: true, overdue: true, heldUp: true, lateBy: 3, row: 10, dueSource: 'deadline', owners: [{ personId: 'me' }] } as unknown as Partial<Commitment>);
  const chains = [
    { steps: ['sdd', 'review', 'm2'], more: 0, downstream: 2 },
    { steps: ['ux', 'review', 'm2'], more: 0, downstream: 2 },
  ];
  return data([sdd, ux, review, m2], { chains } as unknown as Partial<CommitmentsData>);
})();

describe('the next step where work is held up', () => {
  it('sends the manager and the co-manager to the same late pieces, each with its owner', () => {
    const manager = nextStep(en, 'en', { role: 'manager', today, commitments: design });
    const coManager = nextStep(en, 'en', { role: 'co_manager', today, commitments: { ...design, myPersonId: 'hana' } });
    expect(manager).toEqual(coManager);
    expect(manager.rule).toBe('chain');
    expect(manager.why).toBe('Two pieces are late: Write the solution design document (Yousef Karim, 24 days) and UX design and clickable prototype (Dana Yassin, 28 days). 2 commitments wait on them.');
    expect(nextStep(ar, 'ar', { role: 'manager', today, commitments: design }).why).toMatch(/^فات موعد عملين: .+ ينتظرهما التزامان\.$/);
  });

  it('names the owner of the one piece that is late', () => {
    const one = { ...design, chains: design.chains.slice(0, 1) };
    expect(nextStep(en, 'en', { role: 'manager', today, commitments: one }).why).toBe('One piece is late: Write the solution design document (Yousef Karim, 24 days). 2 commitments wait on it.');
  });

  it('comes before adding the contract on a project under way, in its fourth sprint or not', () => {
    const setup = setupStep(en, 'en', { stage: 'executing', reading: { canManage: true } as never, docs: [], plans: undefined });
    expect(setup).toMatchObject({ title: 'Add the contract', last: true });
    expect(nextStep(en, 'en', { role: 'manager', today, commitments: design, setup }).rule).toBe('chain');
    // With no work asking for them, the contract's own dates and drafts come first, and then the contract.
    const living = { why: 'Set 2 dates.', action: { label: 'Set the dates', target: { task: 'x' } } };
    expect(nextStep(en, 'en', { role: 'manager', today, commitments: data([]), setup, living }).rule).toBe('living');
    expect(nextStep(en, 'en', { role: 'manager', today, commitments: data([]), setup }).rule).toBe('setup');
  });

  it('tells a team member what their next commitment waits for, and asks for nothing', () => {
    const held = commitment('env', { name: 'Set up the environments', overdue: true, heldUp: true, owners: [{ personId: 'me' }], heldUpBy: [{ taskId: 'sdd', name: 'Write the solution design document', owners: ['yousef'], daysLate: 24 }] } as unknown as Partial<Commitment>);
    const mine = { mine: { next: 'env' } } as unknown as Partial<CommitmentsData>;
    const step = nextStep(en, 'en', { role: 'team', today, commitments: data([held], mine) });
    expect(step.why).toBe('Your next commitment, Set up the environments, cannot start until earlier work is done. Held up by Write the solution design document (Yousef Karim, 24 days late).');
    expect(step.action).toBeNull();
    const nameless = { ...held, heldUpBy: [] };
    expect(nextStep(en, 'en', { role: 'team', today, commitments: data([nameless], mine) }).why).toBe('Your next commitment, Set up the environments, cannot start until earlier work is done.');
  });
});

describe('the next step when part of the project did not load', () => {
  const failed = (...sources: StepSource[]) => new Set(sources);

  it('says so and offers to try again, rather than fall to a lower rule', () => {
    const setup = { title: 'Draft the plans', why: 'Why', href: '/plan/plans' as const };
    const step = nextStep(en, 'en', { role: 'manager', today, setup, failed: failed('commitments') });
    expect(step).toEqual({ rule: 'failed', why: 'Your next step could not be worked out, because part of the project did not load.', action: { label: 'Try again', target: { retry: true } } });
    expect(nextStep(en, 'en', { role: 'manager', today, commitments: data([]), setup, failed: failed('briefs') }).rule).toBe('failed');
    expect(nextStep(en, 'en', { role: 'team', today, failed: failed('commitments') }).rule).toBe('failed');
    expect(nextStep(en, 'en', { role: 'client_rep', today, failed: failed('guest') }).rule).toBe('failed');
  });

  it('gives a step found above what could not be read, and says nothing needs them only when all was read', () => {
    expect(nextStep(en, 'en', { role: 'manager', today, commitments: design, failed: failed('briefs', 'stage', 'setup', 'living') }).rule).toBe('chain');
    for (const source of ['commitments', 'briefs', 'stage', 'setup', 'living', 'contract'] as const) {
      expect(nextStep(en, 'en', { role: 'manager', today, commitments: data([]), failed: failed(source) }).rule).toBe('failed');
    }
    expect(nextStep(en, 'en', { role: 'manager', today, commitments: data([]), failed: failed() }).rule).toBe('nothing');
    expect(nextStep(en, 'en', { role: null, today, failed: failed('contract') }).rule).toBe('failed');
  });
});

describe('the next step for the other roles', () => {
  it('sends a team member to their next commitment', () => {
    const next = commitment('t1', { name: 'Train forty client staff', due: '2027-07-18' });
    const step = nextStep(en, 'en', { role: 'team', today, commitments: data([next], { mine: { next: 't1' } } as unknown as Partial<CommitmentsData>) });
    expect(step.why).toBe('Your next commitment is Train forty client staff, due 18 Jul 2027.');
    expect(step.action?.target).toEqual({ task: 't1' });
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

  it('quotes a team member’s next commitment in Arabic with the marks inside the name’s own direction', () => {
    const next = commitment('t1', { name: 'Load the clinic list' } as Partial<Commitment>);
    const mine = { mine: { next: 't1' } } as unknown as Partial<CommitmentsData>;
    expect(nextStep(ar, 'ar', { role: 'team', today, commitments: data([next], mine) }).why).toBe('التزامك التالي \u2068«Load the clinic list»\u2069، وموعده 20 مارس 2027.');
    const late = commitment('t1', { name: 'Load the clinic list', overdue: true, lateBy: 2 } as Partial<Commitment>);
    expect(nextStep(ar, 'ar', { role: 'team', today, commitments: data([late], mine) }).why).toBe('فات موعد التزامك التالي \u2068«Load the clinic list»\u2069 منذ يومين.');
  });
});

describe('the setup step on the plan set', () => {
  const reading = { canManage: true, run: { status: 'succeeded' }, counts: { proposed: 0, findingsOpen: 0, questionsOpen: 0 }, ai: { available: true }, documents: { parsed: 1, pending: 0 } };
  const docs = [{ kind: 'contract', status: 'parsed' }];
  const plan = (kind: string, open: number) => ({ kind, current: { status: 'draft' }, approved: null, draftRun: null, review: { status: 'succeeded', open, stale: false } });

  it('counts a plan’s open points against all of them, so the step and the decision rows agree', () => {
    const plans = { visible: true, canManage: true, canApprove: true, factCount: 3, plans: [plan('scope', 6), plan('responsibilities', 1)] } as unknown as PlanList;
    const step = setupStep(en, 'en', { stage: 'planning', reading: reading as never, docs, plans });
    expect(step?.title).toBe('Review 6 points on the scope statement');
    expect(step?.why).toBe('Your plans have 7 review points in all. Answer these before the scope statement can be approved.');
    expect(step?.href).toBe('/plan/plans/scope?focus=second-opinion');
  });

  it('names the review points in Arabic with the word used on the plan page (UX-24)', () => {
    const plans = { visible: true, canManage: true, canApprove: true, factCount: 3, plans: [plan('scope', 2)] } as unknown as PlanList;
    const step = setupStep(ar, 'ar', { stage: 'planning', reading: reading as never, docs, plans });
    expect(step?.title).toBe('مراجعة ملاحظتين على بيان النطاق');
    expect(step?.why).toBe('يُعتمد بيان النطاق بعد أن تقبل كلًّا من الملاحظتين أو تعدّلها أو ترفضها.');
  });

  it('offers plans to draft only while the project is starting up or planning, and nothing to set up once it is closing', () => {
    const plans = { visible: true, canManage: true, canApprove: true, factCount: 3, plans: [{ kind: 'scope', current: null, draftRun: null }] } as unknown as PlanList;
    const at = (stage: 'initiating' | 'planning' | 'executing' | 'closing', d = docs) => setupStep(en, 'en', { stage, reading: reading as never, docs: d, plans })?.title ?? null;
    expect([at('initiating'), at('planning'), at('executing'), at('closing')]).toEqual(['Draft the plans', 'Draft the plans', null, null]);
    expect([at('planning', []), at('executing', []), at('closing', [])]).toEqual(['Add the contract', 'Add the contract', null]);
  });

  it('is nothing for someone who does not manage the reading', () => {
    expect(setupStep(en, 'en', { stage: 'planning', reading: { ...reading, canManage: false } as never, docs, plans: undefined })).toBeNull();
  });
});
