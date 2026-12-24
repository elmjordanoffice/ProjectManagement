import { describe, expect, it } from 'vitest';
import type { Entry } from '../registers/data';
import { factOf, type PlanReads } from './facts';

const TODAY = '2027-03-10';
const managers = (reads: Partial<PlanReads>): PlanReads => ({ today: TODAY, manages: true, ...reads });
const reader = (reads: Partial<PlanReads>): PlanReads => ({ today: TODAY, manages: false, ...reads });
const gaps = (...checks: string[]) => checks.map((check) => ({ check }));
const plans = (approved: number, of = 7, status = 'none') => ({ factCount: 33, plans: Array.from({ length: of }, (_, i) => ({ approved: i < approved ? {} : null, status })) });
const entry = (of: { open?: boolean; pastItsDate?: boolean; owner?: boolean }) =>
  ({ id: 'e', kind: 'issue', state: 'confirmed', open: of.open ?? true, pastItsDate: of.pastItsDate ?? false, owner: of.owner === false ? null : { name: 'Yousef' }, ownerId: 'y', reviewOn: '2027-04-01', fields: { severity: 'low' }, title: 'x' }) as unknown as Entry;
const decision = (of: { decideBy?: string | null; status?: 'open' | 'decided'; lookBackOn?: string | null }) => ({ id: 'd', status: of.status ?? 'open', askedOfSponsor: false, decideBy: of.decideBy ?? null, lookBackOn: of.lookBackOn ?? null, outcome: null }) as never;

describe('what each page of Plan has to say', () => {
  it('says of the contract what has to be done first', () => {
    const reading = { counts: { proposed: 33 }, stands: true };
    expect(factOf('contract', managers({ reading, datesToSet: 13, toSettle: 4 }))).toEqual({ fact: { is: 'toCheck', n: 33 }, needs: true });
    expect(factOf('contract', managers({ reading: { ...reading, counts: { proposed: 0 } }, datesToSet: 13, toSettle: 4 }))).toEqual({ fact: { is: 'toDate', n: 13 }, needs: true });
    expect(factOf('contract', managers({ datesToSet: 0, toSettle: 4 }))).toEqual({ fact: { is: 'toSettle', n: 4 }, needs: true });
    expect(factOf('contract', managers({ datesToSet: 0, toSettle: 0 }))).toBeNull();
  });

  it('counts the gaps under the page that closes them', () => {
    const reads = managers({ gaps: gaps('deliverable_without_criteria', 'party_not_reached', 'deliverable_without_criteria', 'risk_without_owner'), requests: 0 });
    expect(factOf('scope', reads)).toEqual({ fact: { is: 'criteria', n: 2 }, needs: true });
    expect(factOf('stakeholders', reads)).toEqual({ fact: { is: 'unreached', n: 1 }, needs: true });
    expect(factOf('scope', { ...reads, requests: 1 })).toEqual({ fact: { is: 'requests', n: 1 }, needs: true });
  });

  it('tells a manager what is left of the plans, and a reader what is approved', () => {
    expect(factOf('plans', managers({ plans: plans(0) }))).toEqual({ fact: { is: 'plans', all: 7, approved: 0, waits: false }, needs: true });
    expect(factOf('plans', managers({ plans: { ...plans(0), factCount: 0 } }))?.fact).toMatchObject({ waits: true });
    expect(factOf('plans', managers({ plans: plans(7, 7, 'changes') }))).toEqual({ fact: { is: 'newer', n: 7 }, needs: true });
    expect(factOf('plans', managers({ plans: plans(7, 7, 'approved') }))?.needs).toBe(false);
    expect(factOf('plans', reader({ plans: plans(0) }))).toBeNull();
    expect(factOf('plans', reader({ plans: plans(3) }))).toEqual({ fact: { is: 'plans', all: 7, approved: 3, waits: false }, needs: false });
  });

  it('names what the contract waits for, and says when there is none', () => {
    const documents = [{ kind: 'contract' }, { kind: 'annex' }];
    expect(factOf('documents', managers({ documents, missing: [{ name: 'Annex A' }] }))).toEqual({ fact: { is: 'missing', names: ['Annex A'] }, needs: true });
    expect(factOf('documents', managers({ documents: [], missing: [] }))).toEqual({ fact: { is: 'noContract' }, needs: true });
    expect(factOf('documents', managers({ documents, missing: [], reading: { counts: null, stands: true } }))).toEqual({ fact: { is: 'read' }, needs: false });
    expect(factOf('documents', reader({ documents }))).toEqual({ fact: { is: 'files', n: 2 }, needs: false });
    expect(factOf('documents', reader({ documents: [] }))).toBeNull();
  });

  it('has the schedule and what needs one', () => {
    expect(factOf('schedule', reader({ tasks: { tasks: 28, done: 4, late: 5 } }))).toEqual({ fact: { is: 'tasks', all: 28, done: 4, late: 5 }, needs: true });
    const empty = managers({ tasks: { tasks: 0, done: 0, late: 0 }, kept: 0 });
    expect([factOf('schedule', empty)?.fact, factOf('whatIf', empty)?.fact]).toEqual([{ is: 'noTasks' }, { is: 'needsSchedule' }]);
    expect(factOf('whatIf', managers({ kept: 4 }))).toEqual({ fact: { is: 'kept', n: 4 }, needs: false });
    expect(factOf('whatIf', managers({ kept: 0 }))).toBeNull();
    expect(factOf('backlog', reader({ notInSprint: 4 }))).toEqual({ fact: { is: 'backlog', n: 4 }, needs: false });
  });

  it('gives money only what the costs so far say', () => {
    const budget = (forecast: Partial<NonNullable<PlanReads['budget']>['forecast']>) => managers({ budget: { money: { currency: 'SAR', digits: 2 }, forecast: { case: 'forecast', plannedMinor: 360000000n, spentMinor: 40650000n, atRateMinor: 390865385n, ...forecast } } });
    expect(factOf('budget', budget({}))).toEqual({ fact: { is: 'over', minor: '30865385', currency: 'SAR', digits: 2 }, needs: true });
    expect(factOf('budget', budget({ atRateMinor: 350000000n }))).toEqual({ fact: { is: 'spent', minor: '40650000', currency: 'SAR', digits: 2 }, needs: false });
    expect(factOf('budget', budget({ case: 'too_early', atRateMinor: null }))?.fact.is).toBe('spent');
    expect(factOf('budget', budget({ case: 'no_lines', spentMinor: 0n, atRateMinor: null }))?.fact).toEqual({ is: 'noBudget' });
    expect(factOf('budget', budget({ case: 'no_costs', spentMinor: 0n, atRateMinor: null }))).toBeNull();
  });

  it('puts an invitation nobody answered before who is on the team, and counts whoever was removed no more', () => {
    const [here, gone] = [{ onProject: true }, { onProject: false }];
    const people = [{ people: [here, here, gone] }, { people: [here] }, { people: [gone] }, { people: [] }];
    expect(factOf('team', managers({ people, invited: 1 }))).toEqual({ fact: { is: 'invited', n: 1 }, needs: true });
    expect(factOf('team', managers({ people, invited: 0 }))).toEqual({ fact: { is: 'team', people: 3, parties: 2 }, needs: false });
  });

  it('gives each open entry its stone, what is late first', () => {
    const said = factOf('risks', managers({ entries: { entries: [entry({}), entry({ pastItsDate: true }), entry({ open: false })], drafts: [] } }));
    expect(said?.stones?.[0]).toBe('late');
    expect(said?.stones).toHaveLength(2);
    expect(said?.fact).toMatchObject({ of: 2 });
    expect(factOf('risks', managers({ entries: { entries: [], drafts: [entry({}), entry({})] } }))).toEqual({ fact: { is: 'toConfirm', n: 2 }, needs: true });
    expect(factOf('risks', managers({ entries: { entries: [], drafts: [] } }))).toBeNull();
  });

  it('says a rehearsal was not held, how much of one is answered, and nothing while it is being worked out', () => {
    expect(factOf('rehearsal', managers({ rehearsal: null }))?.fact).toEqual({ is: 'notRehearsed' });
    expect(factOf('rehearsal', managers({ rehearsal: { waiting: true, ways: [] } }))).toBeNull();
    expect(factOf('rehearsal', managers({ rehearsal: { waiting: false, ways: [{ answer: null }, { answer: {} }] } }))).toEqual({ fact: { is: 'ways', n: 2, open: 1 }, needs: true });
    expect(factOf('rehearsal', managers({}))).toBeNull();
  });

  it('puts a decision past its day first, then the days to come, then what to look back on', () => {
    const back = decision({ status: 'decided', lookBackOn: TODAY });
    const [soon, later] = [decision({ decideBy: '2027-03-15' }), decision({ decideBy: '2027-03-24' })];
    expect(factOf('decisions', managers({ decisions: [later, back, decision({ decideBy: '2027-03-01' })] }))?.fact).toEqual({ is: 'pastDay', n: 1 });
    expect(factOf('decisions', managers({ decisions: [later, back, soon] }))?.fact).toEqual({ is: 'due', on: ['2027-03-15', '2027-03-24'] });
    expect(factOf('decisions', managers({ decisions: [back] }))?.fact).toEqual({ is: 'lookBack', n: 1 });
    expect(factOf('decisions', reader({ decisions: [back] }))).toBeNull();
  });

  it('says nothing of a page it has read nothing for', () => {
    for (const page of ['contract', 'scope', 'plans', 'documents', 'schedule', 'backlog', 'budget', 'stakeholders', 'team', 'risks', 'rehearsal', 'decisions', 'whatIf', 'today']) expect(factOf(page, reader({})), page).toBeNull();
  });
});
