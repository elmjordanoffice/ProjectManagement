import { describe, expect, it } from 'vitest';
import { en } from '@almodeer/i18n';
import { emptyFields, entryNeedsAttention, type RegisterKind } from '@almodeer/domain';
import {
  checksBySubject,
  datedMessages,
  deliverableSteps,
  mapRisks,
  matrixGaps,
  matrixRows,
  messageLanes,
  raidInOrder,
  raidParts,
  risksInOrder,
  stakeholderGroups,
  unreachedParties,
} from './compute';
import type { Check, DeliverablesData, Entry, Item, Letter, StakeholderRow } from './data';
import { dueWord, entryChangeLines, entryFlag, entryLine, personWord, writtenTitle } from './words';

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

describe('the risks on the map (docs/spaces-and-registers.md section 6.2)', () => {
  const risks = [
    risk('testing', 4, 4, { needsAttention: true }),
    risk('carried', 'high', 'medium'),
    risk('unrated', null, null),
    risk('closed', 5, 5, { open: false, status: 'closed' }),
    risk('lonely', 2, 4, { owner: null, needsAttention: true }),
  ];

  it('places every open rated risk on the phone’s folded map, a three-level rating included', () => {
    const { placed, unrated } = mapRisks(risks, 3);
    expect(placed.map((r) => r.id)).toEqual(['testing', 'carried', 'lonely']);
    // A three-level rating sits where the five-point scale folds back into it.
    expect(placed.find((r) => r.id === 'carried')).toMatchObject({ likelihood: 5, impact: 3 });
    expect(unrated.map((r) => r.id)).toEqual(['unrated']);
    expect(placed.find((r) => r.id === 'lonely')!.incomplete).toBe(true);
  });

  it('leaves a three-level rating beside the 5 by 5 map until someone rates it on five points', () => {
    const { placed, threeLevel } = mapRisks(risks, 5);
    expect(placed.map((r) => r.id)).toEqual(['testing', 'lonely']);
    expect(threeLevel.map((r) => r.id)).toEqual(['carried']);
  });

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

  it('splits each kind into past its date, needing attention otherwise and the rest', () => {
    expect(raidParts(entries, ['risk', 'assumption', 'issue', 'dependency'])).toEqual([
      { kind: 'risk', total: 1, late: 0, attention: 1, rest: 0 },
      { kind: 'assumption', total: 3, late: 1, attention: 1, rest: 1 },
      { kind: 'issue', total: 2, late: 0, attention: 2, rest: 0 },
      { kind: 'dependency', total: 0, late: 0, attention: 0, rest: 0 },
    ]);
  });

  it('lists the open entries, those needing attention first, then by their date', () => {
    expect(raidInOrder(entries).map((e) => e.id)).toEqual(['a-late', 'a-asks', 'r', 'i-no-owner', 'i-left', 'a-later']);
  });

});

describe('how an entry reads', () => {
  it('names its number, its rating, its owner and the date that matters', () => {
    expect(entryLine(W, risk('r', 4, 5, { reviewOn: '2027-03-15', dueOn: '2027-03-15' }))).toBe('R1 · Likely · Severe · Yousef Karim · Review on 15 Mar 2027');
    expect(entryLine(W, risk('r', null, null))).toBe('R1 · Not rated yet · Yousef Karim');
    expect(dueWord(W, { kind: 'assumption', dueOn: '2027-01-10' })).toBe('Verify by 10 Jan 2027');
    expect(dueWord(W, { kind: 'lesson', dueOn: '2027-01-10' })).toBeNull();
    expect(personWord(W, left)).toBe('Former colleague (No longer on the project)');
    expect(personWord(W, null)).toBe('No owner');
  });

  it('says who can verify an assumption, which has no owner, and that its work is done instead of a date gone by', () => {
    const a = entry({ id: 'a', kind: 'assumption', label: 'A3', owner: null, verifier: yousef, dueOn: '2027-06-07' });
    expect(entryLine(W, a)).toBe('A3 · Yousef Karim can verify it · Verify by 7 Jun 2027');
    expect(entryLine(W, { ...a, verifier: null })).toBe('A3 · No one named to verify it · Verify by 7 Jun 2027');
    const asks = { ...a, dueOn: '2027-01-10', asksIfHeld: true };
    expect(entryLine(W, asks)).toBe('A3 · Yousef Karim can verify it · The work that rests on it is done');
    expect(entryFlag(W, asks, true)).toBe('Did it hold?');
  });

  it('flags a date passed first, as late,, then needing attention, then a status that is no longer open', () => {
    expect(entryFlag(W, entry({ id: 'x', kind: 'issue', pastItsDate: true }), true)).toBe('Late');
    expect(entryFlag(W, entry({ id: 'x', kind: 'issue' }), true)).toBe('Needs attention');
    expect(entryFlag(W, entry({ id: 'x', kind: 'assumption', open: false, status: 'confirmed' }), false)).toBe('Verified');
    expect(entryFlag(W, entry({ id: 'x', kind: 'issue' }), false)).toBeNull();
  });

  it('isolates written words used as an Arabic sheet’s title', () => {
    expect(writtenTitle(W, 'R3 · Hosting.')).toBe('R3 · Hosting.');
    expect(writtenTitle({ ...W, locale: 'ar' }, 'R3 · Hosting.')).toBe('⁨R3 · Hosting.⁩');
  });
});

const letter = (subjectKey: string, subject: string, person: { id: string; name: string; onProject: boolean }, l: Letter['letter'], kind: Letter['subjectKind'] = 'deliverable'): Letter =>
  ({ id: `${subjectKey}-${person.id}-${l}`, subjectKind: kind, subjectKey, subject, taskId: null, person, letter: l, state: 'confirmed', origin: 'manager', why: null, version: 1 }) as Letter;

describe('the responsibility matrix (section 6.1)', () => {
  const deliverables = [
    { factId: 'f1', key: 'design', label: 'Solution design document' },
    { factId: 'f2', key: 'training', label: 'Training materials' },
    { factId: 'f3', key: 'handbook', label: 'Operations handbook' },
  ] as DeliverablesData['deliverables'];
  const layla = { id: 'p-layla', name: 'Layla Haddad', onProject: true };
  const onProject = new Set(['p-layla', 'p-yousef']);

  it('makes every confirmed deliverable a row, with letters or without, and an activity a row once it has a letter', () => {
    const rows = matrixRows(deliverables, [letter('deliverable:design', 'Solution design document', layla, 'A'), letter('activity:report', 'Progress report', layla, 'A', 'activity')], onProject);
    expect(rows.map((r) => r.subject)).toEqual(['Operations handbook', 'Training materials', 'Solution design document', 'Progress report']);
  });

  it('marks rows with nobody accountable on the project, or more than one, and puts them first', () => {
    const rows = matrixRows(
      deliverables,
      [
        letter('deliverable:design', 'Solution design document', layla, 'A'),
        letter('deliverable:design', 'Solution design document', yousef, 'A'),
        letter('deliverable:training', 'Training materials', left, 'A'),
        letter('deliverable:handbook', 'Operations handbook', yousef, 'A'),
      ],
      onProject,
    );
    expect(rows.map((r) => [r.subject, r.gap])).toEqual([
      ['Solution design document', 'several'],
      ['Training materials', 'none'],
      ['Operations handbook', null],
    ]);
    expect(matrixGaps(rows)).toBe(2);
  });

  it('raises no gap while nobody has given a letter: the matrix checks wait for the matrix', () => {
    expect(matrixGaps(matrixRows(deliverables, [], onProject))).toBe(0);
  });

  it('builds the rows from the letters alone for someone who reads no contract fact', () => {
    expect(matrixRows(null, [letter('deliverable:design', 'Solution design document', layla, 'A')], onProject).map((r) => r.subject)).toEqual(['Solution design document']);
  });
});

const stakeholder = (over: Partial<StakeholderRow> & { id: string }): StakeholderRow =>
  ({
    person: { id: `p-${over.id}`, name: over.id, onProject: true },
    groupName: null,
    partyId: 'client',
    partyName: 'Qamar Health Cluster',
    ourSide: false,
    role: null,
    influence: null,
    interest: null,
    quarter: null,
    relationshipOwner: null,
    state: 'confirmed',
    origin: 'team',
    why: null,
    version: 1,
    assessment: null,
    ...over,
  }) as StakeholderRow;

describe('the stakeholder register (section 6.3)', () => {
  const rows = [
    stakeholder({ id: 'Salma Rahman', influence: 'high', interest: 'high', quarter: 'manage_closely', assessment: { id: 'a', attitude: 'supportive', engagementNow: 'medium', engagementWanted: 'high', needs: null, approach: null, assessedBy: 'Layla Haddad', assessedOn: '2027-03-01' } }),
    stakeholder({ id: 'Khalid Mansour', influence: 'medium', interest: 'low', quarter: 'watch' }),
    stakeholder({ id: 'Hana Aziz', ourSide: true, partyId: 'us', partyName: 'Sarab Systems' }),
  ];

  it('places the rated, names who to manage closely, and lists the rest as not on the map', () => {
    const g = stakeholderGroups(rows, true);
    expect(g.placed.map((s) => s.id)).toEqual(['Salma Rahman', 'Khalid Mansour']);
    expect(g.closely.map((s) => s.id)).toEqual(['Salma Rahman']);
    expect(g.notOnMap.map((s) => s.id)).toEqual(['Hana Aziz']);
    expect(g.lessEngaged).toBe(1);
  });

  it('counts nobody less engaged for anyone but the managers, who alone read the assessments', () => {
    expect(stakeholderGroups(rows, false).lessEngaged).toBeNull();
  });
});

const item = (over: Partial<Item> & { id: string }): Item =>
  ({
    what: over.id,
    audiencePartyId: null,
    audiencePartyName: null,
    audienceGroup: null,
    purpose: null,
    frequency: null,
    channel: null,
    owner: null,
    named: [],
    kind: null,
    language: null,
    obligation: null,
    state: 'confirmed',
    origin: 'manager',
    why: null,
    sharing: 'internal',
    version: 1,
    ...over,
  }) as Item;

describe('the communication plan (section 6.8)', () => {
  const items = [
    item({ id: 'report', audiencePartyId: 'client', audiencePartyName: 'Qamar Health Cluster' }),
    item({ id: 'steering', audienceGroup: 'Sponsors on both sides' }),
    item({ id: 'breach', audiencePartyId: 'client', audiencePartyName: 'Qamar Health Cluster' }),
  ];
  const parties = [
    { id: 'us', name: 'Sarab Systems', ourSide: true },
    { id: 'client', name: 'Qamar Health Cluster', ourSide: false },
    { id: 'vendor', name: 'Bayan Hosting', ourSide: false },
  ];

  it('names each party other than our own that no message reaches', () => {
    expect(unreachedParties(items, parties)).toEqual(['Bayan Hosting']);
  });

  it('orders the dated messages soonest first and lays them in lanes by audience', () => {
    const dated = datedMessages(items, { report: { nextOn: '2027-03-11' }, steering: { nextOn: '2027-03-31' }, breach: { nextOn: null } });
    expect(dated.map((d) => d.item.id)).toEqual(['report', 'steering']);
    expect(messageLanes(dated)).toEqual([
      { key: 'Qamar Health Cluster', marks: [{ id: 'report', on: '2027-03-11' }] },
      { key: 'Sponsors on both sides', marks: [{ id: 'steering', on: '2027-03-31' }] },
    ]);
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
});
