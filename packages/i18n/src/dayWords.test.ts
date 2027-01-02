import { describe, expect, it } from 'vitest';
import { clientLetter, dayWords } from './dayWords';

const TODAY = '2027-03-10';
const en = dayWords('en', TODAY);
const ar = dayWords('ar', TODAY);
const plain = (text: string) => text.replaceAll('\u00a0', ' ').replace(/[\u2066-\u2069]/g, '');

describe('Today’s words', () => {
  it('greets by the reader’s own clock and by name, in either language', () => {
    expect([4, 11, 12, 16, 17, 23, 3].map((hour) => en.greet(hour, 'Layla Haddad'))).toEqual(['Good morning, Layla', 'Good morning, Layla', 'Good afternoon, Layla', 'Good afternoon, Layla', 'Good evening, Layla', 'Good evening, Layla', 'Good evening, Layla']);
    expect(plain(ar.greet(9, 'Layla Haddad'))).toBe('صباح الخير، Layla');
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

describe('how late work is', () => {
  it('is said of the work, in the form that a task or a milestone of the contract takes in Arabic', () => {
    expect([1, 24].map((n) => en.late(n, false))).toEqual(['1 day late', '24 days late']);
    expect([1, 24].map((n) => en.late(n, true))).toEqual(['1 day late', '24 days late']);
    expect([2, 24].map((n) => plain(ar.late(n, false)))).toEqual(['متأخرة يومين', 'متأخرة 24 يومًا']);
    expect([2, 24].map((n) => plain(ar.late(n, true)))).toEqual(['متأخر يومين', 'متأخر 24 يومًا']);
  });
});

describe('a tile’s words', () => {
  it('name what waits in one sentence, or a line each where English names would tear an Arabic one apart', () => {
    expect(en.behind(2, ['Integration complete', 'Go-live'], 17)).toBe('Waiting on them: Integration complete, Go-live and 17 more.');
    expect(plain(ar.behind(2, ['اكتمال التكامل'], 17) as string)).toBe('بانتظارهما: اكتمال التكامل و17 التزامًا آخر.');
    expect(ar.behind(2, ['Integration complete', 'Go-live'], 17)).toEqual(['Integration complete', 'Go-live', 'و17 التزامًا آخر بانتظارهما']);
    expect(ar.behind(1, ['Integration complete'], 0)).toEqual(['Integration complete', 'بانتظارها']);
  });

  const said = ({ figure, words }: { figure?: string; words: string }) => plain(`${figure ?? ''} ${words}`.trim());

  it('make one sentence with the figure beside them, whose number they never repeat', () => {
    expect(said(en.waitsOn(19, 2))).toBe('19 commitments wait on two late tasks');
    expect(said(en.waitsOn(1, 1))).toBe('1 commitment waits on a late task');
    expect([1, 5].map((n) => said(en.lateTasks(n)))).toHaveLength(2);
    for (const n of [1, 2, 3, 11, 100]) for (const of of [en.waitsOn(n, 3), en.factsToCheck(n), en.lateTasks(n)]) expect(of.words).not.toContain(`${n}`);
  });

  it('count each kind of fact in the form its number takes, in both languages', () => {
    const of = (w: typeof en, kind: Parameters<typeof en.factsOf>[0]) => [0, 1, 2, 3, 10, 11, 100].map((n) => said(w.factsOf(kind, n)));
    expect(of(en, 'obligation')).toEqual(['0 promises', '1 promise', '2 promises', '3 promises', '10 promises', '11 promises', '100 promises']);
    expect(of(ar, 'obligation')).toEqual(['0 التزام', 'التزام واحد', 'التزامان', '3 التزامات', '10 التزامات', '11 التزامًا', '100 التزام']);
    expect(of(ar, 'milestone')).toEqual(['0 مَعلَم', 'مَعلَم واحد', 'مَعلَمان', '3 معالم', '10 معالم', '11 مَعلَمًا', '100 مَعلَم']);
    for (const kind of ['scope', 'deliverable', 'acceptance_criterion', 'milestone', 'payment_term', 'penalty', 'obligation', 'party', 'agreement'] as const) {
      expect(en.factsOf(kind, 1).words).not.toBe(en.factsOf(kind, 2).words);
      expect(new Set([1, 2, 3, 11].map((n) => ar.factsOf(kind, n).words)).size).toBe(4);
    }
    expect([en.factsOf('party', 2).heard, ar.factsOf('party', 2).heard, ar.factsOf('party', 3).heard]).toEqual(['2 parties, to check', 'طرفان، بانتظار المراجعة', '3 أطراف، بانتظار المراجعة']);
  });

  it('hold one and two in the noun itself in Arabic, with no figure beside it', () => {
    for (const of of [(n: number) => ar.waitsOn(n, 2), ar.lateTasks, ar.factsToCheck, ar.dateMet]) {
      expect([1, 2].map((n) => of(n).figure)).toEqual([undefined, undefined]);
      expect([3, 11].map((n) => of(n).figure)).toEqual(['3', '11']);
      expect(new Set([1, 2, 3, 11].map((n) => of(n).words)).size).toBeGreaterThanOrEqual(3);
    }
  });

  it('say a day as reached, never as nothing early or nothing left', () => {
    for (const w of [en, ar]) {
      expect(w.dateMet(0).figure).toBeUndefined();
      expect(w.daysLeft(0).words).not.toBe(w.daysLeft(3).words);
    }
    expect(plain(en.neededBy(5, '2027-03-15'))).toBe('Needed by 15 March, in 5 days');
    expect(plain(en.neededBy(-2, '2027-03-08'))).toContain('2 days ago');
  });

  it('lead with the commitments that are worst off, and name each kind that there is', () => {
    const mixed = en.commitmentsAre({ done: 4, late: 5, risk: 3, due: 16 });
    expect([mixed.value, mixed.words, mixed.tone, plain(mixed.note)]).toEqual(['5', 'late', 'late', 'of 28 commitments']);
    expect(en.commitmentsAre({ done: 4, late: 0, risk: 3, due: 1 })).toMatchObject({ value: '3', tone: 'risk' });
    expect(en.commitmentsAre({ done: 4, late: 0, risk: 0, due: 1 })).toMatchObject({ value: '4', tone: 'ink' });
    expect(plain(en.commitmentsAre({ done: 4, late: 0, risk: 0, due: 1 }).said)).not.toMatch(/late|risk/);
    // All of them done is said once, and needs no key.
    expect(en.commitmentsAre({ done: 4, late: 0, risk: 0, due: 0 })).toMatchObject({ value: '4', words: 'commitments, all done', note: '', parts: null });
    expect(plain(en.commitmentsAre({ done: 4, late: 0, risk: 0, due: 0 }).said)).toBe('4 commitments: 4 done.');
    expect(plain(mixed.said)).toMatch(/28.*4.*5.*3.*16/);
  });

  it('end a line under a name without a full stop', () => {
    expect(plain(en.lastHeard('2027-02-17'))).toBe('Nothing recorded since 17 February');
    for (const w of [en, ar]) for (const on of [null, TODAY, '2027-02-17']) expect(w.lastHeard(on)).not.toMatch(/\.$/);
  });
});

describe('the letter to the client', () => {
  const at = { project: 'Qamar patient portal', party: 'Qamar Health Cluster', to: 'Salma Rahman', from: 'Layla Haddad' };
  const questions = [
    { text: 'Is Bayan Hosting approved in writing?', clauses: ['Annex B, B.4'], neededBy: '2027-03-15' },
    { text: 'Where is Annex A?', clauses: [], neededBy: null },
  ];

  it('says beside whoever has late work what is known of it: the day they gave, or that they were asked before today', () => {
    const of = (expectedOn: string | null, askedOn: string | null) => [en.known({ expectedOn, askedOn }), ar.known({ expectedOn, askedOn })];
    expect(of('2027-03-24', '2027-03-08')).toEqual(['Expected 24\u00a0March', 'المتوقع 24\u00a0مارس']);
    expect(of(null, '2027-03-08')).toEqual(['Asked on 8\u00a0March', 'وُجّه السؤال في 8\u00a0مارس']);
    expect(of(null, '2027-03-10')).toEqual([undefined, undefined]);
    expect(of(null, null)).toEqual([undefined, undefined]);
    expect([en.askedToday(false), en.askedToday(true), ar.askedToday(true)]).toEqual(['Asked today', 'Written to today', 'وُجّهت الرسالة اليوم']);
  });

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
