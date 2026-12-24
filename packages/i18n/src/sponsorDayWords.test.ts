import { describe, expect, it } from 'vitest';
import { sponsorDayWords } from './sponsorDayWords';

const TODAY = '2027-03-10';
const en = sponsorDayWords('en', TODAY);
const ar = sponsorDayWords('ar', TODAY);
const plain = (text: string) => text.replaceAll('\u00a0', ' ').replace(/[\u200e\u2066-\u2069]/g, '');

describe('a decision', () => {
  it('says by when, and how far that is, before the day and after it', () => {
    expect([plain(en.by('2027-03-15')), en.left(5)]).toEqual(['By 15 March', 'in 5 days']);
    expect([plain(en.by(TODAY)), en.left(0)]).toEqual(['By 10 March', 'today']);
    expect([plain(en.by('2027-03-08')), en.left(-2)]).toEqual(['Needed by 8 March', '2 days ago']);
    expect([1, 2, 5, 14].map(ar.left)).toEqual(['بعد يوم واحد', 'بعد يومين', 'بعد 5 أيام', 'بعد 14 يومًا']);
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
