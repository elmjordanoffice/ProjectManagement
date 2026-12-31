import { describe, expect, it } from 'vitest';
import { ar, en } from '@almodeer/i18n';
import type { Brief, BriefItem } from '../../commitments/data';
import { hardOf } from './hard';

type Piece = Extract<BriefItem, { source: 'commitment' }>;
type Row = Brief['sheet']['weOwe'][number];

const piece = (over: Partial<Piece> = {}): Piece => ({
  ref: 'W1', source: 'commitment', taskId: 't1', name: 'Solution design accepted', owners: ['Dana Yassin'], due: '2027-03-07', dueSource: 'deadline', otherDue: null, finish: '2027-02-28', key: false,
  kept: false, doneOn: null, overdue: true, reasons: ['overdue'], heldUp: false, heldUpBy: [], confidence: 'at_risk', confidenceOn: '2027-03-08', expectedOn: null, stale: false, percentComplete: 40, ...over,
});
const row = (over: Partial<Row> = {}): Row => ({ kind: 'task', id: 't1', name: 'Solution design accepted', label: null, on: '2027-03-07', other: null, from: { kind: 'contract', source: 'Annex B, M2' }, owners: [], ...over });
const brief = (over: Partial<Brief> = {}): Brief => ({
  id: 'b1', with: 'client', partyId: 'qamar', who: ['Qamar Health Cluster'], meetsOn: '2027-03-14', title: null, version: 1, today: '2027-03-10',
  sections: { waiting: [piece()], owe: [], theyOwe: [], decisions: [] },
  more: { waiting: 0, owe: 0, theyOwe: 0, decisions: 0 },
  topic: { by: 'rule', ref: 'W1', rule: 'owed_late', deputyFailed: false },
  deputyAvailable: false, canChoose: false, bringBack: { questions: [], decisions: [] }, earliest: '2027-04-04',
  sheet: { weOwe: [row()], theyOwe: [], asks: { ours: [], theirs: [] }, until: null },
  ...over,
});
const waiting = (over: Partial<Piece>) => ({ waiting: [piece(over)], owe: [], theyOwe: [], decisions: [] });
const bare = (words: string | null) => words && words.replace(/[\u2066-\u2069\u2060]/g, '').replaceAll('\u00a0', ' ');
const read = (of: Brief, locale: 'en' | 'ar' = 'en') => {
  const hard = hardOf(locale, locale === 'ar' ? ar : en, of);
  return hard && { name: hard.name, what: bare(hard.what), say: bare(hard.say), apart: bare(hard.apart), by: bare(hard.by) };
};

describe('the one difficult topic', () => {
  it('of late work gives the day their contract gives, promises no other, and keeps the earliest one apart', () => {
    expect(read(brief())).toEqual({
      name: 'Solution design accepted',
      what: 'It is past its date, and they will ask for a new one.',
      say: 'It was due on 7 March and isn’t finished. I don’t have a new day to give you yet.',
      apart: 'Not for them: the earliest it can be done is 4 April, if the rest goes to plan.',
      by: 'Of what they are waiting for, it is the longest past its due date. Deputy is not set up, so a simple rule chose this.',
    });
    expect(read(brief(), 'ar')).toMatchObject({ say: 'كان موعده 7 مارس ولم يكتمل بعد. ليس لديّ موعد جديد أقدّمه لكم حتى الآن.', apart: 'ليس لهم: أقرب موعد لإنجازه 4 أبريل، إذا سار باقي العمل وفق الخطة.' });
  });

  it('never says aloud a day that is our plan’s alone, nor one of two the contract gives', () => {
    const noDay = 'It isn’t finished, and I don’t have a day to give you yet.';
    const plans = brief({ sections: waiting({ dueSource: 'plan' }), sheet: { ...brief().sheet, weOwe: [row({ on: null, from: { kind: 'undated' } })] } });
    expect(read(plans)).toMatchObject({ what: 'It was due on 7 March by our plan, and they will ask for a day.', say: noDay });
    // Work they wait for that isn't owed to them doesn't stand on their sheet at all.
    expect(read(brief({ sections: waiting({ dueSource: 'baseline' }), sheet: { ...brief().sheet, weOwe: [] } }))?.say).toBe(noDay);
    expect(read(brief({ sheet: { ...brief().sheet, weOwe: [row({ other: { on: '2027-03-09', source: 'Clause 4.3' } })] } }))).toMatchObject({ what: 'It is past its date, and they will ask for a new one.', say: noDay });
  });

  it('of work at risk doesn’t confirm the day it still has', () => {
    const risk = brief({ topic: { by: 'rule', ref: 'W1', rule: 'owed_at_risk', deputyFailed: true }, sections: waiting({ due: '2027-03-20', overdue: false, reasons: ['at_risk'] }), sheet: { ...brief().sheet, weOwe: [row({ on: '2027-03-20' })] } });
    expect(read(risk)).toMatchObject({ what: 'It may miss its date, and they may ask if it holds.', say: 'It is due on 20 March. I can’t confirm that day yet.', by: 'It is the most at risk of what they are waiting for. Deputy could not choose this time, so a simple rule chose this.' });
  });

  it('of what they owe asks for a day, by whether the one they were given has passed', () => {
    const theirs = (on: string | null) =>
      read(brief({ topic: { by: 'rule', ref: 'T1', rule: 'they_block', deputyFailed: false }, earliest: null, sections: { waiting: [], owe: [], theyOwe: [piece({ ref: 'T1' })], decisions: [] }, sheet: { ...brief().sheet, weOwe: [], theyOwe: [row({ on, from: { kind: 'agreed' } })] } }));
    expect(theirs('2027-03-07')?.say).toBe('It was due on 7 March, and the work after it waits for it. Which day can you give us?');
    expect(theirs('2027-03-20')?.say).toBe('It is due on 20 March, and the work after it waits for it. Does that day hold?');
    expect(theirs(null)).toMatchObject({ what: 'It is something they owe that holds the project up.', say: 'The work after it waits for it. Which day can you give us?', apart: null });
  });

  it('of an open issue asks how they read it', () => {
    const issue = brief({ topic: { by: 'rule', ref: 'D1', rule: 'open_issue', deputyFailed: false }, earliest: null, sections: { waiting: [], owe: [], theyOwe: [], decisions: [{ ref: 'D1', source: 'finding', findingId: 'f1', kind: 'contradiction', severity: 'high', title: 'Two dates for the testing release' }] } });
    expect(read(issue)).toMatchObject({ name: 'Two dates for the testing release', what: 'It is the most serious open issue.', say: 'This isn’t clear to us in the contract. How do you read it?', by: 'Deputy is not set up, so a simple rule chose this.' });
  });

  it('that Deputy chose has its words, and is no longer there once it has left the brief', () => {
    const chosen = (ref: string | null) => brief({ topic: { by: 'deputy', state: 'chosen', ref, why: 'They expect it.', opening: 'Shall we start with the design?', outOfDate: ref === null, handWritten: false } });
    expect(read(chosen('W1'))).toMatchObject({ what: 'They expect it.', say: 'Shall we start with the design?', apart: 'Not for them: the earliest it can be done is 4 April, if the rest goes to plan.', by: en.brief.topicByDeputy });
    expect(read(chosen(null))).toBeNull();
    expect(read(brief({ topic: { by: 'deputy', state: 'working' } }))).toBeNull();
    expect(read(brief({ topic: null }))).toBeNull();
  });

  it('keeps what its owner said to the manager and the team, and lets the sponsor know the plan’s day', () => {
    const said = (who: Brief['with'], expectedOn: string | null) => read(brief({ with: who, sections: waiting({ expectedOn }) }))?.apart;
    expect(said('client', '2027-03-20')).toBe('Not for them: its owner expects it on 20 March.');
    expect(said('sponsor', '2027-03-20')).toBe('Not for them: its owner expects it on 20 March.');
    expect(said('team', '2027-03-20')).toBe('Its owner expects it on 20 March.');
    expect(said('sponsor', null)).toBe('The earliest it can be done is 4 April, if the rest goes to plan.');
    // Of what they owe, it is what their own person said.
    const theirs = brief({ topic: { by: 'rule', ref: 'T1', rule: 'they_block', deputyFailed: false }, earliest: null, sections: { waiting: [], owe: [], theyOwe: [piece({ ref: 'T1', expectedOn: '2027-03-20' })], decisions: [] } });
    expect(read(theirs)?.apart).toBe('Its owner expects it on 20 March.');
    // A day that has passed is no answer any more.
    expect(said('client', '2027-03-08')).toBe('Not for them: the earliest it can be done is 4 April, if the rest goes to plan.');
    expect(read(brief({ earliest: null }))?.apart).toBeNull();
  });
});
