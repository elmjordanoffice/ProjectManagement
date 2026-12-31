import { describe, expect, it } from 'vitest';
import { formatDate, messages, type Locale } from '@almodeer/i18n';
import { moveGroups } from './moveGroups';

type Missed = Parameters<typeof moveGroups>[1]['missed'];

/** The list as it is read: each group's title, then its rows, each with what is said under its name. */
function listed(locale: Locale, missed: Missed, kept: Parameters<typeof moveGroups>[1]['kept'] = []) {
  const groups = moveGroups(messages(locale), { missed, kept }, () => ({ onPress: () => undefined }), (iso) => formatDate(locale, iso, 'short'));
  return groups!.map(({ title, items }) => [title, ...items.map(({ name, note }) => `${name}: ${note}`)]);
}

describe('what the list of the move says under the tasks', () => {
  const goLive: Missed[number] = { taskId: 'live', name: 'Go-live', deadline: '2027-08-31', finish: '2027-09-26', newly: true };
  const design: Missed[number] = { taskId: 'design', name: 'Solution design accepted', deadline: '2027-03-07', finish: '2027-04-04', newly: false };

  it('says of a contract date that the move misses when it is due and when it would finish', () => {
    expect(listed('en', [goLive])).toEqual([['Deadlines missed after the move', 'Go-live: Due 31 Aug · planned 26 Sep']]);
    expect(listed('ar', [goLive])).toEqual([['مواعيد نهائية تفوت بعد النقل', 'Go-live: الاستحقاق 31 أغسطس · المخطط 26 سبتمبر']]);
  });

  it('says which of them is missed already', () => {
    expect(listed('en', [design])).toEqual([['Deadlines missed after the move', 'Solution design accepted: Due 7 Mar · planned 4 Apr · Already missed']]);
    expect(listed('ar', [design])).toEqual([['مواعيد نهائية تفوت بعد النقل', 'Solution design accepted: الاستحقاق 7 مارس · المخطط 4 أبريل · فائت من قبل']]);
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
