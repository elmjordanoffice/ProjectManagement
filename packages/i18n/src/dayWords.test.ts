import { describe, expect, it } from 'vitest';
import { clientLetter, dayWords } from './dayWords';

const TODAY = '2027-03-10';
const en = dayWords('en', TODAY);
const ar = dayWords('ar', TODAY);
const plain = (text: string) => text.replaceAll('\u00a0', ' ').replace(/[\u2066-\u2069]/g, '');

describe('Today’s words', () => {
  it('greets by the reader’s own clock, and by name only in the name’s own letters', () => {
    expect([4, 11, 12, 16, 17, 23, 3].map((hour) => en.greet(hour, 'Layla Haddad'))).toEqual(['Good morning, Layla', 'Good morning, Layla', 'Good afternoon, Layla', 'Good afternoon, Layla', 'Good evening, Layla', 'Good evening, Layla', 'Good evening, Layla']);
    expect(ar.greet(9, 'Layla Haddad')).toBe('صباح الخير');
    expect(ar.greet(9, 'ليلى حداد')).toContain('ليلى');
  });

  it('says the client in an Arabic sentence, whose name is in Latin letters', () => {
    const heard = { on: '2027-02-17', party: 'Qamar Health Cluster', client: true };
    expect(plain(en.heard(heard))).toBe('Nothing recorded from Qamar Health Cluster since 17 February.');
    expect(plain(ar.heard(heard))).toBe('لا شيء مسجّل من العميل منذ 17 فبراير.');
    expect(en.heard({ ...heard, on: TODAY })).toBe('Last recorded today.');
    expect(ar.messageTo('Salma Rahman')).toBe('رسالة إلى العميل');
  });

  it('counts days before and after a day', () => {
    expect([5, 1, 0, -1, -3].map(en.needed)).toEqual(['Needed in 5 days', 'Needed in 1 day', 'Needed today', 'Needed 1 day ago', 'Needed 3 days ago']);
    expect([1, 2, 5, 11].map((n) => plain(ar.needed(n)))).toHaveLength(4);
    expect(new Set([1, 2, 5, 11].map((n) => ar.needed(n))).size).toBe(4);
  });

  it('says a date’s year only where it isn’t this one', () => {
    expect(plain(en.date('2027-06-15'))).toBe('15 June');
    expect(plain(en.date('2028-01-02'))).toBe('2 January 2028');
  });
});

describe('the letter to the client', () => {
  const at = { project: 'Qamar patient portal', party: 'Qamar Health Cluster', to: 'Salma Rahman', from: 'Layla Haddad' };
  const questions = [
    { text: 'Is Bayan Hosting approved in writing?', clauses: ['Annex B, B.4'], neededBy: '2027-03-15' },
    { text: 'Where is Annex A?', clauses: [], neededBy: null },
  ];

  it('asks each question with its clauses and the day it is needed by, and reads as plain text', () => {
    const letter = clientLetter('en', TODAY, { ...at, questions });
    expect(letter.subject).toBe('Two questions about Qamar patient portal');
    expect(letter.body.split('\n\n')).toEqual(['Salma,', 'Two points in the contract need an answer from Qamar Health Cluster.', '1. Is Bayan Hosting approved in writing? (Annex B, B.4) We need it by 15 March.', '2. Where is Annex A?', 'Layla Haddad']);
    expect(letter.body).not.toMatch(/\u00a0/);
  });

  it('writes the answers back once there is one to each', () => {
    const letter = clientLetter('en', TODAY, { ...at, questions: questions.map((q) => ({ ...q, answer: 'Yes, we have it.' })) });
    expect(letter.subject).toBe('What we recorded on 10 March about Qamar patient portal');
    expect(letter.body).toContain('These are the two answers we recorded.');
    expect(letter.body).toContain('1. Is Bayan Hosting approved in writing? (Annex B, B.4) Yes, we have it.');
  });

  it('is written in the contract’s own language, whatever its reader’s is', () => {
    const letter = clientLetter('ar', TODAY, { ...at, project: 'بوابة المرضى', party: 'تجمع قمر الصحي', to: 'سلمى رحمن', from: 'ليلى حداد', questions: [...questions, questions[0]!, questions[0]!] });
    expect(letter.subject).toBe('أربعة أسئلة عن بوابة المرضى');
    expect(letter.body.split('\n\n').slice(0, 2)).toEqual(['سلمى،', 'أربع مسائل في العقد بحاجة إلى إجابة من تجمع قمر الصحي.']);
  });
});
