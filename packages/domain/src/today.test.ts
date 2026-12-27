import { describe, expect, it } from 'vitest';
import {
  heldProjects,
  placeOrder,
  sprintMomentKey,
  todayCounts,
  waitingRows,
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
    deliveries: { unansweredInTime: 0, deliveries: [], toPrepare: [] },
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

/** An accepted milestone whose clause gives two sums. */
const TWO_SUMS = { taskId: 'g', name: 'Go-live', sum: true };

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
        deliveries: { unansweredInTime: 1, deliveries: [{ reviewState: 'open', task: { id: 'a' } }, { reviewState: 'ended', task: { id: 'b' } }], toPrepare: [TWO_SUMS] },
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
      contract: { datesToSet: 2, draftDocuments: 1, unanswered: 1, unansweredTask: 'b', toPrepare: [TWO_SUMS] },
      money: { requestsToCheck: 1, toDecide: 1, toLookBack: 1, slips: ['d3'] },
      registers: { drafts: 4, draftsIn: 'risk', pastDate: 3, pastDateIn: null },
      willMiss: 1,
      people: 2,
    } satisfies TodayCounts);
  });

  it('gives a co-manager no documents, payment requests, silent reviews or prompts, and no place for drafts with proposals waiting', () => {
    const counts = todayCounts(
      sources({
        pm: false,
        outgoing: [{ status: 'draft' }],
        deliveries: { unansweredInTime: 1, deliveries: [{ reviewState: 'ended', task: { id: 'b' } }], toPrepare: [TWO_SUMS] },
        drafting: {
          visible: true,
          drafts: { risk: 1, assumption: 0, issue: 0, dependency: 0, lesson: 0, benefit: 0, stakeholder: 0, letter: 0, message: 0, check: 0 },
          proposals: 1,
          pastDate: { risk: 0, issue: 0, dependency: 2 },
        },
        prompts: 3,
      }),
    )!;
    expect(counts.contract).toEqual({ datesToSet: 0, draftDocuments: 0, unanswered: 0, unansweredTask: null, toPrepare: [] });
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
    contract: { datesToSet: 1, draftDocuments: 1, unanswered: 1, unansweredTask: 't', toPrepare: [TWO_SUMS, { taskId: 'c', name: 'Handover', sum: false }] },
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
      'payment-g',
      'payment-c',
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
    expect(co.filter((k) => ['documents', 'payment-g', 'payment-c', 'unanswered', 'decide', 'people', 'dates'].includes(k))).toEqual([]);
  });

  it('names the milestone a payment request waits for, and whether a sum is to be chosen', () => {
    expect(waitingRows(all).filter((r) => r.milestone)).toEqual([
      { key: 'payment-g', kind: 'sum', count: 1, milestone: { taskId: 'g', name: 'Go-live' } },
      { key: 'payment-c', kind: 'payment', count: 1, milestone: { taskId: 'c', name: 'Handover' } },
    ]);
  });
});

describe('a row and a moment of one project’s Today', () => {
  it('shows the people to talk to in a row of their own', () => {
    const counts = todayCounts(sources({ prompts: 4 }))!;
    expect(waitingRows(counts)).toEqual([{ key: 'people', kind: 'people', count: 4 }]);
  });

  it('keys a moment by its sprint, the active one where the card has no number', () => {
    expect(sprintMomentKey({ kind: 'items_to_accept', count: 2 }, null)).toBe('sprint:items_to_accept:');
    expect(sprintMomentKey({ kind: 'plan_sprint', number: 5, on: TODAY }, 4)).toBe('sprint:plan_sprint:5');
  });
});

describe('placeOrder: a person’s projects, worst first (gate item 5)', () => {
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
