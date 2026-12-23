import { describe, expect, it } from 'vitest';
import type { DueRule, FactLink } from '@almodeer/domain';
import { ar, en, FSI, PDI } from '@almodeer/i18n';
import { calendarLine, listOf, logOutcome, markWords, moneyWords, monthWords, nonWorkingWords, occurrenceWords, readsAs, reminderWords, rowTitle, rowWhen, ruleWords, sourceWords, stateWords, workingDaysWords } from './words';

const link: FactLink = { id: '00000000-0000-4000-8000-000000000001', key: 'milestone:start', hash: 'a'.repeat(64), label: 'Start Date' };

function rule(extra: Partial<DueRule>): DueRule {
  return {
    id: 'r1',
    kind: 'duty',
    mode: 'once',
    label: 'Final report',
    owedBy: 'supplier',
    source: 'manager',
    fact: null,
    anchor: null,
    offset: null,
    every: null,
    firstOn: null,
    untilOn: null,
    event: null,
    onSilence: 'nothing',
    silence: null,
    remindDays: 5,
    status: 'active',
    confirmedOn: '2027-03-10',
    confirmedByName: 'Layla Haddad',
    clause: null,
    ...extra,
  };
}

describe('working days', () => {
  it('names a run of days by its first and last', () => {
    expect(workingDaysWords('en', en, [0, 1, 2, 3, 4])).toBe('Sunday to Thursday');
    expect(workingDaysWords('ar', ar, [0, 1, 2, 3, 4])).toBe('من الأحد إلى الخميس');
  });

  it('follows a run past Saturday', () => {
    expect(workingDaysWords('en', en, [6, 0, 1, 2, 3])).toBe('Saturday to Wednesday');
    expect(workingDaysWords('en', en, [0, 1, 2, 3, 4, 5, 6])).toBe('Sunday to Saturday');
  });

  it('lists days that are not one run', () => {
    expect(workingDaysWords('en', en, [0, 2, 4])).toBe('Sunday, Tuesday and Thursday');
    expect(workingDaysWords('en', en, [5, 6])).toBe('Friday and Saturday');
    expect(workingDaysWords('en', en, [1])).toBe('Monday');
    expect(workingDaysWords('en', en, [])).toBe('');
  });

  it('writes the header line with the holidays entered', () => {
    expect(calendarLine('en', en, [0, 1, 2, 3, 4], 0)).toBe('Working days: Sunday to Thursday. Holidays entered on the plan’s calendar: none.');
    expect(calendarLine('en', en, [1, 2, 3, 4, 5], 3)).toBe('Working days: Monday to Friday. Holidays entered on the plan’s calendar: 3.');
  });
});

describe('dates in words', () => {
  it('writes a date with its weekday, in Western digits in Arabic too', () => {
    expect(occurrenceWords('en', en, { on: '2027-03-24', candidates: null, nonWorking: false })).toBe('Wednesday, 24 March 2027');
    const arabic = occurrenceWords('ar', ar, { on: '2027-03-24', candidates: null, nonWorking: false })!;
    expect(arabic).toContain('2027');
    expect(arabic).not.toMatch(/[٠-٩]/);
  });

  it('flags a date on a non-working day without moving it', () => {
    expect(occurrenceWords('en', en, { on: '2027-03-27', candidates: null, nonWorking: true })).toBe('Saturday, 27 March 2027 (a Saturday, not a working day)');
    expect(nonWorkingWords('en', en, '2027-03-26')).toBe('(a Friday, not a working day)');
  });

  it('lists every candidate of a disputed date with its clause', () => {
    const words = occurrenceWords('en', en, {
      on: null,
      nonWorking: false,
      candidates: [
        { date: '2027-06-15', clause: '4.3', nonWorking: false },
        { date: '2027-06-19', clause: null, nonWorking: true },
      ],
    } as never);
    expect(words).toBe('15 June 2027 (clause 4.3) or 19 June 2027 (a Saturday, not a working day), not settled');
  });

  it('names the annex a candidate comes from, as the release reads in docs/living-plans.md 1.1', () => {
    const release = {
      on: '2027-06-15',
      nonWorking: false,
      candidates: [
        { date: '2027-06-15', clause: '4.3', document: null, nonWorking: false },
        { date: '2027-06-22', clause: 'B.2', document: 'Annex B', nonWorking: false },
      ],
    };
    expect(occurrenceWords('en', en, release)).toBe('15 June 2027 (clause 4.3) or 22 June 2027 (Annex B, B.2), not settled');
    const arabic = occurrenceWords('ar', ar, release)!;
    expect(arabic).toContain('(البند 4.3)');
    expect(arabic).toContain('(Annex B، B.2)');
    const unnumbered = { ...release, candidates: [release.candidates[0]!, { ...release.candidates[1]!, clause: null }] };
    expect(occurrenceWords('en', en, unnumbered)).toBe('15 June 2027 (clause 4.3) or 22 June 2027 (Annex B), not settled');
  });

  it('joins a list of clauses as each language joins one', () => {
    expect(listOf('en', ['6.2', 'B.3'], 'conjunction')).toBe('6.2 and B.3');
    expect(listOf('en', ['4.3', 'B.2', '9.1'], 'conjunction')).toBe('4.3, B.2 and 9.1');
    expect(listOf('ar', ['6.2', 'B.3'], 'conjunction')).toContain('و');
  });

  it('has no words for a date that is not set', () => {
    expect(occurrenceWords('en', en, { on: null, candidates: null, nonWorking: false })).toBeNull();
  });

  it('names a month under Later', () => {
    expect(monthWords('en', '2027-09')).toBe('September 2027');
    expect(monthWords('ar', '2027-09')).toContain('2027');
  });
});

describe('what an undated clause reads as', () => {
  const read = (on: string) => ({ on, candidates: null, nonWorking: false });

  it('says the day it reads as, that it is not confirmed, and that it has gone by when it has', () => {
    expect(readsAs('en', en, read('2027-02-24'), '2027-03-10')).toBe('The clause reads as 24 February 2027, already passed. Not confirmed.');
    expect(readsAs('en', en, read('2027-04-24'), '2027-03-10')).toBe('The clause reads as 24 April 2027. Not confirmed.');
    expect(readsAs('ar', ar, read('2027-02-24'), '2027-03-10')).toBe('بحسب قراءة البند، الموعد 24 فبراير 2027، وقد مضى. لم يؤكَّد بعد.');
    expect(readsAs('en', en, { ...read('2027-02-24'), on: null }, '2027-03-10')).toBeNull();
    const row = { group: 'needs_a_date', needs: 'rule', rule: null, occurrence: null } as const;
    expect(rowWhen('en', en, row, new Map(), 'The clause reads as 24 April 2027. Not confirmed.')).toEqual({ when: 'No rule yet', rule: 'The clause reads as 24 April 2027. Not confirmed.' });
    expect(rowWhen('en', en, row)).toEqual({ when: 'No rule yet', rule: null });
  });
});

describe('where a date comes from', () => {
  it('names the clause, the Schedule or the person', () => {
    expect(sourceWords('en', en, { kind: 'clause', clause: '5.3' } as never)).toBe('Clause 5.3');
    expect(sourceWords('en', en, { kind: 'clause', clause: null } as never)).toBe('The contract');
    // Where the plan's deadline was taken from, in the words it was entered with; the clause in the reader's language.
    expect(sourceWords('en', en, { kind: 'written', source: 'Annex B, B.5' })).toBe('Annex B, B.5');
    expect(sourceWords('en', en, { kind: 'written', source: 'Clause 4.4' })).toBe('Clause 4.4');
    expect(sourceWords('ar', ar, { kind: 'written', source: 'Clause 4.4' })).toContain('البند');
    expect(sourceWords('en', en, { kind: 'plan', taskName: 'Solution design accepted' } as never)).toBe('From the Schedule');
    expect(sourceWords('ar', ar, { kind: 'plan', taskName: 'Solution design accepted' } as never)).toBe('من الجدول الزمني');
    expect(sourceWords('en', en, { kind: 'manager', personName: 'Layla Haddad' } as never)).toBe('Added by Layla Haddad');
  });

  it('calls a review window after its delivery, and a payment a payment', () => {
    expect(rowTitle(en, { label: 'Review', source: 'review', occurrence: { subject: { kind: 'acceptance', label: 'Design report' } } } as never)).toBe('Review of Design report');
    expect(rowTitle(en, { label: 'Monthly report', source: 'rule', occurrence: null } as never)).toBe('Monthly report');
    // A payment request is titled like the milestone that released it, which has its own row. In an
    // Arabic line the English title keeps its own direction.
    expect(rowTitle(en, { label: 'Solution design accepted', source: 'payment', occurrence: null } as never)).toBe('Payment for Solution design accepted');
    expect(rowTitle(ar, { label: 'Solution design accepted', source: 'payment', occurrence: null } as never)).toBe(`سداد دفعة «${FSI}Solution design accepted${PDI}»`);
  });
});

describe('rules as sentences', () => {
  it('words a date counted from a fact, a task or a typed day', () => {
    expect(ruleWords('en', en, rule({ anchor: { kind: 'fact', link }, offset: { n: 45, unit: 'calendar_days', direction: 'after' } }))).toBe('45 calendar days after Start Date');
    const tasks = new Map([['t1', 'User acceptance testing']]);
    expect(ruleWords('en', en, rule({ anchor: { kind: 'task_start', taskId: 't1' }, offset: { n: 10, unit: 'working_days', direction: 'before' } }), tasks)).toBe(
      '10 working days before the start of User acceptance testing',
    );
    expect(ruleWords('en', en, rule({ anchor: { kind: 'date', on: '2027-05-01' }, offset: null }))).toBe('On 1 May 2027');
  });

  it('says so when a task was deleted or nothing is chosen', () => {
    expect(ruleWords('en', en, rule({ anchor: { kind: 'task_finish', taskId: null }, offset: { n: 1, unit: 'weeks', direction: 'after' } }))).toBe('1 week after the finish of something not chosen yet');
    expect(ruleWords('en', en, rule({ anchor: null }))).toBe('On something not chosen yet');
  });

  it('words a fact dated on its own date', () => {
    expect(ruleWords('en', en, rule({ fact: link, anchor: { kind: 'fact', link }, offset: null }))).toBe('On the date the contract gives');
  });

  it('words a repeating rule with and without an end', () => {
    expect(ruleWords('en', en, rule({ mode: 'repeats', every: { n: 2, unit: 'weeks' }, firstOn: '2027-03-11' }))).toBe('Every 2 weeks from 11 March 2027');
    expect(ruleWords('en', en, rule({ mode: 'repeats', every: { n: 1, unit: 'months' }, firstOn: '2027-03-11', untilOn: '2027-12-31' }))).toBe(
      'Every month from 11 March 2027, until 31 December 2027',
    );
    expect(ruleWords('en', en, rule({ mode: 'repeats', every: null, firstOn: null }))).toBe('something not chosen yet');
  });

  it('words a time limit after an event', () => {
    expect(ruleWords('en', en, rule({ mode: 'on_event', event: 'delivery', offset: { n: 10, unit: 'working_days', direction: 'after' } }))).toBe('10 working days after a delivery');
    expect(ruleWords('en', en, rule({ mode: 'on_event', event: 'request', offset: { n: 10, unit: 'working_days', direction: 'after' } }))).toBe('10 working days after receiving a request');
    expect(ruleWords('en', en, rule({ mode: 'on_event', event: 'request', offset: { n: 24, unit: 'hours', direction: 'after' } }))).toBe('Within 24 hours of receiving a request');
    expect(ruleWords('en', en, rule({ mode: 'on_event', event: 'other', offset: { n: 24, unit: 'hours', direction: 'after' } }))).toBe('Within 24 hours of the event');
    expect(ruleWords('ar', ar, rule({ mode: 'on_event', event: 'request', offset: { n: 24, unit: 'hours', direction: 'after' } }))).toBe('خلال 24 ساعة من استلام الطلب');
  });

  it('words an event with no time limit as a whole sentence', () => {
    expect(ruleWords('en', en, rule({ mode: 'on_event', event: 'delivery', offset: null }))).toBe('When a delivery is made');
    expect(ruleWords('en', en, rule({ mode: 'on_event', event: 'request', offset: { n: 0, unit: 'calendar_days', direction: 'after' } }))).toBe('When a request is received');
    expect(ruleWords('en', en, rule({ mode: 'on_event', event: 'other', offset: null }))).toBe('When the event happens');
    expect(ruleWords('ar', ar, rule({ mode: 'on_event', event: 'other', offset: null }))).toBe('عند وقوع الحدث');
  });

  it('words a duty with no date', () => {
    expect(ruleWords('en', en, rule({ mode: 'ongoing' }))).toBe('Applies throughout');
    expect(ruleWords('en', en, rule({ mode: null }))).toBe('Applies throughout');
  });
});

describe('the date line of a row', () => {
  const review = rule({ mode: 'on_event', event: 'delivery', offset: { n: 10, unit: 'working_days', direction: 'after' } });

  it('shows the date of a recorded review window, with its rule beneath', () => {
    expect(rowWhen('en', en, { group: 'when_it_happens', needs: null, rule: review, occurrence: { on: '2027-03-24', candidates: null, nonWorking: false } as never })).toEqual({
      when: 'Wednesday, 24 March 2027',
      rule: '10 working days after a delivery',
    });
  });

  it('shows the rule of one still waiting for its event, and of a duty with no date', () => {
    expect(rowWhen('en', en, { group: 'when_it_happens', needs: null, rule: review, occurrence: null })).toEqual({ when: '10 working days after a delivery', rule: null });
    expect(rowWhen('en', en, { group: 'always', needs: null, rule: rule({ mode: 'ongoing' }), occurrence: null })).toEqual({ when: 'Applies throughout', rule: null });
  });

  it('says that the date of a done row is the day it was due, beside the day it was done', () => {
    const goLive = { on: '2026-09-30', candidates: null, nonWorking: false, mark: { status: 'done', note: null, on: '2026-10-28' } } as never;
    expect(rowWhen('en', en, { group: 'earlier', needs: null, rule: null, occurrence: goLive })).toEqual({ when: 'Due Wednesday, 30 September 2026', rule: null });
    expect(rowWhen('ar', ar, { group: 'earlier', needs: null, rule: null, occurrence: goLive }).when).toBe('الاستحقاق الأربعاء، 30 سبتمبر 2026');
    expect(markWords('en', en, { status: 'done', note: null, on: '2026-10-28' })).toBe('Done 28 October 2026');
    expect(markWords('ar', ar, { status: 'done', note: null, on: '2026-10-28' })).toBe('أُنجز في 28 أكتوبر 2026');
    expect(markWords('en', en, { status: 'done', note: null, on: null })).toBe('Done');
    expect(markWords('en', en, { status: 'not_needed', note: null, on: null })).toBe('Not needed');
  });

  it('says a milestone delivered and waiting for its party beside its name, with the day it was due and no reminder', () => {
    const delivered = { on: '2027-03-07', candidates: null, nonWorking: false, state: 'marked', mark: null, remindFrom: '2027-02-28', delivered: { on: '2027-03-10', daysAfter: 3, to: 'client' } } as never;
    expect(stateWords('en', en, delivered)).toBe('Delivered on 10 March 2027, 3 days after its date, waiting for the client');
    expect(stateWords('ar', ar, delivered)).toBe('سُلِّم في 10 مارس 2027، بعد موعده بـ3 أيام، وهو بانتظار العميل');
    expect(rowWhen('en', en, { group: 'earlier', needs: null, rule: null, occurrence: delivered })).toEqual({ when: 'Due Sunday, 7 March 2027', rule: null });
    expect(reminderWords('en', en, { rule: null, occurrence: delivered })).toBeNull();
    expect(stateWords('en', en, { mark: null })).toBeNull();
  });

  it('shows a dated row’s date, and why a row has none', () => {
    expect(rowWhen('en', en, { group: 'earlier', needs: null, rule: null, occurrence: { on: '2027-01-17', candidates: null, nonWorking: false } as never })).toEqual({
      when: 'Sunday, 17 January 2027',
      rule: null,
    });
    expect(rowWhen('en', en, { group: 'needs_a_date', needs: 'anchor', rule: null, occurrence: null })).toEqual({ when: 'Needs something to count from', rule: null });
    expect(rowWhen('en', en, { group: 'needs_a_date', needs: null, rule: null, occurrence: null })).toEqual({ when: 'No rule yet', rule: null });
  });
});

describe('the reminder line of a row', () => {
  const upcoming = { on: '2027-04-24', state: 'upcoming', mark: null, remindFrom: '2027-04-15' };

  it('says when the reminder of a rule starts, unless the rule reminds no days ahead', () => {
    expect(reminderWords('en', en, { rule: rule({}), occurrence: upcoming as never })).toEqual({ text: 'Reminder from Thursday, 15 April 2027' });
    expect(reminderWords('en', en, { rule: rule({ remindDays: 0 }), occurrence: { ...upcoming, remindFrom: '2027-04-22' } as never })).toBeNull();
  });

  it('says when the default reminder of a payment due date starts, though it has no rule', () => {
    // Due on Saturday 24 April 2027 (docs/living-plans.md 4.6): five working days counted back from the Thursday before.
    expect(reminderWords('en', en, { rule: null, occurrence: upcoming as never })).toEqual({ text: 'Reminder from Thursday, 15 April 2027' });
    expect(reminderWords('ar', ar, { rule: null, occurrence: upcoming as never })).toEqual({ text: 'يبدأ التذكير في الخميس، 15 أبريل 2027' });
  });

  it('gives an earlier date no reminder, warns of a passed one, and says nothing once a date is marked', () => {
    expect(reminderWords('en', en, { rule: rule({}), occurrence: { ...upcoming, state: 'earlier', remindFrom: null } as never })).toEqual({ text: 'No reminder: it fell before the rule was confirmed' });
    expect(reminderWords('en', en, { rule: null, occurrence: { ...upcoming, state: 'passed' } as never })).toEqual({ text: 'Passed and not marked', late: true });
    expect(reminderWords('en', en, { rule: rule({}), occurrence: { ...upcoming, mark: { status: 'done', note: null } } as never })).toBeNull();
    expect(reminderWords('en', en, { rule: rule({}), occurrence: null })).toBeNull();
  });
});

describe('amounts as the contract writes them', () => {
  it('formats the digits after the point as minor units', () => {
    // Intl puts a no-break space between the code and the number.
    const plain = (text: string) => text.replace(/\u00a0/g, ' ');
    expect(plain(moneyWords('en', '4800000', 'SAR'))).toBe('SAR 4,800,000');
    expect(plain(moneyWords('en', '960000.50', 'SAR'))).toBe('SAR 960,000.50');
    expect(plain(moneyWords('en', '1000.250', 'KWD'))).toBe('KWD 1,000.250');
    expect(moneyWords('ar', '4800000', 'SAR')).not.toMatch(/[٠-٩]/);
  });
});

describe('what became of a job in What Deputy did', () => {
  it('waits for the manager only where an answer is approved or set aside', () => {
    for (const task of ['draft_plan', 'draft_kickoff', 'draft_progress']) expect(logOutcome({ task, status: 'succeeded', outcome: null }), task).toBe('waiting');
    // A reading, a second opinion and a brief's topic have no approval step: no "Not reviewed yet" for ever.
    for (const task of ['read_documents', 'challenge_plan', 'brief_topic']) expect(logOutcome({ task, status: 'succeeded', outcome: null }), task).toBeNull();
  });

  it('says a reading or a topic was replaced by a later answer, and what became of a reviewed one', () => {
    expect(logOutcome({ task: 'read_documents', status: 'succeeded', outcome: 'superseded' })).toBe('superseded');
    expect(logOutcome({ task: 'brief_topic', status: 'succeeded', outcome: 'superseded' })).toBe('superseded');
    expect(logOutcome({ task: 'draft_progress', status: 'succeeded', outcome: 'rejected' })).toBe('rejected');
    expect(logOutcome({ task: 'draft_plan', status: 'succeeded', outcome: 'approved' })).toBe('approved');
    expect(logOutcome({ task: 'read_documents', status: 'failed', outcome: null })).toBe('failed');
  });
});
