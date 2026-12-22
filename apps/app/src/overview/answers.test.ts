import { describe, expect, it } from 'vitest';
import { todayCounts } from '@almodeer/domain';
import { ar, en, FSI, PDI } from '@almodeer/i18n';
import type { Commitment, CommitmentsData, PartyData } from '../commitments/data';
import { decisionRows } from '../commitments/decisions';
import {
  clauseOf,
  DATED,
  datedReasons,
  daysFrom,
  decisionItems,
  guestItems,
  guestPlanSentence,
  hasStarted,
  ownedPlanSentence,
  runSentence,
  nextTitle,
  ringCount,
  stuckAs,
  stuckSentence,
  teamItems,
  teamPlanSentence,
  todayItems,
  todaySentence,
  trackMilestones,
  timelineNote,
  trackTitle,
  upcoming,
  waitingOnMe,
  workPlace,
  workState,
  WAITING_ID,
} from './answers';

const TODAY = '2027-03-10';
const plain = (s: string) => s.replaceAll(FSI, '').replaceAll(PDI, '');

function commitment(taskId: string, over: Partial<Commitment> = {}): Commitment {
  return { taskId, name: taskId, kept: false, reasons: [], percentComplete: 0, owners: [], owedToPartyId: null, ...over } as Commitment;
}

/** The demo at 10 March 2027: 4 done, none moving, 6 late, 2 at risk (both behind), 16 starting later. */
function demo(): { list: Commitment[]; starts: Map<string, string> } {
  const list: Commitment[] = [];
  const starts = new Map<string, string>();
  const add = (id: string, start: string, over: Partial<Commitment> = {}) => {
    list.push(commitment(id, over));
    starts.set(id, start);
  };
  for (let i = 0; i < 4; i++) add(`done${i}`, '2027-01-10', { kept: true, percentComplete: 100 });
  for (let i = 0; i < 5; i++) add(`overdue${i}`, '2027-02-01', { reasons: ['overdue'] });
  add('landsLate', '2027-03-01', { reasons: ['lands_late'] });
  add('behind0', '2027-03-01', { reasons: ['behind'] });
  add('behind1', '2027-03-01', { reasons: ['held_up'] });
  for (let i = 0; i < 16; i++) add(`later${i}`, `2027-04-${String(10 + i).padStart(2, '0')}`);
  return { list, starts };
}

describe('the work bar’s counts', () => {
  it('counts the demo as the design note does', () => {
    const { list, starts } = demo();
    const w = workState(list, starts, TODAY);
    expect(w.counts).toEqual({ done: 4, moving: 0, late: 6, atRisk: 2, later: 16 });
    expect(w.started).toBe(12);
    expect(w.stuck).toBe(8);
    expect(w.firstStart).toBe('2027-04-10');
    expect(w.stuckIds.has('behind0')).toBe(true);
  });

  it('counts as started what is done, due to start, or has progress', () => {
    const starts = new Map([['a', '2027-04-01']]);
    expect(hasStarted(commitment('a'), starts, TODAY)).toBe(false);
    expect(hasStarted(commitment('a', { percentComplete: 10 }), starts, TODAY)).toBe(true);
    expect(hasStarted(commitment('a', { kept: true }), starts, TODAY)).toBe(true);
    expect(hasStarted(commitment('b'), starts, TODAY)).toBe(false);
  });

  it('colours a stuck commitment by its most serious reason, and for the sponsor by the dated reasons only', () => {
    expect(stuckAs(commitment('a', { reasons: ['at_risk', 'behind'] }))).toBe('atRisk');
    expect(stuckAs(commitment('a', { reasons: ['will_miss'] }))).toBe('late');
    expect(stuckAs(commitment('a', { reasons: ['will_miss'] }), true)).toBeNull();
    expect(stuckAs(commitment('a', { reasons: ['at_risk', 'behind'] }), true)).toBe('atRisk');
    expect(stuckAs(commitment('a', { reasons: ['overdue', 'at_risk'] }), true)).toBe('late');
    expect(stuckAs(commitment('a', { kept: true, reasons: ['overdue'] }))).toBeNull();
  });

  it('counts for the sponsor only the reasons the plan dates on its own: overdue, lands late and behind', () => {
    expect(DATED).toEqual(['overdue', 'lands_late', 'behind']);
    // Held up is behind named by the late work it waits for (packages/domain), so it counts for the sponsor too…
    expect(datedReasons(['held_up'])).toEqual(['held_up']);
    expect(stuckAs(commitment('a', { reasons: ['held_up'] }), true)).toBe('atRisk');
    expect(stuckAs(commitment('a', { reasons: ['lands_late', 'held_up'] }), true)).toBe('late');
    // …but not beside an owner's mark, which it may stand for: no check-in reaches the sponsor (section 16).
    expect(datedReasons(['at_risk', 'held_up'])).toEqual([]);
    expect(stuckAs(commitment('a', { reasons: ['at_risk', 'held_up'] }), true)).toBeNull();
    expect(stuckAs(commitment('a', { reasons: ['at_risk', 'held_up'] }))).toBe('atRisk');
    const { list, starts } = demo();
    // On the demo the sponsor's count matches the managers': 8 stuck, 6 late and 2 at risk (docs/spaces-and-registers.md section 3.2).
    expect(workState(list, starts, TODAY, true).counts).toEqual({ done: 4, moving: 0, late: 6, atRisk: 2, later: 16 });
    expect(workPlace(list.find((c) => c.taskId === 'behind1')!, starts, TODAY, true)).toBe('atRisk');
  });
});

describe('the work bar’s title', () => {
  const state = (late: number, atRisk: number, done = 0, moving = 0, later = 0) => ({
    counts: { done, moving, late, atRisk, later },
    started: done + moving + late + atRisk,
    stuck: late + atRisk,
    firstStart: later > 0 ? '2027-04-01' : null,
    stuckIds: new Set<string>(),
  });

  it('counts the stuck among the commitments that have started, in both languages', () => {
    expect(stuckSentence(en, 'en', state(6, 2, 4))).toBe('8 of the 12 commitments that have started are stuck.');
    expect(stuckSentence(ar, 'ar', state(6, 2, 4))).toBe('تعثّر 8 من أصل 12 التزامًا بدأ العمل عليها.');
    expect(stuckSentence(ar, 'ar', state(1, 0, 1))).toBe('تعثّر التزام واحد من أصل التزامين بدأ العمل عليهما.');
    expect(stuckSentence(en, 'en', state(0, 0, 2, 3))).toBe('3 of the 5 commitments that have started are moving, and none is stuck.');
    expect(stuckSentence(en, 'en', state(0, 0, 0, 0, 2))).toBe('No commitment has started yet; the first starts on 1 April 2027.');
    expect(stuckSentence(en, 'en', state(0, 0))).toBe('No commitment has started yet.');
  });

  it('agrees the verb with the part counted: one stuck or moving is singular, in both languages', () => {
    expect(stuckSentence(en, 'en', state(1, 0, 11))).toBe('1 of the 12 commitments that have started is stuck.');
    expect(stuckSentence(en, 'en', state(0, 1))).toBe('The one commitment that has started is stuck.');
    expect(stuckSentence(en, 'en', state(0, 0, 4, 1))).toBe('1 of the 5 commitments that have started is moving, and none is stuck.');
    expect(stuckSentence(en, 'en', state(0, 0, 0, 1))).toBe('The one commitment that has started is moving, and it is not stuck.');
    expect(stuckSentence(en, 'en', state(1, 1, 10))).toBe('2 of the 12 commitments that have started are stuck.');
    expect(stuckSentence(ar, 'ar', state(1, 0, 11))).toBe('تعثّر التزام واحد من أصل 12 التزامًا بدأ العمل عليها.');
    expect(stuckSentence(ar, 'ar', state(0, 0, 4, 1))).toBe('يتقدّم التزام واحد من أصل 5 التزامات بدأ العمل عليها، ولم يتعثّر أيٌّ منها.');
    expect(stuckSentence(ar, 'ar', state(0, 1))).toBe('تعثّر الالتزام الوحيد الذي بدأ العمل عليه.');
  });
});

describe('Run’s sentence', () => {
  const state = (late: number, atRisk: number, done = 0, moving = 0) => ({
    counts: { done, moving, late, atRisk, later: 0 },
    started: done + moving + late + atRisk,
    stuck: late + atRisk,
    firstStart: null,
    stuckIds: new Set<string>(),
  });

  it('goes on to the people waiting on the reader, as docs/spaces-and-registers.md section 3.2 says it for Layla', () => {
    expect(runSentence(en, 'en', state(6, 2, 4), 3)).toBe('8 of the 12 commitments that have started are stuck, and 3 people are waiting on you.');
    expect(runSentence(ar, 'ar', state(6, 2, 4), 3)).toBe('تعثّر 8 من أصل 12 التزامًا بدأ العمل عليها، وينتظرك 3 أشخاص.');
    expect(runSentence(en, 'en', state(1, 0, 11), 1)).toBe('1 of the 12 commitments that have started is stuck, and 1 person is waiting on you.');
    expect(runSentence(ar, 'ar', state(6, 2, 4), 2)).toBe('تعثّر 8 من أصل 12 التزامًا بدأ العمل عليها، وينتظرك شخصان.');
    expect(runSentence(ar, 'ar', state(6, 2, 4), 12)).toBe('تعثّر 8 من أصل 12 التزامًا بدأ العمل عليها، وينتظرك 12 شخصًا.');
  });

  it('leaves the second clause out when nobody waits on the reader, as for Hana and the sponsor', () => {
    expect(runSentence(en, 'en', state(6, 2, 4), 0)).toBe('8 of the 12 commitments that have started are stuck.');
    expect(runSentence(ar, 'ar', state(6, 2, 4), 0)).toBe('تعثّر 8 من أصل 12 التزامًا بدأ العمل عليها.');
    // With nothing stuck nobody waits on a stuck commitment, so the moving sentence stands alone.
    expect(runSentence(en, 'en', state(0, 0, 2, 3), 2)).toBe('3 of the 5 commitments that have started are moving, and none is stuck.');
  });
});

describe('the milestone track', () => {
  const tasks = [
    { id: 'k', name: 'Project kick-off', milestone: true, finish: '2027-01-17', deadline: null, status: 'done', deadlineMissed: false },
    { id: 's', name: 'Solution design accepted', milestone: true, finish: '2027-02-28', deadline: '2027-03-07', status: 'not_started', deadlineMissed: true },
    { id: 't', name: 'Write the design', milestone: false, finish: '2027-02-20', deadline: null, status: 'in_progress', deadlineMissed: false },
    { id: 'g', name: 'Go-live', milestone: true, finish: '2027-08-22', deadline: '2027-08-31', status: 'not_started', deadlineMissed: false },
  ];

  it('takes the Schedule’s milestones with their planned dates, deadlines and the key date', () => {
    expect(trackMilestones(tasks, 'g', TODAY)).toEqual([
      { id: 'k', name: 'Project kick-off', date: '2027-01-17', due: null, done: true, late: false, key: false },
      { id: 's', name: 'Solution design accepted', date: '2027-02-28', due: '2027-03-07', done: false, late: true, key: false },
      { id: 'g', name: 'Go-live', date: '2027-08-22', due: '2027-08-31', done: false, late: false, key: true },
    ]);
  });

  it('titles the track with how far the key date sits from its contract date', () => {
    const milestones = trackMilestones(tasks, 'g', TODAY);
    const key = { name: 'Go-live', deadline: '2027-08-31', planned: '2027-08-22' };
    expect(trackTitle(en, 'en', key, milestones)).toBe('Go-live is planned 9 days before its contract date.');
    expect(plain(trackTitle(ar, 'ar', key, milestones))).toBe('«Go-live» مخطط له قبل موعده في العقد بـ9 أيام.');
    expect(trackTitle(en, 'en', { ...key, planned: '2027-09-02' }, milestones)).toBe('Go-live is planned 2 days after its contract date.');
    expect(trackTitle(en, 'en', { ...key, planned: '2027-08-31' }, milestones)).toBe('Go-live is planned for its contract date.');
    // Once done, the key date reads its actual finish against the contract date, never the planned day (E144).
    expect(trackTitle(en, 'en', { ...key, done: true, doneOn: '2027-09-03' }, milestones)).toBe('Finished on 3 September 2027, 3 days after its contract date, 31 August 2027.');
    expect(trackTitle(en, 'en', { ...key, done: true, doneOn: null }, milestones)).toBe('Go-live is done; the day it was done is not recorded.');
    expect(timelineNote(en, 'en', null, { name: 'Go-live' })).toBe('These are the Schedule’s planned dates. Go-live is drawn on the day it was done.');
    expect(trackTitle(en, 'en', null, milestones)).toBe('The next milestone, Solution design accepted, is planned for 28 February 2027.');
    expect(trackTitle(en, 'en', null, [])).toBe('Add a milestone to see the timeline.');
    expect(trackTitle(en, 'en', null, milestones.map((x) => ({ ...x, done: true })))).toBe('3 of 3 milestones done.');
  });

  it('reads the clause number from a deadline’s source in either language', () => {
    expect(clauseOf('Clause 4.4')).toBe('4.4');
    expect(clauseOf('البند 2.1')).toBe('2.1');
    expect(clauseOf('Annex B, M2')).toBeNull();
    expect(clauseOf(null)).toBeNull();
  });
});

describe('who waits on the reader', () => {
  it('keeps the people waiting on the reader’s stuck commitments, with those commitments', () => {
    const data = { mine: { waitingOnMe: [{ personId: 'tariq', taskIds: ['sdd', 'golive'] }, { personId: 'lina', taskIds: ['golive'] }] } } as unknown as CommitmentsData;
    expect(waitingOnMe(data, new Set(['sdd']))).toEqual([{ personId: 'tariq', taskIds: ['sdd'] }]);
    expect(waitingOnMe({ mine: null } as unknown as CommitmentsData, new Set(['sdd']))).toEqual([]);
  });
});

describe('the Today ring', () => {
  it('counts a team member’s own commitments at risk until they check in on them today', () => {
    const owner = (personId: string, checkedOn: string | null) => ({ personId, checkedOn }) as Commitment['owners'][number];
    const data = {
      today: TODAY,
      myPersonId: 'me',
      commitments: [
        commitment('a', { reasons: ['overdue'], owners: [owner('me', '2027-03-01')] }),
        commitment('b', { reasons: ['at_risk'], owners: [owner('me', TODAY)] }),
        commitment('c', { reasons: ['overdue'], owners: [owner('someone', null)] }),
        commitment('d', { owners: [owner('me', null)] }),
        commitment('e', { kept: true, reasons: [], owners: [owner('me', null)] }),
      ],
    } as unknown as CommitmentsData;
    expect(teamItems(en, data)).toEqual([{ key: 'commitment:a', label: 'a', detail: 'Past its due date', target: { task: 'a' } }]);
    expect(teamItems(en, { ...data, myPersonId: null })).toEqual([]);
  });

  it('counts a guest’s deliveries waiting and their side’s commitments past their date', () => {
    const party = {
      today: TODAY,
      commitments: [
        { taskId: 'x', relation: 'owes', kept: false, overdue: true, owners: [{ checkedOn: null }] },
        { taskId: 'y', relation: 'owes', kept: false, overdue: true, owners: [{ checkedOn: TODAY }] },
        { taskId: 'z', relation: 'owed', kept: false, overdue: true, owners: [] },
        { taskId: 'w', relation: 'owes', kept: false, overdue: false, owners: [] },
      ],
    } as unknown as PartyData;
    const items = guestItems(en, party, [{ id: 'd1', taskName: 'Solution design accepted' }]);
    expect(items.map((i) => i.key)).toEqual(['delivery:d1', 'commitment:x']);
    // A delivery is answered on Today itself; a commitment opens the party's commitments.
    expect(items.map((i) => i.target)).toEqual([{ seek: WAITING_ID }, { href: '/run/commitments' }]);
    expect(items[0]).toMatchObject({ label: 'Solution design accepted', detail: 'Waiting for your answer' });
  });

  it('counts the items gone since earlier today as handled, and starts again the next day', () => {
    const first = ringCount(null, ['row:facts', 'row:dates'], TODAY);
    expect(first).toMatchObject({ handled: 0, total: 2 });
    const later = ringCount(first.kept, ['row:dates'], TODAY);
    expect(later).toMatchObject({ handled: 1, total: 2 });
    const more = ringCount(later.kept, ['row:dates', 'row:people'], TODAY);
    expect(more).toMatchObject({ handled: 1, total: 3 });
    expect(more.kept.keys).toEqual(['row:facts', 'row:dates', 'row:people']);
    expect(ringCount(more.kept, ['row:people'], '2027-03-11')).toMatchObject({ handled: 0, total: 1, kept: { day: '2027-03-11', keys: ['row:people'] } });
  });

  it('gives Today one list by role, which its ring, its sentence and the Today badge all count', () => {
    const counts = todayCounts({
      manages: true,
      pm: true,
      reading: { counts: { proposed: 33, findingsOpen: 0, questionsOpen: 0 } },
      plans: null,
      commitments: null,
      dates: { groups: { needs_a_date: [1, 2] } },
      outgoing: [{ status: 'draft' }],
      deliveries: { unansweredInTime: 0, deliveries: [] },
      decisions: null,
      changes: null,
      drafting: null,
      prompts: 2,
    });
    // 33 facts and 2 dates are two rows, so two things, not 35: the badge says the same as the ring and the sentence.
    const rows = decisionRows(en, 'en', counts);
    const items = todayItems(en, { role: 'manager', decisions: rows, commitments: null, party: null, deliveries: null })!;
    expect(items.map((i) => i.key)).toEqual(['row:facts', 'row:dates', 'row:documents', 'row:people']);
    expect(items.map((i) => i.target)).toEqual([{ href: '/plan/documents/review' }, { href: '/plan/contract?view=dates' }, { href: '/plan/documents?view=outgoing' }, { people: true }]);
    const ring = ringCount(null, items.map((i) => i.key), TODAY);
    expect(ring.total - ring.handled).toBe(items.length);
    expect(todaySentence(en, 'en', items.length)).toBe('4 things need you today.');
    // A row with no page or task to open is listed with nothing to press.
    expect(decisionItems([{ key: 'unanswered', kind: 'unanswered', count: 1, label: 'x' }])[0]!.target).toBeNull();
    // Nothing is counted until every source has loaded, and nothing for a role Today counts nothing for.
    expect(todayItems(en, { role: 'co_manager', decisions: null, commitments: null, party: null, deliveries: null })).toBeNull();
    expect(todayItems(en, { role: 'sponsor', decisions: rows, commitments: null, party: null, deliveries: null })).toBeNull();
    expect(todayItems(en, { role: null, decisions: rows, commitments: null, party: null, deliveries: null })).toBeNull();
  });

  it('waits for a client’s deliveries but never asks a vendor for any', () => {
    const party = { today: TODAY, commitments: [] } as unknown as PartyData;
    expect(todayItems(en, { role: 'client_rep', decisions: null, commitments: null, party, deliveries: undefined })).toBeNull();
    expect(todayItems(en, { role: 'client_rep', decisions: null, commitments: null, party, deliveries: [{ id: 'd', taskName: 'M2' }] })).toHaveLength(1);
    expect(todayItems(en, { role: 'vendor_rep', decisions: null, commitments: null, party, deliveries: undefined })).toEqual([]);
  });

  it('says how many things need the person, in both languages', () => {
    expect(todaySentence(en, 'en', 0)).toBe('Nothing needs you today.');
    // Nothing open, but things offered below to set up: they are counted, never contradicted.
    expect(todaySentence(en, 'en', 0, 2)).toBe('Nothing is late; 2 things to set up.');
    expect(todaySentence(ar, 'ar', 0, 2)).toBe('لا شيء متأخر، وثمة أمران للإعداد.');
    expect(todaySentence(en, 'en', 3, 2)).toBe('3 things need you today.');
    expect(todaySentence(en, 'en', 1)).toBe('1 thing needs you today.');
    expect(todaySentence(en, 'en', 4)).toBe('4 things need you today.');
    expect(todaySentence(ar, 'ar', 2)).toBe('ينتظرك اليوم أمران.');
    expect(todaySentence(ar, 'ar', 4)).toBe('تنتظرك اليوم 4 أمور.');
    expect(todaySentence(ar, 'ar', 11)).toBe('ينتظرك اليوم 11 أمرًا.');
  });
});

describe('what is coming next', () => {
  const items = [
    { id: 'b', date: '2027-03-15', title: 'Meeting with Qamar Health Cluster' },
    { id: 'p', date: '2027-03-07', title: 'Solution design accepted' },
    { id: 'i', date: '2027-04-30', title: 'Integration complete' },
  ];

  it('keeps what is dated from today on, soonest first, and names the next', () => {
    expect(upcoming(items, TODAY).map((i) => i.id)).toEqual(['b', 'i']);
    expect(nextTitle(en, 'en', upcoming(items, TODAY)[0], TODAY)).toBe('Next: Meeting with Qamar Health Cluster, 15 March 2027.');
    expect(nextTitle(en, 'en', { id: 'x', date: TODAY, title: 'Go-live' }, TODAY)).toBe('Next: Go-live, today.');
    expect(nextTitle(en, 'en', undefined, TODAY)).toBe('No contract date or meeting brief is coming up.');
  });

  it('lists the days of the time blocks from today', () => {
    expect(daysFrom('2027-03-30', 3)).toEqual(['2027-03-30', '2027-03-31', '2027-04-01']);
  });
});

describe('Plan’s sentence for those who read the Schedule', () => {
  const client = { id: 'qamar', name: 'Qamar Health Cluster' };
  const key = { name: 'Go-live', deadline: '2027-08-31', planned: '2027-08-22' };
  // On the demo, 8 commitments are owed to Qamar Health Cluster and Project kick-off is done.
  const owed = Array.from({ length: 8 }, (_, i) => commitment(`q${i}`, { owedToPartyId: 'qamar', kept: i === 0 }));
  const others = [commitment('mine', { owedToPartyId: null }), commitment('vendor', { owedToPartyId: 'vendor' })];

  it('counts the commitments owed to the client that are still open, then gives the key date due and planned', () => {
    expect(ownedPlanSentence(en, 'en', { client, commitments: [...owed, ...others], key })).toBe(
      '7 of 8 commitments owed to Qamar Health Cluster are still open. Go-live is due 31 August 2027, and the Schedule plans it for 22 August 2027.',
    );
    expect(plain(ownedPlanSentence(ar, 'ar', { client, commitments: [...owed, ...others], key })!)).toBe(
      '7 من أصل 8 التزامات تجاه Qamar Health Cluster لم تُنجَز بعد. موعد Go-live في العقد 31 أغسطس 2027، وفي الجدول الزمني 22 أغسطس 2027.',
    );
  });

  it('agrees with one open commitment, and says so when every one is done or nothing is owed yet', () => {
    const oneOpen = owed.map((c, i) => ({ ...c, kept: i !== 3 }));
    expect(ownedPlanSentence(en, 'en', { client, commitments: oneOpen, key: null })).toBe('1 of 8 commitments owed to Qamar Health Cluster is still open.');
    expect(plain(ownedPlanSentence(ar, 'ar', { client, commitments: oneOpen, key: null })!)).toBe('التزام واحد من أصل 8 التزامات تجاه Qamar Health Cluster لم يُنجَز بعد.');
    expect(ownedPlanSentence(en, 'en', { client, commitments: owed.map((c) => ({ ...c, kept: true })), key: null })).toBe('Every commitment owed to Qamar Health Cluster is done.');
    expect(ownedPlanSentence(en, 'en', { client, commitments: others, key })).toBe('Nothing is owed to Qamar Health Cluster yet. Go-live is due 31 August 2027.');
    expect(plain(ownedPlanSentence(ar, 'ar', { client, commitments: others, key })!)).toBe('لا التزام تجاه Qamar Health Cluster حتى الآن. موعد Go-live في العقد 31 أغسطس 2027.');
  });

  it('says what it can without a client or a key date, and nothing without both', () => {
    expect(ownedPlanSentence(en, 'en', { client: null, commitments: owed, key })).toBe('Go-live is due 31 August 2027, and the Schedule plans it for 22 August 2027.');
    expect(ownedPlanSentence(en, 'en', { client: null, commitments: owed, key: null })).toBeNull();
  });
});

describe('Plan’s sentence for those who read no Schedule', () => {
  it('gives a client’s representative how many commitments between the two sides are still open', () => {
    const party = {
      partyName: 'Qamar Health Cluster',
      commitments: [
        { name: 'Provide the test data', relation: 'owes', kept: false, due: '2027-03-20', owners: [{ partyName: 'Qamar Health Cluster' }] },
        { name: 'Go-live', relation: 'owed', kept: false, due: '2027-08-31', owners: [{ partyName: 'Sarab Systems' }] },
        { name: 'Project kick-off', relation: 'owed', kept: true, due: '2027-01-17', owners: [{ partyName: 'Sarab Systems' }] },
        { name: 'Write the design', relation: 'waits_on', kept: false, due: '2027-02-20', owners: [{ partyName: 'Sarab Systems' }] },
      ],
    } as unknown as PartyData;
    expect(guestPlanSentence(en, 'en', party)).toBe('2 of 3 commitments between Qamar Health Cluster and Sarab Systems are still open. The next, Provide the test data, is due 20 March 2027.');
    const oneOpen = { ...party, commitments: party.commitments.map((c, i) => ({ ...c, kept: i !== 1 })) } as PartyData;
    expect(guestPlanSentence(en, 'en', oneOpen)).toBe('1 of 3 commitments between Qamar Health Cluster and Sarab Systems is still open. The next, Go-live, is due 31 August 2027.');
    expect(plain(guestPlanSentence(ar, 'ar', oneOpen)!)).toBe('التزام واحد من أصل 3 التزامات بين Qamar Health Cluster و Sarab Systems لم يُنجَز بعد. أقربها موعدًا «Go-live»، في 31 أغسطس 2027.');
    expect(plain(guestPlanSentence(ar, 'ar', party)!)).toBe('2 من أصل 3 التزامات بين Qamar Health Cluster و Sarab Systems لم تُنجَز بعد. أقربها موعدًا «Provide the test data»، في 20 مارس 2027.');
    const done = { ...party, commitments: party.commitments.map((c) => ({ ...c, kept: true })) } as PartyData;
    expect(guestPlanSentence(en, 'en', done)).toBe('Every commitment between Qamar Health Cluster and Sarab Systems is done.');
    expect(guestPlanSentence(en, 'en', { ...party, partyName: null })).toBeNull();
  });

  it('gives an observer the contract’s date and the team', () => {
    expect(teamPlanSentence(en, 'en', '2027-08-31', 12, 3)).toBe('The project’s contract date is 31 August 2027, and 12 people from 3 parties are on its team.');
    expect(teamPlanSentence(ar, 'ar', '2027-08-31', 12, 2)).toBe('موعد العقد للمشروع 31 أغسطس 2027، ويضم فريقه 12 شخصًا من طرفين.');
    expect(teamPlanSentence(ar, 'ar', '2027-08-31', 3, 3)).toBe('موعد العقد للمشروع 31 أغسطس 2027، ويضم فريقه 3 أشخاص من 3 أطراف.');
    expect(teamPlanSentence(en, 'en', null, 1, 1)).toBe('1 person from 1 party is on the team.');
  });
});
