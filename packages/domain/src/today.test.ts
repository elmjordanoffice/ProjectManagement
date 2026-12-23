import { describe, expect, it } from 'vitest';
import { RISK_REASONS, type RiskReason } from './commitments';
import {
  acrossOrder,
  countsInRing,
  heldProjects,
  projectPlaceOf,
  placeOrder,
  riskFirst,
  ringKeys,
  sprintMomentKey,
  todayCounts,
  waitingRows,
  WAITING_ROW_KINDS,
  type TodayCommitment,
  type TodayCountSources,
  type TodayCounts,
  type TodayDigest,
  type TodayPlace,
} from './today';

const TODAY = '2027-03-10';

/** A project manager's sources with nothing waiting. */
function sources(over: Partial<TodayCountSources> = {}): TodayCountSources {
  return {
    manages: true,
    pm: true,
    reading: { counts: { proposed: 0, findingsOpen: 0, questionsOpen: 0 } },
    plans: { visible: true, canManage: true, canApprove: true, plans: [] },
    commitments: { commitments: [] },
    dates: { groups: { needs_a_date: [] } },
    outgoing: [],
    deliveries: { unansweredInTime: 0, deliveries: [] },
    decisions: { today: TODAY, decisions: [] },
    changes: { log: [] },
    drafting: {
      visible: true,
      drafts: { risk: 0, assumption: 0, issue: 0, dependency: 0, lesson: 0, benefit: 0, stakeholder: 0, letter: 0, message: 0, check: 0 },
      proposals: 0,
      pastDate: { risk: 0, issue: 0, dependency: 0 },
    },
    prompts: 0,
    ...over,
  };
}

const plan = (kind: 'charter' | 'scope' | 'schedule' | 'risks', review: { status: string | null; stale: boolean; open: number } | null, run: string | null = null) => ({
  kind,
  current: { status: 'draft' as const },
  draftRun: run ? { status: run } : null,
  review,
});

describe('todayCounts: the one rule behind "Waiting for your decision" (E138)', () => {
  it('gives nothing to anyone but the managers', () => {
    expect(todayCounts(sources({ manages: false, pm: false }))).toBeNull();
  });

  it('counts the reading, the plan set, the contract, the logs, the registers, will-miss and the prompts', () => {
    const counts = todayCounts(
      sources({
        reading: { counts: { proposed: 33, findingsOpen: 2, questionsOpen: 1 } },
        plans: {
          visible: true,
          canManage: true,
          canApprove: true,
          plans: [
            plan('charter', { status: 'succeeded', stale: false, open: 3 }),
            plan('scope', null),
            plan('schedule', { status: 'succeeded', stale: false, open: 0 }),
            plan('risks', null, 'running'),
            { kind: 'stakeholders', current: { status: 'approved' }, draftRun: null, review: null },
          ],
        },
        commitments: { commitments: [{ kept: false, confidence: 'will_miss' }, { kept: true, confidence: 'will_miss' }, { kept: false, confidence: 'sure' }] },
        dates: { groups: { needs_a_date: [1, 2] } },
        outgoing: [{ status: 'draft' }, { status: 'sent' }],
        deliveries: { unansweredInTime: 1, deliveries: [{ reviewState: 'open', task: { id: 'a' } }, { reviewState: 'ended', task: { id: 'b' } }] },
        decisions: {
          today: TODAY,
          decisions: [
            { id: 'd1', status: 'open', kind: 'general', askedOfSponsor: false, decideBy: null, lookBackOn: null, outcome: null },
            { id: 'd2', status: 'open', kind: 'general', askedOfSponsor: true, decideBy: null, lookBackOn: null, outcome: null },
            { id: 'd3', status: 'open', kind: 'slip', askedOfSponsor: false, decideBy: null, lookBackOn: null, outcome: null },
            { id: 'd4', status: 'decided', kind: 'general', askedOfSponsor: false, decideBy: null, lookBackOn: '2027-03-01', outcome: null },
            { id: 'd5', status: 'decided', kind: 'general', askedOfSponsor: false, decideBy: null, lookBackOn: '2027-03-11', outcome: null },
          ],
        },
        changes: { log: [{ status: 'assessing' }, { status: 'decided' }] },
        drafting: {
          visible: true,
          drafts: { risk: 4, assumption: 0, issue: 0, dependency: 0, lesson: 0, benefit: 0, stakeholder: 0, letter: 0, message: 0, check: 0 },
          proposals: 0,
          pastDate: { risk: 1, issue: 2, dependency: 0 },
        },
        prompts: 2,
      }),
    )!;
    expect(counts).toEqual({
      pm: true,
      reading: { proposed: 33, findingsOpen: 2, questionsOpen: 1 },
      secondOpinion: [{ kind: 'charter', open: 3 }],
      // The scope was never reviewed; the risks are still being drafted.
      toReview: ['scope'],
      toApprove: 1,
      contract: { datesToSet: 2, draftDocuments: 1, unanswered: 1, unansweredTask: 'b' },
      money: { requestsToCheck: 1, toDecide: 1, toLookBack: 1, slips: ['d3'] },
      registers: { drafts: 4, draftsIn: 'risk', pastDate: 3, pastDateIn: null },
      willMiss: 1,
      people: 2,
    } satisfies TodayCounts);
  });

  it('gives a co-manager no documents, silent reviews or prompts, and no place for drafts with proposals waiting', () => {
    const counts = todayCounts(
      sources({
        pm: false,
        outgoing: [{ status: 'draft' }],
        deliveries: { unansweredInTime: 1, deliveries: [{ reviewState: 'ended', task: { id: 'b' } }] },
        drafting: {
          visible: true,
          drafts: { risk: 1, assumption: 0, issue: 0, dependency: 0, lesson: 0, benefit: 0, stakeholder: 0, letter: 0, message: 0, check: 0 },
          proposals: 1,
          pastDate: { risk: 0, issue: 0, dependency: 2 },
        },
        prompts: 3,
      }),
    )!;
    expect(counts.contract).toEqual({ datesToSet: 0, draftDocuments: 0, unanswered: 0, unansweredTask: null });
    expect(counts.people).toBe(0);
    expect(counts.registers).toEqual({ drafts: 2, draftsIn: null, pastDate: 2, pastDateIn: 'dependency' });
  });

  it('leaves out what was not read or not given: the logs, the registers, the reading', () => {
    const counts = todayCounts(sources({ decisions: null, drafting: { visible: false }, reading: { counts: null }, plans: { visible: false } }))!;
    expect([counts.money, counts.registers, counts.reading, counts.toReview, counts.toApprove]).toEqual([null, null, null, [], 0]);
  });
});

describe('waitingRows', () => {
  const all: TodayCounts = {
    pm: true,
    reading: { proposed: 1, findingsOpen: 1, questionsOpen: 1 },
    secondOpinion: [
      { kind: 'charter', open: 2 },
      { kind: 'scope', open: 1 },
    ],
    toReview: ['schedule'],
    toApprove: 1,
    contract: { datesToSet: 1, draftDocuments: 1, unanswered: 1, unansweredTask: 't' },
    money: { requestsToCheck: 1, toDecide: 1, toLookBack: 1, slips: [] },
    registers: { drafts: 1, draftsIn: null, pastDate: 1, pastDateIn: null },
    willMiss: 1,
    people: 1,
  };

  it('keeps Today’s order, one row per plan with points open', () => {
    expect(waitingRows(all).map((r) => r.key)).toEqual([
      'facts',
      'issues',
      'questions',
      'second-charter',
      'second-scope',
      'review',
      'approve',
      'dates',
      'documents',
      'unanswered',
      'requests',
      'decide',
      'lookBack',
      'drafts',
      'pastDate',
      'willMiss',
      'people',
    ]);
  });

  it('shows the project manager’s own rows to no one else, and no row that counts nothing', () => {
    const co = waitingRows({ ...all, pm: false, contract: { ...all.contract, datesToSet: 0 } }).map((r) => r.key);
    expect(co.filter((k) => ['documents', 'unanswered', 'decide', 'people', 'dates'].includes(k))).toEqual([]);
  });
});

/** A digest with nothing in it, for the role given. */
function digest(role: TodayDigest['role'], over: Partial<TodayDigest> = {}): TodayDigest {
  return {
    project: { id: 'p', name: 'P', code: 'P', identity: 0, finishesOn: null },
    role,
    today: TODAY,
    status: null,
    personId: null,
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

const commitment = (taskId: string, over: Partial<TodayCommitment> = {}): TodayCommitment => ({
  taskId,
  name: taskId,
  due: '2027-03-01',
  otherDue: null,
  overdue: true,
  lateBy: 9,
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

describe('ringKeys: what each project counts in the ring, as its own Today does (E141)', () => {
  it('counts the managers’ rows, the warning once and the moments', () => {
    const counts = todayCounts(sources({ reading: { counts: { proposed: 3, findingsOpen: 0, questionsOpen: 0 } }, prompts: 1 }))!;
    const keys = ringKeys(
      digest('manager', {
        counts,
        warning: { today: TODAY, status: 'at_risk', worse: { on: '2027-03-24', status: 'off_track', reasons: [] }, better: null, sponsorName: null, owedNames: [], money: { currency: 'SAR', digits: 2 } },
        moments: { cards: [{ kind: 'close_sprint', number: 4 }, { kind: 'standup' }], sprint: 4 },
      }),
    );
    expect(keys).toEqual(['row:facts', 'sponsorWarning:2027-03-24:off_track', 'sprint:close_sprint:4', 'sprint:standup:4']);
  });

  it('shows the people to talk to and never counts them: their row is there, with no key in the ring', () => {
    const counts = todayCounts(sources({ prompts: 4 }))!;
    expect(waitingRows(counts)).toEqual([{ key: 'people', kind: 'people', count: 4 }]);
    expect(ringKeys(digest('manager', { counts }))).toEqual([]);
    expect(WAITING_ROW_KINDS.filter((kind) => !countsInRing(kind))).toEqual(['people']);
  });

  it('counts a team member’s own late commitment until they check in today, and never one held up', () => {
    expect(ringKeys(digest('team', { own: [commitment('a'), commitment('b', { checkedToday: true }), commitment('c', { heldUp: true, reasons: ['held_up'] })] }))).toEqual(['commitment:a']);
  });

  it('counts a client’s deliveries and their side’s overdue work; a vendor is asked no delivery', () => {
    const guest = {
      partyName: 'Client',
      owes: [commitment('late'), commitment('later', { overdue: false, reasons: [] }), commitment('told', { checkedToday: true })],
      deliveries: [{ id: 'd', taskId: 't', taskName: 'T', round: 1, deliveredOn: TODAY, reviewDue: null, version: 1 }],
    };
    expect(ringKeys(digest('client_rep', { guest }))).toEqual(['delivery:d', 'commitment:late']);
    expect(ringKeys(digest('vendor_rep', { guest }))).toEqual(['commitment:late']);
  });

  it('counts a sponsor’s questions, and nothing for an observer', () => {
    const ask = { id: 'q', version: 1, asks: 'approve' as const, question: 'Q', why: null, decideBy: '2027-03-15', late: false, remindedOn: null, options: [] };
    expect(ringKeys(digest('sponsor', { asks: [ask] }))).toEqual(['ask:q']);
    expect(ringKeys(digest('observer', { asks: [ask] }))).toEqual([]);
  });

  it('keys a moment by its sprint, the active one where the card has no number', () => {
    expect(sprintMomentKey({ kind: 'items_to_accept', count: 2 }, null)).toBe('sprint:items_to_accept:');
    expect(sprintMomentKey({ kind: 'plan_sprint', number: 5, on: TODAY }, 4)).toBe('sprint:plan_sprint:5');
  });
});

/** A small deterministic generator, so the generated cases are the same on every run. */
function generator(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2 ** 31;
    return s / 2 ** 31;
  };
}

describe('acrossOrder on generated lines (gate item 5)', () => {
  const places: TodayPlace[] = [
    { projectId: 'wgr', status: 'on_track', contract: '2027-07-29', name: 'Wadi Ghaim refill app' },
    { projectId: 'qpp', status: 'at_risk', contract: '2027-08-31', name: 'Qamar patient portal' },
    { projectId: 'qlr', status: 'on_track', contract: '2026-09-30', name: 'Qamar lab results app' },
  ];

  it('puts the projects worst first: status, then the nearest contract date, then the name', () => {
    expect(placeOrder(places).map((p) => p.projectId)).toEqual(['qpp', 'qlr', 'wgr']);
  });

  it('orders a guest’s projects, which read no status, by the contract date, then the name', () => {
    const guest = places.map((p) => ({ ...p, status: null }));
    expect(placeOrder(guest).map((p) => p.projectId)).toEqual(['qlr', 'wgr', 'qpp']);
    expect(placeOrder([{ projectId: 'b', status: null, contract: null, name: 'B' }, { projectId: 'a', status: null, contract: null, name: 'A' }]).map((p) => p.projectId)).toEqual(['a', 'b']);
  });

  it('dated lines by date, past ones first; undated lines by their project’s place; a project’s own lines in its own order', () => {
    const random = generator(20270310);
    const days = ['2027-02-14', '2027-02-28', '2027-03-07', '2027-03-10', '2027-03-15', '2027-03-24', '2027-04-01'];
    for (let round = 0; round < 200; round++) {
      const lines = Array.from({ length: 1 + Math.floor(random() * 12) }, (_, i) => {
        const projectId = places[Math.floor(random() * places.length)]!.projectId;
        const date = random() < 0.5 ? days[Math.floor(random() * days.length)]! : null;
        return { projectId, date, id: `${round}:${i}` };
      });
      const ordered = acrossOrder(lines, places);
      expect(ordered).toHaveLength(lines.length);
      const rank = new Map(placeOrder(places).map((p, i) => [p.projectId, i]));
      const firstUndated = ordered.findIndex((l) => l.date === null);
      // Every dated line comes before every undated one.
      if (firstUndated >= 0) expect(ordered.slice(firstUndated).every((l) => l.date === null)).toBe(true);
      for (let i = 1; i < ordered.length; i++) {
        const a = ordered[i - 1]!;
        const b = ordered[i]!;
        if (a.date !== null && b.date !== null) {
          expect(a.date <= b.date).toBe(true);
          if (a.date === b.date) expect(rank.get(a.projectId)! <= rank.get(b.projectId)!).toBe(true);
        }
        if (a.date === null && b.date === null) expect(rank.get(a.projectId)! <= rank.get(b.projectId)!).toBe(true);
      }
      // Lines of one project with the same date, or both undated, keep the order their project gave them.
      for (const p of places) {
        for (const key of [null, ...days]) {
          const given = lines.filter((l) => l.projectId === p.projectId && l.date === key).map((l) => l.id);
          expect(ordered.filter((l) => l.projectId === p.projectId && l.date === key).map((l) => l.id)).toEqual(given);
        }
      }
    }
  });

  it('orders commitments by risk first, then the project’s place, never by who owns them', () => {
    const lines = [
      { ...commitment('wgr-late', { reasons: ['lands_late'] }), projectId: 'wgr' },
      { ...commitment('qlr-over'), projectId: 'qlr' },
      { ...commitment('qpp-over'), projectId: 'qpp' },
      { ...commitment('qpp-waited', { downstream: 4 }), projectId: 'qpp' },
    ];
    expect(acrossOrder(lines, places, riskFirst).map((l) => l.taskId)).toEqual(['qpp-waited', 'qpp-over', 'qlr-over', 'wgr-late']);
  });

  it('ranks by the first reason as byRisk does, and puts a commitment with no due date after one with one', () => {
    const reasons = (r: RiskReason) => commitment(r, { reasons: [r] });
    const shuffled = [...RISK_REASONS].reverse().map(reasons);
    expect(shuffled.sort(riskFirst).map((c) => c.taskId)).toEqual([...RISK_REASONS]);
    expect([commitment('none', { due: null }), commitment('dated')].sort(riskFirst).map((c) => c.taskId)).toEqual(['dated', 'none']);
  });

  it('places a digest by the contract date its status reads, or the project’s own for a guest', () => {
    const status = { status: 'at_risk' as const, shown: 'at_risk' as const, since: TODAY, updated: { on: TODAY, at: TODAY }, finish: null, contract: '2027-08-31' };
    expect(projectPlaceOf(digest('manager', { status, project: { id: 'qpp', name: 'Q', code: 'QPP', identity: 0, finishesOn: '2027-09-01' } }))).toEqual({
      projectId: 'qpp',
      status: 'at_risk',
      contract: '2027-08-31',
      name: 'Q',
    });
    expect(projectPlaceOf(digest('client_rep', { project: { id: 'qpp', name: 'Q', code: 'QPP', identity: 0, finishesOn: '2027-09-01' } })).contract).toBe('2027-09-01');
  });
});

describe('heldProjects (E132, E134)', () => {
  const p = (id: string, myRole: TodayDigest['role'] | null, archivedOn: string | null = null) => ({ id, myRole, archivedOn });

  it('offers All my projects with two or more held projects that are not archived', () => {
    expect(heldProjects([p('a', 'manager'), p('b', 'team')])).toMatchObject({ offered: true, sponsorOnly: false });
    expect(heldProjects([p('a', 'manager'), p('b', 'team', '2027-04-02')])).toMatchObject({ offered: false });
    expect(heldProjects([p('a', 'manager'), p('b', null)]).held.map((x) => x.id)).toEqual(['a']);
  });

  it('keeps the short list for a sponsor of every project they hold', () => {
    expect(heldProjects([p('a', 'sponsor'), p('b', 'sponsor'), p('c', null)])).toMatchObject({ offered: true, sponsorOnly: true });
    expect(heldProjects([p('a', 'sponsor'), p('b', 'team')]).sponsorOnly).toBe(false);
    expect(heldProjects([]).sponsorOnly).toBe(false);
  });
});
