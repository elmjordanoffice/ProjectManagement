import { describe, expect, it } from 'vitest';
import { sponsorDayWords } from './sponsorDayWords';

const TODAY = '2027-03-10';
const en = sponsorDayWords('en', TODAY);
const ar = sponsorDayWords('ar', TODAY);
const plain = (text: string) => text.replaceAll('\u00a0', ' ').replace(/[\u200e\u2066-\u2069]/g, '');

describe('a decision', () => {
  it('says by when, and how far that is, before the day and after it', () => {
    const said = (words: typeof en, days: number | null) => {
      const { figure, words: rest } = words.forDecision(days);
      return plain([figure, rest].filter(Boolean).join(' '));
    };
    expect([TODAY, '2027-03-15', '2027-03-08'].map((on) => plain(en.by(on)))).toEqual(['By 10 March', 'By 15 March', 'Needed by 8 March']);
    expect([5, 1, 0, -1, -4, null].map((days) => said(en, days))).toEqual(['5 days left for your decision', '1 day left for your decision', 'Your decision is needed today', '1 day since your decision was needed', '4 days since your decision was needed', 'A decision waits for you']);
    expect([1, 2, 5, 14, 0, -4].map((days) => said(ar, days))).toEqual(['يوم واحد متبقٍّ لقرارك', 'يومان متبقيان لقرارك', '5 أيام متبقية لقرارك', '14 يومًا متبقيًا لقرارك', 'قرارك مطلوب اليوم', '4 أيام مضت على موعد قرارك']);
  });

  it('is sent to the manager by name, and in Arabic to the project’s management', () => {
    expect([en.sent('Approved', 'Layla Haddad'), en.sent('Approved', null)]).toEqual(['Approved. Sent to Layla', 'Approved. Sent to the project manager']);
    expect(['Layla Haddad', 'ليلى حداد'].map((name) => ar.send(name))).toEqual(['إرساله إلى إدارة المشروع', 'إرساله إلى ليلى']);
  });

  it('has the answers code gives in the app’s words, and any other as it was written', () => {
    expect(en.option({ id: 'take_on', label: 'take_on', origin: 'code', consequence: null })).toEqual({ words: 'I’ll take this on', note: null, given: 'You take this on' });
    expect(en.option({ id: 'x1', label: 'Hire for eight weeks.', origin: 'manager', consequence: 'It costs more.' })).toEqual({ words: 'Hire for eight weeks.', note: 'It costs more.', given: 'Hire for eight weeks' });
  });
});

it('counts the other projects as a person would', () => {
  expect([1, 2].map(en.otherProjects)).toEqual(['Your other project', 'Your other two projects']);
  expect([1, 2, 4].map(ar.otherProjects).map(plain)).toEqual(['مشروعك الآخر', 'مشروعاك الآخران', 'مشاريعك الـ4 الأخرى']);
});
