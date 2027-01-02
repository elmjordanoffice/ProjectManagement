import { describe, expect, it } from 'vitest';
import { ar, en, FSI, PDI } from '@almodeer/i18n';
import type { Commitment, PartyData } from '../commitments/data';
import { guestPlanSentence, ownedPlanSentence, teamPlanSentence, workPlace, type WorkPlace } from './answers';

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

describe('where a commitment stands among those planned to have started', () => {
  const counted = (dated = false) => {
    const counts: Partial<Record<WorkPlace, number>> = {};
    for (const c of demo()) counts[workPlace(c, TODAY, dated)] = (counts[workPlace(c, TODAY, dated)] ?? 0) + 1;
    return counts;
  };

  it('counts each commitment once, in the place the one rule gives it (`placeOf`)', () => {
    // Landing late is at risk until its due date passes; only work past its due date is late.
    expect(counted()).toEqual({ done: 4, late: 5, atRisk: 3, later: 16 });
    expect(workPlace(commitment('a', { reasons: ['will_miss'] }), TODAY)).toBe('atRisk');
  });

  it('counts for the sponsor by the dated reasons alone', () => {
    // On the demo the sponsor's count matches the managers' (docs/spaces-and-registers.md section 3.2).
    expect(counted(true)).toEqual({ done: 4, late: 5, atRisk: 3, later: 16 });
    expect(workPlace(commitment('a', { reasons: ['will_miss'] }), TODAY, true)).toBe('onTrack');
    expect(workPlace(commitment('a', { reasons: ['at_risk', 'behind'] }), TODAY, true)).toBe('atRisk');
  });
});

describe('Plan’s sentence for those who read the Schedule', () => {
  const client = { id: 'qamar', name: 'Qamar Health Cluster' };
  // On the demo, 8 commitments are owed to Qamar Health Cluster and Project kick-off is done.
  const owing = (owedToPartyId: string | null, done = false, owners = 1) => ({ owedToPartyId, summary: false, status: done ? ('done' as const) : ('not_started' as const), assignees: Array.from({ length: owners }, (_, i) => ({ personId: `p${i}`, allocation: 100 })) });
  const owed = Array.from({ length: 8 }, (_, i) => owing('qamar', i === 0));
  // A phase carries what is under it, so it is never counted beside it.
  const others = [owing(null), owing('vendor'), { ...owing('qamar'), summary: true }];

  it('counts the commitments owed to the client that are still open', () => {
    expect(ownedPlanSentence(en, 'en', { client, tasks: [...owed, ...others] })).toBe(
      '7 of 8 commitments owed to Qamar Health Cluster are still open.',
    );
    expect(plain(ownedPlanSentence(ar, 'ar', { client, tasks: [...owed, ...others] })!)).toBe(
      '7 من أصل 8 التزامات تجاه Qamar Health Cluster لم تُنجَز بعد.',
    );
  });

  it('agrees with one open commitment, and says so when every one is done or nothing is owed yet', () => {
    const oneOpen = owed.map((x, i) => ({ ...x, status: i !== 3 ? ('done' as const) : ('in_progress' as const) }));
    expect(ownedPlanSentence(en, 'en', { client, tasks: oneOpen })).toBe('1 of 8 commitments owed to Qamar Health Cluster is still open.');
    expect(plain(ownedPlanSentence(ar, 'ar', { client, tasks: oneOpen })!)).toBe('التزام واحد من أصل 8 التزامات تجاه Qamar Health Cluster لم يُنجَز بعد.');
    expect(ownedPlanSentence(en, 'en', { client, tasks: owed.map((x) => ({ ...x, status: 'done' as const })) })).toBe('Every commitment owed to Qamar Health Cluster is done.');
    expect(ownedPlanSentence(en, 'en', { client, tasks: others })).toBe('Nothing is owed to Qamar Health Cluster yet.');
    expect(plain(ownedPlanSentence(ar, 'ar', { client, tasks: others })!)).toBe('لا التزام تجاه Qamar Health Cluster حتى الآن.');
  });

  it('counts what nobody owns yet, since it is owed all the same', () => {
    const pharmacies = { id: 'wg', name: 'Wadi Ghaim Pharmacies' };
    const three = Array.from({ length: 3 }, () => owing('wg', false, 0));
    expect(ownedPlanSentence(en, 'en', { client: pharmacies, tasks: three })).toBe('3 dates are owed to Wadi Ghaim Pharmacies; no one owns them yet.');
    expect(plain(ownedPlanSentence(ar, 'ar', { client: pharmacies, tasks: three })!)).toBe('3 مواعيد مستحقة لصالح Wadi Ghaim Pharmacies، ولا أحد مسؤول عنها بعد.');
    expect(ownedPlanSentence(en, 'en', { client: pharmacies, tasks: three.slice(0, 1) })).toBe('1 date is owed to Wadi Ghaim Pharmacies; no one owns it yet.');
    // Some owned, some not, some done: how many are open, then how many of those nobody owns.
    expect(ownedPlanSentence(en, 'en', { client: pharmacies, tasks: [...three.slice(0, 2), owing('wg'), owing('wg', true)] })).toBe(
      '3 of 4 commitments owed to Wadi Ghaim Pharmacies are still open. No one owns 2 of them yet.',
    );
    expect(ownedPlanSentence(en, 'en', { client: pharmacies, tasks: [...three.slice(0, 1), owing('wg', true)] })).toBe('1 of 2 commitments owed to Wadi Ghaim Pharmacies is still open. No one owns it yet.');
    expect(plain(ownedPlanSentence(ar, 'ar', { client: pharmacies, tasks: [...three.slice(0, 2), owing('wg')] })!)).toBe(
      '3 من أصل 3 التزامات تجاه Wadi Ghaim Pharmacies لم تُنجَز بعد. ولا أحد مسؤول عن اثنين منها بعد.',
    );
  });

  it('says nothing where no client is named', () => {
    expect(ownedPlanSentence(en, 'en', { client: null, tasks: owed })).toBeNull();
  });
});

describe('Plan’s sentence for those who read no Schedule', () => {
  it('gives a client’s representative how many commitments between the two sides are still open', () => {
    const party = {
      today: TODAY,
      partyName: 'Qamar Health Cluster',
      teamName: 'Sarab Systems',
      commitments: [
        { name: 'Provide the test data', relation: 'owes', kept: false, due: '2027-03-20' },
        { name: 'Go-live', relation: 'owed', kept: false, due: '2027-08-31' },
        { name: 'Project kick-off', relation: 'owed', kept: true, due: '2027-01-17' },
      ],
    } as unknown as PartyData;
    expect(guestPlanSentence(en, 'en', party)).toBe('2 of 3 commitments between Qamar Health Cluster and Sarab Systems are still open. The next, Provide the test data, is due 20 March 2027.');
    const oneOpen = { ...party, commitments: party.commitments.map((c, i) => ({ ...c, kept: i !== 1 })) } as PartyData;
    expect(guestPlanSentence(en, 'en', oneOpen)).toBe('1 of 3 commitments between Qamar Health Cluster and Sarab Systems is still open. The next, Go-live, is due 31 August 2027.');
    expect(plain(guestPlanSentence(ar, 'ar', oneOpen)!)).toBe('التزام واحد من أصل 3 التزامات بين Qamar Health Cluster و\u00A0Sarab Systems لم يُنجَز بعد. الموعد التالي: «Go-live»، في 31 أغسطس 2027.');
    expect(plain(guestPlanSentence(ar, 'ar', party)!)).toBe('2 من أصل 3 التزامات بين Qamar Health Cluster و\u00A0Sarab Systems لم تُنجَز بعد. الموعد التالي: «Provide the test data»، في 20 مارس 2027.');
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
    expect(guestPlanSentence(en, 'en', { ...passed, commitments: [] } as PartyData)).toBeNull();
    // What we owe them is never said to be late, only counted; what they owe that is past its date is said first, and the next one after it.
    const milestone = { name: 'Solution design accepted', relation: 'owed', kept: false, due: '2027-03-07' };
    const late = { ...passed, commitments: [...passed.commitments, milestone] } as unknown as PartyData;
    expect(guestPlanSentence(en, 'en', late)).toBe('3 of 4 commitments between Qamar Health Cluster and Sarab Systems are still open. The next, Go-live, is due 31 August 2027.');
    const theirs = { ...late, commitments: late.commitments.map((c, i) => (i === 0 ? { ...c, overdue: true } : c)) } as PartyData;
    expect(guestPlanSentence(en, 'en', theirs)).toBe(
      '3 of 4 commitments between Qamar Health Cluster and Sarab Systems are still open. Provide the test data was due 28 February 2027 and is not done. The next, Go-live, is due 31 August 2027.',
    );
    expect(plain(guestPlanSentence(ar, 'ar', theirs)!)).toBe(
      '3 من أصل 4 التزامات بين Qamar Health Cluster و\u00A0Sarab Systems لم تُنجَز بعد. «Provide the test data» كان استحقاقه 28 فبراير 2027، ولم يُنجَز بعد. الموعد التالي: «Go-live»، في 31 أغسطس 2027.',
    );
    const second = { name: 'Name the approver', relation: 'owes', kept: false, due: '2027-03-01', overdue: true };
    const two = { ...theirs, commitments: [...theirs.commitments.map((c, i) => (i === 0 ? { ...c, agreed: true } : c)), second] } as unknown as PartyData;
    expect(guestPlanSentence(en, 'en', two)).toContain('2 are past their dates and not done. The earliest, Provide the test data, was first agreed for 28 February 2027.');
    // While the contract gives two dates for the next one, both are said.
    const release = { ...late, commitments: late.commitments.map((c) => (c.name === 'Go-live' ? { ...c, due: '2027-06-15', otherDue: '2027-06-22' } : c)) } as PartyData;
    expect(guestPlanSentence(en, 'en', release)).toContain('The next, Go-live, is due 15 or 22 June 2027.');
    // What is theirs, past its date and held up by our part is said to wait, as their Today says it, and is passed over by nobody.
    const held = { ...late, commitments: late.commitments.map((c, i) => (i === 0 ? { ...c, relation: 'owes', needs: 2 } : c)) } as PartyData;
    expect(guestPlanSentence(en, 'en', held)).toBe(
      '3 of 4 commitments between Qamar Health Cluster and Sarab Systems are still open. Provide the test data was due 28 February 2027 and waits for Sarab Systems first. The next, Go-live, is due 31 August 2027.',
    );
    expect(plain(guestPlanSentence(ar, 'ar', held)!)).toContain('«Provide the test data» كان استحقاقه 28 فبراير 2027، وينتظر ما يلزم من Sarab Systems أولًا.');
    // A day that is a day off is said with the day it has to be there by, as on every other page.
    const off = { ...late, commitments: late.commitments.map((c) => (c.name === 'Go-live' ? { ...c, due: '2027-05-13', off: { on: '2027-05-15', by: '2027-05-13' } } : c)) } as PartyData;
    expect(guestPlanSentence(en, 'en', off)).toContain('The next, Go-live, is due 15 May 2027 (a Saturday, so by 13 May).');
  });

  it('gives an observer the contract’s date and the team', () => {
    expect(teamPlanSentence(en, 'en', '2027-08-31', 12, 3)).toBe('The project’s contract date is 31 August 2027, and 12 people from 3 parties are on its team.');
    expect(teamPlanSentence(ar, 'ar', '2027-08-31', 12, 2)).toBe('موعد العقد للمشروع 31 أغسطس 2027، ويضم فريقه 12 شخصًا من طرفين.');
    expect(teamPlanSentence(ar, 'ar', '2027-08-31', 3, 3)).toBe('موعد العقد للمشروع 31 أغسطس 2027، ويضم فريقه 3 أشخاص من 3 أطراف.');
    expect(teamPlanSentence(en, 'en', null, 1, 1)).toBe('1 person from 1 party is on the team.');
  });
});
