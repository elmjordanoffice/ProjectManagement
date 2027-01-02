import { describe, expect, it } from 'vitest';
import { buildCommitments, type CheckinInput, type Commitment, type CommitmentTaskInput } from './commitments';
import { acrossMatters, comingUpDays, laterRows, managerMatters, matterLeft, mattersOf, MATTER_KINDS, pastTheContract, withNobody, type ComingUp, type ManagerSources, type OpenQuestion } from './matters';
import type { TodayCounts, TodayDigest } from './today';

const TODAY = '2027-03-10';

function task(id: string, due: string, over: Partial<CommitmentTaskInput> = {}): CommitmentTaskInput {
  return {
    id, name: id, row: 1, summary: false, milestone: false, start: '2027-01-04', finish: due, deadline: due, baselineFinish: null, status: 'in_progress', percentComplete: 50,
    assignees: ['yousef'], waitingOn: [], owedToPartyId: null, critical: true, totalSlack: 0, notes: null, progress: 'late', ...over,
  };
}

/** The plan's commitments, each waiting for what is linked before it. */
function commitments(tasks: CommitmentTaskInput[], links: [string, string][] = [], checkins: CheckinInput[] = []): Commitment[] {
  return buildCommitments({
    tasks: tasks.map((t) => ({ ...t, waitingOn: links.filter(([, to]) => to === t.id).map(([from]) => from) })),
    links: links.map(([predecessorId, successorId]) => ({ predecessorId, successorId, type: 'FS' as const })),
    checkins,
    managerPersonId: 'layla',
    today: TODAY,
  });
}

function said(taskId: string, personId: string, over: Partial<CheckinInput>): CheckinInput {
  return { id: `${taskId}-${personId}`, taskId, personId, confidence: 'likely', percent: null, note: null, noteSource: null, checkedOn: TODAY, createdAt: `${TODAY}T08:00:00Z`, recordedBy: null, expectedOn: null, ...over };
}

const question = (id: string, over: Partial<OpenQuestion> = {}): OpenQuestion => ({
  key: `question:${id}`, question: { id, version: 1, text: id, why: '', said: null }, findings: [], entries: [], ways: [], taskIds: [], neededBy: null, quotes: [], options: null, dated: null, decisionId: null, ...over,
});

const salma = { partyId: 'qamar', partyName: 'Qamar Health Cluster', side: 'client' as const, person: { name: 'Salma Rahman', hasAccount: true } };

const stone = (name: string, due = '2027-04-30') => ({ taskId: name, name, due, otherDue: null, source: 'Annex B, M3', goLive: false });

type Piece = Parameters<typeof withNobody>[0][number];
/** A piece of the plan that nobody has, and that starts today. */
const piece = (id: string, over: Partial<Piece> = {}): Piece => ({
  id, name: id, summary: false, milestone: false, inSprints: false, sprintDated: false, status: 'not_started', percentComplete: 0, delivered: null, start: TODAY, due: '2027-03-18', late: false, waiting: false, assignees: [], deadlines: [], unlinked: false, ...over,
});
/** Yousef is on the project, and Sara was. */
const crew = [{ id: 'yousef', name: 'Yousef', onProject: true }, { id: 'sara', name: 'Sara', onProject: false }];
const unassigned = (pieces: Piece[], today = TODAY) => ({ today, unassigned: withNobody(pieces, crew, today) });

function sources(over: Partial<ManagerSources> = {}): ManagerSources {
  return {
    pm: true, today: TODAY, factsToCheck: 0, reading: 'first', commitments: [], people: new Map([['yousef', { name: 'Yousef', side: 'internal', account: true, here: true }], ['dana', { name: 'Dana', side: 'internal', account: false, here: true }], ['faris', { name: 'Faris', side: 'vendor', account: true, here: true }]]), asked: new Map(), slips: [],
    questions: [], questionsFor: salma, deliveries: [], sponsorAsks: [], exceptions: [], requests: [], toCarry: [], decisions: [], entries: [], unassigned: [], pastContract: [], unlinked: [], replan: null, sprint: null, due: [], accepted: [], lookBacks: [], ...over,
  };
}

const design = () =>
  commitments(
    [
      task('document', '2027-02-14', { row: 1, percentComplete: 60 }),
      task('prototype', '2027-02-10', { row: 2, assignees: ['dana'] }),
      task('review', '2027-02-28', { row: 3, status: 'not_started', percentComplete: 0, assignees: ['salma'] }),
      task('accepted', '2027-03-07', { row: 4, status: 'not_started', percentComplete: 0, milestone: true, assignees: ['layla'] }),
    ],
    [['document', 'review'], ['prototype', 'review'], ['review', 'accepted']],
  );

describe('managerMatters', () => {
  it('follows late work through a milestone nobody has to all that waits behind it', () => {
    const plan = (who: string[]) =>
      commitments(
        [
          task('document', '2027-02-14', { row: 1, percentComplete: 60 }),
          task('accepted', '2027-03-31', { row: 2, milestone: true, status: 'not_started', percentComplete: 0, assignees: who }),
          task('build', '2027-04-11', { row: 3, status: 'not_started', percentComplete: 0, assignees: ['tariq'] }),
          task('release', '2027-05-09', { row: 4, status: 'not_started', percentComplete: 0, assignees: ['layla'] }),
        ],
        [['document', 'accepted'], ['accepted', 'build'], ['build', 'release']],
      );
    const chain = (who: string[]) => managerMatters(sources({ commitments: plan(who) })).map((m) => m.kind === 'chain' && [m.tasks.map((t) => t.name), m.holds, m.next.map((n) => n.name)]);
    expect(chain(['salma'])).toEqual([[['document'], 3, ['accepted', 'build', 'release']]]);
    expect(chain([])).toEqual([[['document'], 2, ['build', 'release']]]);
  });

  it('names the milestones that the plan itself puts after the contract’s date for them, the soonest due first', () => {
    const planned = (id: string, due: string | null, finish: string, over: object = {}) => ({ id, name: id, milestone: true, status: 'not_started' as const, delivered: null, finish, deadlines: due ? [{ date: due }] : [], unlinked: false, ...over });
    const pastContract = pastTheContract(
      [
        planned('launch', '2027-08-31', '2027-09-02'),
        planned('beta', '2027-06-15', '2027-08-03'),
        planned('in time', '2027-06-15', '2027-06-15'),
        // Its date has passed, so it is late work, and not a plan that goes past it.
        planned('late', '2027-03-09', '2027-04-01'),
        planned('alone', '2027-06-15', '2027-08-03', { unlinked: true }),
        planned('done', '2027-06-15', '2027-08-03', { status: 'done' }),
        planned('delivered', '2027-06-15', '2027-08-03', { delivered: {} }),
        planned('our own', null, '2027-08-03'),
        planned('a task', '2027-06-15', '2027-08-03', { milestone: false }),
      ],
      TODAY,
    );
    const [beta, launch] = [
      { taskId: 'beta', name: 'beta', due: '2027-06-15', otherDue: null, planned: '2027-08-03', daysAfter: 49 },
      { taskId: 'launch', name: 'launch', due: '2027-08-31', otherDue: null, planned: '2027-09-02', daysAfter: 2 },
    ];
    expect(pastContract).toEqual([beta, launch]);
    expect(managerMatters(sources({ pastContract }))).toEqual([{ kind: 'past_contract', key: 'past_contract', state: 'open', on: null, parts: ['past_contract:beta', 'past_contract:launch'], milestones: [beta, launch] }]);
  });

  it('names the contract’s milestones that no work leads to as one matter, but for one that is late and somebody’s: its owner is asked about it', () => {
    const past = stone('Design accepted', '2027-03-07');
    const theirs = commitments([task('Design accepted', '2027-03-07', { milestone: true })]);
    expect(managerMatters(sources({ commitments: theirs, unlinked: [past, stone('Integration complete'), stone('Testing complete', '2027-08-03')] }))).toMatchObject([
      { kind: 'late', tasks: [{ taskId: 'Design accepted' }] },
      { kind: 'unlinked', key: 'unlinked', state: 'open', on: null, parts: ['unlinked:Integration complete', 'unlinked:Testing complete'], milestones: [stone('Integration complete'), stone('Testing complete', '2027-08-03')] },
    ]);
    expect(managerMatters(sources({ commitments: theirs, unlinked: [past] })).map((m) => m.kind)).toEqual(['late']);
  });

  it('names one there that is past its date and nobody’s, since nobody can be asked about it', () => {
    const past = stone('Design accepted', '2027-03-07');
    expect(managerMatters(sources({ unlinked: [past, stone('Integration complete')] }))).toEqual([
      { kind: 'unlinked', key: 'unlinked', state: 'late', on: '2027-03-07', parts: ['unlinked:Design accepted:late', 'unlinked:Integration complete'], milestones: [past, stone('Integration complete')] },
    ]);
    // On its day it is not late yet.
    expect(managerMatters(sources({ unlinked: [stone('Design accepted', TODAY)] }))).toMatchObject([{ state: 'open', on: null, parts: ['unlinked:Design accepted'] }]);
  });

  it('names the work that is to be done by now and that nobody has, as one matter', () => {
    expect(managerMatters(sources(unassigned([piece('Test the sign-in'), piece('Write the guide', { start: '2027-03-04' }), piece('Train the clinics', { start: '2027-03-11' })])))).toEqual([
      {
        kind: 'unassigned', key: 'unassigned', state: 'open', on: TODAY, parts: ['unassigned:Write the guide', 'unassigned:Test the sign-in'],
        work: [
          { taskId: 'Write the guide', name: 'Write the guide', start: '2027-03-04', begun: false, waits: false, daysLate: 0 },
          { taskId: 'Test the sign-in', name: 'Test the sign-in', start: TODAY, begun: false, waits: false, daysLate: 0 },
        ],
      },
    ]);
    expect(managerMatters(sources(unassigned([piece('Train the clinics', { start: '2027-03-11' })])))).toEqual([]);
  });

  it('counts there no phase, no milestone, nothing that is done, delivered or somebody’s, and no item of a sprint', () => {
    const not: Partial<Piece>[] = [{ summary: true }, { milestone: true }, { status: 'done' }, { delivered: { on: TODAY } }, { assignees: [{ personId: 'yousef' }] }, { sprintDated: true }, { inSprints: true }];
    expect(withNobody(not.map((over, i) => piece(`${i}`, over)), crew, TODAY)).toEqual([]);
    // Begun before its day, it is under way all the same.
    expect(withNobody([piece('early', { start: '2027-03-20', status: 'in_progress' }), piece('share', { start: '2027-03-20', percentComplete: 20 })], crew, TODAY).map((w) => [w.taskId, w.begun])).toEqual([['early', true], ['share', true]]);
  });

  it('counts there what somebody had who has left the project, whatever it is, by its name and theirs, and asks them for none of it', () => {
    const theirs = { assignees: [{ personId: 'sara' }] };
    const both = { assignees: [{ personId: 'sara' }, { personId: 'yousef' }] };
    const past = { start: '2027-02-20', due: '2027-03-01', late: true };
    const pieces = [piece('guide', theirs), piece('in a sprint', { ...theirs, inSprints: true }), piece('milestone', { ...theirs, ...past, milestone: true }), piece('later', { ...theirs, start: '2027-04-01' }), piece('finished', { ...theirs, status: 'done' }), piece('with Yousef', both)];
    const people = new Map([['sara', { name: 'Sara', side: 'internal' as const, account: false, here: false }], ['yousef', { name: 'Yousef', side: 'internal' as const, account: true, here: true }]]);
    const held = commitments([task('milestone', '2027-03-01', { milestone: true, assignees: ['sara'] }), task('with Yousef', '2027-03-02', { assignees: ['sara', 'yousef'], row: 2 })]);
    const list = managerMatters(sources({ ...unassigned(pieces), people, commitments: held }));
    expect(list.map((m) => [m.kind, m.parts])).toEqual([['late', ['late:with Yousef']], ['unassigned', ['unassigned:milestone:late', 'unassigned:guide', 'unassigned:in a sprint']]]);
    expect(list[1]).toMatchObject({ work: [{ had: ['Sara'], daysLate: 9 }, { had: ['Sara'] }, { had: ['Sara'] }] });
  });

  it('names late work that nobody has there, the longest late first, since no owner can be asked about it', () => {
    const list = managerMatters(sources(unassigned([piece('today'), piece('late', { start: '2027-03-01', due: '2027-03-08', late: true }), piece('later', { start: '2027-03-02', due: '2027-03-05', late: true })])));
    expect(list).toMatchObject([{ kind: 'unassigned', state: 'late', on: '2027-03-05', parts: ['unassigned:later:late', 'unassigned:late:late', 'unassigned:today'], work: [{ name: 'later', daysLate: 5 }, { name: 'late', daysLate: 2 }, { name: 'today', daysLate: 0 }] }]);
  });

  it('names there what is past its contract’s date, a milestone too, though the plan has it later, but for a milestone that no work leads to', () => {
    const past: Partial<Piece> = { milestone: true, start: '2027-04-04', due: '2027-01-31', late: true, waiting: true, deadlines: [{}] };
    const pieces = [piece('plan handed over', past), piece('first group starts', { ...past, due: '2027-03-31', late: false }), piece('alone', { ...past, unlinked: true }), piece('our own date', { ...past, deadlines: [] }), piece('theirs', { ...past, assignees: [{ personId: 'yousef' }] }), piece('handbook', { start: '2027-04-04', due: '2027-03-09', late: true })];
    expect(managerMatters(sources(unassigned(pieces)))).toMatchObject([{ kind: 'unassigned', state: 'late', on: '2027-01-31', parts: ['unassigned:plan handed over:late', 'unassigned:handbook:late'], work: [{ name: 'plan handed over', waits: true, daysLate: 38 }, { name: 'handbook', daysLate: 1 }] }]);
  });

  it('says both dates of late work the contract dates twice, and is late by the earlier', () => {
    const [late] = managerMatters(sources({ commitments: commitments([task('release', '2027-03-20', { altDeadline: '2027-03-05' })]) }));
    expect(late).toMatchObject({ kind: 'late', on: '2027-03-05', tasks: [{ due: '2027-03-05', otherDue: '2027-03-20', daysLate: 5 }] });
  });

  it('counts one thing once: two late tasks on one path, four questions to one person, a plan to move, a decision to look back on', () => {
    const list = managerMatters(
      sources({
        commitments: design(),
        questions: [question('a'), question('b'), question('c'), question('d', { neededBy: '2027-03-15' })],
        unlinked: [stone('Integration complete')],
        replan: { plannedBeforeToday: 8, week: '2027-03-07', keyDate: null, closeFirst: [] },
        lookBacks: [{ decisionId: 'x', question: 'Hold the design review as a workshop.', lookBackOn: TODAY, decidedOn: '2027-02-24' }],
      }),
    );
    expect(list.map((m) => [m.kind, m.state, m.on])).toEqual([
      ['chain', 'late', '2027-02-10'],
      ['questions', 'open', '2027-03-15'],
      ['unlinked', 'open', null],
      ['replan', 'open', null],
      ['look_back', 'open', TODAY],
    ]);
    const chain = list[0]!;
    expect(chain.kind === 'chain' && [chain.tasks.map((t) => [t.name, t.daysLate, t.owners.map((o) => o.name)]), chain.holds]).toEqual([[['prototype', 28, ['Dana']], ['document', 24, ['Yousef']]], 2]);
  });

  it('is settled for a late task once its owner has given a day, or has been asked for one', () => {
    const list = design();
    const asked = (ids: string[]) => managerMatters(sources({ commitments: list, asked: new Map(ids.map((id) => [id, { on: TODAY }])) }));
    expect(asked(['document']).map((m) => m.kind)).toEqual(['chain']);
    expect(asked(['document', 'prototype'])).toEqual([]);
    const days = [said('document', 'yousef', { expectedOn: '2027-03-17' }), said('prototype', 'dana', { expectedOn: '2027-03-21' })];
    const given = commitments([task('document', '2027-02-14'), task('prototype', '2027-02-10', { assignees: ['dana'] })], [], days);
    expect(managerMatters(sources({ commitments: given }))).toEqual([]);
  });

  it('says which owners the app can ask: ours, and with an account', () => {
    const late = managerMatters(sources({ commitments: commitments([task('one', '2027-03-01', { assignees: ['dana', 'yousef'], row: 1 }), task('two', '2027-02-20', { assignees: ['dana', 'faris'], row: 2 })]) }))[0]!;
    expect('tasks' in late && late.tasks.map((t) => [t.taskId, t.owners.map((o) => o.name), t.reached])).toEqual([
      ['two', ['Dana', 'Faris'], []],
      ['one', ['Dana', 'Yousef'], ['Yousef']],
    ]);
  });

  it('comes back when the day an owner gave has passed', () => {
    const given = commitments([task('document', '2027-02-14')], [], [said('document', 'yousef', { checkedOn: '2027-02-20', expectedOn: '2027-03-05' })]);
    expect(managerMatters(sources({ commitments: given }))).toMatchObject([{ kind: 'late', tasks: [{ needsDay: true, expectedOn: null }] }]);
  });

  it('gathers the late work that holds nothing up into one matter', () => {
    const list = managerMatters(sources({ commitments: commitments([task('one', '2027-03-01', { row: 1 }), task('two', '2027-02-20', { row: 2 })]) }));
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ kind: 'late', key: 'late', state: 'late', on: '2027-02-20', tasks: [{ taskId: 'two' }, { taskId: 'one' }] });
  });

  it('says nothing of work that waits for something late: nothing can be asked of its owner yet', () => {
    const list = managerMatters(sources({ commitments: design() }));
    expect(JSON.stringify(list.map((m) => ('tasks' in m ? m.tasks.map((t) => t.taskId) : [])))).toBe('[["prototype","document"]]');
  });

  it('joins a slip already being decided with the work its owner says will miss', () => {
    const willMiss = [said('build', 'yousef', { confidence: 'will_miss' })];
    const list = managerMatters(sources({ commitments: commitments([task('build', '2027-05-01')], [], willMiss), slips: [{ id: 'slip', taskId: 'build', raisedOn: TODAY, open: true }] }));
    expect(list).toMatchObject([{ kind: 'will_miss', key: 'will_miss:build', state: 'open', on: '2027-05-01', said: { name: 'Yousef', on: TODAY }, decisionId: 'slip', holds: 0 }]);
  });

  it('asks no more about work that will miss once a decision has answered it, until its owner says so again', () => {
    const list = (saidOn: string, slips: { raisedOn: string; open: boolean }[]) =>
      managerMatters(sources({ commitments: commitments([task('build', '2027-05-01')], [], [said('build', 'yousef', { confidence: 'will_miss', checkedOn: saidOn })]), slips: slips.map((s, i) => ({ id: `slip${i}`, taskId: 'build', ...s })) })).map((m) => (m.kind === 'will_miss' ? m.decisionId : m.kind));
    expect(list('2027-03-08', [{ raisedOn: '2027-03-08', open: false }])).toEqual([]);
    expect(list(TODAY, [{ raisedOn: '2027-03-08', open: false }])).toEqual([null]);
    expect(list(TODAY, [{ raisedOn: TODAY, open: false }, { raisedOn: TODAY, open: true }])).toEqual(['slip1']);
  });

  it('puts the facts to check before what rests on them: no question is asked from facts nobody has checked', () => {
    const list = managerMatters(sources({ factsToCheck: 33, questions: [question('a')] }));
    expect(list).toMatchObject([{ kind: 'facts', count: 33 }]);
  });

  it('does not count an entry or a decision a question already holds', () => {
    const held = question('a', { entries: [{ id: 'd1', kind: 'dependency', label: 'D1', title: 'Approval', version: 1, dueOn: '2027-03-01', owner: null, hasOwner: false }], decisionId: 'dec1', neededBy: '2027-03-01' });
    const entry = (id: string) => ({ entryId: id, kind: 'dependency' as const, label: id, title: id, dueOn: '2027-03-01' });
    const decision = (id: string) => ({ decisionId: id, question: id, decideBy: null });
    const list = managerMatters(sources({ questions: [held], entries: [entry('d1'), entry('d2')], decisions: [decision('dec1'), decision('dec2')] }));
    expect(list.map((m) => m.key)).toEqual(['questions:qamar', 'decision:dec2', 'entry:d2']);
    expect(list[0]!.state).toBe('late');
  });

  it('leaves the project manager’s own things out for a co-manager', () => {
    const all = sources({
      deliveries: [{ id: 'del', taskId: 't', taskName: 'Design', round: 1, deliveredOn: '2027-02-01', reviewDue: '2027-02-15' }],
      decisions: [{ decisionId: 'dec', question: 'q', decideBy: null }],
      requests: [{ changeId: 'cr', title: 'A new report', assessBy: null }],
      sponsorAsks: [{ decisionId: 's', question: 'q', decideBy: '2027-03-01', askedBack: null }],
    });
    expect(managerMatters(all).map((m) => m.kind)).toEqual(['delivery', 'sponsor', 'request', 'decision']);
    expect(managerMatters({ ...all, pm: false }).map((m) => m.kind)).toEqual(['sponsor', 'request']);
  });

  it('asks either manager to mark an accepted milestone met, any day, and never leads with it', () => {
    const milestone = { taskId: 'accepted', name: 'Solution design accepted', acceptedOn: '2027-03-05', deemed: false, version: 3, recorded: { status: 'not_started' as const, percent: 0 } };
    const all = sources({ accepted: [milestone], lookBacks: [{ decisionId: 'x', question: 'q', lookBackOn: TODAY, decidedOn: null }] });
    expect(managerMatters(all).map((m) => [m.kind, m.key, m.state, m.on])).toEqual([
      ['accepted', 'accepted:accepted', 'open', null],
      ['look_back', 'look_back:x', 'open', TODAY],
    ]);
    expect(managerMatters({ ...all, pm: false })[0]).toMatchObject({ kind: 'accepted', milestone });
  });

  it('counts what waits with the sponsor only once its day has passed', () => {
    expect(managerMatters(sources({ sponsorAsks: [{ decisionId: 's', question: 'q', decideBy: TODAY, askedBack: null }, { decisionId: 'n', question: 'q', decideBy: null, askedBack: null }] }))).toEqual([]);
  });

  it('has what the sponsor asked back to answer, and nothing to remind them of meanwhile', () => {
    const askedBack = { commentId: 'c', by: 'Omar Saleh', words: 'Who holds the specification?', on: TODAY, answered: null };
    const list = managerMatters(sources({ sponsorAsks: [{ decisionId: 's', question: 'q', decideBy: '2027-03-01', askedBack }, { decisionId: 'n', question: 'q', decideBy: '2027-03-20', askedBack }] }));
    expect(list).toMatchObject([
      { kind: 'asked_back', key: 'asked_back:c', state: 'late', on: '2027-03-01', decision: { decisionId: 's' }, asked: askedBack },
      { kind: 'asked_back', state: 'open', on: '2027-03-20' },
    ]);
  });

  it('names a path of any number of late tasks shortly, and by the same task from day to day', () => {
    const path = (count: number) => {
      const ids = Array.from({ length: count }, (_, i) => `01a2309f-0000-7000-8000-${String(i).padStart(12, '0')}`);
      return commitments([...ids.map((id, i) => task(id, `2027-02-${String(10 + i).padStart(2, '0')}`)), task('accepted', '2027-06-01', { status: 'not_started', percentComplete: 0 })], ids.map((id) => [id, 'accepted']));
    };
    const [six, twenty] = [6, 19].map((n) => managerMatters(sources({ commitments: path(n) }))[0]!);
    expect(six!.key).toBe('chain:01a2309f-0000-7000-8000-000000000000');
    expect(twenty!.key).toBe(six!.key);
    expect(twenty!.parts).toHaveLength(19);
  });

  it('gives a sprint’s moments and a value due as a matter each', () => {
    const list = managerMatters(
      sources({
        sprint: { sprint: 4, cards: [{ kind: 'plan_sprint', number: 5, on: '2027-03-14' }, { kind: 'review_and_retrospective', number: 4, on: '2027-03-11' }] },
        due: [{ benefitId: 'b', label: 'B1', title: 'Fewer calls', every: 'month', period: '2027-02', since: '2027-03-01', periods: 1 } as never],
      }),
    );
    expect(list.map((m) => [m.kind, m.on])).toEqual([['sprint', '2027-03-14'], ['sprint', '2027-03-11'], ['value', '2027-03-01']]);
  });

  it('has a different key for every matter', () => {
    const keys = managerMatters(sources({ commitments: design(), factsToCheck: 1, replan: { plannedBeforeToday: 1, week: '2027-03-07', keyDate: null, closeFirst: [] } })).map((m) => m.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

function digest(over: Partial<TodayDigest>): TodayDigest {
  return {
    project: { id: 'p', name: 'P', code: 'P', identity: 0, finishesOn: null }, role: 'team', today: TODAY, status: null, personId: 'me', counts: null, warning: null, chooseApproach: false,
    moments: null, own: [], atRisk: [], guest: null, packs: [], toSign: [], given: [], asks: [], wordAsks: [], notHeard: null, reviews: [], due: [], comingUp: [], briefs: [], offers: null, since: false, ...over,
  };
}
const mine = (taskId: string, over: object = {}) => ({
  taskId, name: taskId, milestone: false, due: '2027-02-14', otherDue: null, overdue: true, lateBy: 24, reasons: ['overdue' as const], heldUp: false, heldUpBy: [], needs: 0, waiting: 0, teamWaits: false, downstream: 0, row: 1, checkedToday: false, ...over,
});

describe('mattersOf', () => {
  it('gives a client the pack that waits for their answer and the change that waits for their signature, before their late work, and a report they haven’t opened after it', () => {
    const pack = { id: 'p1', title: 'Closure pack 1', sentOn: TODAY, answerBy: '2027-03-24' };
    const paper = { id: 'c1', title: 'Change request CR-1', sentOn: TODAY };
    const given = { id: 'r1', kind: 'report' as const, title: 'Progress report', sentOn: TODAY };
    const theirs = { guest: { partyName: 'Qamar', owes: [mine('access')], deliveries: [] }, packs: [pack], toSign: [paper], given: [given] };
    expect(mattersOf(digest({ role: 'client_rep', ...theirs }))).toMatchObject([
      { kind: 'pack', key: 'pack:p1', state: 'open', on: '2027-03-24', pack },
      { kind: 'sign', key: 'sign:c1', state: 'open', on: null, paper },
      { kind: 'own' },
      { kind: 'given', key: 'given:r1', state: 'open', on: null, paper: given },
    ]);
    expect(mattersOf(digest({ role: 'client_rep', ...theirs, today: '2027-03-25' }))[0]).toMatchObject({ kind: 'pack', state: 'late' });
    for (const role of ['team', 'sponsor'] as const) expect(mattersOf(digest({ role, given: [given] }))).toMatchObject([{ kind: 'given' }]);
  });

  it('gives a team member their own late work that can move, joined with the ask for word on it', () => {
    const list = mattersOf(digest({ own: [mine('document'), mine('integration', { overdue: false, heldUp: true, reasons: ['held_up'] })], wordAsks: [{ id: 'w', taskId: 'document', taskName: 'document', askedBy: 'Layla', askedOn: TODAY }] }));
    expect(list).toMatchObject([{ kind: 'own', key: 'own:document', state: 'late', on: '2027-02-14', askedBy: 'Layla' }]);
  });

  it('counts an ask for word on work that is not late, and nothing answered today', () => {
    const wordAsks = [{ id: 'w', taskId: 'build', taskName: 'Build', askedBy: 'Layla', askedOn: TODAY }];
    expect(mattersOf(digest({ wordAsks }))).toMatchObject([{ kind: 'asked', key: 'own:build', taskName: 'Build' }]);
    expect(mattersOf(digest({ own: [mine('document', { checkedToday: true })] }))).toEqual([]);
  });

  it('gives a client the deliveries that wait for their answer and their own side’s late work that can start', () => {
    const delivery = { id: 'd', taskId: 't', taskName: 'Design', round: 1, deliveredOn: '2027-03-01', reviewDue: '2027-03-15', version: 1, things: ['Solution design document'], reviewDays: 10, silenceAccepts: false };
    const guest = { partyName: 'Qamar', owes: [mine('review', { heldUp: true, overdue: false }), mine('data')], deliveries: [delivery] };
    expect(mattersOf(digest({ role: 'client_rep', guest })).map((m) => m.key)).toEqual(['answer:d', 'own:data']);
    // A vendor is asked for no delivery.
    expect(mattersOf(digest({ role: 'vendor_rep', guest: { ...guest, deliveries: [] } })).map((m) => m.key)).toEqual(['own:data']);
  });

  it('gives the sponsor the questions put to them, late once their day has passed, and a value of theirs that is due', () => {
    const ask = (id: string, late: boolean) => ({ id, version: 1, asks: 'approve' as const, question: id, why: null, decideBy: '2027-03-15', late, remindedOn: null, askedBack: null, options: [] });
    const list = mattersOf(digest({ role: 'sponsor', asks: [ask('a', true), ask('b', false)], due: [{ benefitId: 'b1', since: '2027-03-01' } as never] }));
    expect(list.map((m) => [m.key, m.state])).toEqual([['decide:a', 'late'], ['decide:b', 'open'], ['value:b1', 'open']]);
  });

  it('gives an observer nothing', () => {
    expect(mattersOf(digest({ role: 'observer', own: [mine('document')], due: [{ benefitId: 'b1', since: '2027-03-01' } as never] }))).toEqual([]);
  });

  it('refuses to guess a manager’s matters from a digest, which does not hold what they join', () => {
    expect(() => mattersOf(digest({ role: 'manager' }))).toThrow();
  });
});

describe('acrossMatters', () => {
  it('puts what its owner says will miss its date right after the late, whatever its day is', () => {
    const qpp = managerMatters(sources({ lookBacks: [{ decisionId: 'x', question: 'q', lookBackOn: TODAY, decidedOn: null }] }));
    const wgr = managerMatters(sources({ commitments: commitments([task('build', '2027-05-01')], [], [said('build', 'yousef', { confidence: 'will_miss' })]) }));
    const late = managerMatters(sources({ commitments: design() }));
    expect(acrossMatters([{ projectId: 'qpp', matters: qpp }, { projectId: 'wgr', matters: wgr }, { projectId: 'qlr', matters: late }]).map((m) => m.matter.kind)).toEqual(['chain', 'will_miss', 'look_back']);
  });

  it('puts the late first, then by the day each is needed, then what can be done any day, and keeps each project’s own order', () => {
    const qpp = managerMatters(
      sources({ commitments: design(), questions: [question('a', { neededBy: '2027-03-15' })], replan: { plannedBeforeToday: 8, week: '2027-03-07', keyDate: null, closeFirst: [] }, lookBacks: [{ decisionId: 'x', question: 'q', lookBackOn: TODAY, decidedOn: null }] }),
    );
    const wgr = managerMatters(sources({ sprint: { sprint: 4, cards: [{ kind: 'plan_sprint', number: 5, on: '2027-03-14' }, { kind: 'review_and_retrospective', number: 4, on: '2027-03-11' }] } }));
    const all = acrossMatters([{ projectId: 'qpp', matters: qpp }, { projectId: 'wgr', matters: wgr }]);
    expect(all.map((m) => [m.projectId, m.matter.kind, m.matter.on])).toEqual([
      ['qpp', 'chain', '2027-02-10'],
      ['qpp', 'look_back', TODAY],
      ['wgr', 'sprint', '2027-03-11'],
      ['wgr', 'sprint', '2027-03-14'],
      ['qpp', 'questions', '2027-03-15'],
      ['qpp', 'replan', null],
    ]);
  });
});

describe('laterRows', () => {
  const counts = (proposed: number): TodayCounts => ({
    pm: true, reading: { proposed, findingsOpen: 4, questionsOpen: 3 }, secondOpinion: [{ kind: 'charter', open: 3 }], toReview: ['schedule'], toApprove: 0,
    contract: { datesToSet: 13, draftDocuments: 0, unanswered: 1, unansweredTask: 't', toPrepare: [{ taskId: 'g', name: 'Go-live', sum: true }] }, money: { requestsToCheck: 2, toDecide: 1, toLookBack: 1, slips: [] },
    registers: { drafts: 3, draftsIn: null, pastDate: 1, pastDateIn: 'risk' }, willMiss: 1, people: 2,
  });

  it('holds what has no day, and leaves out what is a matter and the people to talk to', () => {
    const rows = laterRows(counts(0), { gaps: 12, lessons: 3, rehearse: true, approach: false, stage: 'planning' });
    expect(rows.map((r) => [r.kind, r.count])).toEqual([['secondOpinion', 3], ['review', 1], ['dates', 13], ['sum', 1], ['drafts', 3], ['stage', 1], ['gaps', 12], ['lessons', 3], ['rehearse', 1]]);
    expect(rows.find((r) => r.kind === 'stage')).toMatchObject({ stage: 'planning' });
  });

  it('holds the reading’s issues and questions while the facts they rest on are not checked', () => {
    expect(laterRows(counts(33), { gaps: 0, lessons: 0, rehearse: false, approach: false, stage: null }).slice(0, 2).map((r) => r.kind)).toEqual(['issues', 'questions']);
  });
});

describe('comingUpDays', () => {
  const dependency = (id: string, on: string): ComingUp => ({ kind: 'entry', entryKind: 'dependency', on, entryId: id, label: id, title: id });
  const decision = (id: string, on: string): ComingUp => ({ kind: 'decision', on, decisionId: id, question: id, withSponsor: true });

  it('holds everything dated in the next two weeks, the soonest first, and nothing else', () => {
    const rows = [decision('late', '2027-03-09'), decision('last', '2027-03-24'), decision('after', '2027-03-25'), decision('today', TODAY)];
    expect(comingUpDays(rows, [], TODAY).map((r) => r.on)).toEqual([TODAY, '2027-03-24']);
  });

  it('with fewer than two of them, gives the next three dates instead', () => {
    const rows = ['2027-03-12', '2027-04-30', '2027-05-13', '2027-06-15'].map((on) => decision(on, on));
    expect(comingUpDays(rows, [], TODAY).map((r) => r.on)).toEqual(['2027-03-12', '2027-04-30', '2027-05-13']);
  });

  it('leaves out what a matter on the page already says with its day', () => {
    const held = question('a', { entries: [{ id: 'd1', kind: 'dependency', label: 'D1', title: 'Approval', version: 1, dueOn: '2027-03-15', owner: null, hasOwner: false }], neededBy: '2027-03-15' });
    const matters = managerMatters(sources({ questions: [held] }));
    expect(comingUpDays([dependency('d1', '2027-03-15'), dependency('d2', '2027-03-15')], matters, TODAY)).toEqual([dependency('d2', '2027-03-15')]);
  });

  it('says a sprint’s review and the next one’s start until they are matters, and again once those are put off', () => {
    const review: ComingUp = { kind: 'sprint', on: '2027-03-11', moment: 'review', number: 4 };
    const start: ComingUp = { kind: 'sprint', on: '2027-03-14', moment: 'start', number: 5 };
    const matters = managerMatters(sources({ sprint: { sprint: 4, cards: [{ kind: 'plan_sprint', number: 5, on: '2027-03-14' }, { kind: 'review_and_retrospective', number: 4, on: '2027-03-11' }] } }));
    expect(comingUpDays([start, review], [], TODAY)).toEqual([review, start]);
    expect(comingUpDays([start, review], matters, TODAY)).toEqual([]);
    expect(comingUpDays([start, review], matters.filter((m) => m.on !== '2027-03-14'), TODAY)).toEqual([start]);
  });

  it('says a release’s planned date, and once where its milestone falls on that day', () => {
    const release: ComingUp = { kind: 'release', on: '2027-03-18', number: 1, name: '', milestoneId: 'm' };
    const milestone = (on: string): ComingUp => ({ kind: 'commitment', on, other: null, taskId: 'm', name: 'First release accepted', milestone: true, owners: [], confidence: null, waits: false });
    expect(comingUpDays([milestone('2027-03-22'), release], [], TODAY)).toEqual([release, milestone('2027-03-22')]);
    expect(comingUpDays([milestone('2027-03-18'), release], [], TODAY)).toEqual([milestone('2027-03-18')]);
    // What isn't done of it is said nowhere else.
    const near: ComingUp = { ...release, undone: { amount: 36, unit: 'points' } };
    expect(comingUpDays([milestone('2027-03-18'), near], [], TODAY)).toEqual([milestone('2027-03-18'), near]);
  });
});

describe('MATTER_KINDS', () => {
  it('stands in the page’s order: what holds work up, what waits on another company, what is ours, what to look back on', () => {
    expect(MATTER_KINDS.indexOf('chain')).toBeLessThan(MATTER_KINDS.indexOf('questions'));
    expect(MATTER_KINDS.indexOf('questions')).toBeLessThan(MATTER_KINDS.indexOf('replan'));
    expect(MATTER_KINDS.at(-1)).toBe('look_back');
  });
});

describe('matterLeft', () => {
  /** The matters still shown after everything in `before` was put off. */
  const after = (before: Partial<ManagerSources>, now: Partial<ManagerSources>) => {
    const putOff = new Set(managerMatters(sources(before)).flatMap((m) => m.parts));
    return managerMatters(sources(now)).filter((m) => !matterLeft(m, putOff)).map((m) => m.key);
  };
  const late = (...ids: string[]) => ({ commitments: commitments(ids.map((id) => task(id, '2027-02-20'))) });

  it('leaves what was put off, and what is left of it once a part is settled', () => {
    expect(after(late('one', 'two'), late('one', 'two'))).toEqual([]);
    expect(after(late('one', 'two'), late('two'))).toEqual([]);
    expect(after({ questions: [question('a'), question('b')] }, { questions: [question('b')] })).toEqual([]);
    const replan = { plannedBeforeToday: 8, week: '2027-03-07', keyDate: null, closeFirst: [] };
    expect(after({ replan }, { replan: { ...replan, plannedBeforeToday: 5 } })).toEqual([]);
    expect(after({ replan }, { replan: { ...replan, week: '2027-03-14' } })).toEqual(['replan:2027-03-14']);
  });

  it('gives it back as soon as anything is added to it', () => {
    expect(after(late('one'), late('one', 'two'))).toEqual(['late']);
    expect(after({ unlinked: [stone('one'), stone('two')] }, { unlinked: [stone('two')] })).toEqual([]);
    expect(after({ unlinked: [stone('one')] }, { unlinked: [stone('one'), stone('two')] })).toEqual(['unlinked']);
    expect(after(unassigned([piece('one'), piece('two')]), unassigned([piece('two')]))).toEqual([]);
    expect(after(unassigned([piece('one')]), unassigned([piece('one'), piece('two')]))).toEqual(['unassigned']);
    expect(after({ questions: [question('a')] }, { questions: [question('a'), question('b')] })).toEqual(['questions:qamar']);
    expect(after({ factsToCheck: 30 }, { factsToCheck: 12 })).toEqual([]);
    expect(after({ factsToCheck: 30 }, { factsToCheck: 12, reading: 'second' })).toEqual(['facts']);
    const waits = (...ids: string[]) => ({ commitments: commitments([...ids.map((id) => task(id, '2027-02-20')), task('next', '2027-05-01', { status: 'not_started', percentComplete: 0 })], ids.map((id) => [id, 'next'])) });
    expect(after(waits('one'), waits('one', 'two'))).toEqual(['chain:two']);
    // Work that held nothing up when it was put off, and holds something up now.
    expect(after(late('one'), waits('one'))).toEqual(['chain:one']);
  });

  it('gives it back once its day has passed', () => {
    const decisions = [{ decisionId: 'd', question: 'q', decideBy: '2027-03-12' }];
    expect(after({ decisions }, { decisions })).toEqual([]);
    expect(after({ decisions }, { decisions, today: '2027-03-13' })).toEqual(['decision:d']);
    expect(after(unassigned([piece('one', { due: '2027-03-12' })]), unassigned([piece('one', { due: '2027-03-12', late: true })], '2027-03-13'))).toEqual(['unassigned']);
    const unlinked = [stone('one', '2027-03-12')];
    expect(after({ unlinked }, { unlinked, today: '2027-03-13' })).toEqual(['unlinked']);
    const questions = [question('a', { neededBy: '2027-03-12' })];
    expect(after({ questions }, { questions, today: '2027-03-13' })).toEqual(['questions:qamar']);
  });

  it('holds for everyone else too, and an ask or a reminder that comes after it is asked anew', () => {
    const own = commitments([task('document', '2027-02-14')]).map((c) => ({ ...c, checkedToday: false }));
    const base = { projectId: 'p', today: TODAY, own: [], wordAsks: [], moments: null, due: [], asks: [], guest: null, packs: [], toSign: [], given: [] };
    const team = (over: object) => mattersOf({ ...base, role: 'team', own, ...over } as unknown as TodayDigest);
    const putOff = new Set(team({}).flatMap((m) => m.parts));
    expect(team({}).filter((m) => !matterLeft(m, putOff))).toEqual([]);
    expect(team({ wordAsks: [{ taskId: 'document', taskName: 'document', askedBy: 'Layla', askedOn: TODAY }] }).filter((m) => !matterLeft(m, putOff))).toHaveLength(1);
    const sponsor = (remindedOn: string | null) => mattersOf({ ...base, role: 'sponsor', asks: [{ id: 'a', late: false, decideBy: '2027-03-20', remindedOn }] } as unknown as TodayDigest);
    const left = new Set(sponsor(null).flatMap((m) => m.parts));
    expect(sponsor(null).filter((m) => !matterLeft(m, left))).toEqual([]);
    expect(sponsor(TODAY).filter((m) => !matterLeft(m, left))).toHaveLength(1);
  });
});
