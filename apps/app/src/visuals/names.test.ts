import { describe, expect, it } from 'vitest';
import { ar, en, FSI, PDI } from '@almodeer/i18n';
import {
  chainItemName,
  clock,
  isOver,
  overloadText,
  peopleTitle,
  personWords,
  riskCellName,
  riskStep,
  riskSummary,
  stackWindow,
  thumbnailName,
  timeBlockName,
  todayRingWords,
  weekday,
  weekLoad,
} from './names';

const EN = { m: en, locale: 'en' as const };
const AR = { m: ar, locale: 'ar' as const };
const plain = (s: string) => s.replaceAll(FSI, '').replaceAll(PDI, '');

describe('the Today ring’s words', () => {
  it('states how many are handled, in both languages', () => {
    expect(todayRingWords(EN, 3, 7)).toEqual({ value: '3 of 7', name: '3 of 7 handled today' });
    expect(todayRingWords(AR, 3, 7)).toEqual({ value: '3 من 7', name: 'أُنجز اليوم 3 من 7' });
  });
});

describe('people', () => {
  it('give their planned week, and a word when it is full or over, always with the week it is about', () => {
    expect(personWords(EN, { name: 'Layla Haddad', assigned: 3, capacity: 5 })).toEqual({ load: 'this week, 3 of 5 working days', word: null, name: 'Layla Haddad: this week, 3 of 5 working days' });
    expect(personWords(EN, { name: 'Sami Odeh', assigned: 5, capacity: 5 }).word).toBe('Full this week');
    expect(personWords(EN, { name: 'Sami Odeh', assigned: 7, capacity: 5 }).name).toBe('Sami Odeh · Over capacity this week: this week, 7 days of work in a 5-day week');
    expect(personWords(AR, { name: 'Sami Odeh', assigned: 7, capacity: 5 }).word).toBe('فوق الطاقة هذا الأسبوع');
    expect(personWords(EN, { name: 'Huda', assigned: 0, capacity: 5 }).load).toBe('No work this week');
  });

  it('say this week and the next where the page shows both, as Health counts them', () => {
    const tariq = { name: 'Tariq Habib', assigned: 5, capacity: 5, next: { assigned: 9, capacity: 5 } };
    expect(personWords(EN, tariq)).toEqual({
      load: 'this week, 5 of 5 working days; next week, 9 days of work in a 5-day week',
      word: 'Full this week, over next week',
      name: 'Tariq Habib · Full this week, over next week: this week, 5 of 5 working days; next week, 9 days of work in a 5-day week',
    });
    expect(personWords(AR, tariq).word).toBe('ممتلئ هذا الأسبوع، وفوق الطاقة الأسبوع المقبل');
    expect(personWords(AR, tariq).load).toBe('هذا الأسبوع 5 أيام · المتاح 5، والأسبوع المقبل 9 أيام · المتاح 5');
    expect(personWords(EN, { ...tariq, assigned: 10 }).word).toBe('Over capacity this week and next');
    expect(personWords(EN, { ...tariq, assigned: 2 }).word).toBe('Over capacity next week');
    expect(personWords(EN, { ...tariq, assigned: 0 }).load).toBe('this week, no work; next week, 9 days of work in a 5-day week');
    // The people over capacity are those Health counts: more work than days in either week.
    const team = [tariq, { ...tariq, assigned: 10, next: { assigned: 0, capacity: 5 } }, { ...tariq, next: { assigned: 5, capacity: 5 } }, { ...tariq, next: null }];
    expect(team.filter(isOver)).toHaveLength(2);
  });

  it('never call the days a person can work free', () => {
    expect(weekLoad(EN, { assigned: 5, capacity: 5 })).toBe('5 of 5 working days');
    expect(weekLoad(EN, { assigned: 10, capacity: 5 })).toBe('10 days of work in a 5-day week');
    expect(weekLoad(EN, { assigned: 1, capacity: 0 })).toBe('1 day of work in a week with no working days');
    expect(weekLoad(AR, { assigned: 10, capacity: 5 })).toBe('10 أيام · المتاح 5');
    for (const assigned of [0, 1, 4.5, 5, 10]) expect(weekLoad(EN, { assigned, capacity: 5 })).not.toContain('free');
  });

  it('say in a warning how much of the work cannot start yet, because it waits for earlier work', () => {
    const week = { start: '2027-03-07', assignedDays: 10, capacityDays: 5, waitingDays: 10 };
    expect(overloadText(EN, en.tasks.warningLine, week, 'Sami Odeh')).toBe('Sami Odeh has 10 days of work in the week of 7 Mar 2027, with 5 days available. 10 days of it wait for earlier work.');
    expect(overloadText(EN, en.peoplePrompts.overloaded, { ...week, waitingDays: 1 })).toBe('10 days of work in the week of 7 Mar 2027, with 5 days available. 1 day of it waits for earlier work.');
    expect(overloadText(EN, en.tasks.warningMine, { ...week, waitingDays: 0 })).toBe('You have 10 days of work in the week of 7 Mar 2027, with 5 days available.');
    const arabic = (waitingDays: number) => plain(overloadText(AR, ar.tasks.warningLine, { ...week, waitingDays }, 'سامي')).split('فقط. ')[1];
    expect([1, 2, 10, 11].map(arabic)).toEqual(['ومنه يوم واحد بانتظار عمل سابق.', 'ومنه يومان بانتظار عمل سابق.', 'ومنه 10 أيام بانتظار عمل سابق.', 'ومنه 11 يومًا بانتظار عمل سابق.']);
  });

  it('add why the person needs the reader', () => {
    expect(personWords(EN, { name: 'Huda', reason: 'Waits on your answer' }).name).toBe('Huda · Waits on your answer');
    // The words under the avatar come first, in their order, so the name read out holds what is on screen.
    expect(personWords(EN, { name: 'Sami Odeh', assigned: 5, capacity: 5, reason: 'Waits on you' }).name).toBe('Sami Odeh · Full this week · Waits on you: this week, 5 of 5 working days');
  });

  it('title their card with its two sets, each with its own count, never one count of both', () => {
    expect(peopleTitle(EN, 3, 4)).toBe('3 people are waiting on you; 4 to talk to');
    expect(peopleTitle(AR, 3, 4)).toBe('ينتظرك 3 أشخاص، و4 للحديث معهم');
    expect(peopleTitle(EN, 1, 0)).toBe('1 person is waiting on you');
    // With nobody waiting it is the row's own words, so the two say the same.
    expect(peopleTitle(EN, 0, 4)).toBe('4 people to talk to');
    expect(peopleTitle(AR, 0, 2)).toBe('شخصان للحديث معهما');
  });
});

describe('chains, stages, risks, documents and time', () => {
  it('names a chain item with its owner and date, and says when it is late, or waiting for its own reader', () => {
    expect(chainItemName(EN, { name: 'Data migration', owner: 'Rami Aoun', date: '10 Mar', told: 'late' })).toBe('Data migration, Rami Aoun, 10 Mar: late');
    expect(chainItemName(EN, { name: 'Data migration', owner: 'Rami Aoun', date: '10 Mar', told: 'waiting' })).toBe('Data migration, Rami Aoun, 10 Mar: waiting');
    expect(chainItemName(EN, { name: 'Data migration', owner: 'Rami Aoun' })).toBe('Data migration, Rami Aoun');
  });

  it('names a risk cell with its count and the word that needs attention, with Arabic plurals', () => {
    expect(riskStep(EN, 2, 3)).toBe('Medium');
    expect(riskStep(EN, 4, 5)).toBe('4');
    expect(riskCellName(EN, { likelihood: 'High', impact: 'High', count: 2, attention: 'overdue' })).toBe('Likelihood High, impact High: 2 risks · Overdue');
    expect(riskCellName(AR, { likelihood: 'مرتفع', impact: 'مرتفع', count: 2, attention: null })).toBe('الاحتمال مرتفع، الأثر مرتفع: خطران');
    expect(riskCellName(AR, { likelihood: '1', impact: '1', count: 11, attention: 'incomplete' })).toBe('الاحتمال 1، الأثر 1: 11 خطرًا · غير مكتمل');
    expect(riskSummary(EN, 0)).toBe('No risks in the register yet.');
    expect(riskSummary(AR, 3)).toBe('3 مخاطر على الخريطة.');
  });

  it('names a document tile with its kind and state', () => {
    expect(thumbnailName(EN, { title: 'Contract', kind: 'Contract', state: 'Read' })).toBe('Contract, Contract, Read');
    expect(thumbnailName(EN, { title: 'Minutes', kind: 'Other' })).toBe('Minutes, Other');
  });

  it('names a time block by its time, or as the whole day', () => {
    expect(clock('en', 570)).toBe('09:30');
    expect(clock('ar', 570)).toBe('09:30');
    expect(timeBlockName(EN, { title: 'Design review', start: 600, end: 660 })).toBe('10:00–11:00, Design review');
    expect(timeBlockName(EN, { title: 'Go-live due' })).toBe('All day, Go-live due');
    expect(timeBlockName(AR, { title: 'مراجعة', start: 600 })).toBe('10:00، مراجعة');
    expect(weekday('en', '2027-03-08')).toBe('Mon');
    expect(weekday('ar', '2027-03-08')).toBe('الاثنين');
  });
});

describe('the action stack', () => {
  it('shows the first cards until it is opened', () => {
    expect(stackWindow([1, 2, 3, 4, 5], 3, false)).toEqual({ shown: [1, 2, 3], hidden: 2 });
    expect(stackWindow([1, 2, 3, 4, 5], 3, true)).toEqual({ shown: [1, 2, 3, 4, 5], hidden: 0 });
    expect(stackWindow([1], 3, false)).toEqual({ shown: [1], hidden: 0 });
    expect(stackWindow([], 3, false)).toEqual({ shown: [], hidden: 0 });
  });
});
