import { describe, expect, it } from 'vitest';
import { ar, en } from '@almodeer/i18n';
import { emptyFields, entryNeedsAttention, type RegisterKind } from '@almodeer/domain';
import { checksBySubject, deliverableSteps, risksInOrder } from './compute';
import type { Check, DeliverablesData, Entry } from './data';
import { entryChangeLines, personWord, rowChangeLines } from './words';

const W = { m: en, locale: 'en' as const };
const yousef = { id: 'p-yousef', name: 'Yousef Karim', onProject: true };
const left = { id: 'p-left', name: 'Former colleague', onProject: false };

/** An entry as the server returns it, with only what a test names set. */
function entry(over: Partial<Entry> & { kind: RegisterKind; id: string }): Entry {
  return {
    number: 1,
    label: 'R1',
    title: over.id,
    description: null,
    owner: yousef,
    named: [],
    verifier: null,
    onPerson: null,
    status: over.kind === 'benefit' ? 'planned' : 'open',
    open: true,
    raisedOn: '2027-03-01',
    reviewOn: null,
    lastReviewedOn: null,
    closedOn: null,
    note: null,
    fields: emptyFields(over.kind),
    refs: [],
    state: 'confirmed',
    origin: 'manager',
    why: null,
    sharing: 'internal',
    version: 1,
    dueOn: null,
    pastItsDate: false,
    asksIfHeld: false,
    needsAttention: over.kind === 'risk' ? false : null,
    canSetStatus: true,
    ...over,
  } as Entry;
}

const risk = (id: string, likelihood: number | string | null, impact: number | string | null, over: Partial<Entry> = {}) =>
  entry({ id, kind: 'risk', fields: { ...emptyFields('risk'), likelihood, impact, response: 'A response.' } as Entry['fields'], ...over });

describe('the risks in their order (docs/spaces-and-registers.md section 6.2)', () => {
  const risks = [
    risk('testing', 4, 4, { needsAttention: true }),
    risk('carried', 'high', 'medium'),
    risk('unrated', null, null),
    risk('closed', 5, 5, { open: false, status: 'closed' }),
    risk('lonely', 2, 4, { owner: null, needsAttention: true }),
  ];

  it('lists the open risks that need attention first, then by impact and likelihood, the closed last', () => {
    expect(risksInOrder(risks).map((r) => r.id)).toEqual(['testing', 'lonely', 'carried', 'unrated', 'closed']);
  });
});

describe('the RAID log (sections 6.2 and 6.4)', () => {
  const entries = [
    risk('r', 4, 4, { needsAttention: true }),
    entry({ id: 'a-late', kind: 'assumption', pastItsDate: true, dueOn: '2027-01-10' }),
    entry({ id: 'a-later', kind: 'assumption', dueOn: '2027-06-07', verifier: yousef }),
    entry({ id: 'a-asks', kind: 'assumption', dueOn: '2027-01-12', verifier: yousef, asksIfHeld: true }),
    entry({ id: 'i-no-owner', kind: 'issue', owner: null }),
    entry({ id: 'i-left', kind: 'issue', owner: left }),
    entry({ id: 'd-met', kind: 'dependency', open: false, status: 'met' }),
  ];

  it('needs attention when past its date, when it asks whether it held, with no one to answer for it, or a risk by the fixed rule', () => {
    expect(entries.filter(entryNeedsAttention).map((e) => e.id)).toEqual(['r', 'a-late', 'a-asks', 'i-no-owner', 'i-left']);
  });
});

describe('how an entry reads', () => {
  it('says beside a person’s name that they left the project, and says when there is no owner', () => {
    expect(personWord(W, yousef)).toBe('Yousef Karim');
    expect(personWord(W, left)).toBe('Former colleague (No longer on the project)');
    expect(personWord(W, null)).toBe('No owner');
  });
});

const check = (over: Partial<Check> & { id: string; subjectKey: string }): Check =>
  ({ subjectKind: 'deliverable', subject: over.subjectKey, check: over.id, criterion: null, status: 'not_checked', evidenceNote: null, hasEvidence: false, checkedBy: null, checkedOn: null, state: 'confirmed', origin: 'manager', version: 1, ...over }) as Check;

describe('the quality and acceptance checklist (section 6.11)', () => {
  const base = { taskId: null, taskName: null, hasCriteria: false, deliveredOn: null, reviewEnds: null, acceptedOn: null, acceptedBy: null, bySilence: false };
  const deliverables = [
    { ...base, factId: 'f1', key: 'design', taskId: 't-sdd', label: 'Solution design document', deliveredOn: '2027-02-20', acceptedOn: '2027-03-05' },
    { ...base, factId: 'f2', key: 'training', label: 'Training materials' },
  ] as DeliverablesData['deliverables'];
  const checks = [check({ id: 'signed', subjectKey: 'deliverable:design', status: 'passed' }), check({ id: 'rehearsed', subjectKey: 'deliverable:training' }), check({ id: 'n/a', subjectKey: 'deliverable:training', status: 'not_applicable' })];

  it('works out each deliverable’s four steps: criteria set, checks done, delivered, accepted', () => {
    const steps = deliverableSteps(deliverables, checks);
    expect(steps.map((s) => [s.key, s.done, s.passed])).toEqual([
      ['design', { criteria: true, checks: true, delivered: true, accepted: true }, 1],
      ['training', { criteria: true, checks: false, delivered: false, accepted: false }, 0],
    ]);
    expect(deliverableSteps(deliverables, [])[1]!.done.criteria).toBe(false);
    // A criterion the contract ties to it is criteria set, whether or not a check carries it yet.
    expect(deliverableSteps([{ ...deliverables[1]!, hasCriteria: true }], [])[0]!.done).toMatchObject({ criteria: true, checks: false });
    // Without a task in the plan, whether it was delivered or accepted is not known, which is not "not yet".
    expect(steps.map((s) => s.known)).toEqual([
      { criteria: true, checks: true, delivered: true, accepted: true },
      { criteria: true, checks: true, delivered: false, accepted: false },
    ]);
  });

  it('groups the checks by what they check, for those who read the checks alone', () => {
    expect(checksBySubject(checks).map((g) => [g.key, g.checks.length])).toEqual([
      ['deliverable:design', 1],
      ['deliverable:training', 2],
    ]);
  });
});

describe('a proposed change, beside the entry as it reads now (docs/spaces-and-registers.md section 8)', () => {
  const names = new Map([
    ['p-layla', 'Layla Haddad'],
    ['party-qamar', 'Qamar Health Cluster'],
  ]);
  const approval = entry({
    id: 'approval',
    kind: 'dependency',
    title: 'The client’s written approval of the hosting company.',
    owner: null,
    fields: { ...emptyFields('dependency'), onPartyId: 'party-qamar', needed: 'The client’s written approval of the hosting company.', neededBy: '2027-03-15', direction: 'we_wait' } as Entry['fields'],
  });

  it('names a proposed owner, and says what the entry holds now', () => {
    expect(entryChangeLines(W, approval, { owner_person_id: 'p-layla' }, names)).toEqual([{ key: 'owner_person_id', label: 'Owner', now: 'No owner', proposed: 'Layla Haddad' }]);
  });

  it('lists only the fields a change touches, each by its label and in words', () => {
    const fields = { ...(approval.fields as Record<string, unknown>), needed: 'The client’s written approval of Bayan Hosting as the hosting company.', neededBy: '2027-03-22' };
    expect(entryChangeLines(W, approval, { fields }, names)).toEqual([
      { key: 'fields.needed', label: 'What is needed', now: 'The client’s written approval of the hosting company.', proposed: 'The client’s written approval of Bayan Hosting as the hosting company.' },
      { key: 'fields.neededBy', label: 'Needed by', now: '15 Mar 2027', proposed: '22 Mar 2027' },
    ]);
  });

  it('words a status, a rating and a party, and leaves out what stays as it is', () => {
    const r = risk('hosting', 3, 4);
    expect(entryChangeLines(W, r, { status: 'happened', fields: { ...(r.fields as Record<string, unknown>), likelihood: 5 } }, names)).toEqual([
      { key: 'status', label: 'Status', now: 'Open', proposed: 'Happened' },
      { key: 'fields.likelihood', label: 'Likelihood', now: 'Possible', proposed: 'Almost certain' },
    ]);
    expect(entryChangeLines(W, approval, { fields: approval.fields, status: 'open' }, names)).toEqual([]);
    expect(entryChangeLines(W, approval, { fields: { ...(approval.fields as Record<string, unknown>), direction: 'they_wait', onPartyId: null } }, names)).toEqual([
      { key: 'fields.onPartyId', label: 'On which party', now: 'Qamar Health Cluster', proposed: 'None' },
      { key: 'fields.direction', label: 'Direction', now: 'We wait on them', proposed: 'They wait on us' },
    ]);
  });

  it('names who a change is to, and never calls someone who has left nobody', () => {
    expect(entryChangeLines(W, approval, { owner_person_id: 'p-gone' }, names)).toEqual([{ key: 'owner_person_id', label: 'Owner', now: 'No owner', proposed: 'No longer on the project' }]);
  });

  const A = { m: ar, locale: 'ar' as const };

  it('words a letter of the responsibilities with what it means, in both languages', () => {
    const letter = { now: { letter: 'C' }, changes: { letter: 'R' } };
    expect(rowChangeLines(W, letter, names)).toEqual([{ key: 'letter', label: null, now: 'C, Is asked', proposed: 'R, Does the work' }]);
    expect(rowChangeLines(A, letter, names)).toEqual([{ key: 'letter', label: null, now: 'C، يُستشار', proposed: 'R، المنفّذ' }]);
  });

  it('names the fields and the people of a stakeholder and of a message, with who it is for on one line', () => {
    const person = { now: { role: null, influence: 'medium', interest: 'low', relationship_owner_id: null }, changes: { influence: 'high', relationship_owner_id: 'p-layla' } };
    expect(rowChangeLines(W, person, names)).toEqual([
      { key: 'influence', label: 'Influence', now: 'Medium', proposed: 'High' },
      { key: 'relationship_owner_id', label: 'Relationship owner', now: 'None', proposed: 'Layla Haddad' },
    ]);
    const message = { now: { what: 'Weekly report', audience_party_id: null, audience_group: 'Clinic staff', owner_person_id: null, frequency: 'Weekly' }, changes: { audience_party_id: 'party-qamar', audience_group: null, owner_person_id: 'p-layla', frequency: 'Weekly' } };
    expect(rowChangeLines(W, message, names)).toEqual([
      { key: 'audience', label: 'Audience', now: 'Clinic staff', proposed: 'Qamar Health Cluster' },
      { key: 'owner_person_id', label: 'Owner', now: 'No owner', proposed: 'Layla Haddad' },
    ]);
    // No column's own name is ever read, in either language.
    for (const w of [W, A]) for (const line of [...rowChangeLines(w, person, names), ...rowChangeLines(w, message, names)]) expect(`${line.label} ${line.now} ${line.proposed}`).not.toMatch(/_|null|undefined/);
  });
});
