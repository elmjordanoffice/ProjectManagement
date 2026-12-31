import { describe, expect, it } from 'vitest';
import type { Entry } from '../registers/data';
import type { Party } from '../team/view';
import { factOf, saidOn, type PlanReads } from './facts';

const TODAY = '2027-03-10';
const managers = (reads: Partial<PlanReads>): PlanReads => ({ today: TODAY, manages: true, ...reads });
const reader = (reads: Partial<PlanReads>): PlanReads => ({ today: TODAY, manages: false, ...reads });
const gaps = (...checks: string[]) => checks.map((check) => ({ check }));
const contract = (of: Partial<NonNullable<PlanReads['contract']>>) => managers({ contract: { stage: 'read', proposed: 0, points: 0, undated: 0, ...of } });
const person = (id: string, of: { hasAccount?: boolean; onProject?: boolean } = {}) => ({ id, name: id, hasAccount: true, onProject: true, ...of });
const party = (people: ReturnType<typeof person>[]) => ({ id: people[0]?.id ?? 'none', kind: 'internal', people }) as unknown as Party;
const entry = (of: { open?: boolean; pastItsDate?: boolean; owner?: boolean }) =>
  ({ id: 'e', kind: 'issue', state: 'confirmed', open: of.open ?? true, pastItsDate: of.pastItsDate ?? false, owner: of.owner === false ? null : { name: 'Yousef' }, ownerId: 'y', reviewOn: '2027-04-01', fields: { severity: 'low' }, title: 'x' }) as unknown as Entry;
const decision = (of: { decideBy?: string | null; status?: 'open' | 'decided'; lookBackOn?: string | null }) => ({ id: 'd', status: of.status ?? 'open', askedOfSponsor: false, decideBy: of.decideBy ?? null, lookBackOn: of.lookBackOn ?? null, outcome: null }) as never;

describe('what each page of Plan has to say', () => {
  it('says of the contract what its page says first: what to settle, what to check, then the dates to set', () => {
    expect(factOf('contract', contract({ stage: 'facts', proposed: 33, points: 4, undated: 13 }))).toEqual({ fact: { is: 'toSettle', n: 4 }, needs: true });
    // While Deputy reads the rest, what it leaves open rests on facts that aren't here yet.
    expect(factOf('contract', contract({ stage: 'partly', proposed: 33, points: 4, undated: 13 }))).toEqual({ fact: { is: 'toCheck', n: 33 }, needs: true });
    expect(factOf('contract', contract({ stage: 'facts', proposed: 33 }))).toEqual({ fact: { is: 'toCheck', n: 33 }, needs: true });
    expect(factOf('contract', contract({ undated: 13 }))).toEqual({ fact: { is: 'toDate', n: 13 }, needs: true });
    expect(factOf('contract', contract({}))).toBeNull();
  });

  it('counts the gaps under the page that closes them', () => {
    const reads = managers({ gaps: gaps('deliverable_without_criteria', 'party_not_reached', 'deliverable_without_criteria', 'risk_without_owner'), requests: 0 });
    expect(factOf('scope', reads)).toEqual({ fact: { is: 'criteria', n: 2 }, needs: true });
    expect(factOf('stakeholders', reads)).toEqual({ fact: { is: 'unreached', n: 1 }, needs: true });
    // Requests are said at the head of the changes, so that is where their number leads.
    expect(factOf('scope', { ...reads, requests: 1 })).toEqual({ fact: { is: 'criteria', n: 2 }, needs: true });
    expect(factOf('scope', managers({ gaps: [], requests: 1 }))).toEqual({ fact: { is: 'requests', n: 1 }, needs: true, at: '/plan/scope?view=changes' });
  });

  it('says how the plans stand as their page says it, and calls on nobody who only reads them', () => {
    expect(factOf('plans', managers({ plans: { is: 'unwritten', n: 7 } }))).toEqual({ fact: { is: 'unwritten', n: 7 }, needs: true });
    expect(factOf('plans', managers({ plans: { is: 'unapproved', n: 4 } }))).toEqual({ fact: { is: 'unapproved', n: 4 }, needs: true });
    expect(factOf('plans', managers({ plans: { is: 'newer', n: 2 } }))).toEqual({ fact: { is: 'newer', n: 2 }, needs: true });
    expect(factOf('plans', managers({ plans: { is: 'waits' } }))).toEqual({ fact: { is: 'plansWait' }, needs: true });
    expect(factOf('plans', managers({ plans: { is: 'approved' } }))).toEqual({ fact: { is: 'plansApproved' }, needs: false });
    expect(factOf('plans', reader({ plans: { is: 'readable', n: 3 } }))).toEqual({ fact: { is: 'readable', n: 3 }, needs: false });
    expect(factOf('plans', reader({ plans: { is: 'none' } }))).toEqual({ fact: { is: 'noPlans' }, needs: false });
  });

  it('names what the contract waits for, and says when there is none', () => {
    const documents = [{ kind: 'contract' }, { kind: 'annex' }];
    expect(factOf('documents', managers({ documents, missing: [{ name: 'Annex A' }] }))).toEqual({ fact: { is: 'missing', names: ['Annex A'] }, needs: true });
    expect(factOf('documents', managers({ documents: [], missing: [] }))).toEqual({ fact: { is: 'noContract' }, needs: true });
    // What a contract names isn't known before it is read.
    expect(factOf('documents', managers({ documents, missing: [{ name: 'Annex A' }], toRead: { n: 2, contract: true } }))).toEqual({ fact: { is: 'toRead', n: 2 }, needs: true });
    expect(factOf('documents', { ...contract({}), documents, missing: [], toRead: { n: 0, contract: false } })).toEqual({ fact: { is: 'read' }, needs: false });
    expect(factOf('documents', managers({ documents, missing: [] }))).toEqual({ fact: { is: 'files', n: 2 }, needs: false });
    expect(factOf('documents', reader({ documents, files: 3 }))).toEqual({ fact: { is: 'files', n: 3 }, needs: false });
    expect(factOf('documents', reader({ documents: [] }))).toBeNull();
  });

  it('counts the work of the Schedule and of the Backlog', () => {
    expect(factOf('schedule', reader({ tasks: { tasks: 28, done: 4, late: 5 } }))).toEqual({ fact: { is: 'tasks', all: 28, done: 4, late: 5 }, needs: true });
    expect(factOf('schedule', managers({ tasks: { tasks: 0, done: 0, late: 0 } }))?.fact).toEqual({ is: 'noTasks' });
    expect(factOf('backlog', reader({ notInSprint: 4 }))).toEqual({ fact: { is: 'backlog', n: 4 }, needs: false });
  });

  it('gives money only what the costs so far say', () => {
    const budget = (forecast: Partial<NonNullable<PlanReads['budget']>['forecast']>) => managers({ budget: { money: { currency: 'SAR', digits: 2 }, forecast: { case: 'forecast', spentMinor: 40650000n, overMinor: 30865385n, ...forecast } } });
    expect(factOf('budget', budget({}))).toEqual({ fact: { is: 'over', minor: '30865385', currency: 'SAR', digits: 2 }, needs: true });
    expect(factOf('budget', budget({ overMinor: 0n }))).toEqual({ fact: { is: 'spent', minor: '40650000', currency: 'SAR', digits: 2 }, needs: false });
    expect(factOf('budget', budget({ case: 'too_early', overMinor: null }))?.fact.is).toBe('spent');
    expect(factOf('budget', budget({ case: 'no_lines', spentMinor: 0n, overMinor: null }))?.fact).toEqual({ is: 'noBudget' });
    expect(factOf('budget', budget({ case: 'no_costs', spentMinor: 0n, overMinor: null }))).toEqual({ fact: { is: 'noCosts' }, needs: true });
  });

  it('says who can’t sign in before who has too much planned, and else who is on the team, whoever was removed left out', () => {
    const [here, shut, gone] = [person('dana'), person('yousef', { hasAccount: false }), person('lina', { onProject: false })];
    const weeks = { weeks: [{ start: '2027-03-07' }], people: [{ personId: 'dana', cells: [{ assignedDays: 8, capacityDays: 5, taskIds: [] }] }] } as unknown as NonNullable<PlanReads['crew']>['weeks'];
    const crew = (invites: boolean, parties: Party[], load: typeof weeks = null) => managers({ crew: { parties, invites, weeks: load } });
    expect(factOf('team', crew(true, [party([here, shut, gone])]))).toEqual({ fact: { is: 'shut', n: 1 }, needs: true });
    // It is said to whoever can bring them in, and to nobody else.
    expect(factOf('team', crew(false, [party([here, shut, gone]), party([gone])]))).toEqual({ fact: { is: 'team', people: 2, parties: 1 }, needs: false });
    expect(factOf('team', crew(true, [party([here, gone])]))).toEqual({ fact: { is: 'alone' }, needs: false });
    expect(factOf('team', crew(true, [party([here, person('omar')])], weeks))).toEqual({ fact: { is: 'tooMuch', n: 1 }, needs: true });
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

  it('says on one line what needs somebody on its page and on those that stand in it, and leads to where it is said', () => {
    const pages = ['schedule', 'contract', 'documents', 'team', 'stakeholders', 'risks', 'rehearsal'].map((key) => ({ key, href: `/plan/${key}` }));
    const on = (key: string, reads: PlanReads, of = pages) => saidOn(of.find((page) => page.key === key)!, of, reads).map(({ fact, href }) => [fact.is, href]);
    const files = { documents: [{ kind: 'contract' }], missing: [{ name: 'Annex A' }] };
    expect(on('contract', { ...contract({ undated: 13 }), ...files })).toEqual([['toDate', '/plan/contract'], ['missing', '/plan/documents']]);
    expect(on('contract', { ...contract({}), ...files })).toEqual([['missing', '/plan/documents']]);
    // Where nothing needs anybody, a page speaks for itself alone.
    expect(on('contract', { ...contract({}), documents: files.documents, missing: [] })).toEqual([]);
    expect(on('team', managers({ gaps: gaps('party_not_reached'), crew: { parties: [party([person('a'), person('b')])], invites: true, weeks: null } }))).toEqual([['unreached', '/plan/stakeholders']]);
    // The rehearsal room is opened from the head of Risks, where the same count stands.
    expect(on('risks', managers({ rehearsal: { waiting: false, ways: [{ answer: null }] } }))).toEqual([['ways', '/plan/risks']]);
    expect(on('risks', managers({ rehearsal: null }))).toEqual([]);
    // Whoever reads no Contract has Documents as a line of its own.
    expect(on('documents', reader({ files: 2 }), pages.filter(({ key }) => key !== 'contract'))).toEqual([['files', '/plan/documents']]);
  });

  it('says nothing of a page it has read nothing for', () => {
    for (const page of ['contract', 'scope', 'plans', 'documents', 'schedule', 'backlog', 'budget', 'stakeholders', 'team', 'risks', 'rehearsal', 'decisions', 'whatIf', 'today']) expect(factOf(page, reader({})), page).toBeNull();
  });
});
