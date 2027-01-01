import { describe, expect, it } from 'vitest';
import {
  blockedChains,
  buildCommitments,
  mergeChains,
  byRisk,
  checkInReason,
  lowerConfidence,
  isOwnCause,
  lowNote,
  whatMattersNow,
  type CheckinInput,
  type CommitmentLinkInput,
  type CommitmentTaskInput,
} from './commitments';
import { briefItemKey, composeBrief, meetingSheet, refOfItem, ruleTopic, type MeetingPerson } from './meetingBrief';
import { peopleSignals } from './peopleSignals';
import { isAtRisk, isLateOrAtRisk, waitingOnOf } from './trouble';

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
    waitingOn: [],
    assignees: [],
    owedToPartyId: null,
    notes: null,
    ...over,
  };
}

/** The commitments of a plan, each task given what still keeps it from starting, as the plan's snapshot gives it. */
function built(input: Parameters<typeof buildCommitments>[0]): ReturnType<typeof buildCommitments> {
  const status = new Map(input.tasks.map((t) => [t.id, t.status]));
  return buildCommitments({ ...input, tasks: input.tasks.map((t) => ({ ...t, waitingOn: waitingOnOf(input.links.filter((l) => l.successorId === t.id), (id) => status.get(id)) })) });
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

const list = built({ today: TODAY, tasks: TASKS, links: LINKS, checkins: CHECKINS, managerPersonId: 'layla' });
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
    const owed = built({ today: TODAY, tasks: [task('x', { assignees: ['yousef'], owedToPartyId: CLIENT })], links: [], checkins: [], managerPersonId: 'layla' });
    expect(owed[0]!.waiting).toEqual([]);
    // The manager's own commitment with nothing after it waits on nobody else.
    const own = built({ today: TODAY, tasks: [task('y', { assignees: ['layla'] })], links: [], checkins: [], managerPersonId: 'layla' });
    expect(own[0]!.waiting).toEqual([]);
  });

  it('has whoever accepts an item wait on it while nothing after it does, then the project manager', () => {
    const items = [
      task('p', { assignees: ['sami'], acceptedBy: 'reem' }),
      task('q', { assignees: ['reem'], acceptedBy: 'reem' }),
      task('r', { assignees: ['sami'], acceptedBy: 'reem', owedToPartyId: CLIENT }),
      task('s', { assignees: ['sami'], acceptedBy: 'reem' }),
      task('t', { assignees: ['lina'] }),
    ];
    const list = built({ today: TODAY, tasks: items, links: [{ predecessorId: 's', successorId: 't', type: 'FS' }], checkins: [], managerPersonId: 'layla' });
    expect(list.map((c) => [c.taskId, c.waiting, c.waitingSource])).toEqual([
      ['p', ['reem'], 'product_owner'],
      ['q', ['layla'], 'manager'],
      ['r', [], 'none'],
      ['s', ['lina'], 'linked'],
      ['t', ['layla'], 'manager'],
    ]);
  });

  it('is due on the contract deadline, else the baseline, else the plan', () => {
    expect([of('c').due, of('c').dueSource, of('c').otherDue]).toEqual(['2027-03-12', 'deadline', null]);
    expect([of('a').due, of('a').dueSource]).toEqual(['2027-03-05', 'baseline']);
    expect([of('d').due, of('d').dueSource]).toEqual(['2027-04-20', 'plan']);
  });

  it('carries the contract’s second date while neither is settled', () => {
    const release = task('r', { assignees: ['layla'], milestone: true, finish: '2027-06-15', deadline: '2027-06-15', altDeadline: '2027-06-22' });
    const [r] = built({ today: TODAY, tasks: [release], links: [], checkins: [], managerPersonId: 'layla' });
    expect([r!.due, r!.otherDue]).toEqual(['2027-06-15', '2027-06-22']);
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
    const list = built({ today: TODAY, tasks, links: [{ predecessorId: 'x', successorId: 'y', type: 'SS' }], checkins: [], managerPersonId: 'layla' });
    const x = list.find((c) => c.taskId === 'x')!;
    expect([x.waiting, x.waitingSource, x.waitedOnBy]).toEqual([['layla'], 'manager', []]);
    expect(whatMattersNow(list, 'yousef')).toMatchObject({ focus: [], waitingOnMe: [] });
  });

  it('is at risk while its owner is stuck, as of today’s stand-up, and not once it is done', () => {
    const items = [task('p', { assignees: ['sami'] }), task('q', { assignees: ['sami'] }), task('r', { assignees: ['sami'], status: 'done', percentComplete: 100, progress: 'done' })];
    const of = (over: { stuckToday?: ReadonlySet<string>; checkins?: CheckinInput[] }) =>
      built({ today: TODAY, tasks: items, links: [], checkins: [], managerPersonId: 'layla', ...over }).map((c) => [c.taskId, c.reasons, isAtRisk(c)]);
    expect(of({ stuckToday: new Set(['p', 'r']) })).toEqual([['p', ['stuck_today'], true], ['q', [], false], ['r', [], false]]);
    expect(of({})).toEqual([['p', [], false], ['q', [], false], ['r', [], false]]);
    // Beside what its owner said of its date, which says more.
    expect(of({ stuckToday: new Set(['p']), checkins: [checkin('p', 'sami', 'at_risk', TODAY)] })[0]).toEqual(['p', ['at_risk', 'stuck_today'], true]);
  });

  it('says why each is at risk, the most serious first', () => {
    expect(of('a').reasons).toEqual(['overdue']);
    // The milestone lands late because Yousef's design, which it waits for, is overdue.
    expect(of('c').reasons).toEqual(['lands_late', 'held_up']);
    // Dana's prototype waits for a task nobody is assigned to: it is waiting, so it is not called behind.
    expect(of('e')).toMatchObject({ waitsToStart: true, reasons: ['will_miss'] });
    expect(of('i').reasons).toEqual(['at_risk']);
    // Salma's review waits for a late design: it is held up, and so at risk, before its own date.
    expect(of('b').reasons).toEqual(['held_up']);
    expect(of('f')).toMatchObject({ kept: true, reasons: [] });
    expect(['a', 'b', 'c', 'd', 'e', 'f', 'i'].filter((id) => isAtRisk(of(id)))).toEqual(['b', 'c', 'e', 'i']);
    // The late one is late, not also at risk.
    expect(isAtRisk(of('a'))).toBe(false);
    expect(isLateOrAtRisk(of('a'))).toBe(true);
  });

  it('is only as sure as its least sure owner, and remembers when an owner first said at risk', () => {
    expect(of('i').confidence).toBe('at_risk');
    expect(of('i').owners).toEqual([
      { personId: 'tariq', confidence: 'sure', checkedOn: '2027-03-03', raisedOn: null, expectedOn: null, stale: false, note: null, recordedBy: null },
      { personId: 'yousef', confidence: 'at_risk', checkedOn: '2027-03-08', raisedOn: '2027-03-04', expectedOn: null, stale: false, note: null, recordedBy: null },
    ]);
    expect(of('i').confidenceOn).toBe('2027-03-08');
    expect(lowerConfidence('likely', null)).toBe('likely');
    expect(lowerConfidence('likely', 'will_miss')).toBe('will_miss');
  });

  it('names what holds a commitment up instead of calling it behind, and how late that is', () => {
    expect(of('a')).toMatchObject({ lateBy: 5, heldUp: false, heldUpBy: [] });
    expect(of('c')).toMatchObject({ heldUp: true, heldUpBy: [{ taskId: 'a', name: 'Task a', owners: ['yousef'], daysLate: 5 }] });
    // Tariq's build waits too, but nothing it waits for directly is late and the plan lands it on time, so nothing is said about it.
    expect(of('d')).toMatchObject({ reasons: [], waitsToStart: true, heldUp: false, heldUpBy: [], blockedBy: 'a' });
    // A task that cannot start because the design is late is held up, not behind.
    const waiting = built({
      today: TODAY,
      tasks: [TASKS[0]!, task('w', { assignees: ['tariq'], start: '2027-03-01', finish: '2027-04-10', progress: 'behind' })],
      links: [{ predecessorId: 'a', successorId: 'w', type: 'FS' }],
      checkins: [],
      managerPersonId: 'layla',
    }).find((c) => c.taskId === 'w')!;
    expect(waiting.reasons).toEqual(['held_up']);
    expect(waiting.heldUpBy).toMatchObject([{ taskId: 'a', owners: ['yousef'], daysLate: 5 }]);
    // Standing alone, the same task is behind.
    const alone = built({ today: TODAY, tasks: [task('w', { assignees: ['tariq'], progress: 'behind' })], links: [], checkins: [], managerPersonId: null })[0]!;
    expect(alone).toMatchObject({ reasons: ['behind'], heldUpBy: [] });
  });

  it('names every piece that holds one up, in the plan\'s order, with an owner or without, and never one an earlier piece explains', () => {
    // The demo's design phase: Dana's prototype and Yousef's design are late, and Salma's review waits for both.
    const design = [
      task('sdd', { row: 7, name: 'Write the solution design document', assignees: ['yousef'], baselineFinish: '2027-02-14', finish: '2027-02-14', percentComplete: 60, status: 'in_progress', progress: 'late' }),
      task('ux', { row: 8, name: 'UX design and clickable prototype', assignees: ['dana', 'hana'], baselineFinish: '2027-02-10', finish: '2027-02-10', percentComplete: 50, status: 'in_progress', progress: 'late' }),
      task('review', { row: 9, name: 'Client review of the design', assignees: ['salma'], baselineFinish: '2027-02-28', finish: '2027-02-28', progress: 'late' }),
      task('m2', { row: 10, name: 'Solution design accepted', milestone: true, assignees: ['layla'], deadline: '2027-03-07', finish: '2027-02-28', progress: 'late' }),
    ];
    const links = [
      { predecessorId: 'ux', successorId: 'review', type: 'FS' as const },
      { predecessorId: 'sdd', successorId: 'review', type: 'FS' as const },
      { predecessorId: 'review', successorId: 'm2', type: 'FS' as const },
    ];
    const plan = built({ today: TODAY, tasks: design, links, checkins: [], managerPersonId: 'layla' });
    const causes = [
      { taskId: 'sdd', name: 'Write the solution design document', owners: ['yousef'], daysLate: 24 },
      { taskId: 'ux', name: 'UX design and clickable prototype', owners: ['dana', 'hana'], daysLate: 28 },
    ];
    expect(plan.find((c) => c.taskId === 'review')).toMatchObject({ overdue: true, waitsToStart: true, heldUp: true, heldUpBy: causes });
    // The milestone waits for the review, which is late too; what explains both is the design.
    expect(plan.find((c) => c.taskId === 'm2')!.heldUpBy).toEqual(causes);
    // Work nobody is assigned to holds up what follows it all the same.
    const nobody = built({ today: TODAY, tasks: design.map((t) => (t.id === 'ux' ? { ...t, assignees: [] } : t)), links, checkins: [], managerPersonId: 'layla' });
    expect(nobody.find((c) => c.taskId === 'review')!.heldUpBy.map((h) => [h.taskId, h.owners])).toEqual([['sdd', ['yousef']], ['ux', []]]);
  });

  it('says what one waits for, the nearest open work before it, and whose next step would move it', () => {
    const names = (l: { taskId: string; owners: string[] }[]) => l.map((w) => [w.taskId, ...w.owners]);
    // The build waits for the milestone, which waits for the review, which waits for the design: only the design can move now.
    expect(names(of('d').waitsFor)).toEqual([['c', 'layla']]);
    expect(names(of('d').nextSteps)).toEqual([['a', 'yousef']]);
    expect(names(of('b').waitsFor)).toEqual([['a', 'yousef']]);
    expect(names(of('b').nextSteps)).toEqual([['a', 'yousef']]);
    // Under way, or free to start: it waits for nothing, and moving it is up to its own owner.
    for (const id of ['a', 'f']) expect(of(id)).toMatchObject({ waitsFor: [], nextSteps: [] });
  });

  it('names every piece it waits for in the plan\'s order, with an owner or without', () => {
    const list = built({
      today: TODAY,
      tasks: [task('a', { assignees: ['yousef'] }), task('b'), task('c', { assignees: ['salma'] })],
      links: [{ predecessorId: 'b', successorId: 'c', type: 'FS' }, { predecessorId: 'a', successorId: 'c', type: 'FS' }],
      checkins: [],
      managerPersonId: null,
    });
    const c = list.find((x) => x.taskId === 'c')!;
    expect(c.waitsFor).toEqual([{ taskId: 'a', name: 'Task a', owners: ['yousef'] }, { taskId: 'b', name: 'Task b', owners: [] }]);
    expect(c.nextSteps).toEqual(c.waitsFor);
  });

  it('marks a confidence out of date once past due, until the owner says when it will land', () => {
    // Yousef said "likely" on 2 March for work due 5 March; it is now 10 March.
    expect(of('a')).toMatchObject({ confidence: 'likely', confidenceOn: '2027-03-02', stale: true, expectedOn: null });
    expect(of('a').owners[0]).toMatchObject({ stale: true, expectedOn: null });
    const landed = built({
      today: TODAY,
      tasks: [TASKS[0]!],
      links: [],
      checkins: [checkin('a', 'yousef', 'likely', '2027-03-02'), { ...checkin('a', 'yousef', 'will_miss', '2027-03-09'), expectedOn: '2027-03-18' }],
      managerPersonId: null,
    })[0]!;
    expect(landed).toMatchObject({ confidence: 'will_miss', expectedOn: '2027-03-18', stale: false });
    expect(landed.owners[0]).toMatchObject({ expectedOn: '2027-03-18', stale: false });
    // Not yet due: a confidence is a live estimate.
    expect(of('b').stale).toBe(false);
    // Past its date but held up: its owner cannot say more until it can start, so what they said is not out of date.
    const held = built({
      today: TODAY,
      tasks: [TASKS[0]!, task('w', { assignees: ['salma'], baselineFinish: '2027-03-08' })],
      links: [{ predecessorId: 'a', successorId: 'w', type: 'FS' }],
      checkins: [checkin('w', 'salma', 'likely', '2027-03-02')],
      managerPersonId: null,
    }).find((c) => c.taskId === 'w')!;
    expect(held).toMatchObject({ overdue: true, heldUp: true, stale: false, confidence: 'likely' });
    expect(held.owners[0]!.stale).toBe(false);
    expect(checkInReason(held, 'salma', TODAY)).toBeNull();
  });

  it('ranks overdue first, then what more people wait on, then the soonest due', () => {
    const ranked = list.filter(isLateOrAtRisk).sort(byRisk).map((c) => c.taskId);
    expect(ranked).toEqual(['a', 'e', 'c', 'i', 'b']);
  });

  it('keeps the note given with a lowered confidence while it stays low, and who recorded the latest word', () => {
    const noted = (over: Partial<CheckinInput>, base: CheckinInput) => ({ ...base, ...over });
    const owners = built({
      today: TODAY,
      tasks: [task('n', { assignees: ['salma'], finish: '2027-04-20' })],
      links: [],
      checkins: [
        noted({ note: 'Sections 1 to 4 are drafted.' }, checkin('n', 'salma', 'likely', '2027-03-01')),
        noted({ note: 'We need the test environment login.' }, checkin('n', 'salma', 'at_risk', '2027-03-05')),
        // Still at risk, without a new note: the reason given when it was raised still stands.
        checkin('n', 'salma', 'at_risk', '2027-03-08'),
      ],
      managerPersonId: null,
    })[0]!.owners;
    expect(owners[0]).toMatchObject({ confidence: 'at_risk', note: 'We need the test environment login.', recordedBy: null });
    // Once confidence rises again, the old reason no longer applies; a progress note never counts as one.
    expect(lowNote([{ confidence: 'at_risk', note: 'Waiting for the login.' }, { confidence: 'likely', note: null }])).toBeNull();
    expect(lowNote([{ confidence: 'likely', note: 'Half written.' }])).toBeNull();
    const told = built({
      today: TODAY,
      tasks: [task('m', { assignees: ['tariq'] })],
      links: [],
      checkins: [noted({ recordedBy: 'Layla Haddad' }, checkin('m', 'tariq', 'likely', '2027-03-09'))],
      managerPersonId: null,
    })[0]!;
    expect(told.owners[0]!.recordedBy).toBe('Layla Haddad');
  });
});

describe('a milestone delivered and waiting for its party (E168)', () => {
  // Layla's milestone was due on 28 February and Yousef's build waits for it. She said "will miss" before it was delivered.
  const plan = (deliveredOn: string | null) =>
    built({
      today: TODAY,
      tasks: [
        task('m', { assignees: ['layla'], milestone: true, deadline: '2027-02-28', finish: '2027-02-28', owedToPartyId: CLIENT, critical: true, progress: 'late', deliveredOn }),
        task('n', { assignees: ['yousef'], finish: '2027-04-20' }),
      ],
      links: [{ predecessorId: 'm', successorId: 'n', type: 'FS' }],
      checkins: [{ ...checkin('m', 'layla', 'will_miss', '2027-03-01'), note: 'The client asked for more.', expectedOn: '2027-03-08' }],
      managerPersonId: 'layla',
    });
  const [m, n] = plan('2027-03-05');

  it('is open and neither late nor at risk, and what its owner said before no longer counts', () => {
    expect(plan(null)[0]).toMatchObject({ overdue: true, lateBy: 10, reasons: ['overdue', 'will_miss'], confidence: 'will_miss' });
    expect(m).toMatchObject({ kept: false, overdue: false, lateBy: 0, reasons: [], confidence: null, confidenceOn: null, expectedOn: null, stale: false, delivered: { on: '2027-03-05', daysAfter: 5 } });
    expect(m!.owners).toEqual([{ personId: 'layla', confidence: null, checkedOn: null, raisedOn: null, expectedOn: null, stale: false, note: null, recordedBy: null }]);
  });

  it('asks nothing of its owner: not a word, not the next thing to do, and nobody is waiting on them', () => {
    const list = plan('2027-03-05');
    expect(checkInReason(m!, 'layla', TODAY)).toBeNull();
    expect(checkInReason(plan(null)[0]!, 'layla', TODAY)).toBe('overdue');
    expect(whatMattersNow(list, 'layla')).toMatchObject({ next: null, focus: [], waitingOnMe: [] });
    expect(whatMattersNow(plan(null), 'layla')).toMatchObject({ next: 'm', focus: ['m'], waitingOnMe: [{ personId: 'yousef', taskIds: ['m'] }] });
  });

  it('is still what the next piece waits for, said with the delivery, and no step of its owner’s', () => {
    expect(n).toMatchObject({ waitsToStart: true, heldUp: false, reasons: [], waitsFor: [{ taskId: 'm', name: 'Task m', owners: ['layla'], delivered: { on: '2027-03-05', daysAfter: 5 } }], nextSteps: [] });
  });

  it('is no reason to talk to its owner', () => {
    const signals = (deliveredOn: string | null) =>
      peopleSignals({
        today: TODAY,
        tenWorkingDaysAgo: '2027-02-24',
        soon: '2027-03-31',
        people: [{ id: 'layla', hasAccount: true }],
        managerPersonId: null,
        commitments: plan(deliveredOn),
        checkins: [checkin('m', 'layla', 'likely', '2027-03-01'), checkin('m', 'layla', 'will_miss', '2027-03-08')],
        workload: [],
      }).map((s) => s.kind);
    expect([signals(null), signals('2027-03-05')]).toEqual([['conversation'], []]);
  });

  it('is on the brief for its party as what they wait for, and never among what someone still owes', () => {
    const people: MeetingPerson[] = [{ id: 'salma', partyId: CLIENT, partyKind: 'client' }, { id: 'layla', partyId: 'us', partyKind: 'internal' }];
    const brief = (deliveredOn: string | null, withWhom: 'client' | 'team') =>
      composeBrief({ with: withWhom, partyId: withWhom === 'client' ? CLIENT : null, today: TODAY, managerPersonId: null, sponsorPersonIds: [], parties: [], people, commitments: plan(deliveredOn), obligations: [], findings: [] });
    const tasks = (items: { source: string }[]) => items.map((i) => (i as { taskId?: string }).taskId);
    expect(tasks(brief('2027-03-05', 'client').sections.waiting)).toContain('m');
    expect(ruleTopic(brief('2027-03-05', 'client'), plan('2027-03-05'))).toBeNull();
    expect([tasks(brief(null, 'team').sections.theyOwe), tasks(brief('2027-03-05', 'team').sections.theyOwe)]).toEqual([['m'], []]);
    expect(tasks(brief('2027-03-05', 'team').sections.decisions)).toEqual([]);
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
    const [chain] = blockedChains(built({ today: TODAY, tasks, links, checkins: [], managerPersonId: null }));
    expect(chain!.steps).toHaveLength(6);
    expect([chain!.more, chain!.downstream]).toEqual([3, 8]);
  });
});

describe('chains that meet (UX-56)', () => {
  // Two late commitments, x and y, feed one review (s1), which feeds s2 and s3; z is late on its own path.
  const late = { progress: 'late' as const, finish: '2027-03-01', status: 'in_progress' as const };
  const tasks = [
    task('x', { assignees: ['yousef'], ...late, critical: true, totalSlack: 0 }),
    task('y', { assignees: ['dana'], ...late }),
    task('p', { assignees: ['dana'] }),
    task('s1', { assignees: ['salma'], critical: true, totalSlack: 0 }),
    task('s2', { assignees: ['layla'], critical: true, totalSlack: 0 }),
    task('s3', { assignees: ['tariq'], critical: true, totalSlack: 0 }),
    task('z', { assignees: ['sami'], ...late }),
    task('w', { assignees: ['hana'] }),
  ];
  const fs = (a: string, b: string) => ({ predecessorId: a, successorId: b, type: 'FS' as const });
  const build = (links: CommitmentLinkInput[]) => built({ today: TODAY, tasks, links, checkins: [], managerPersonId: null });

  it('names both roots on top and shows the path they share once, counting what waits on either once', () => {
    const list = build([fs('x', 's1'), fs('y', 's1'), fs('s1', 's2'), fs('s2', 's3'), fs('z', 'w')]);
    const chains = blockedChains(list);
    expect(chains.filter((c) => c.steps.includes('s1'))).toHaveLength(2);
    expect(mergeChains(chains, list)).toEqual([
      { roots: [{ taskId: 'x', via: [] }, { taskId: 'y', via: [] }], steps: ['s1', 's2', 's3'], more: 0, downstream: 3 },
      { roots: [{ taskId: 'z', via: [] }], steps: ['w'], more: 0, downstream: 1 },
    ]);
  });

  it('keeps the steps that lead from a root to where the paths meet with that root', () => {
    const list = build([fs('x', 's1'), fs('y', 'p'), fs('p', 's2'), fs('s1', 's2'), fs('s2', 's3')]);
    const [merged] = mergeChains(blockedChains(list), list);
    expect(merged!.steps).toEqual(['s2', 's3']);
    expect(merged!.roots).toEqual([
      { taskId: 'x', via: ['s1'] },
      { taskId: 'y', via: ['p'] },
    ]);
    expect([merged!.more, merged!.downstream]).toEqual([0, 4]);
  });
});

describe('work nobody has, on the way', () => {
  // Yousef's document (a) is late. Nobody has the milestone after it (m), which Salma's review (b) waits for; after that stand two more that nobody has (n, o), then Tariq's build (c).
  const plan = (over: Record<string, Partial<CommitmentTaskInput>> = {}) =>
    [
      task('a', { assignees: ['yousef'], finish: '2027-03-01', progress: 'late', status: 'in_progress' }),
      task('m', { milestone: true }),
      task('b', { assignees: ['salma'] }),
      task('n'),
      task('o'),
      task('c', { assignees: ['tariq'] }),
    ].map((t) => ({ ...t, ...over[t.id] }));
  const LINKS = ['am', 'mb', 'bn', 'no', 'oc'].map(([a, b]) => ({ predecessorId: a!, successorId: b!, type: 'FS' as const }));
  const from = (tasks: CommitmentTaskInput[], links: CommitmentLinkInput[] = LINKS) => {
    const list = built({ today: TODAY, tasks, links, checkins: [], managerPersonId: 'layla' });
    return { list, of: (id: string) => list.find((c) => c.taskId === id)! };
  };

  it('is no commitment and is not counted, and what comes after it waits all the same', () => {
    const { list, of } = from(plan());
    expect(['a', 'b', 'c'].map((id) => [of(id).downstream, of(id).waitedOnBy, of(id).waitsOn])).toEqual([[2, ['b'], []], [1, ['c'], ['a']], [0, [], ['b']]]);
    expect([of('a').waiting, of('a').waitingSource]).toEqual([['salma'], 'linked']);
    const chains = blockedChains(list);
    expect(chains).toEqual([{ steps: ['a', 'b', 'c'], more: 0, downstream: 2 }]);
    expect(mergeChains(chains, list)).toEqual([{ roots: [{ taskId: 'a', via: [] }], steps: ['b', 'c'], more: 0, downstream: 2 }]);
    expect(of('c').blockedBy).toBe('a');
    // Somebody is given the milestone: it is counted then, and nothing else changes.
    expect(from(plan({ m: { assignees: ['layla'] } })).of('a').downstream).toBe(3);
  });

  it('passes nothing on once it is done, nor what is only a phase', () => {
    for (const over of [{ status: 'done', progress: 'done', percentComplete: 100 }, { summary: true }] as Partial<CommitmentTaskInput>[]) {
      const { of } = from(plan({ m: over }));
      expect([of('a').downstream, of('a').waiting, of('b').waitsOn]).toEqual([0, ['layla'], []]);
    }
  });

  it('counts each piece once however many ways lead to it, and ends where a plan turns back on itself', () => {
    const more = ['ab', 'an', 'oa', 'nm'].map(([a, b]) => ({ predecessorId: a!, successorId: b!, type: 'FS' as const }));
    const { of } = from(plan(), [...LINKS, ...more]);
    expect([[...of('a').waitedOnBy].sort(), of('a').downstream]).toEqual([['b', 'c'], 2]);
  });
});

describe('the reader’s own earlier work', () => {
  it('is told apart: they own both pieces, and nobody else owns only the earlier one', () => {
    expect(isOwnCause({ owners: ['me'] }, ['me', 'you'], 'me')).toBe(true);
    expect(isOwnCause({ owners: ['me', 'you'] }, ['me', 'you'], 'me')).toBe(true);
    expect(isOwnCause({ owners: ['me', 'other'] }, ['me'], 'me')).toBe(false);
    expect(isOwnCause({ owners: ['you'] }, ['me', 'you'], 'me')).toBe(false);
    expect(isOwnCause({ owners: [] }, ['me'], 'me')).toBe(false);
    expect(isOwnCause({ owners: ['me'] }, ['me'], null)).toBe(false);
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

  it('asks for a word today only on what needs one, and why', () => {
    const asks = (tasks: CommitmentTaskInput[], checkins: CheckinInput[] = [], links: CommitmentLinkInput[] = []) => {
      const list = built({ today: TODAY, tasks, links, checkins, managerPersonId: 'layla' });
      return Object.fromEntries(list.map((c) => [c.taskId, checkInReason(c, 'yousef', TODAY)]));
    };
    expect(
      asks(
        [
          task('late', { assignees: ['yousef'], finish: '2027-03-05', baselineFinish: '2027-03-05' }),
          task('low', { assignees: ['yousef'], finish: '2027-08-01' }),
          task('soon', { assignees: ['yousef'], finish: '2027-04-07' }),
          task('waited', { assignees: ['yousef'], finish: '2027-08-01' }),
          task('next', { assignees: ['salma'], finish: '2027-09-01' }),
          task('quiet', { assignees: ['yousef'], finish: '2027-08-01' }),
          task('fresh', { assignees: ['yousef'], finish: '2027-08-01' }),
          task('never', { assignees: ['yousef'], finish: '2027-09-19' }),
          task('notmine', { assignees: ['tariq'], finish: '2027-03-12' }),
          task('kept', { assignees: ['yousef'], finish: '2027-03-01', status: 'done', percentComplete: 100, progress: 'done' }),
        ],
        [
          checkin('low', 'yousef', 'at_risk', '2027-03-09'),
          checkin('quiet', 'yousef', 'likely', '2027-02-24'),
          checkin('fresh', 'yousef', 'likely', '2027-03-01'),
        ],
        [{ predecessorId: 'waited', successorId: 'next', type: 'FS' }],
      ),
    ).toEqual({
      late: 'overdue',
      low: 'low',
      // Due in exactly four weeks still counts as soon.
      soon: 'soon',
      waited: 'waited_on',
      next: null,
      // Answered two weeks ago: time for a fresh word. Answered nine days ago, or never and far off: later.
      quiet: 'quiet',
      fresh: null,
      never: null,
      notmine: null,
      kept: null,
    });
    // Owed to a party outside the team counts as someone waiting.
    expect(asks([task('owed', { assignees: ['yousef'], finish: '2027-08-01', owedToPartyId: CLIENT })])).toEqual({ owed: 'waited_on' });
    // Someone further along waits, but the work cannot start until an earlier commitment is done: later,
    // unless it is already under way.
    expect(
      asks(
        [
          task('first', { assignees: ['salma'], finish: '2027-07-01' }),
          task('blocked', { assignees: ['yousef'], start: '2027-07-02', finish: '2027-08-15' }),
          task('begun', { assignees: ['yousef'], start: '2027-03-01', finish: '2027-08-15', percentComplete: 20, status: 'in_progress' }),
          task('last', { assignees: ['tariq'], finish: '2027-09-01' }),
        ],
        [],
        [
          { predecessorId: 'first', successorId: 'blocked', type: 'FS' },
          { predecessorId: 'first', successorId: 'begun', type: 'SS' },
          { predecessorId: 'blocked', successorId: 'last', type: 'FS' },
          { predecessorId: 'begun', successorId: 'last', type: 'FS' },
        ],
      ),
    ).toMatchObject({ blocked: null, begun: 'waited_on' });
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
    const commitments = built({ today: TODAY, tasks: [...TASKS, report], links: LINKS, checkins: CHECKINS, managerPersonId: 'layla' });
    const brief = composeBrief({ ...base, commitments, with: 'sponsor', partyId: null });
    const ids = (section: 'waiting' | 'owe') => brief.sections[section].map((i) => i.source === 'commitment' && i.taskId);
    // The steering report owed to the sponsor, and the milestone owed to the client that Layla owes.
    expect(ids('waiting')).toContain('r');
    expect(ids('owe')).toEqual(['c']);
  });

  it('by rule, never calls an item overdue when it is not', () => {
    // The client waits only on something behind, not past its due date.
    const behind = task('w', { assignees: ['yousef'], finish: '2027-04-01', progress: 'behind', owedToPartyId: CLIENT });
    const commitments = built({ today: TODAY, tasks: [behind], links: [], checkins: [], managerPersonId: 'layla' });
    const brief = composeBrief({ ...base, commitments, obligations: [], findings: [], with: 'client', partyId: CLIENT });
    expect(brief.sections.waiting).toEqual([{ ref: 'W1', source: 'commitment', taskId: 'w' }]);
    expect(ruleTopic(brief, commitments)).toEqual({ ref: 'W1', rule: 'owed_at_risk' });
  });

  it('by rule, never makes held-up work of the person met the topic', () => {
    // Salma owes the review, which has work waiting on it but cannot start until Yousef's design is done.
    const brief = composeBrief({ ...base, obligations: [], findings: [], with: 'client', partyId: CLIENT });
    const theirs = { ...brief, sections: { ...brief.sections, waiting: [], owe: [] } };
    expect(theirs.sections.theyOwe.map((i) => i.source === 'commitment' && i.taskId)).toEqual(['b']);
    expect(ruleTopic(theirs, list)).toBeNull();
    // Once the design is done, the review is theirs to answer for.
    const free = list.map((c) => (c.taskId === 'b' ? { ...c, heldUp: false, overdue: true, reasons: ['overdue' as const] } : c));
    expect(ruleTopic(theirs, free)).toEqual({ ref: 'T1', rule: 'they_block' });
  });

  it('finds the item Deputy chose by what it is, not by its position, once the brief changes', () => {
    const before = composeBrief({ ...base, with: 'client', partyId: CLIENT });
    const key = briefItemKey(before, 'T1')!;
    expect(key).toEqual({ section: 'theyOwe', source: 'commitment', taskId: 'b' });
    expect(briefItemKey(before, 'T9')).toBeNull();
    // Another commitment Salma owes is now overdue and sorts first: the same item is now T2.
    const late = task('z', { assignees: ['salma'], finish: '2027-02-01', row: 0 });
    const after = composeBrief({ ...base, with: 'client', partyId: CLIENT, commitments: built({ today: TODAY, tasks: [...TASKS, late], links: LINKS, checkins: CHECKINS, managerPersonId: 'layla' }) });
    expect(after.sections.theyOwe[0]).toMatchObject({ ref: 'T1', taskId: 'z' });
    expect(refOfItem(after, key)).toBe('T2');
    // Once it is finished, it has left the brief.
    const done = TASKS.map((t) => (t.id === 'b' ? { ...t, status: 'done' as const, percentComplete: 100, progress: 'done' as const } : t));
    const gone = composeBrief({ ...base, with: 'client', partyId: CLIENT, commitments: built({ today: TODAY, tasks: done, links: LINKS, checkins: CHECKINS, managerPersonId: 'layla' }) });
    expect(refOfItem(gone, key)).toBeNull();
    expect(refOfItem(before, { section: 'decisions', source: 'finding', findingId: 'f1' })).toBe('D2');
  });

  it('for a vendor with nothing recorded: empty sections, and no rule topic', () => {
    const brief = composeBrief({ ...base, with: 'vendor', partyId: 'party-vendor' });
    expect(Object.values(brief.sections).every((s) => s.length === 0)).toBe(true);
    expect(ruleTopic(brief, list)).toBeNull();
  });

  describe('its sheet, which may lie on the table', () => {
    const contract = new Map([['c', [{ date: list.find((c) => c.taskId === 'c')!.due, source: 'Annex B, M2' }]]]);
    const dependencies = [
      { id: 'd1', label: 'D1', title: 'Written approval of the host', neededBy: '2027-03-15', partyId: CLIENT, personId: null },
      { id: 'd2', label: 'D2', title: 'The servers', neededBy: '2027-03-12', partyId: 'party-vendor', personId: null },
    ];
    const sheet = (over: Partial<Parameters<typeof meetingSheet>[0]>) => meetingSheet({ ...base, with: 'client', partyId: CLIENT, contractDates: contract, dependencies, asked: new Map(), ...over });
    const ids = (owed: readonly { id: string }[]) => owed.map((o) => o.id);

    it('for the client: what is owed to them, what they owe with the dependencies on them, and what the contract asks of each side', () => {
      const { weOwe, theyOwe, asks, until } = sheet({});
      expect(ids(weOwe)).toEqual(['c']);
      expect(weOwe[0]!.from).toEqual({ kind: 'contract', source: 'Annex B, M2' });
      expect(ids(theyOwe)).toEqual(['d1', 'b']);
      // Held up past its day by late work of ours, her review is nothing she can do yet, so it isn't owed now.
      const late = list.map((c) => (c.taskId === 'b' ? { ...c, heldUp: true, overdue: true } : c));
      expect(ids(sheet({ commitments: late }).theyOwe)).toEqual(['d1']);
      expect([asks.ours.map((o) => o.id), asks.theirs.map((o) => o.id), until]).toEqual([['o2'], ['o1'], null]);
    });

    it('holds nobody’s lateness, no share done, nothing an owner has said, no issue and no colleague', () => {
      for (const meeting of [sheet({}), sheet({ with: 'sponsor', partyId: null }), sheet({ with: 'vendor', partyId: 'party-vendor' }), sheet({ with: 'team', partyId: null })]) {
        const said = JSON.stringify(meeting);
        for (const words of ['yousef', 'dana', 'tariq', 'at_risk', 'percent', 'overdue', 'warranty', 'Two dates for user acceptance testing']) expect(said).not.toContain(words);
      }
    });

    it('for a vendor: only what is between us, and never what the client’s contract sets', () => {
      const servers = task('s', { assignees: ['yousef'], finish: '2027-04-05', owedToPartyId: 'party-vendor' });
      const commitments = built({ today: TODAY, tasks: [...TASKS, servers], links: LINKS, checkins: CHECKINS, managerPersonId: 'layla' });
      const { weOwe, theyOwe, asks } = sheet({ with: 'vendor', partyId: 'party-vendor', commitments, contractDates: new Map([['s', [{ date: commitments.find((c) => c.taskId === 's')!.due, source: 'Clause 4.3' }]]]) });
      // Nothing but our plan of today dates it, so their page gives no day and neither does this.
      expect(weOwe.map((o) => [o.id, o.on, o.from])).toEqual([['s', null, { kind: 'undated' }]]);
      const dated = commitments.map((c) => (c.taskId === 's' ? { ...c, dueSource: 'deadline' as const } : c));
      expect(sheet({ with: 'vendor', partyId: 'party-vendor', commitments: dated }).weOwe.map((o) => [o.id, o.on, o.from])).toEqual([['s', '2027-04-05', { kind: 'schedule' }]]);
      expect(ids(theyOwe)).toEqual(['d2']);
      expect(asks).toEqual({ ours: [], theirs: [] });
    });

    it('for the sponsor: what is owed to either of the parties they answer for', () => {
      const report = task('r', { assignees: ['yousef'], finish: '2027-03-01', owedToPartyId: 'party-sponsor' });
      const commitments = built({ today: TODAY, tasks: [...TASKS, report], links: LINKS, checkins: CHECKINS, managerPersonId: 'layla' });
      const { weOwe, theyOwe, asks } = sheet({ with: 'sponsor', partyId: null, commitments });
      expect(ids(weOwe).sort()).toEqual(['c', 'r']);
      expect([theyOwe, asks.ours, asks.theirs]).toEqual([[], [], []]);
    });

    it('for the team: its own work of the next two weeks, and what it waits for from outside it', () => {
      const { weOwe, theyOwe, until } = sheet({ with: 'team', partyId: null });
      expect(until).toBe('2027-03-24');
      expect(ids(weOwe)).toEqual(['c']);
      expect(theyOwe.length).toBeGreaterThan(0);
      for (const o of theyOwe) expect(o.on !== null && o.on <= '2027-03-24').toBe(true);
    });
  });

  it('keeps to one page and counts what it left off', () => {
    const many = Array.from({ length: 11 }, (_, i) => task(`m${i}`, { assignees: ['salma'], row: i }));
    const commitments = built({ today: TODAY, tasks: many, links: [], checkins: [], managerPersonId: 'layla' });
    const brief = composeBrief({ ...base, commitments, obligations: [], findings: [], with: 'client', partyId: CLIENT });
    expect([brief.sections.theyOwe.length, brief.more.theyOwe]).toEqual([8, 3]);
    // What the contract asks stands whole on the sheet, so it isn't counted as left off.
    const asked = composeBrief({ ...base, commitments, findings: [], with: 'client', partyId: CLIENT });
    expect([asked.sections.theyOwe.length, asked.more.theyOwe]).toEqual([8, 3]);
  });
});

describe('people signals', () => {
  const people = ['layla', 'yousef', 'salma', 'tariq', 'dana', 'hana'].map((id) => ({ id, hasAccount: ['layla', 'yousef', 'salma', 'hana'].includes(id) }));
  const workload = [
    {
      personId: 'tariq',
      weeks: [
        { start: '2027-03-14', assignedDays: 4, capacityDays: 5, waitingDays: 0, taskIds: ['d'] },
        { start: '2027-03-21', assignedDays: 9, capacityDays: 5, waitingDays: 4, taskIds: ['d', 'i'] },
        { start: '2027-03-28', assignedDays: 7, capacityDays: 4, waitingDays: 0, taskIds: ['i'] },
        { start: '2027-04-04', assignedDays: 5, capacityDays: 5, waitingDays: 0, taskIds: ['d'] },
      ],
    },
    { personId: 'layla', weeks: [{ start: '2027-03-14', assignedDays: 9, capacityDays: 5, waitingDays: 0, taskIds: ['c'] }] },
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
          { start: '2027-03-21', assignedDays: 9, capacityDays: 5, waitingDays: 4 },
          { start: '2027-03-28', assignedDays: 7, capacityDays: 4, waitingDays: 0 },
        ],
        taskIds: ['d', 'i'],
      },
    });
  });

  it('has gone quiet: checked in before, owes something soon that they can do, silent for ten working days', () => {
    // Salma's review waits for Yousef's late design, so her silence on it says nothing; the test data she can already give does.
    expect(find('salma', 'quiet')).toBeUndefined();
    const free = built({ today: TODAY, tasks: [...TASKS, task('s', { assignees: ['salma'], finish: '2027-03-25' })], links: LINKS, checkins: quietCheckins, managerPersonId: 'layla' });
    const quiet = peopleSignals({ today: TODAY, tenWorkingDaysAgo: '2027-02-24', soon: '2027-03-31', people, managerPersonId: 'layla', commitments: free, checkins: quietCheckins, workload: [] });
    expect(quiet.find((s) => s.personId === 'salma')).toMatchObject({ kind: 'quiet', signalKey: 'quiet:2027-02-17', facts: { kind: 'quiet', lastCheckedOn: '2027-02-17', taskIds: ['s'] } });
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
    const late = built({
      today: TODAY,
      tasks: [task('p', { assignees: ['hana'], finish: '2027-03-01' }), task('q', { assignees: ['hana'], finish: '2027-03-03' })],
      links: [],
      checkins: [],
      managerPersonId: 'layla',
    });
    const [overdue] = peopleSignals({ today: TODAY, tenWorkingDaysAgo: '2027-02-24', soon: '2027-03-31', people, managerPersonId: 'layla', commitments: late, checkins: [], workload: [] });
    expect(overdue).toMatchObject({ personId: 'hana', signalKey: 'conversation:overdue:2:2027-03-01', facts: { reason: 'overdue', taskIds: ['p', 'q'] } });
  });

  it('raises nothing about someone whose late commitments wait for someone else\'s late work', () => {
    const held = built({
      today: TODAY,
      tasks: [TASKS[0]!, task('p', { assignees: ['hana'], finish: '2027-03-08' }), task('q', { assignees: ['hana'], finish: '2027-03-09' })],
      links: [
        { predecessorId: 'a', successorId: 'p', type: 'FS' },
        { predecessorId: 'a', successorId: 'q', type: 'FS' },
      ],
      checkins: [],
      managerPersonId: 'layla',
    });
    expect(held.filter((c) => c.overdue && c.heldUp).map((c) => c.taskId)).toEqual(['p', 'q']);
    expect(peopleSignals({ today: TODAY, tenWorkingDaysAgo: '2027-02-24', soon: '2027-03-31', people, managerPersonId: 'layla', commitments: held, checkins: [], workload: [] })).toEqual([]);
  });

  it('never raises a prompt about the project manager themselves', () => {
    expect(signals.some((s) => s.personId === 'layla')).toBe(false);
  });
});
