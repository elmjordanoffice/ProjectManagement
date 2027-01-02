import { describe, expect, it } from 'vitest';
import { answeredBy, gaveWaySaid, questionAnswers, questionLetter, questionSaid, type QuestionForWords } from './questionWords';

const TODAY = '2027-03-10';
const plain = (text: string) => text.replace(/[\u2068\u2069]/g, '').replace(/\u00a0/g, ' ');
const date: QuestionForWords = {
  by: 'date', file: null, question: { text: 'Which date?', why: 'The instalment depends on it.' }, findings: [{ title: 'Two dates for the testing release', explanation: '' }], task: 'Release for user acceptance testing',
  options: [
    { id: 'first_date', words: { date: '2027-06-15', clause: '4.3', otherDate: '2027-06-22', other: 'Annex B, B.2' } },
    { id: 'second_date', words: { date: '2027-06-22', clause: 'Annex B, B.2', otherDate: '2027-06-15', other: '4.3' } },
    { id: 'confirm_date', words: {} },
  ],
};
const rhythm: QuestionForWords = { by: 'rhythm', file: null, question: null, findings: [{ title: 'Two reporting rhythms', explanation: '' }], task: null, options: ['keep_both', 'two_weekly', 'monthly'].map((id) => ({ id, words: { twoWeekly: '6.2', monthly: 'Annex B, B.3' } })) };
const file: QuestionForWords = { by: 'file', file: 'Annex A', question: { text: 'Do you have Annex A?', why: '' }, findings: [], options: null, task: null };
const yes: QuestionForWords = { by: 'yes', file: null, question: { text: 'Has the Client already approved Bayan Hosting in writing?', why: 'The hosting company needs it first.' }, findings: [{ title: 'No date for approving the hosting company', explanation: '' }], options: null, task: null };

describe('an open question in short words', () => {
  it('is asked by what answers it, and else in the reading’s own words', () => {
    expect([date, rhythm, file, yes].map((q) => questionSaid('en', q).title)).toEqual(['Which of the two dates holds?', 'How often is a report owed?', 'Where is Annex A?', 'Has the Client already approved Bayan Hosting in writing?']);
    expect(questionSaid('ar', date)).toMatchObject({ title: 'أي الموعدين هو المعتمد؟', about: 'Release for user acceptance testing', record: false });
    expect(questionSaid('ar', yes).record).toBe(true);
  });

  it('is answered with a date and its clause', () => {
    const [first, second, ...more] = questionAnswers('en', TODAY, date);
    expect([first, second].map((a) => [plain(a!.words), a!.clause, a!.on])).toEqual([['15 June', 'Clause 4.3', '2027-06-15'], ['22 June', 'Annex B, B.2', '2027-06-22']]);
    expect(plain(second!.records)).toBe('22 June 2027 (Annex B, B.2)');
    expect(more).toEqual([]);
  });

  it('is answered with a rhythm, with yes or not yet, or only with a file', () => {
    expect(questionAnswers('ar', TODAY, rhythm).map((a) => a.words)).toEqual(['كل أسبوعين', 'شهريًا', 'كلاهما']);
    expect(questionAnswers('en', TODAY, yes).map((a) => [a.id, a.open ?? false])).toEqual([['yes', false], ['not_yet', true]]);
    expect(questionAnswers('en', TODAY, file)).toEqual([]);
  });

  it('is asked of the client in a letter, all of them numbered', () => {
    const { subject, body } = questionLetter('en', TODAY, 'Salma Rahman', [date, file, yes]);
    expect(subject).toBe('3 questions from the contract');
    expect(plain(body)).toContain('Hello Salma,');
    expect(plain(body)).toContain('1. Release for user acceptance testing: is it 15 June 2027 (Clause 4.3) or 22 June 2027 (Annex B, B.2)?');
    expect(body).toContain('3. Has the Client already approved Bayan Hosting in writing?');
    expect(questionLetter('ar', TODAY, null, [file]).body).toMatch(/^مرحبًا،\n\nبقيت في العقد مسألة واحدة مفتوحة/);
  });

  it('keeps who answered it and when, and which date gave way', () => {
    const layla = { by: 'Layla Haddad', on: '2027-03-10' };
    expect([answeredBy('en', TODAY, layla), answeredBy('ar', TODAY, layla)].map((x) => plain(x!))).toEqual(['Layla Haddad, 10 March', 'Layla Haddad، 10 مارس']);
    expect(plain(answeredBy('en', TODAY, { ...layla, by: null })!)).toBe('10 March');
    expect(answeredBy('en', TODAY, { by: null, on: null })).toBeNull();
    const held = { on: '2027-06-22', answeredOn: '2027-03-10' };
    expect([gaveWaySaid('en', TODAY, held), gaveWaySaid('ar', TODAY, held)].map(plain)).toEqual(['22 June holds, answered 10 March', 'الموعد المعتمد 22 يونيو، بحسب إجابة 10 مارس']);
  });
});
