import { describe, expect, it } from 'vitest';
import { headlineExamples } from './test/headlineExamples';
import { headlines } from './headlines';
import { partyDayAr } from './messages/partyDayAr';
import { partyDayEn } from './messages/partyDayEn';
import { partyDayWords } from './partyDayWords';

const TODAY = '2027-03-10';
const en = partyDayWords('en', TODAY);
const ar = partyDayWords('ar', TODAY);
const plain = (text: string) => text.replaceAll('\u00a0', ' ').replace(/[\u200e\u2066-\u2069]/g, '');

const every = (of: unknown): string[] => (typeof of === 'string' ? [of] : Object.values(of as object).flatMap(every));

describe('what a guest may be told', () => {
  it('never says that our side is late, has a new date or expects one: only the end of their own review is said to have passed', () => {
    const theirs = (of: typeof partyDayEn) => every({ ...of, delivery: { ...of.delivery, over: '' } });
    const at = (locale: 'en' | 'ar') => Object.entries(headlineExamples.client).flatMap(([key, params]) => params.map((p) => (headlines.client as unknown as Record<string, (at: object, p: object) => { lines: string[] }>)[key]!({ locale, today: TODAY }, p).lines.join(' ')));
    for (const words of [...theirs(partyDayEn), ...at('en')]) expect(words).not.toMatch(/\blate\b|overdue|behind|delay|slip|forecast|at the pace|new date/i);
    for (const words of [...theirs(partyDayAr), ...at('ar')]) expect(words).not.toMatch(/متأخر|تأخ[رّ]|توقعات|بالوتيرة|موعد جديد/);
  });

  it('says the contract’s own day where that is a day off, and names the contract only to whoever can read it there', () => {
    const due = { on: '2027-05-13', off: { on: '2027-05-15', by: '2027-05-13', holiday: false } };
    expect([plain(en.mine(due, false)), plain(en.follows(due, true))]).toEqual(['Due 15 May (a Saturday, so by 13 May)', 'Due 15 May (a Saturday, so by 13 May) in the contract, after your part']);
    // To whoever can't read the clause it is the working day alone, and nothing says where it comes from.
    expect([plain(en.mine({ on: '2027-05-13' }, false)), plain(en.follows({ on: '2027-05-13' }, false))]).toEqual(['Due 13 May', '13 May, after your part']);
    expect(plain(ar.follows({ on: '2027-05-13' }, false))).not.toContain('العقد');
  });

  it('says a day that was only agreed at first, and never calls it due', () => {
    expect([plain(en.mine({ on: '2027-02-28' }, true)), plain(en.mine({ on: '2027-05-13' }, false))]).toEqual(['28 February, as first agreed', 'Due 13 May']);
    expect([plain(en.follows({ on: '2027-03-07' }, true)), plain(en.follows({ on: '2027-03-07' }, false))]).toEqual(['Due 7 March in the contract, after your part', '7 March, after your part']);
    expect(plain(ar.mine({ on: '2027-02-28' }, true))).toBe('28 فبراير، وفق الاتفاق الأول');
  });
});

describe('both sides in a line', () => {
  it('counts each side in words, and leaves out one that owes nothing', () => {
    expect([en.owes(2, 7, 'Sarab'), en.owes(1, 0, 'Sarab'), en.owes(0, 12, 'Sarab'), en.owes(0, 0, 'Sarab')]).toEqual(['Two from you, seven from Sarab', 'One from you', '12 from Sarab', 'All of it is done']);
    expect([ar.owes(2, 7, 'سراب'), ar.owes(1, 0, 'سراب'), ar.owes(0, 12, 'سراب')]).toEqual(['التزامان منك، وسبعة التزامات من سراب', 'التزام واحد منك', '12 التزامًا من سراب']);
  });

  it('counts what a piece waits for as a person would', () => {
    expect([en.waits(1), en.waits(2), en.waits(2, true), en.needs(1), en.needs(2), en.needs(12)]).toEqual(['Waits for one delivery', 'Waits for two deliveries', 'Waits for both', 'The delivery you need first', 'The two deliveries you need first', 'The 12 deliveries you need first']);
    expect([1, 2, 3, 11].map((n) => plain(ar.waits(n)))).toEqual(['بانتظار تسليم واحد', 'بانتظار تسليمين', 'بانتظار 3 تسليمات', 'بانتظار 11 تسليمًا']);
    expect([en.neededFor('Production environment ready'), plain(ar.neededFor('بيئة التشغيل جاهزة'))]).toEqual(['For Production environment ready', 'لإنجاز بيئة التشغيل جاهزة']);
  });
});

describe('a delivery that waits for the reader', () => {
  const design = { taskName: 'Solution design accepted', things: ['Solution design document'] };

  it('is called by the deliverable it hands over, and never by what its answer would make of it', () => {
    // The name alone is the name as it is written, with no mark of a sentence round it.
    expect([en.asked(design), ar.asked(design)]).toEqual(['Solution design document', 'Solution design document']);
    expect(plain(en.asked({ ...design, things: ['Solution design document', 'UX design'] }))).toBe('Solution design document and UX design');
    expect([plain(en.asked({ ...design, things: [] })), plain(ar.asked({ ...design, things: [] }))]).toEqual(['What the milestone “Solution design accepted” hands over', 'ما يسلّمه المَعلَم «Solution design accepted»']);
    expect([design, { ...design, things: [] }].map((d) => plain(en.thing(d)))).toEqual(['Solution design document', 'Solution design accepted']);
  });

  it('says by when, with the working days the contract gives for it where it counts them', () => {
    expect([en.answerBy('2027-03-24'), en.answerBy('2027-03-24', 10)].map(plain)).toEqual(['Answer by 24 March', 'Answer by 24 March, 10 working days from the delivery']);
    expect([ar.answerBy('2027-03-24'), ar.answerBy('2027-03-24', 10)].map(plain)).toEqual(['الرد بحلول 24 مارس', 'الرد بحلول 24 مارس، بعد 10 أيام عمل من التسليم']);
    expect(plain(ar.answerBy('2027-03-14', 2))).toBe('الرد بحلول 14 مارس، بعد يومَي عمل من التسليم');
  });
});

describe('asking whoever runs the project', () => {
  it('names them in English, and in Arabic only where their name is in Arabic', () => {
    expect([en.askWhen(2, 'Layla Haddad'), en.askWhen(1, null)]).toEqual(['Ask Layla when to expect them', 'Ask the project manager when to expect it']);
    expect(['Layla Haddad', 'ليلى حداد'].map((name) => plain(ar.askWhen(2, name)))).toEqual(['سؤال إدارة المشروع عن موعد وصولهما', 'سؤال ليلى عن موعد وصولهما']);
  });

  it('writes the letter: what is needed first, or a question about a delivery', () => {
    const when = en.write({ project: 'Qamar patient portal', name: 'Client review of the design', manager: 'Layla Haddad', from: 'Salma Rahman', needs: 2 });
    expect(when.subject).toBe('Qamar patient portal: Client review of the design');
    expect(when.body).toBe('Dear Layla,\n\n“Client review of the design” needs two of your deliveries first. When can we expect them?\n\nKind regards,\nSalma Rahman');
    expect(plain(en.write({ project: 'P', name: 'Solution design document', manager: null, from: 'Salma', deliveredOn: '2027-03-18' }).body)).toBe('Hello,\n\nI have a question about “Solution design document”, delivered on 18 March.\n\nKind regards,\nSalma');
  });
});

it('says how long is left of a review, on its last day and after it', () => {
  const said = (of: typeof en) => (days: number | null) => {
    const { figure, words } = of.forAnswer(days);
    return figure ? `${figure} ${words}` : words;
  };
  expect([11, 1, 0, -1, -3, null].map(said(en))).toEqual(['11 days left to answer', '1 day left to answer', 'Today is the last day to answer', '1 day since the review ended', '3 days since the review ended', 'A delivery waits for your answer']);
  expect([11, 2, 1, 0, -2, -3, null].map(said(ar))).toEqual(['11 يومًا متبقيًا للرد', 'يومان متبقيان للرد', 'يوم واحد متبقٍّ للرد', 'اليوم آخر يوم للرد', 'مضى يومان على انتهاء المراجعة', '3 أيام مضت على انتهاء المراجعة', 'تسليم بانتظار ردك']);
});
