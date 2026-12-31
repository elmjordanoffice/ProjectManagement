import { describe, expect, it } from 'vitest';
import { formatDate, messages, scheduleWords, type Locale } from '@almodeer/i18n';
import { movedEnd, moveGroups } from './moveGroups';

type Missed = Parameters<typeof moveGroups>[1]['missed'];

/** The list as it is read: each group's title, then its rows, each with what is said under its name. */
function listed(locale: Locale, missed: Missed, kept: Parameters<typeof moveGroups>[1]['kept'] = []) {
  const groups = moveGroups(messages(locale), { missed, kept }, () => ({ onPress: () => undefined }), (iso) => formatDate(locale, iso, 'short'));
  return groups!.map(({ title, items }) => [title, ...items.map(({ name, note }) => `${name}: ${note}`)]);
}

describe('what the list of the move says over the tasks', () => {
  const goLive = { name: 'Go-live', deadline: '2027-08-31', before: '2027-08-22', after: '2027-09-26' };
  const ends = (locale: Locale, before: string, after: string, keyDate: typeof goLive | null = goLive) => movedEnd(messages(locale), { planEnd: { before, after }, keyDate }, (iso) => formatDate(locale, iso, 'short'));

  it('tells the end of the work after go-live apart from go-live’s day', () => {
    expect(ends('en', '2027-09-26', '2027-10-31')).toBe('The work after go-live ends 26 Sep now, 31 Oct once moved.');
    expect(ends('ar', '2027-09-26', '2027-10-31')).toBe('ينتهي العمل الذي يلي التشغيل في 26 سبتمبر الآن، وفي 31 أكتوبر بعد النقل.');
  });

  it('names go-live where the plan ends with it, and the plan where nothing goes live', () => {
    expect(ends('en', '2027-08-22', '2027-09-26')).toBe('Go-live is on 22 Aug now, 26 Sep once moved.');
    expect(ends('en', '2027-08-22', '2027-09-26', null)).toBe('The plan ends 22 Aug now, 26 Sep once moved.');
    expect(ends('en', '2027-08-22', '2027-10-31')).toBe('The plan ends 22 Aug now, 31 Oct once moved.');
    expect(ends('en', '2027-09-26', '2027-09-26')).toBeNull();
  });
});

describe('what the list of the move says under the tasks', () => {
  const goLive: Missed[number] = { taskId: 'live', name: 'Go-live', deadline: '2027-08-31', off: null, finish: '2027-09-26', newly: true };
  const design: Missed[number] = { taskId: 'design', name: 'Solution design accepted', deadline: '2027-03-07', off: null, finish: '2027-04-04', newly: false };

  it('says of a contract date that the move misses when it is due and when it would finish', () => {
    expect(listed('en', [goLive])).toEqual([['Deadlines missed after the move', 'Go-live: Due 31 Aug · planned 26 Sep']]);
    expect(listed('ar', [goLive])).toEqual([['مواعيد نهائية تفوت بعد النقل', 'Go-live: الاستحقاق 31 أغسطس · المخطط 26 سبتمبر']]);
  });

  it('says which of them is missed already', () => {
    expect(listed('en', [design])).toEqual([['Deadlines missed after the move', 'Solution design accepted: Due 7 Mar · planned 4 Apr · Already missed']]);
    expect(listed('ar', [design])).toEqual([['مواعيد نهائية تفوت بعد النقل', 'Solution design accepted: الاستحقاق 7 مارس · المخطط 4 أبريل · فائت من قبل']]);
  });

  it('gives the contract\u2019s own day where that is a day off, as the page says it', () => {
    const w = scheduleWords('en', '2027-03-10');
    const off = { on: '2027-05-15', by: '2027-05-13', holiday: false };
    const ready = { taskId: 'env', name: 'Production environment ready', deadline: off.by, off, finish: '2027-05-30', newly: true };
    const [group] = moveGroups(messages('en'), { missed: [ready], kept: [] }, () => ({ onPress: () => undefined }), (on, day) => (day ? w.dueDays({ on, off: day }, true) : w.day(on)))!;
    expect(String(group!.items[0]!.note).replaceAll('\u00A0', ' ')).toBe('Due 15 May (a Saturday, so by 13 May) · planned 30 May');
  });

  it('gives the work that a date of its own holds a group of its own, and says which rule holds it', () => {
    const kept = [{ taskId: 'audit', name: 'Security audit', constraint: 'MSO' as const }];
    for (const locale of ['en', 'ar'] as const) {
      const m = messages(locale);
      expect(listed(locale, [], kept)).toEqual([[m.plan.moveKept, `Security audit: ${m.plan.constraints.MSO}`]]);
      expect(listed(locale, [goLive, design], kept).flat().join(' ')).not.toMatch(/undefined|null|[{}]/);
    }
  });

  it('is empty where nothing is missed and nothing is held', () => {
    expect(listed('en', [])).toEqual([]);
  });
});
