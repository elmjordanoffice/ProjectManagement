import { describe, expect, it } from 'vitest';
import { deadlinesOf, todayCounts, type Finish } from '@almodeer/domain';
import { ar, en, FSI, PDI } from '@almodeer/i18n';
import type { Commitment, CommitmentsData, PartyData } from '../commitments/data';
import { decisionRows } from '../commitments/decisions';
import type { PlanSnapshot, PlanTask } from '../plan/data';
import { finishTone } from '../plan/finishDates';
import {
  clauseOf,
  daysFrom,
  decisionItems,
  guestItems,
  guestPlanSentence,
  keyDateFact,
  ownedPlanSentence,
  runSentence,
  comingItems,
  nextTitle,
  noneThisWeek,
  passedLine,
  ringCount,
  cardFinish,
  teamItems,
  teamPlanSentence,
  todayItems,
  todaySentence,
  trackMilestones,
  trackTitle,
  upcoming,
  workPlace,
  workSentence,
  workState,
  type WorkState,
  WAITING_ID,
} from './answers';

const TODAY = '2027-03-10';
const plain = (s: string) => s.replaceAll(FSI, '').replaceAll(PDI, '');

function commitment(taskId: string, over: Partial<Commitment> = {}): Commitment {
  return { taskId, name: taskId, kept: false, overdue: false, heldUp: false, heldUpBy: [], reasons: [], percentComplete: 0, owners: [], owedToPartyId: null, start: '2027-03-01', ...over } as Commitment;
}

/** The demo at 10 March 2027: 4 done, none on track, 5 late, 3 at risk (one landing late, two held up), 16 starting later. */
function demo(): Commitment[] {
  const list: Commitment[] = [];
  for (let i = 0; i < 4; i++) list.push(commitment(`done${i}`, { kept: true, percentComplete: 100 }));
  for (let i = 0; i < 5; i++) list.push(commitment(`overdue${i}`, { reasons: ['overdue'], overdue: true }));
  list.push(commitment('landsLate', { reasons: ['lands_late', 'held_up'] }));
  list.push(commitment('heldUp0', { reasons: ['held_up'] }), commitment('heldUp1', { reasons: ['held_up'], start: '2027-03-21' }));
  for (let i = 0; i < 16; i++) list.push(commitment(`later${i}`, { start: `2027-04-${String(10 + i).padStart(2, '0')}` }));
  return list;
}

describe('the work bar’s counts', () => {
  it('counts each commitment once, in the place the one rule gives it (`placeOf`)', () => {
    const w = workState(demo(), TODAY);
    // Landing late is at risk until its due date passes; only work past its due date is late.
    expect(w.counts).toEqual({ done: 4, onTrack: 0, late: 5, atRisk: 3, later: 16 });
    expect(w.started).toBe(12);
    expect(w.trouble).toBe(8);
    expect(w.firstStart).toBe('2027-04-10');
    expect(w.troubleIds.has('heldUp1')).toBe(true);
    expect(workPlace(commitment('a', { reasons: ['will_miss'] }), TODAY)).toBe('atRisk');
  });

  it('counts for the sponsor by the dated reasons alone', () => {
    // On the demo the sponsor's count matches the managers' (docs/spaces-and-registers.md section 3.2).
    expect(workState(demo(), TODAY, true).counts).toEqual({ done: 4, onTrack: 0, late: 5, atRisk: 3, later: 16 });
    expect(workPlace(commitment('a', { reasons: ['will_miss'] }), TODAY, true)).toBe('onTrack');
    expect(workPlace(commitment('a', { reasons: ['at_risk', 'behind'] }), TODAY, true)).toBe('atRisk');
  });
});

/** The bar's counts as `workState` gives them. */
const work = (late: number, atRisk: number, done = 0, onTrack = 0, later = 0, ahead = 0): WorkState => ({
  counts: { done, onTrack, late, atRisk, later },
  started: done + onTrack + late + atRisk,
  trouble: late + atRisk,
  ahead,
  firstStart: later > 0 ? '2027-04-01' : null,
  troubleIds: new Set<string>(),
});

describe('the work bar’s title', () => {
  it('says how many of those planned to have started by now are late and at risk, as the demo does', () => {
    expect(workSentence(en, 'en', workState(demo().filter((c) => c.taskId !== 'heldUp1').concat(commitment('heldUp1', { reasons: ['held_up'], start: '2027-02-22' })), TODAY))).toBe(
      'Of the 12 commitments planned to have started by now, 5 are late and 3 at risk.',
    );
    expect(workSentence(ar, 'ar', work(5, 3, 4, 0, 16))).toBe('من بين 12 التزامًا كان مخططًا أن تبدأ حتى اليوم، فات موعد 5، و3 في خطر.');
    expect(workSentence(en, 'en', work(1, 1, 10))).toBe('Of the 12 commitments planned to have started by now, 1 is late and 1 at risk.');
    expect(workSentence(ar, 'ar', work(1, 2, 0))).toBe('من بين 3 التزامات كان مخططًا أن تبدأ حتى اليوم، فات موعد واحد، واثنان في خطر.');
    expect(workSentence(en, 'en', work(2, 0, 10))).toBe('Of the 12 commitments planned to have started by now, 2 are late.');
    expect(workSentence(en, 'en', work(0, 1, 11))).toBe('Of the 12 commitments planned to have started by now, 1 is at risk.');
    expect(workSentence(en, 'en', work(0, 0, 2, 3))).toBe('Of the 5 commitments planned to have started by now, 3 are on track and none is late or at risk.');
    expect(workSentence(ar, 'ar', work(0, 0, 4, 1))).toBe('من بين 5 التزامات كان مخططًا أن تبدأ حتى اليوم، واحد في موعده، ولا شيء منها فات موعده أو في خطر.');
    expect(workSentence(en, 'en', work(1, 0))).toBe('The one commitment planned to have started by now is late.');
    expect(workSentence(ar, 'ar', work(0, 1))).toBe('الالتزام الوحيد الذي كان مخططًا أن يبدأ حتى اليوم في خطر.');
  });

  it('says that all are done when they are, and that those started are done when others start later', () => {
    expect(workSentence(en, 'en', work(0, 0, 5))).toBe('All 5 commitments are done.');
    expect(workSentence(ar, 'ar', work(0, 0, 5))).toBe('أُنجزت كل الالتزامات، وعددها 5.');
    expect(workSentence(en, 'en', work(0, 0, 5, 0, 2))).toBe('The 5 that have started are done.');
    expect(workSentence(ar, 'ar', work(0, 0, 2, 0, 2))).toBe('أُنجز الالتزامان اللذان بدآ.');
    expect(workSentence(en, 'en', work(0, 0, 0, 0, 2))).toBe('No commitment has started yet; the first starts on 1 April 2027.');
    expect(workSentence(en, 'en', work(0, 0))).toBe('No commitment has started yet.');
  });

  it('never counts one at risk that starts later among those planned to have started', () => {
    // The demo's own list has none; here Build secure messaging would start on 21 March.
    const w = workState(demo(), TODAY);
    expect(w.ahead).toBe(1);
    expect(workSentence(en, 'en', w)).toBe('Of the 11 commitments planned to have started by now, 5 are late and 2 at risk. 1 more, not due to start yet, is at risk.');
    expect(workSentence(ar, 'ar', w)).toBe('من بين 11 التزامًا كان مخططًا أن تبدأ حتى اليوم، فات موعد 5، واثنان في خطر. وواحد آخر لم يحن بدؤه في خطر.');
  });

  it('calls nothing stuck or moving: those words are not the bar’s', () => {
    const say = (value: unknown): string[] => (typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(say) : []);
    for (const m of [en, ar]) for (const text of say([m.todayScreen.work, m.visuals.workBar, m.spaceHomes.runWaiting, m.find.filters.parts])) expect(text).not.toMatch(/stuck|moving|تعثّ?ر|يتقدّم/i);
  });
});

describe('Run’s sentence', () => {
  it('goes on to the people waiting on the reader, as docs/spaces-and-registers.md section 3.2 says it', () => {
    expect(runSentence(en, 'en', work(5, 3, 4, 0, 16), 3)).toBe('Of the 12 commitments planned to have started by now, 5 are late and 3 at risk, and 3 people are waiting on you.');
    expect(runSentence(ar, 'ar', work(5, 3, 4, 0, 16), 3)).toBe('من بين 12 التزامًا كان مخططًا أن تبدأ حتى اليوم، فات موعد 5، و3 في خطر، وينتظرك 3 أشخاص.');
    expect(runSentence(en, 'en', work(1, 0, 11), 1)).toBe('Of the 12 commitments planned to have started by now, 1 is late, and 1 person is waiting on you.');
    expect(runSentence(ar, 'ar', work(5, 3, 4), 2)).toBe('من بين 12 التزامًا كان مخططًا أن تبدأ حتى اليوم، فات موعد 5، و3 في خطر، وينتظرك شخصان.');
  });

  it('leaves the second clause out when nobody waits on the reader, as for Hana and the sponsor', () => {
    expect(runSentence(en, 'en', work(5, 3, 4), 0)).toBe('Of the 12 commitments planned to have started by now, 5 are late and 3 at risk.');
  });
});

/** Go-live on the demo: the contract's 31 August, 26 September if the rest goes to plan, 8 December at the pace so far. */
const GO_LIVE: Finish = {
  today: TODAY,
  key: { taskId: 'g', name: 'Go-live' },
  contract: { date: '2027-08-31', source: 'Clause 4.4' },
  finished: null,
  restToPlan: { on: '2027-09-26', days: 26 },
  atPace: { on: '2027-12-08', days: 99 },
  oneDate: false,
  noDate: null,
};
const FINISHED: Finish = { ...GO_LIVE, contract: { date: '2026-09-30', source: 'Clause 4.3' }, finished: { on: '2026-10-28', days: 28 }, restToPlan: null, atPace: null };

describe('the project card’s word on the contract date', () => {
  const done = { done: true, doneOn: '2026-10-28' };
  it('says when a finished project finished, to a client or the organisation’s leaders as to its team', () => {
    expect(cardFinish(FINISHED, done, '2026-09-30', TODAY)).toEqual({ says: 'finished', on: '2026-10-28', days: 28 });
    expect(cardFinish(null, done, '2026-09-30', TODAY)).toEqual({ says: 'finished', on: '2026-10-28', days: 28 });
    // Finished before its contract date: no days are left to count either.
    expect(cardFinish(null, { done: true, doneOn: '2027-03-01' }, '2027-08-31', TODAY)).toEqual({ says: 'finished', on: '2027-03-01', days: -183 });
    expect(cardFinish(null, { done: true, doneOn: null }, '2026-09-30', TODAY)).toEqual({ says: 'finished', on: null, days: null });
  });
  it('counts days past the date only when it is known not to be done', () => {
    expect(cardFinish(GO_LIVE, { done: false, doneOn: null }, '2027-08-31', TODAY)).toEqual({ says: 'days' });
    expect(cardFinish(null, { done: false, doneOn: null }, '2027-03-01', TODAY)).toEqual({ says: 'days' });
    expect(cardFinish(null, null, '2027-03-01', TODAY)).toEqual({ says: 'nothing' });
    expect(cardFinish(null, null, '2027-08-31', TODAY)).toEqual({ says: 'days' });
  });
  it('counts no days past it while its milestone is delivered and waits for its party', () => {
    const delivered = { on: '2027-03-05', daysAfter: 4, to: 'client' as const };
    expect(cardFinish({ ...GO_LIVE, delivered }, null, '2027-03-01', TODAY)).toEqual({ says: 'delivered', delivered });
    // The organisation's leaders, who read no forecast, are told the same.
    expect(cardFinish(null, { done: false, doneOn: null, deliveredOn: '2027-03-05', deliveredTo: 'client' }, '2027-03-01', TODAY)).toEqual({ says: 'delivered', delivered });
  });
});

describe('the milestone track', () => {
  const task = (id: string, name: string, over: Partial<PlanTask>) =>
    ({
      ...{ id, name, milestone: true, status: 'not_started', finish: '2027-02-28', expected: null, atPace: null, doneOn: null, ...over },
      deadlines: deadlinesOf({ deadline: null, ...over }),
    }) as PlanTask;
  const plan = {
    today: TODAY,
    keyDate: { taskId: 'g' } as PlanSnapshot['keyDate'],
    tasks: [
      task('k', 'Project kick-off', { finish: '2027-01-17', status: 'done', doneOn: '2027-01-21' }),
      task('s', 'Solution design accepted', { finish: '2027-02-28', deadline: '2027-03-07', deadlineSource: 'Annex B, M2', expected: '2027-04-04' }),
      task('w', 'Write the design', { milestone: false, finish: '2027-02-20', expected: '2027-03-20' }),
      task('u', 'Release for user acceptance testing', { finish: '2027-06-06', deadline: '2027-06-15', deadlineSource: 'Clause 4.3', altDeadline: { date: '2027-06-22', source: 'Annex B, M4' }, expected: '2027-07-11' }),
      task('g', 'Go-live', { finish: '2027-08-22', deadline: '2027-08-31', deadlineSource: 'Clause 4.4', expected: '2027-09-26' }),
    ],
  };

  it('draws a done milestone on the day it was done and an open one on the day it is expected, never on the untouched plan', () => {
    const track = trackMilestones(plan, GO_LIVE);
    expect(track.map((m) => [m.id, m.date, m.restToPlan, m.done])).toEqual([
      ['k', '2027-01-21', null, true],
      ['s', '2027-04-04', '2027-04-04', false],
      ['u', '2027-07-11', '2027-07-11', false],
      ['g', '2027-09-26', '2027-09-26', false],
    ]);
    // Late against its due date, or expected after it; the key date also says when at the pace so far.
    expect(track.map((m) => [m.id, m.late, m.expectedAfter])).toEqual([['k', false, false], ['s', true, false], ['u', false, true], ['g', false, true]]);
    expect(track.find((m) => m.key)).toMatchObject({ id: 'g', atPace: '2027-12-08' });
  });

  it('carries both dates while the contract gives two, and reads a release’s milestone at the pace so far', () => {
    expect(trackMilestones(plan, GO_LIVE).find((m) => m.id === 'u')).toMatchObject({ due: '2027-06-15', other: { date: '2027-06-22' } });
    const release = { ...plan, tasks: [task('r', 'First release accepted', { finish: '2027-04-08', deadline: '2027-04-29', expected: '2027-04-08', atPace: '2027-04-22' })] };
    expect(trackMilestones(release, null)[0]).toMatchObject({ date: '2027-04-22', atPace: '2027-04-22', restToPlan: null, expectedAfter: false });
  });

  it('titles the track with when the key date is expected, each date with what it rests on', () => {
    const milestones = trackMilestones(plan, GO_LIVE);
    expect(trackTitle(en, 'en', GO_LIVE, milestones)).toBe('If the rest goes to plan, Go-live is on 26 September 2027, 26 days after its contract date, 31 August 2027. At the pace so far, it is on 8 December 2027, 99 days after it.');
    expect(plain(trackTitle(ar, 'ar', GO_LIVE, milestones))).toBe('«Go-live» في 26 سبتمبر 2027 إذا سار باقي العمل وفق الخطة، بعد موعد العقد 31 أغسطس 2027 بـ26 يومًا. وبالوتيرة الحالية في 8 ديسمبر 2027، بعده بـ99 يومًا.');
    // Once done, the key date reads its actual finish against the contract date, never the planned day (E144).
    expect(trackTitle(en, 'en', FINISHED, milestones)).toBe('Finished on 28 October 2026, 28 days after its contract date, 30 September 2026.');
    // With no key date, the next milestone and what its date rests on.
    expect(trackTitle(en, 'en', null, milestones)).toBe('The next milestone is Solution design accepted: 4 April 2027 if the rest goes to plan.');
    expect(plain(trackTitle(ar, 'ar', null, milestones))).toBe('المَعلَم التالي «Solution design accepted»: 4 أبريل 2027 إذا سار باقي العمل وفق الخطة.');
    expect(trackTitle(en, 'en', { ...GO_LIVE, key: null, contract: null }, milestones)).toBe('The next milestone is Solution design accepted: 4 April 2027 if the rest goes to plan.');
    expect(trackTitle(en, 'en', null, [])).toBe('Add a milestone to see the timeline.');
    expect(trackTitle(en, 'en', null, milestones.map((x) => ({ ...x, done: true })))).toBe('4 of 4 milestones done.');
    // An open milestone with no day to give is still counted as open.
    expect(trackTitle(en, 'en', null, milestones.map((x) => ({ ...x, done: x.id === 'k', date: x.done ? x.date : null, restToPlan: null, atPace: null })))).toBe('1 of 4 milestones done.');
  });

  it('colours the key date by when it is expected, not by the untouched plan', () => {
    expect(finishTone(GO_LIVE)).toBe('amber');
    // The strip says both dates with what each rests on, and never the untouched plan's.
    const { label, tone } = keyDateFact(en, 'en', GO_LIVE, '2027-08-31')!;
    expect([label, tone]).toEqual(['Go-live due 31 Aug 2027: 26 Sep 2027 if the rest goes to plan, or 8 Dec 2027 at the pace so far', 'amber']);
    expect(plain(keyDateFact(ar, 'ar', GO_LIVE, null)!.label)).toBe('«Go-live»: الاستحقاق 31 أغسطس 2027، والمتوقَّع 26 سبتمبر 2027 إذا سار باقي العمل وفق الخطة، أو 8 ديسمبر 2027 بالوتيرة الحالية');
    expect(keyDateFact(en, 'en', FINISHED, '2026-09-30')).toEqual({ label: 'Go-live due 30 Sep 2026, done 28 Oct 2026', tone: 'red' });
    expect(keyDateFact(en, 'en', null, '2027-08-31')).toEqual({ label: 'Contract date 31 Aug 2027' });
    expect(keyDateFact(en, 'en', null, null)).toBeNull();
    expect(finishTone({ ...GO_LIVE, restToPlan: { on: '2027-08-30', days: -1 } })).toBe('amber');
    expect(finishTone({ ...GO_LIVE, restToPlan: { on: '2027-08-30', days: -1 }, atPace: { on: '2027-08-31', days: 0 } })).toBe('green');
    expect(finishTone({ ...GO_LIVE, today: '2027-09-01' })).toBe('red');
    expect(finishTone({ ...GO_LIVE, restToPlan: null, atPace: null, noDate: 'no_schedule' })).toBe('grey');
    expect(finishTone(FINISHED)).toBe('red');
    expect(finishTone({ ...FINISHED, finished: { on: '2026-09-30', days: 0 } })).toBe('green');
    expect(finishTone({ ...FINISHED, finished: { on: null, days: null } })).toBe('grey');
  });

  it('reads the clause number from a deadline’s source in either language', () => {
    expect(clauseOf('Clause 4.4')).toBe('4.4');
    expect(clauseOf('البند 2.1')).toBe('2.1');
    expect(clauseOf('Annex B, M2')).toBeNull();
    expect(clauseOf(null)).toBeNull();
  });
});

describe('the Today ring', () => {
  it('counts a team member’s own commitments at risk until they check in on them today', () => {
    const owner = (personId: string, checkedOn: string | null) => ({ personId, checkedOn }) as Commitment['owners'][number];
    const data = {
      today: TODAY,
      myPersonId: 'me',
      commitments: [
        commitment('a', { reasons: ['overdue'], overdue: true, owners: [owner('me', '2027-03-01')] }),
        commitment('b', { reasons: ['at_risk'], owners: [owner('me', TODAY)] }),
        commitment('c', { reasons: ['overdue'], overdue: true, owners: [owner('someone', null)] }),
        commitment('d', { owners: [owner('me', null)] }),
        commitment('e', { kept: true, reasons: [], owners: [owner('me', null)] }),
        // Held up by earlier work: nothing is asked of its owner until it can start, so it is not one of the things that need them.
        commitment('f', { reasons: ['overdue', 'held_up'], overdue: true, heldUp: true, owners: [owner('me', null)] }),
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
    // The people to talk to are a row of the card, and are not counted among the things that need the person.
    expect(rows.map((r) => r.key)).toContain('people');
    expect(items.map((i) => i.key)).toEqual(['row:facts', 'row:dates', 'row:documents']);
    expect(items.map((i) => i.target)).toEqual([{ href: '/plan/documents/review' }, { href: '/plan/contract?view=dates' }, { href: '/plan/documents?view=outgoing' }]);
    const ring = ringCount(null, items.map((i) => i.key), TODAY);
    expect(ring.total - ring.handled).toBe(items.length);
    expect(todaySentence(en, 'en', items.length, { role: 'manages', late: 5 })).toBe('3 things need you today.');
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
    const read = { role: 'manages', late: 0 } as const;
    expect(todaySentence(en, 'en', 0, read)).toBe('Nothing needs you today.');
    // Nothing open, but things offered below to set up: they are counted, never contradicted.
    expect(todaySentence(en, 'en', 0, { ...read, setUp: 2 })).toBe('Nothing is late; 2 things to set up.');
    expect(todaySentence(ar, 'ar', 0, { ...read, setUp: 2 })).toBe('لا شيء فات موعده، وثمة أمران للإعداد.');
    expect(todaySentence(en, 'en', 3, { ...read, setUp: 2 })).toBe('3 things need you today.');
    expect(todaySentence(en, 'en', 1, read)).toBe('1 thing needs you today.');
    expect(todaySentence(en, 'en', 4, read)).toBe('4 things need you today.');
    expect(todaySentence(ar, 'ar', 2, read)).toBe('ينتظرك اليوم أمران.');
    expect(todaySentence(ar, 'ar', 4, read)).toBe('تنتظرك اليوم 4 أمور.');
    expect(todaySentence(ar, 'ar', 11, read)).toBe('ينتظرك اليوم 11 أمرًا.');
  });

  it('says that nothing is late only once that was read and is so', () => {
    // One late commitment, or a count that did not load.
    for (const late of [1, null]) {
      for (const setUp of [0, 1, 2]) {
        expect(todaySentence(en, 'en', 0, { role: 'manages', setUp, late })).not.toContain('Nothing is late');
        expect(todaySentence(ar, 'ar', 0, { role: 'manages', setUp, late })).not.toContain('فات موعد');
      }
      expect(todaySentence(en, 'en', 0, { role: 'manages', late })).toBe('Nothing waits for your decision.');
      expect(todaySentence(en, 'en', 0, { role: 'manages', setUp: 1, late })).toBe('Nothing waits for your decision; 1 thing to set up.');
      expect(todaySentence(ar, 'ar', 0, { role: 'manages', setUp: 1, late })).toBe('لا شيء ينتظر قرارك، وثمة أمر واحد للإعداد.');
      // A team member decides nothing here: none of their own work needs them, whatever is late elsewhere.
      expect(todaySentence(en, 'en', 0, { role: 'team', late })).toBe('Nothing needs you today.');
    }
  });

  it('never gives a client or vendor anything to set up', () => {
    expect(todaySentence(en, 'en', 0, { role: 'guest', setUp: 1, late: null })).toBe('Nothing waits for you.');
    expect(todaySentence(ar, 'ar', 0, { role: 'guest', setUp: 1, late: null })).toBe('لا شيء ينتظركم.');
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
    expect(nextTitle(en, 'en', undefined, TODAY)).toBe('No contract date, meeting or decision is coming up.');
  });

  const on = (date: string, over: object = {}) => ({ on: date, candidates: null, nonWorking: false, state: 'upcoming', mark: null, subject: null, ...over });
  const calendar = (groups: object) => ({ groups: { passed: [], coming_up: [], later: [], earlier: [], when_it_happens: [], always: [], needs_a_date: [], ...groups } }) as never;
  const decision = (over: object) => ({ id: 'd', question: 'Add a second developer.', status: 'open', askedOfSponsor: true, decideBy: null, lookBackOn: null, outcome: null, ...over }) as never;

  it('says a contract date is due, and leaves a meeting’s date bare', () => {
    const due = comingItems(en, 'en', { dates: calendar({ coming_up: [{ label: 'First release accepted', source: 'plan', occurrence: on('2027-04-29') }] }), briefs: [], decisions: [] });
    expect(nextTitle(en, 'en', upcoming(due, TODAY)[0], TODAY)).toBe('Next: First release accepted, due 29 April 2027.');
    const arabic = comingItems(ar, 'ar', { dates: calendar({ coming_up: [{ label: 'First release accepted', source: 'plan', occurrence: on('2027-04-29') }] }), briefs: [], decisions: [] });
    expect(plain(nextTitle(ar, 'ar', arabic[0], TODAY))).toBe('التالي: «First release accepted»، الاستحقاق 29 أبريل 2027.');
    expect(nextTitle(en, 'en', { ...due[0]!, date: TODAY }, TODAY)).toBe('Next: First release accepted, due today.');
  });

  it('says both dates while the contract gives two', () => {
    const two = on('2027-06-15', { candidates: [{ date: '2027-06-15', clause: '4.3', nonWorking: false }, { date: '2027-06-22', clause: 'B.2', nonWorking: false }] });
    const items = comingItems(en, 'en', { dates: calendar({ later: [{ label: 'Release for user acceptance testing', source: 'plan', occurrence: two }] }), briefs: [], decisions: [] });
    expect(nextTitle(en, 'en', items[0], TODAY)).toBe('Next: Release for user acceptance testing, due 15 June or 22 June 2027; the contract gives two dates.');
  });

  it('holds the decisions with a day to decide by or to look back on, each said for what it is', () => {
    const items = comingItems(en, 'en', {
      dates: calendar({}),
      briefs: [],
      decisions: [
        decision({ id: 's', decideBy: '2027-03-15' }),
        decision({ id: 'm', question: 'Which hosting plan?', askedOfSponsor: false, decideBy: '2027-03-16' }),
        decision({ id: 'l', question: 'How do we run the review?', status: 'decided', decideBy: '2027-03-01', lookBackOn: '2027-03-17' }),
        // Looked back on already, or with no day: nothing is coming.
        decision({ id: 'x', status: 'decided', lookBackOn: '2027-03-12', outcome: 'worked' }),
        decision({ id: 'y' }),
      ],
    });
    const coming = upcoming(items, TODAY);
    expect(coming.map((i) => i.id)).toEqual(['decision:s', 'decision:m', 'decision:l']);
    expect(coming.map((i) => nextTitle(en, 'en', i, TODAY))).toEqual([
      'Next: the sponsor’s answer on “Add a second developer”, by 15 March 2027.',
      'Next: decide on “Which hosting plan?”, by 16 March 2027.',
      'Next: look back on “How do we run the review?”, 17 March 2027.',
    ]);
    expect(coming.map((i) => plain(nextTitle(ar, 'ar', i, TODAY)))).toEqual([
      'التالي: رد الراعي على «Add a second developer»، حتى 15 مارس 2027.',
      'التالي: قرار بشأن «Which hosting plan?»، حتى 16 مارس 2027.',
      'التالي: مراجعة القرار «How do we run the review?»، 17 مارس 2027.',
    ]);
  });

  it('leaves out a date already met or already past', () => {
    const items = comingItems(en, 'en', {
      dates: calendar({
        passed: [{ label: 'Solution design accepted', source: 'plan', occurrence: on('2027-03-07', { state: 'passed' }) }],
        later: [{ label: 'Integration complete', source: 'plan', occurrence: on('2027-04-30', { state: 'marked', mark: { status: 'done', note: null } }) }],
      }),
      briefs: [],
      decisions: [],
    });
    expect(items).toEqual([]);
  });

  it('says what the week holds none of only once all three were read', () => {
    const read = { dates: calendar({}), briefs: [], decisions: [] };
    expect(noneThisWeek(en, read)).toBe('No contract date, meeting or decision is in the next seven days.');
    expect(noneThisWeek(ar, read)).toBe('لا موعد في العقد ولا اجتماع ولا قرار في الأيام السبعة القادمة.');
    for (const missing of ['dates', 'briefs', 'decisions'] as const) expect(noneThisWeek(en, { ...read, [missing]: undefined })).toBeNull();
  });

  it('names a contract date gone by and not marked apart from what is coming', () => {
    const rows = [{ label: 'Solution design accepted', source: 'plan', occurrence: on('2027-03-07', { state: 'passed' }) }];
    expect(passedLine(en, 'en', rows as never)).toBe('Passed and not marked: Solution design accepted, due 7 March 2027.');
    expect(plain(passedLine(ar, 'ar', rows as never)!)).toBe('فات موعده ولم يُسجَّل: «Solution design accepted»، الاستحقاق 7 مارس 2027.');
    expect(passedLine(en, 'en', [...rows, ...rows] as never)).toBe('Passed and not marked: 2 contract dates.');
    expect(passedLine(ar, 'ar', [...rows, ...rows] as never)).toBe('فات موعده ولم يُسجَّل: موعدان في العقد.');
    expect(passedLine(en, 'en', [])).toBeNull();
  });

  it('lists the days of the time blocks from today', () => {
    expect(daysFrom('2027-03-30', 3)).toEqual(['2027-03-30', '2027-03-31', '2027-04-01']);
  });
});

describe('Plan’s sentence for those who read the Schedule', () => {
  const client = { id: 'qamar', name: 'Qamar Health Cluster' };
  // On the demo, 8 commitments are owed to Qamar Health Cluster and Project kick-off is done.
  const owing = (owedToPartyId: string | null, done = false, owners = 1) => ({ owedToPartyId, summary: false, status: done ? ('done' as const) : ('not_started' as const), assignees: Array.from({ length: owners }, (_, i) => ({ personId: `p${i}`, allocation: 100 })) });
  const owed = Array.from({ length: 8 }, (_, i) => owing('qamar', i === 0));
  // A phase carries what is under it, so it is never counted beside it.
  const others = [owing(null), owing('vendor'), { ...owing('qamar'), summary: true }];

  it('counts the commitments owed to the client that are still open, then gives the day the contract sets for the key date', () => {
    expect(ownedPlanSentence(en, 'en', { client, tasks: [...owed, ...others], finish: GO_LIVE })).toBe(
      '7 of 8 commitments owed to Qamar Health Cluster are still open. Go-live is due 31 August 2027.',
    );
    expect(plain(ownedPlanSentence(ar, 'ar', { client, tasks: [...owed, ...others], finish: GO_LIVE })!)).toBe(
      '7 من أصل 8 التزامات تجاه Qamar Health Cluster لم تُنجَز بعد. موعد Go-live في العقد 31 أغسطس 2027.',
    );
  });

  it('agrees with one open commitment, and says so when every one is done or nothing is owed yet', () => {
    const oneOpen = owed.map((x, i) => ({ ...x, status: i !== 3 ? ('done' as const) : ('in_progress' as const) }));
    expect(ownedPlanSentence(en, 'en', { client, tasks: oneOpen, finish: null })).toBe('1 of 8 commitments owed to Qamar Health Cluster is still open.');
    expect(plain(ownedPlanSentence(ar, 'ar', { client, tasks: oneOpen, finish: null })!)).toBe('التزام واحد من أصل 8 التزامات تجاه Qamar Health Cluster لم يُنجَز بعد.');
    expect(ownedPlanSentence(en, 'en', { client, tasks: owed.map((x) => ({ ...x, status: 'done' as const })), finish: null })).toBe('Every commitment owed to Qamar Health Cluster is done.');
    expect(ownedPlanSentence(en, 'en', { client, tasks: others, finish: GO_LIVE })).toBe('Nothing is owed to Qamar Health Cluster yet. Go-live is due 31 August 2027.');
    expect(plain(ownedPlanSentence(ar, 'ar', { client, tasks: others, finish: GO_LIVE })!)).toBe('لا التزام تجاه Qamar Health Cluster حتى الآن. موعد Go-live في العقد 31 أغسطس 2027.');
  });

  it('counts what nobody owns yet, since it is owed all the same', () => {
    const pharmacies = { id: 'wg', name: 'Wadi Ghaim Pharmacies' };
    const three = Array.from({ length: 3 }, () => owing('wg', false, 0));
    expect(ownedPlanSentence(en, 'en', { client: pharmacies, tasks: three, finish: null })).toBe('3 dates are owed to Wadi Ghaim Pharmacies; no one owns them yet.');
    expect(plain(ownedPlanSentence(ar, 'ar', { client: pharmacies, tasks: three, finish: null })!)).toBe('3 مواعيد مستحقة لصالح Wadi Ghaim Pharmacies، ولا أحد مسؤول عنها بعد.');
    expect(ownedPlanSentence(en, 'en', { client: pharmacies, tasks: three.slice(0, 1), finish: null })).toBe('1 date is owed to Wadi Ghaim Pharmacies; no one owns it yet.');
    // Some owned, some not, some done: how many are open, then how many of those nobody owns.
    expect(ownedPlanSentence(en, 'en', { client: pharmacies, tasks: [...three.slice(0, 2), owing('wg'), owing('wg', true)], finish: null })).toBe(
      '3 of 4 commitments owed to Wadi Ghaim Pharmacies are still open. No one owns 2 of them yet.',
    );
    expect(ownedPlanSentence(en, 'en', { client: pharmacies, tasks: [...three.slice(0, 1), owing('wg', true)], finish: null })).toBe('1 of 2 commitments owed to Wadi Ghaim Pharmacies is still open. No one owns it yet.');
    expect(plain(ownedPlanSentence(ar, 'ar', { client: pharmacies, tasks: [...three.slice(0, 2), owing('wg')], finish: null })!)).toBe(
      '3 من أصل 3 التزامات تجاه Wadi Ghaim Pharmacies لم تُنجَز بعد. ولا أحد مسؤول عن اثنين منها بعد.',
    );
  });

  it('says what it can without a client or a key date, and nothing without both', () => {
    expect(ownedPlanSentence(en, 'en', { client: null, tasks: owed, finish: GO_LIVE })).toBe('Go-live is due 31 August 2027.');
    expect(ownedPlanSentence(en, 'en', { client: null, tasks: owed, finish: null })).toBeNull();
    // A finished project’s day is the timeline’s to say, so no due date is given as if it were still to come.
    expect(ownedPlanSentence(en, 'en', { client: null, tasks: owed, finish: FINISHED })).toBeNull();
  });
});

describe('Plan’s sentence for those who read no Schedule', () => {
  it('gives a client’s representative how many commitments between the two sides are still open', () => {
    const party = {
      today: TODAY,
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
    expect(plain(guestPlanSentence(ar, 'ar', oneOpen)!)).toBe('التزام واحد من أصل 3 التزامات بين Qamar Health Cluster و Sarab Systems لم يُنجَز بعد. الموعد التالي: «Go-live»، في 31 أغسطس 2027.');
    expect(plain(guestPlanSentence(ar, 'ar', party)!)).toBe('2 من أصل 3 التزامات بين Qamar Health Cluster و Sarab Systems لم تُنجَز بعد. الموعد التالي: «Provide the test data»، في 20 مارس 2027.');
    // The date first agreed in our plan is said as that: neither due, which the contract's is, nor planned.
    const ours = { ...party, commitments: party.commitments.map((c, i) => ({ ...c, agreed: i === 0 })) } as PartyData;
    expect(guestPlanSentence(en, 'en', ours)).toContain('The next, Provide the test data, was first agreed for 20 March 2027.');
    expect(plain(guestPlanSentence(ar, 'ar', ours)!)).toContain('الموعد التالي: «Provide the test data»، في 20 مارس 2027، بحسب المتفق عليه أولًا.');
    const done = { ...party, commitments: party.commitments.map((c) => ({ ...c, kept: true })) } as PartyData;
    expect(guestPlanSentence(en, 'en', done)).toBe('Every commitment between Qamar Health Cluster and Sarab Systems is done.');
    expect(guestPlanSentence(en, 'en', { ...party, partyName: null })).toBeNull();
    // A date that has passed is never called the next one.
    const passed = { ...party, commitments: party.commitments.map((c, i) => (i === 0 ? { ...c, due: '2027-02-28' } : c)) } as PartyData;
    expect(guestPlanSentence(en, 'en', passed)).toBe('2 of 3 commitments between Qamar Health Cluster and Sarab Systems are still open. The next, Go-live, is due 31 August 2027.');
    expect(guestPlanSentence(en, 'en', { ...passed, commitments: passed.commitments.slice(0, 1) } as PartyData)).toBeNull();
    // What has passed its date is said first, and the next one after it; their own piece above only waits, so it is not said to be late.
    const milestone = { name: 'Solution design accepted', relation: 'owed', kept: false, due: '2027-03-07', overdue: true, owners: [{ partyName: 'Sarab Systems' }] };
    const late = { ...passed, commitments: [...passed.commitments, milestone] } as unknown as PartyData;
    expect(guestPlanSentence(en, 'en', late)).toBe(
      '3 of 4 commitments between Qamar Health Cluster and Sarab Systems are still open. Solution design accepted was due 7 March 2027 and is not done. The next, Go-live, is due 31 August 2027.',
    );
    expect(plain(guestPlanSentence(ar, 'ar', late)!)).toBe(
      '3 من أصل 4 التزامات بين Qamar Health Cluster و Sarab Systems لم تُنجَز بعد. «Solution design accepted» كان استحقاقه 7 مارس 2027، ولم يُنجَز بعد. الموعد التالي: «Go-live»، في 31 أغسطس 2027.',
    );
    const two = { ...late, commitments: late.commitments.map((c, i) => (i === 0 ? { ...c, overdue: true, agreed: true } : c)) } as PartyData;
    expect(guestPlanSentence(en, 'en', two)).toContain('2 are past their dates and not done. The earliest, Provide the test data, was first agreed for 28 February 2027.');
    // While the contract gives two dates for the next one, both are said.
    const release = { ...late, commitments: late.commitments.map((c) => (c.name === 'Go-live' ? { ...c, due: '2027-06-15', otherDue: '2027-06-22' } : c)) } as PartyData;
    expect(guestPlanSentence(en, 'en', release)).toContain('The next, Go-live, is due 15 June or 22 June 2027.');
  });

  it('gives an observer the contract’s date and the team', () => {
    expect(teamPlanSentence(en, 'en', '2027-08-31', 12, 3)).toBe('The project’s contract date is 31 August 2027, and 12 people from 3 parties are on its team.');
    expect(teamPlanSentence(ar, 'ar', '2027-08-31', 12, 2)).toBe('موعد العقد للمشروع 31 أغسطس 2027، ويضم فريقه 12 شخصًا من طرفين.');
    expect(teamPlanSentence(ar, 'ar', '2027-08-31', 3, 3)).toBe('موعد العقد للمشروع 31 أغسطس 2027، ويضم فريقه 3 أشخاص من 3 أطراف.');
    expect(teamPlanSentence(en, 'en', null, 1, 1)).toBe('1 person from 1 party is on the team.');
  });
});
