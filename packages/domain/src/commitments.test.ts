import { describe, expect, it } from 'vitest';
import {
  blockedChains,
  buildCommitments,
  byRisk,
  isAtRisk,
  lowerConfidence,
  peopleLinks,
  whatMattersNow,
  type CheckinInput,
  type CommitmentLinkInput,
  type CommitmentTaskInput,
} from './commitments';
import { briefItemKey, briefRefs, composeBrief, refOfItem, ruleTopic, type MeetingPerson } from './meetingBrief';
import { peopleSignals } from './peopleSignals';

const TODAY = '2027-03-10';
const CLIENT = 'party-client';

function task(id: string, over: Partial<CommitmentTaskInput> = {}): CommitmentTaskInput {
  return {
    id,
    name: `Task ${id}`,
    row: id.charCodeAt(0),
    summary: false,
    milestone: false,
    start: '2027-03-01',
    finish: '2027-03-20',
    deadline: null,
    baselineFinish: null,
    percentComplete: 0,
    status: 'not_started',
    progress: 'on_track',
    critical: false,
    totalSlack: 5,
    assignees: [],
    owedToPartyId: null,
    notes: null,
    ...over,
  };
}

let n = 0;
function checkin(taskId: string, personId: string, confidence: CheckinInput['confidence'], checkedOn: string): CheckinInput {
  n += 1;
  return { id: `c${n}`, taskId, personId, confidence, percent: null, note: null, noteSource: null, checkedOn, createdAt: `2026-12-01T00:00:${String(n).padStart(2, '0')}Z`, recordedBy: null };
}

// Yousef's design (a) feeds Salma's review (b), which feeds the milestone Layla owes the client (c),
// which Tariq's build (d) waits for. Dana's prototype (e) stands alone; Hana's set-up (f) is done;
// (g) has nobody on it; (h) is a summary.
const TASKS: CommitmentTaskInput[] = [
  task('a', { assignees: ['yousef'], finish: '2027-03-05', baselineFinish: '2027-03-05', percentComplete: 60, status: 'in_progress', progress: 'late', critical: true, totalSlack: 0 }),
  task('b', { assignees: ['salma'], finish: '2027-03-19', baselineFinish: '2027-03-19', critical: true, totalSlack: 0 }),
  task('c', { assignees: ['layla'], milestone: true, finish: '2027-03-19', deadline: '2027-03-12', owedToPartyId: CLIENT, critical: true, totalSlack: 0 }),
  task('d', { assignees: ['tariq'], finish: '2027-04-20', critical: true, totalSlack: 0 }),
  task('e', { assignees: ['dana'], finish: '2027-03-25', progress: 'behind' }),
  task('f', { assignees: ['hana'], status: 'done', percentComplete: 100, progress: 'done', finish: '2027-02-01' }),
  task('g', { finish: '2027-03-30' }),
  task('h', { summary: true, assignees: [] }),
  task('i', { assignees: ['tariq', 'yousef'], finish: '2027-04-01' }),
];
const LINKS: CommitmentLinkInput[] = [
  { predecessorId: 'a', successorId: 'b', type: 'FS' },
  { predecessorId: 'b', successorId: 'c', type: 'FS' },
  { predecessorId: 'c', successorId: 'd', type: 'FS' },
  { predecessorId: 'f', successorId: 'e', type: 'FS' },
  { predecessorId: 'g', successorId: 'e', type: 'FS' },
  // A finish-to-finish link limits the end; nothing waits through it.
  { predecessorId: 'e', successorId: 'i', type: 'FF' },
];
const CHECKINS: CheckinInput[] = [
  checkin('a', 'yousef', 'likely', '2027-03-02'),
  checkin('i', 'tariq', 'sure', '2027-03-03'),
  checkin('i', 'yousef', 'at_risk', '2027-03-04'),
  checkin('i', 'yousef', 'at_risk', '2027-03-08'),
  checkin('e', 'dana', 'will_miss', '2027-03-09'),
];

const list = buildCommitments({ today: TODAY, tasks: TASKS, links: LINKS, checkins: CHECKINS, managerPersonId: 'layla' });
const of = (id: string) => list.find((c) => c.taskId === id)!;

describe('commitments from the plan', () => {
  it('is every assigned task that is not a summary', () => {
    expect(list.map((c) => c.taskId).sort()).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'i']);
  });

  it('knows who waits: the people on the tasks that wait for it, or the project manager', () => {
    expect(of('a').waiting).toEqual(['salma']);
    expect(of('b').waiting).toEqual(['layla']);
    expect(of('c').waiting).toEqual(['tariq']);
    expect([of('d').waiting, of('d').waitingSource]).toEqual([['layla'], 'manager']);
    expect(of('a').waitingSource).toBe('linked');
    // Owed to the client, with nobody linked after it: the client waits, not the manager.
    const owed = buildCommitments({ today: TODAY, tasks: [task('x', { assignees: ['yousef'], owedToPartyId: CLIENT })], links: [], checkins: [], managerPersonId: 'layla' });
    expect(owed[0]!.waiting).toEqual([]);
    // The manager's own commitment with nothing after it waits on nobody else.
    const own = buildCommitments({ today: TODAY, tasks: [task('y', { assignees: ['layla'] })], links: [], checkins: [], managerPersonId: 'layla' });
    expect(own[0]!.waiting).toEqual([]);
  });

  it('is due on the contract deadline, else the baseline, else the plan', () => {
    expect([of('c').due, of('c').dueSource]).toEqual(['2027-03-12', 'deadline']);
    expect([of('a').due, of('a').dueSource]).toEqual(['2027-03-05', 'baseline']);
    expect([of('d').due, of('d').dueSource]).toEqual(['2027-04-20', 'plan']);
  });

  it('waits only through finish-to-start and start-to-start links, and only on unfinished commitments', () => {
    expect(of('b').waitsOn).toEqual(['a']);
    expect(of('e').waitsOn).toEqual([]);
    expect(of('i').waitsOn).toEqual([]);
    expect(of('a').waitedOnBy).toEqual(['b']);
  });

  it('counts nobody as waiting whose own task is finished, so the manager waits instead', () => {
    // A start-to-start link: Salma's task started with Yousef's and is already done.
    const tasks = [task('x', { assignees: ['yousef'], status: 'in_progress' }), task('y', { assignees: ['salma'], status: 'done', percentComplete: 100, progress: 'done' })];
    const built = buildCommitments({ today: TODAY, tasks, links: [{ predecessorId: 'x', successorId: 'y', type: 'SS' }], checkins: [], managerPersonId: 'layla' });
    const x = built.find((c) => c.taskId === 'x')!;
    expect([x.waiting, x.waitingSource, x.waitedOnBy]).toEqual([['layla'], 'manager', []]);
    expect(whatMattersNow(built, 'yousef')).toMatchObject({ focus: [], waitingOnMe: [] });
    expect(peopleLinks(built).find((p) => p.personId === 'salma')?.waitsOn ?? []).toEqual([]);
  });

  it('says why each is at risk, the most serious first', () => {
    expect(of('a').reasons).toEqual(['overdue']);
    expect(of('c').reasons).toEqual(['lands_late']);
    expect(of('e').reasons).toEqual(['will_miss', 'behind']);
    expect(of('i').reasons).toEqual(['at_risk']);
    expect(of('b').reasons).toEqual([]);
    expect(of('f')).toMatchObject({ kept: true, reasons: [] });
    expect(isAtRisk(of('f'))).toBe(false);
  });

  it('is only as sure as its least sure owner, and remembers when an owner first said at risk', () => {
    expect(of('i').confidence).toBe('at_risk');
    expect(of('i').owners).toEqual([
      { personId: 'tariq', confidence: 'sure', checkedOn: '2027-03-03', raisedOn: null },
      { personId: 'yousef', confidence: 'at_risk', checkedOn: '2027-03-08', raisedOn: '2027-03-04' },
    ]);
    expect(lowerConfidence('likely', null)).toBe('likely');
    expect(lowerConfidence('likely', 'will_miss')).toBe('will_miss');
  });

  it('ranks overdue first, then what more people wait on, then the soonest due', () => {
    const ranked = list.filter(isAtRisk).sort(byRisk).map((c) => c.taskId);
    expect(ranked).toEqual(['a', 'e', 'c', 'i']);
  });
});

describe('blocked chains', () => {
  it('starts at the root nothing earlier explains, follows what waits on it, and marks everything downstream', () => {
    const chains = blockedChains(list);
    expect(chains).toEqual([{ steps: ['a', 'b', 'c', 'd'], more: 0, downstream: 3 }]);
    expect(['b', 'c', 'd'].map((id) => of(id).blockedBy)).toEqual(['a', 'a', 'a']);
    expect(of('a').blockedBy).toBeNull();
    // c is at risk itself, but its own cause is upstream: it is not a second root.
    expect(chains.some((c) => c.steps[0] === 'c')).toBe(false);
  });

  it('shows at most six steps and counts the rest', () => {
    const tasks = Array.from({ length: 9 }, (_, i) => task(`t${i}`, { assignees: [`p${i}`], row: i, finish: i === 0 ? '2027-03-01' : '2027-05-01' }));
    const links = tasks.slice(1).map((t, i) => ({ predecessorId: tasks[i]!.id, successorId: t.id, type: 'FS' as const }));
    const [chain] = blockedChains(buildCommitments({ today: TODAY, tasks, links, checkins: [], managerPersonId: null }));
    expect(chain!.steps).toHaveLength(6);
    expect([chain!.more, chain!.downstream]).toEqual([3, 8]);
  });
});

describe('what matters now', () => {
  it('puts the most urgent first, says who waits on me and what I wait on', () => {
    const yousef = whatMattersNow(list, 'yousef');
    expect(yousef.next).toBe('a');
    expect(yousef.mine).toEqual(['a', 'i']);
    expect(yousef.focus).toEqual(['a']);
    expect(yousef.waitingOnMe).toEqual([{ personId: 'salma', taskIds: ['a'] }]);
    const tariq = whatMattersNow(list, 'tariq');
    expect(tariq.iWaitOn).toEqual(['c']);
    expect(whatMattersNow(list, 'hana')).toEqual({ next: null, mine: [], focus: [], waitingOnMe: [], iWaitOn: [] });
  });

  it('maps who waits on whom, person by person', () => {
    const salma = peopleLinks(list).find((p) => p.personId === 'salma')!;
    expect(salma).toEqual({ personId: 'salma', owes: ['b'], waitedOnBy: ['layla'], waitsOn: ['yousef'], atRisk: 0 });
    const layla = peopleLinks(list).find((p) => p.personId === 'layla')!;
    expect(layla.waitsOn).toEqual(['salma']);
  });
});

describe('the meeting brief', () => {
  const people: MeetingPerson[] = [
    { id: 'layla', partyId: 'us', partyKind: 'internal' },
    { id: 'yousef', partyId: 'us', partyKind: 'internal' },
    { id: 'tariq', partyId: 'us', partyKind: 'internal' },
    { id: 'dana', partyId: 'us', partyKind: 'internal' },
    { id: 'hana', partyId: 'us', partyKind: 'internal' },
    { id: 'omar', partyId: 'us', partyKind: 'internal' },
    { id: 'salma', partyId: CLIENT, partyKind: 'client' },
  ];
  const obligations = [
    { id: 'o1', owedBy: 'client' as const, kind: 'provide' as const, description: 'Provide test data', dueRule: 'Ten working days before testing', clause: '5.3' },
    { id: 'o2', owedBy: 'supplier' as const, kind: 'report' as const, description: 'Monthly progress report', dueRule: null, clause: '7.1' },
  ];
  const findings = [
    { id: 'f1', kind: 'ambiguity' as const, severity: 'low' as const, title: 'Unclear warranty start' },
    { id: 'f2', kind: 'contradiction' as const, severity: 'high' as const, title: 'Two dates for user acceptance testing' },
  ];
  const parties = [
    { id: 'us', kind: 'internal' as const },
    { id: CLIENT, kind: 'client' as const },
    { id: 'party-sponsor', kind: 'sponsor' as const },
    { id: 'party-vendor', kind: 'vendor' as const },
  ];
  const base = { today: TODAY, managerPersonId: 'layla', sponsorPersonIds: ['omar'], parties, people, commitments: list, obligations, findings };

  it('for the client: what they wait for, what you owe them, what they owe you, open issues', () => {
    const brief = composeBrief({ ...base, with: 'client', partyId: CLIENT });
    expect(brief.sections.waiting).toEqual([{ ref: 'W1', source: 'commitment', taskId: 'a' }]);
    expect(brief.sections.owe).toEqual([
      { ref: 'O1', source: 'commitment', taskId: 'c' },
      { ref: 'O2', source: 'obligation', itemId: 'o2' },
    ]);
    expect(brief.sections.theyOwe).toEqual([
      { ref: 'T1', source: 'commitment', taskId: 'b' },
      { ref: 'T2', source: 'obligation', itemId: 'o1' },
    ]);
    expect(brief.sections.decisions.map((d) => d.ref)).toEqual(['D1', 'D2']);
    expect(brief.sections.decisions[0]).toEqual({ ref: 'D1', source: 'finding', findingId: 'f2' });
    expect(briefRefs(brief)).toEqual(new Set(['W1', 'O1', 'O2', 'T1', 'T2', 'D1', 'D2']));
    expect(ruleTopic(brief, list)).toEqual({ ref: 'W1', rule: 'owed_late' });
  });

  it('for the team: what reaches them from outside and from you, what they owe soon, and what someone says will miss', () => {
    const brief = composeBrief({ ...base, with: 'team', partyId: null });
    expect(brief.sections.waiting.map((i) => i.source === 'commitment' && i.taskId)).toEqual([]);
    expect(brief.sections.owe.map((i) => i.source === 'commitment' && i.taskId)).toEqual(['c']);
    expect(brief.sections.theyOwe.map((i) => i.source === 'commitment' && i.taskId)).toEqual(['a', 'e', 'i']);
    expect(brief.sections.decisions.map((i) => (i.source === 'finding' ? i.findingId : i.source === 'commitment' ? i.taskId : null))).toEqual(['f2', 'f1', 'e']);
  });

  it('for the sponsor: what is owed to the sponsor’s own party, even when nobody of that party is on the project', () => {
    const report = task('r', { assignees: ['yousef'], finish: '2027-03-01', owedToPartyId: 'party-sponsor' });
    const commitments = buildCommitments({ today: TODAY, tasks: [...TASKS, report], links: LINKS, checkins: CHECKINS, managerPersonId: 'layla' });
    const brief = composeBrief({ ...base, commitments, with: 'sponsor', partyId: null });
    const ids = (section: 'waiting' | 'owe') => brief.sections[section].map((i) => i.source === 'commitment' && i.taskId);
    // The steering report owed to the sponsor, and the milestone owed to the client that Layla owes.
    expect(ids('waiting')).toContain('r');
    expect(ids('owe')).toEqual(['c']);
  });

  it('by rule, never calls an item overdue when it is not', () => {
    // The client waits only on something behind, not past its due date.
    const behind = task('w', { assignees: ['yousef'], finish: '2027-04-01', progress: 'behind', owedToPartyId: CLIENT });
    const commitments = buildCommitments({ today: TODAY, tasks: [behind], links: [], checkins: [], managerPersonId: 'layla' });
    const brief = composeBrief({ ...base, commitments, obligations: [], findings: [], with: 'client', partyId: CLIENT });
    expect(brief.sections.waiting).toEqual([{ ref: 'W1', source: 'commitment', taskId: 'w' }]);
    expect(ruleTopic(brief, commitments)).toEqual({ ref: 'W1', rule: 'owed_at_risk' });
  });

  it('finds the item Deputy chose by what it is, not by its position, once the brief changes', () => {
    const before = composeBrief({ ...base, with: 'client', partyId: CLIENT });
    const key = briefItemKey(before, 'T1')!;
    expect(key).toEqual({ section: 'theyOwe', source: 'commitment', taskId: 'b' });
    expect(briefItemKey(before, 'T9')).toBeNull();
    // Another commitment Salma owes is now overdue and sorts first: the same item is now T2.
    const late = task('z', { assignees: ['salma'], finish: '2027-02-01', row: 0 });
    const after = composeBrief({ ...base, with: 'client', partyId: CLIENT, commitments: buildCommitments({ today: TODAY, tasks: [...TASKS, late], links: LINKS, checkins: CHECKINS, managerPersonId: 'layla' }) });
    expect(after.sections.theyOwe[0]).toMatchObject({ ref: 'T1', taskId: 'z' });
    expect(refOfItem(after, key)).toBe('T2');
    // Once it is finished, it has left the brief.
    const done = TASKS.map((t) => (t.id === 'b' ? { ...t, status: 'done' as const, percentComplete: 100, progress: 'done' as const } : t));
    const gone = composeBrief({ ...base, with: 'client', partyId: CLIENT, commitments: buildCommitments({ today: TODAY, tasks: done, links: LINKS, checkins: CHECKINS, managerPersonId: 'layla' }) });
    expect(refOfItem(gone, key)).toBeNull();
    expect(refOfItem(before, { section: 'decisions', source: 'finding', findingId: 'f1' })).toBe('D2');
  });

  it('for a vendor with nothing recorded: empty sections, and no rule topic', () => {
    const brief = composeBrief({ ...base, with: 'vendor', partyId: 'party-vendor' });
    expect(Object.values(brief.sections).every((s) => s.length === 0)).toBe(true);
    expect(ruleTopic(brief, list)).toBeNull();
  });

  it('keeps to one page and counts what it left off', () => {
    const many = Array.from({ length: 11 }, (_, i) => task(`m${i}`, { assignees: ['salma'], row: i }));
    const commitments = buildCommitments({ today: TODAY, tasks: many, links: [], checkins: [], managerPersonId: 'layla' });
    const brief = composeBrief({ ...base, commitments, obligations: [], findings: [], with: 'client', partyId: CLIENT });
    expect([brief.sections.theyOwe.length, brief.more.theyOwe]).toEqual([8, 3]);
  });
});

describe('people signals', () => {
  const people = ['layla', 'yousef', 'salma', 'tariq', 'dana', 'hana'].map((id) => ({ id, hasAccount: ['layla', 'yousef', 'salma', 'hana'].includes(id) }));
  const workload = [
    {
      personId: 'tariq',
      weeks: [
        { start: '2027-03-14', assignedDays: 4, capacityDays: 5, taskIds: ['d'] },
        { start: '2027-03-21', assignedDays: 9, capacityDays: 5, taskIds: ['d', 'i'] },
        { start: '2027-03-28', assignedDays: 7, capacityDays: 4, taskIds: ['i'] },
        { start: '2027-04-04', assignedDays: 5, capacityDays: 5, taskIds: ['d'] },
      ],
    },
    { personId: 'layla', weeks: [{ start: '2027-03-14', assignedDays: 9, capacityDays: 5, taskIds: ['c'] }] },
  ];
  const quietCheckins = [...CHECKINS, checkin('b', 'salma', 'sure', '2027-02-17')];
  const signals = peopleSignals({
    today: TODAY,
    tenWorkingDaysAgo: '2027-02-24',
    soon: '2027-03-31',
    people,
    managerPersonId: 'layla',
    commitments: list,
    checkins: quietCheckins,
    workload,
  });
  const find = (personId: string, kind: string) => signals.find((s) => s.personId === personId && s.kind === kind);

  it('may have too much on: from the first week over, while it lasts, never a score', () => {
    expect(find('tariq', 'overloaded')).toEqual({
      personId: 'tariq',
      kind: 'overloaded',
      signalKey: 'overloaded:2027-03-21',
      facts: {
        kind: 'overloaded',
        weeks: [
          { start: '2027-03-21', assignedDays: 9, capacityDays: 5 },
          { start: '2027-03-28', assignedDays: 7, capacityDays: 4 },
        ],
        taskIds: ['d', 'i'],
      },
    });
  });

  it('has gone quiet: checked in before, owes something soon, silent for ten working days', () => {
    expect(find('salma', 'quiet')).toMatchObject({ signalKey: 'quiet:2027-02-17', facts: { kind: 'quiet', lastCheckedOn: '2027-02-17', taskIds: ['b'] } });
    // Yousef checked in on 8 March; Dana has no account to check in with.
    expect(find('yousef', 'quiet')).toBeUndefined();
    expect(find('dana', 'quiet')).toBeUndefined();
  });

  it('worth a conversation: confidence lowered lately, or two commitments overdue', () => {
    expect(find('yousef', 'conversation')).toMatchObject({
      signalKey: 'conversation:i:2027-03-04',
      facts: { kind: 'conversation', reason: 'lowered', taskId: 'i', confidence: 'at_risk', checkedOn: '2027-03-04', previous: null },
    });
    expect(find('dana', 'conversation')).toMatchObject({ facts: { reason: 'lowered', taskId: 'e', confidence: 'will_miss' } });
    const late = buildCommitments({
      today: TODAY,
      tasks: [task('p', { assignees: ['hana'], finish: '2027-03-01' }), task('q', { assignees: ['hana'], finish: '2027-03-03' })],
      links: [],
      checkins: [],
      managerPersonId: 'layla',
    });
    const [overdue] = peopleSignals({ today: TODAY, tenWorkingDaysAgo: '2027-02-24', soon: '2027-03-31', people, managerPersonId: 'layla', commitments: late, checkins: [], workload: [] });
    expect(overdue).toMatchObject({ personId: 'hana', signalKey: 'conversation:overdue:2:2027-03-01', facts: { reason: 'overdue', taskIds: ['p', 'q'] } });
  });

  it('never raises a prompt about the project manager themselves', () => {
    expect(signals.some((s) => s.personId === 'layla')).toBe(false);
  });
});
