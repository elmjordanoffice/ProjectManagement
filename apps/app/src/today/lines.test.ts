import { describe, expect, it } from 'vitest';
import { ringKeys, todayCounts, type TodayCommitment, type TodayCountSources, type TodayDigest } from '@almodeer/domain';
import { ar, en } from '@almodeer/i18n';
import { decisionRows } from '../commitments/decisions';
import { decisionItems, guestItems, teamItems, todayItems } from '../overview/answers';
import { sprintCardItems } from '../rituals/todayItems';
import { allLines } from './lines';

const TODAY = '2027-03-10';

function digest(id: string, role: TodayDigest['role'], over: Partial<TodayDigest> = {}): TodayDigest {
  return {
    project: { id, name: `Project ${id}`, code: id.toUpperCase(), identity: 0, finishesOn: '2027-08-31' },
    role,
    today: TODAY,
    status: null,
    personId: 'me',
    counts: null,
    warning: null,
    chooseApproach: false,
    moments: null,
    own: [],
    atRisk: [],
    guest: null,
    asks: [],
    wordAsks: [],
    notHeard: null,
    reviews: [],
    due: [],
    comingUp: [],
    briefs: [],
    offers: null,
    since: false,
    ...over,
  };
}

const status = (s: 'on_track' | 'at_risk' | 'off_track', contract: string) => ({ status: s, shown: s, since: '2027-03-08', updated: { on: TODAY, at: `${TODAY}T06:00:00Z` }, finish: null, contract });

const commitment = (taskId: string, over: Partial<TodayCommitment> = {}): TodayCommitment => ({
  taskId,
  name: `Task ${taskId}`,
  due: '2027-03-07',
  otherDue: null,
  overdue: true,
  lateBy: 3,
  reasons: ['overdue'],
  heldUp: false,
  heldUpBy: [],
  forProjectTeam: false,
  waiting: 0,
  teamWaits: false,
  downstream: 0,
  row: 1,
  checkedToday: false,
  ...over,
});

function sources(over: Partial<TodayCountSources>): TodayCountSources {
  return { manages: true, pm: true, reading: null, plans: null, commitments: null, dates: null, outgoing: null, deliveries: null, decisions: null, changes: null, drafting: null, prompts: 0, ...over };
}

const counted = (lines: ReturnType<typeof allLines>) =>
  [...lines.notices, ...lines.decision, ...lines.yours, ...lines.atRisk, ...lines.reviews, ...lines.notHeard, ...lines.due].flatMap((l) => (l.ringKey ? [`${l.projectId}|${l.ringKey}`] : []));

describe('All my projects’ lines (docs/one-today.md section 5)', () => {
  it('gives a manager’s project the rows its own Today gives, in its order and with its keys (decision E138)', () => {
    const counts = todayCounts(sources({ reading: { counts: { proposed: 33, findingsOpen: 2, questionsOpen: 0 } }, dates: { groups: { needs_a_date: [1] } }, prompts: 2 }));
    const d = digest('qpp', 'manager', { counts });
    const lines = allLines(en, 'en', [d], []);
    // The same composer the project's Today runs, on the same counts.
    const own = todayItems(en, { role: 'manager', decisions: decisionRows(en, 'en', counts), commitments: null, party: null, deliveries: null })!;
    expect(lines.decision.flatMap((l) => l.ringKey ?? [])).toEqual(own.map((i) => i.key));
    expect(lines.decision.map((l) => l.title)).toEqual(['33 facts to review', '2 issues to settle', '1 date to set', '2 people to talk to']);
    expect(lines.decision.map((l) => l.key)).toEqual([...own.map((i) => `qpp:${i.key}`), 'qpp:row:people']);
    // The people prompts' row opens its own project's Today, where they are, and counts nowhere.
    expect(lines.decision.at(-1)).toMatchObject({ action: { open: { kind: 'people' } }, ringKey: undefined });
  });

  it('tells the owner of work held up that it waits, and for what, never that it is late; the managers read who holds it up', () => {
    const cause = (name: string, owner: string, days: number, yours = false) => ({ taskId: name, name, owners: [owner], daysLate: days, yours });
    const held = commitment('m2', { heldUp: true, reasons: ['overdue', 'held_up'], heldUpBy: [cause('Design', 'Yousef Karim', 24), cause('Prototype', 'Dana Yassin', 28)] });
    const owners = [{ name: 'Layla Haddad', confidence: null, checkedOn: null }];
    const late = (mine: boolean) => digest('qpp', 'manager', { atRisk: [{ ...held, mine, owners, confidence: null, confidenceOn: null, expectedOn: null, stale: false, dueSource: 'deadline', otherDue: null, finish: '2027-03-07', inProgressSince: null }] });
    const why = 'Held up by two late pieces: Design (Yousef Karim, 24 days) and Prototype (Dana Yassin, 28 days)';
    // On the project's list of late work it is one of the late.
    expect(allLines(en, 'en', [late(false)], []).atRisk[0]).toMatchObject({ detail: `${why} · Layla Haddad`, flag: { word: 'Late', tone: 'red' } });
    // Its owner reads the same line, in the same count of late work, and is told that it waits.
    expect(allLines(en, 'en', [late(true)], [])).toMatchObject({ late: 1, atRisk: [{ detail: `${why} · Layla Haddad`, flag: { word: 'Waiting', tone: 'amber' } }] });
    expect(allLines(en, 'en', [digest('wgr', 'team', { own: [held] })], []).yours[0]).toMatchObject({
      detail: why,
      flag: { word: 'Waiting', tone: 'amber' },
      // Nothing can be asked of them yet, so the line opens the task and no check-in.
      action: { label: 'Open the task', open: { kind: 'task', taskId: 'm2' } },
    });
    const own = commitment('b', { heldUp: true, overdue: false, reasons: ['held_up'], heldUpBy: [cause('Design', 'Yousef Karim', 24, true)] });
    expect(allLines(en, 'en', [digest('wgr', 'team', { own: [own] })], []).yours[0]!.detail).toBe('Waits for your own Design (24 days late)');
    // A client reads the pieces of their own page and "the project team", and nothing is asked of them.
    const theirs = { ...held, overdue: false, reasons: [], heldUpBy: [{ ...cause('Design', '', 24), owners: [] }], forProjectTeam: true };
    const guest = digest('qlr', 'client_rep', { guest: { partyName: 'Qamar Health Cluster', owes: [theirs], deliveries: [] } });
    expect(allLines(en, 'en', [guest], []).yours[0]).toMatchObject({ detail: 'Waits for Design and the project team', flag: { word: 'Waiting', tone: 'amber' }, action: { label: 'Open Commitments' }, ringKey: undefined });
    expect(ringKeys(guest)).toEqual([]);
  });

  it('tells a client that the project team waits on their work, and never how many of our people (E165)', () => {
    const detail = (over: Partial<TodayCommitment>) =>
      allLines(en, 'en', [digest('qlr', 'client_rep', { guest: { partyName: 'Qamar Health Cluster', owes: [commitment('g1', over)], deliveries: [] } })], []).yours[0]!.detail;
    expect(detail({ teamWaits: true })).toBe('Past its due date · The project team waits on it');
    expect(detail({ teamWaits: true, waiting: 1 })).toBe('Past its due date · 1 person on your side and the project team wait on it');
    expect(detail({ waiting: 2 })).toBe('Past its due date · 2 people wait on it');
  });

  it('counts in the ring exactly what each project’s Today counts, for every role (decision E141)', () => {
    const cards = [{ kind: 'standup' as const, sprint: 3, items: 2 }, { kind: 'plan_sprint' as const, number: 4 }] as never[];
    const digests = [
      digest('qpp', 'manager', {
        counts: todayCounts(sources({ reading: { counts: { proposed: 1, findingsOpen: 0, questionsOpen: 0 } } })),
        warning: { today: TODAY, status: 'at_risk', worse: { on: '2027-03-24', status: 'off_track', reasons: [] }, better: null, sponsorName: 'Omar Saleh', owedNames: [], money: { currency: 'SAR', digits: 2 } },
        moments: { cards, sprint: 3 },
        own: [commitment('m1', { waiting: 3 })],
      }),
      digest('wgr', 'team', { own: [commitment('t1'), commitment('t2', { checkedToday: true })], moments: { cards: [cards[0]!], sprint: 3 } }),
      digest('qlr', 'client_rep', {
        guest: { partyName: 'Qamar Health Cluster', owes: [commitment('g1'), commitment('g2', { overdue: false, reasons: [] })], deliveries: [{ id: 'd1', taskId: 'm2', taskName: 'Milestone 2', round: 1, deliveredOn: '2027-03-01', reviewDue: '2027-03-15', version: 1 }] },
      }),
      digest('jsc', 'sponsor', { asks: [{ id: 'a1', version: 1, asks: 'approve', question: 'Approve the hosting change?', why: null, decideBy: '2027-03-15', late: false, remindedOn: null, options: [] }] }),
      digest('obs', 'observer'),
    ];
    const lines = allLines(en, 'en', digests, []);
    const expected = digests.flatMap((d) => ringKeys(d).map((k) => `${d.project.id}|${k}`));
    expect(counted(lines).sort()).toEqual(expected.sort());
    // A manager's own commitments are shown in Your commitments but, as on their Today, not counted.
    expect(lines.yours.find((l) => l.key === 'qpp:commitment:m1')).toMatchObject({ ringKey: undefined, detail: 'Past its due date · 3 people wait on it' });
    // A team member's own, until they check in today, as teamItems counts them.
    const team = teamItems(en, {
      today: TODAY,
      myPersonId: 'me',
      commitments: [
        { taskId: 't1', name: 'Task t1', kept: false, overdue: true, reasons: ['overdue'], owners: [{ personId: 'me', checkedOn: null }] },
        { taskId: 't2', name: 'Task t2', kept: false, overdue: true, reasons: ['overdue'], owners: [{ personId: 'me', checkedOn: TODAY }] },
      ],
    } as never);
    expect(lines.yours.filter((l) => l.projectId === 'wgr' && l.ringKey?.startsWith('commitment:')).map((l) => l.ringKey)).toEqual(team.map((i) => i.key));
    // A client's deliveries and their side's commitments past their date, as guestItems counts them.
    const guest = guestItems(en, { today: TODAY, commitments: [{ taskId: 'g1', name: 'Task g1', relation: 'owes', kept: false, overdue: true, owners: [{ checkedOn: null }] }] } as never, [{ id: 'd1', taskName: 'Milestone 2' }]);
    expect(counted(lines).filter((k) => k.startsWith('qlr|')).sort()).toEqual(guest.map((i) => `qlr|${i.key}`).sort());
    // The stand-up and the moments, under the keys sprintCardItems gives them on the project's Today.
    expect(lines.yours.find((l) => l.projectId === 'wgr' && l.action?.open.kind === 'standup')!.ringKey).toBe(sprintCardItems('en', [cards[0]!], 3)[0]!.key);
    expect(decisionItems([])).toEqual([]);
  });

  it('leads every line with its project and gives each a key of its own across projects', () => {
    const counts = todayCounts(sources({ reading: { counts: { proposed: 1, findingsOpen: 0, questionsOpen: 0 } } }));
    const lines = allLines(en, 'en', [digest('qpp', 'manager', { counts }), digest('wgr', 'manager', { counts })], []);
    expect(lines.decision.map((l) => [l.projectId, l.key])).toEqual([
      ['qpp', 'qpp:row:facts'],
      ['wgr', 'wgr:row:facts'],
    ]);
  });

  it('orders dated lines by their date, past ones first, then undated lines by their project’s place (decision E136)', () => {
    const counts = todayCounts(sources({ reading: { counts: { proposed: 1, findingsOpen: 0, questionsOpen: 0 } } }));
    const ask = (id: string, decideBy: string) => ({ id, version: 1, asks: 'decide' as const, question: id, why: null, decideBy, late: decideBy < TODAY, remindedOn: null, options: [] });
    const lines = allLines(
      en,
      'en',
      [
        // On track, with the later contract date: its undated row comes last.
        digest('wgr', 'manager', { status: status('on_track', '2027-07-29'), counts }),
        digest('qpp', 'manager', { status: status('at_risk', '2027-08-31'), counts }),
        digest('jsc', 'sponsor', { asks: [ask('later', '2027-03-24'), ask('past', '2027-03-01')] }),
      ],
      [],
    );
    expect(lines.decision.map((l) => l.key)).toEqual(['jsc:ask:past', 'jsc:ask:later', 'qpp:row:facts', 'wgr:row:facts']);
  });

  it('keeps the contract dates gone by apart from those coming up, each across projects by date', () => {
    const row = (group: string, label: string, on: string, state: string) => ({ group, label, source: 'plan', occurrence: { on, state, candidates: null, nonWorking: false, subject: null, mark: null }, rule: null }) as never;
    const lines = allLines(en, 'en', [
      digest('a', 'manager', { comingUp: [row('passed', 'Solution design accepted', '2027-03-07', 'passed'), row('coming_up', 'Integration complete', '2027-04-30', 'upcoming')] }),
      digest('b', 'co_manager', { comingUp: [row('coming_up', 'First release accepted', '2027-04-29', 'upcoming')] }),
    ], []);
    expect(lines.passed.map((l) => [l.projectId, l.title])).toEqual([['a', 'Solution design accepted']]);
    expect(lines.comingUp.map((l) => [l.projectId, l.title])).toEqual([['b', 'First release accepted'], ['a', 'Integration complete']]);
    expect(lines.comingUp.every((l) => l.date! >= TODAY)).toBe(true);
  });

  it('orders Your commitments by risk across projects, and the commitments at risk keep the five that matter most', () => {
    const lines = allLines(
      en,
      'en',
      [
        digest('a', 'team', { own: [commitment('a1', { reasons: ['at_risk'], overdue: false })] }),
        digest('b', 'team', { own: [commitment('b1', { downstream: 2 }), commitment('b2')] }),
      ],
      [],
    );
    expect(lines.yours.map((l) => l.key)).toEqual(['b:commitment:b1', 'b:commitment:b2', 'a:commitment:a1']);
    const many = digest('m', 'manager', { atRisk: Array.from({ length: 7 }, (_, i) => ({ ...commitment(`r${i}`, { row: i }), mine: false, owners: [], confidence: null, confidenceOn: null, expectedOn: null, stale: false, dueSource: 'deadline' as const, otherDue: null, finish: '2027-03-07', inProgressSince: null })) });
    expect(allLines(en, 'en', [many], []).atRisk).toHaveLength(5);
  });

  it('gives a project where the person is sponsor its questions and values due, and nothing else', () => {
    const d = digest('qpp', 'sponsor', {
      asks: [{ id: 'a1', version: 1, asks: 'approve', question: 'Approve the hosting change?', why: 'The provider changed.', decideBy: '2027-03-15', late: false, remindedOn: null, options: [] }],
      due: [{ benefitId: 'b1', label: null, title: 'Fewer calls to clinics asking for results', every: 'month', period: '2027-03-01', since: '2027-04-01', periods: 1 }],
    });
    const lines = allLines(en, 'en', [d], []);
    expect(lines.decision).toHaveLength(1);
    expect(lines.decision[0]).toMatchObject({ caption: 'Approve · Needed by Monday 15 March 2027', title: 'Approve the hosting change?', action: { label: 'Approve' } });
    expect(lines.due[0]).toMatchObject({ caption: 'Record a value · Due since 1 April 2027', title: 'Fewer calls to clinics asking for results' });
    expect([...lines.yours, ...lines.atRisk, ...lines.notices, ...lines.reviews, ...lines.notHeard]).toEqual([]);
  });

  it('keeps an archived project’s values due, and only those (decision E142)', () => {
    const lines = allLines(en, 'en', [], [{ project: { id: 'qlr', name: 'Qamar lab results app', code: 'QLR', identity: 2, finishesOn: '2026-09-30' }, today: '2027-04-02', archivedOn: '2027-04-02', due: [{ benefitId: 'b1', label: null, title: 'Clinic staff print fewer results', every: 'month', period: '2027-03-01', since: '2027-04-01', periods: 1 }] }]);
    expect(lines.due.map((l) => [l.projectId, l.title])).toEqual([['qlr', 'Clinic staff print fewer results: the value for March 2027 is due.']]);
  });

  it('says a client’s deliveries, never a vendor’s, and is worded in Arabic', () => {
    const guest = { partyName: 'Side', owes: [], deliveries: [{ id: 'd1', taskId: 'm2', taskName: 'Milestone 2', round: 1, deliveredOn: '2027-03-01', reviewDue: '2027-03-15', version: 1 }] };
    expect(allLines(en, 'en', [digest('c', 'client_rep', { guest })], []).decision.map((l) => l.key)).toEqual(['c:delivery:d1']);
    expect(allLines(en, 'en', [digest('v', 'vendor_rep', { guest })], []).decision).toEqual([]);
    const counts = todayCounts(sources({ reading: { counts: { proposed: 11, findingsOpen: 0, questionsOpen: 0 } } }));
    expect(allLines(ar, 'ar', [digest('qpp', 'manager', { counts })], []).decision[0]!.title).toBe('11 معلومة للمراجعة');
  });
});
