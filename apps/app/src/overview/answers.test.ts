import { describe, expect, it } from 'vitest';
import { deadlinesOf, type Finish } from '@almodeer/domain';
import { ar, en, FSI, PDI } from '@almodeer/i18n';
import type { Commitment, PartyData } from '../commitments/data';
import type { PlanSnapshot, PlanTask } from '../plan/data';
import { finishTone } from '../plan/finishDates';
import { clauseOf, guestPlanSentence, ownedPlanSentence, runSentence, teamPlanSentence, trackMilestones, trackTitle, workPlace, workSentence, workState, type WorkState } from './answers';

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
