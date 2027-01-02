import { describe, expect, it } from 'vitest';
import { byOwedDay, callOwed, callQuestion, callTopics, type AskedDelivery, type OwedInput, type TopicsInput } from './callBrief';
import type { OpenQuestion } from './matters';
import type { CommitmentOwner } from './commitments';

const QAMAR = 'qamar';
const owner = (personId: string): CommitmentOwner => ({ personId, confidence: 'at_risk', checkedOn: '2027-03-01', raisedOn: null, expectedOn: null, stale: false, note: 'Waiting for the interfaces', recordedBy: null });
const work = (taskId: string, due: string, over: Partial<OwedInput['commitments'][number]> = {}): OwedInput['commitments'][number] => ({
  taskId, name: taskId, due, dueSource: 'baseline', otherDue: null, overdue: false, heldUp: false, kept: false, inProgressSince: null, owners: [owner('yousef')], owedToPartyId: QAMAR, ...over,
});
const owed = (over: Partial<OwedInput> = {}) =>
  callOwed({ owedTo: new Set([QAMAR]), parties: new Set([QAMAR]), people: new Set(['salma']), commitments: [], contractDates: new Map(), dependencies: [], ...over });

describe('what each side owes, on the brief for a call', () => {
  it('gives the contract’s date with its clause, both dates while two are open, and the Schedule’s own for the rest', () => {
    const { weOwe } = owed({
      commitments: [work('Release', '2027-06-15'), work('Handover', '2027-09-26'), work('Design accepted', '2027-03-07', { overdue: true })],
      contractDates: new Map([
        ['Release', [{ date: '2027-06-15', source: 'Clause 4.3' }, { date: '2027-06-22', source: 'Annex B, M4' }]],
        ['Design accepted', [{ date: '2027-03-07', source: 'Annex B, M2' }]],
        ['Handover', []],
      ]),
    });
    expect(weOwe.map((r) => [r.name, r.on, r.other, r.from])).toEqual([
      ['Design accepted', '2027-03-07', null, { kind: 'contract', source: 'Annex B, M2' }],
      ['Release', '2027-06-15', { on: '2027-06-22', source: 'Annex B, M4' }, { kind: 'contract', source: 'Clause 4.3' }],
      ['Handover', '2027-09-26', null, { kind: 'schedule' }],
    ]);
  });

  it('keeps what we delivered in what we owe, with its day, and leaves what they delivered out of what they owe (E168)', () => {
    const delivered = { on: '2027-03-09', daysAfter: 2 };
    const { weOwe, theyOwe } = owed({
      commitments: [work('Design accepted', '2027-03-07', { delivered }), work('Handover', '2027-09-26'), work('Test data', '2027-05-23', { owners: [owner('salma')], owedToPartyId: null, delivered })],
      contractDates: new Map(),
    });
    expect(weOwe.map((r) => [r.name, r.delivered])).toEqual([['Design accepted', delivered], ['Handover', undefined]]);
    expect(theyOwe).toEqual([]);
  });

  it('says to the client what their own page says: the contract’s day or both, the day first agreed, and no day where all we have is our plan of today', () => {
    const commitments = [
      work('Handover', '2027-09-26'),
      work('Extra report', '2027-04-01', { dueSource: 'plan' }),
      work('Release', '2027-06-15', { dueSource: 'deadline', otherDue: '2027-06-22' }),
      work('Security statement', '2027-05-02', { dueSource: 'deadline' }),
    ];
    const contractDates = new Map([['Release', [{ date: '2027-06-15', source: 'Clause 4.3' }, { date: '2027-06-22', source: 'Annex B, M4' }]], ['Security statement', []], ['Handover', []], ['Extra report', []]]);
    const rows = (over: Partial<OwedInput>) => owed({ commitments, contractDates, asked: new Map(), ...over }).weOwe.map((r) => [r.name, r.on, r.other?.on ?? null, r.from]);
    expect(rows({})).toEqual([
      ['Security statement', '2027-05-02', null, { kind: 'contract', source: null }],
      ['Release', '2027-06-15', '2027-06-22', { kind: 'contract', source: 'Clause 4.3' }],
      ['Handover', '2027-09-26', null, { kind: 'agreed' }],
      ['Extra report', null, null, { kind: 'undated' }],
    ]);
    // A vendor reads the same days, and isn't told that the client's contract sets them.
    expect(rows({ contractDates: null }).map(([name, on, , from]) => [name, on, from])).toEqual([
      ['Security statement', '2027-05-02', { kind: 'schedule' }],
      ['Release', '2027-06-15', { kind: 'schedule' }],
      ['Handover', '2027-09-26', { kind: 'agreed' }],
      ['Extra report', null, { kind: 'undated' }],
    ]);
  });

  it('tells the client of a delivery only once they were asked to answer it, and of the last day to answer, never how late it was', () => {
    const commitments = [work('Design accepted', '2027-03-07', { delivered: { on: '2027-03-09', daysAfter: 2, to: 'client' } })];
    const told = (asked: ReadonlyMap<string, AskedDelivery>) => owed({ commitments, asked }).weOwe[0]!;
    expect(told(new Map())).toEqual({ kind: 'task', id: 'Design accepted', name: 'Design accepted', label: null, on: '2027-03-07', other: null, from: { kind: 'agreed' } });
    expect(told(new Map([['Design accepted', { on: '2027-03-09', answerBy: '2027-03-23' }]]))).toMatchObject({ on: '2027-03-07', asked: { on: '2027-03-09', answerBy: '2027-03-23' } });
  });

  it('has the contract’s own day of a piece due on a day off, but for a vendor, who isn’t told that the contract sets it', () => {
    const off = { on: '2027-05-15', by: '2027-05-13', holiday: false };
    const commitments = [work('Production environment ready', '2027-05-13', { dueSource: 'deadline', off })];
    const contractDates = new Map([['Production environment ready', [{ date: '2027-05-13', source: 'Annex B, B.5' }]]]);
    const row = (over: Partial<OwedInput>) => owed({ commitments, contractDates, ...over }).weOwe[0]!;
    expect([row({}), row({ asked: new Map() })]).toEqual([expect.objectContaining({ on: '2027-05-13', off }), expect.objectContaining({ on: '2027-05-13', off })]);
    const vendor = row({ asked: new Map(), contractDates: null });
    expect([vendor.on, 'off' in vendor]).toEqual(['2027-05-13', false]);
  });

  it('gives an item of continuous flow with no date of its own no day, and puts what has none last', () => {
    const { weOwe } = owed({ commitments: [work('Answer the questions', '2027-03-10', { dueSource: 'plan', inProgressSince: '2027-03-02' }), work('Handover', '2027-09-26')] });
    expect([...weOwe].reverse().sort(byOwedDay).map((r) => [r.name, r.on])).toEqual([['Handover', '2027-09-26'], ['Answer the questions', null]]);
  });

  it('holds the client’s own work and the dependencies on them, and leaves out what waits for late work of ours', () => {
    const { weOwe, theyOwe } = owed({
      commitments: [
        work('Test data', '2027-05-23', { owners: [owner('salma')], owedToPartyId: null }),
        work('Design review', '2027-02-28', { owners: [owner('salma')], owedToPartyId: null, overdue: true, heldUp: true }),
        work('Name a contact', '2027-03-01', { owners: [owner('salma')], owedToPartyId: null, overdue: true }),
        work('Done', '2027-02-01', { kept: true }),
      ],
      dependencies: [
        { id: 'd1', label: 'D1', title: 'Written approval', neededBy: '2027-03-15', partyId: QAMAR, personId: null },
        { id: 'd2', label: 'D2', title: 'Servers', neededBy: '2027-03-12', partyId: 'bayan', personId: null },
        { id: 'd3', label: 'D3', title: 'A name for the steering committee', neededBy: '2027-03-08', partyId: null, personId: 'salma' },
      ],
    });
    expect(weOwe).toEqual([]);
    expect(theyOwe.map((r) => [r.label, r.name, r.on])).toEqual([
      [null, 'Name a contact', '2027-03-01'],
      ['D3', 'A name for the steering committee', '2027-03-08'],
      ['D1', 'Written approval', '2027-03-15'],
      [null, 'Test data', '2027-05-23'],
    ]);
  });

  it('carries no colleague, no share done, nothing an owner has said and nobody’s lateness', () => {
    const json = JSON.stringify(owed({ commitments: [work('Release', '2027-06-15'), work('Design accepted', '2027-03-07', { overdue: true })] }));
    for (const word of ['yousef', 'at_risk', 'percent', 'Waiting for the interfaces']) expect(json).not.toContain(word);
    expect(json).not.toMatch(/late|overdue/i);
  });
});

describe('a question on the brief for a call', () => {
  const open: OpenQuestion = {
    key: 'question:q1',
    question: { id: 'q1', version: 2, text: 'Is the hosting company approved in writing?', why: 'The production environment waits for it.', said: null },
    findings: [{ id: 'f1', version: 1, title: 'No date for approving', explanation: 'Nothing says when.' }],
    entries: [
      { id: 'r1', kind: 'risk', label: 'R1', title: 'The environment is late', version: 1, dueOn: null, owner: 'Yousef Karim', hasOwner: true },
      { id: 'd1', kind: 'dependency', label: 'D1', title: 'Written approval', version: 3, dueOn: '2027-03-15', owner: 'Yousef Karim', hasOwner: true },
    ],
    ways: [{ id: 'w1', title: 'Hosting is approved seven weeks late' }],
    taskIds: ['hosting'],
    neededBy: '2027-03-15',
    quotes: [],
    options: null,
    dated: null,
    decisionId: null,
  };

  it('keeps what an answer closes and leaves out our risks, their owners and the ways it could fail', () => {
    const q = callQuestion(open);
    expect(q).toMatchObject({ text: 'Is the hosting company approved in writing?', question: { id: 'q1', version: 2 }, findings: [{ id: 'f1', version: 1 }], dependencies: [{ id: 'd1', version: 3, label: 'D1', title: 'Written approval', neededBy: '2027-03-15' }] });
    for (const word of ['Yousef', 'The environment is late', 'seven weeks']) expect(JSON.stringify(q)).not.toContain(word);
  });

  it('is said with the issue’s own words when nobody has put it as a question', () => {
    expect(callQuestion({ ...open, question: null })).toMatchObject({ text: 'No date for approving', why: 'Nothing says when.', question: null });
  });
});

describe('what the client is likely to raise', () => {
  const topics = (over: Partial<TopicsInput> = {}) =>
    callTopics({
      clientName: 'Qamar Health Cluster',
      clientPeople: new Set(['salma']),
      clientPartyId: QAMAR,
      asked: new Map(),
      commitments: [
        {
          taskId: 'review', name: 'Client review of the design', overdue: true, heldUp: true, kept: false, owners: [owner('salma')], owedToPartyId: null,
          heldUpBy: [{ taskId: 'prototype', name: 'Prototype', owners: ['noor'], daysLate: 24 }, { taskId: 'design', name: 'Solution design', owners: ['yousef'], daysLate: 28 }],
        },
      ],
      planned: new Map([['review', { start: '2027-03-22', finish: '2027-04-04', workingDays: 10 }], ['design', { start: '2027-01-24', finish: '2027-03-17', workingDays: 20 }], ['prototype', { start: '2027-01-21', finish: '2027-03-21', workingDays: 15 }]]),
      reviewPeriods: [{ days: null, clause: '11.2' }, { days: 10, clause: '7.1' }],
      sponsorAsks: [
        { decisionId: 'spec', question: 'Ask Qamar for the interface specification.', decideBy: '2027-03-24' },
        { decisionId: 'developer', question: 'Add a second developer for eight weeks.', decideBy: '2027-03-15' },
      ],
      keyDate: { name: 'Go-live', contract: '2027-08-31', source: 'Clause 4.4', dates: { earliest: '2027-09-26', likely: '2027-12-08' } },
      kept: [
        { id: 'holidays', name: 'Holidays', dates: { earliest: '2027-10-03', likely: '2027-12-15' } },
        { id: 'early', name: 'Start the build early', dates: { earliest: '2027-08-31', likely: '2027-11-03' } },
      ],
      ...over,
    });

  it('gives the days their review would run, the clause that gives them as many, and the work of ours it waits for', () => {
    expect(topics().reviews).toEqual([
      { taskId: 'review', name: 'Client review of the design', start: '2027-03-22', finish: '2027-04-04', workingDays: 10, clause: '7.1', after: [{ taskId: 'design', name: 'Solution design', finish: '2027-03-17' }, { taskId: 'prototype', name: 'Prototype', finish: '2027-03-21' }] },
    ]);
    // A review the plan gives other days than the contract does cites no clause.
    expect(topics({ reviewPeriods: [{ days: 5, clause: '7.1' }] }).reviews[0]!.clause).toBeNull();
  });

  it('says what was delivered to them and waits, with its day, and whether they were asked in the app to answer it', () => {
    const delivered = { on: '2027-03-09', daysAfter: 2, to: 'client' as const };
    const piece = (taskId: string, over: Partial<TopicsInput['commitments'][number]> = {}): TopicsInput['commitments'][number] => ({ taskId, name: taskId, overdue: false, heldUp: false, heldUpBy: [], kept: false, owners: [owner('yousef')], owedToPartyId: QAMAR, ...over });
    const commitments = [piece('Manuals', { delivered }), piece('Design', { delivered: { ...delivered, on: '2027-03-05' } }), piece('Go-live'), piece('Servers', { delivered, owedToPartyId: 'bayan' }), piece('Kick-off', { delivered, kept: true })];
    expect(topics({ commitments, asked: new Map([['Manuals', { on: '2027-03-09', answerBy: '2027-03-23' }]]) }).delivered).toEqual([
      { taskId: 'Design', name: 'Design', on: '2027-03-05', asked: null },
      { taskId: 'Manuals', name: 'Manuals', on: '2027-03-09', asked: { on: '2027-03-09', answerBy: '2027-03-23' } },
    ]);
  });

  it('names the decision with the sponsor that is about the client, and the kept change that brings the key date back', () => {
    const t = topics();
    expect(t.decisions.map((d) => d.decisionId)).toEqual(['spec']);
    expect(t.bringsBack.map((b) => b.name)).toEqual(['Start the build early']);
  });

  it('offers no change where the key date is on the contract’s already, or the contract gives none', () => {
    expect(topics({ keyDate: { name: 'Go-live', contract: '2027-08-31', source: null, dates: { earliest: '2027-08-22', likely: null } } }).bringsBack).toEqual([]);
    expect(topics({ keyDate: { name: 'Go-live', contract: null, source: null, dates: { earliest: '2027-08-22', likely: null } } }).bringsBack).toEqual([]);
    expect(topics({ keyDate: null }).bringsBack).toEqual([]);
    // Delivered and waiting to be accepted: no change moves a day that has been.
    const delivered = { on: '2027-08-30', daysAfter: 0, to: 'client' as const };
    const handedIn = topics({ keyDate: { name: 'Go-live', contract: '2027-08-31', source: null, dates: { earliest: '2027-09-26', likely: null }, delivered } });
    expect([handedIn.keyDate?.delivered, handedIn.bringsBack]).toEqual([delivered, []]);
  });
});
