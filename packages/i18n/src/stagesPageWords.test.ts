import { describe, expect, it } from 'vitest';
import { asLine, markLine, readinessName, readinessReason, stageNote, stageSaid, stagesHeadline, stageStands, stagesPageWords, startWithOpen, type CheckSaid } from './stagesPageWords';

const LOCALES = ['en', 'ar'] as const;
/** As it is read, without the marks that keep a date or a name in one piece. */
const read = (words: string) => words.replace(/\u00a0/g, ' ').replace(/[\u2060\u2066-\u2069]/g, '');
const both = (say: (locale: (typeof LOCALES)[number]) => string | null) => LOCALES.map((locale) => read(say(locale) ?? ''));
const TODAY = '2027-03-10';
const item = (reason: string, more: Partial<CheckSaid> = {}): CheckSaid => ({ key: 'k', reason, count: null, plan: null, ...more });

describe('why a check stands where it does', () => {
  it('is a line under its name, so it has no full stop unless it holds two sentences', () => {
    expect(asLine('Stated in the approved charter.')).toBe('Stated in the approved charter');
    expect(asLine('3 risks confirmed. Every open one has an owner and a response.')).toBe('3 risks confirmed. Every open one has an owner and a response.');
  });

  it('names the plan, the count, the release or the party', () => {
    expect(both((l) => readinessReason(l, item('plan_not_approved', { plan: 'charter' }), true))).toEqual(['The charter isn’t approved yet', 'لم يصدر اعتماد ميثاق المشروع بعد']);
    expect(both((l) => readinessReason(l, item('issues_open', { count: 1, questions: 3 }), true))).toEqual(['1 issue and 3 questions are still open', 'ما زال مفتوحًا: مسألة واحدة و3 أسئلة']);
    expect(both((l) => readinessReason(l, item('release_unestimated', { count: 3, release: '1' }), true))).toEqual(['3 items in Release 1 have no estimate', 'بلا تقدير في «الإصدار 1»: 3 بنود']);
    expect(read(readinessReason('en', item('handover_met', { handover: { on: '2027-03-08', party: 'Qamar Health Cluster', via: 'app' } }), true))).toBe('Closure pack accepted on 8 March 2027 · Qamar Health Cluster');
  });

  it('counts two payments as two, and says the contract hasn’t been read whether or not it is there', () => {
    expect(both((l) => readinessReason(l, item('payments_claimed', { count: 2 }), true))).toEqual(['The 2 payments due have their payment requests sent', 'أُرسل طلبا الدفعتين المستحقتين']);
    expect(both((l) => readinessReason(l, item('reading_not_done'), true))).toEqual(['The contract hasn’t been read yet', 'لم يُقرأ العقد بعد']);
  });

  it('says whose word it waits for where only a person can tell', () => {
    expect(both((l) => readinessReason(l, item('needs_your_mark'), true))).toEqual(['Yours to confirm', 'التأكيد عليك']);
    expect(both((l) => readinessReason(l, item('needs_your_mark'), false))).toEqual(['The project manager confirms it', 'تؤكده إدارة المشروع']);
  });

  it('finds the names of work in sprints beside the others', () => {
    expect(readinessName('en', 'doneDefined')).toBe('How done is judged');
    expect(readinessName('en', 'topRisks')).toBe('The top risks, each with an owner');
  });
});

describe('a mark', () => {
  const mark = (on: string, by: string | null, status: 'ready' | 'not_applicable' = 'ready') => ({ status, on, by });

  it('is the reader’s own today, and somebody’s by name on any other day', () => {
    expect(both((locale) => markLine({ locale, today: TODAY }, mark(TODAY, 'Layla Haddad'), true))).toEqual(['Marked ready by you today', 'تأكدت جاهزيته اليوم']);
    expect(read(markLine({ locale: 'en', today: TODAY }, mark('2027-02-14', 'Hana Aziz'), false))).toBe('Marked ready by Hana Aziz on 14 February');
    expect(read(markLine({ locale: 'en', today: TODAY }, mark('2027-02-14', 'Layla Haddad', 'not_applicable'), true))).toBe('Marked by Layla Haddad on 14 February as not needed here');
    expect(read(markLine({ locale: 'en', today: TODAY }, mark('2026-12-14', null), false))).toBe('Marked ready on 14 December 2026');
  });
});

describe('the page’s large thing', () => {
  const say = (checks: Parameters<typeof stagesHeadline>[2], stage: Parameters<typeof stagesHeadline>[1] = 'initiating') => both((locale) => stagesHeadline({ locale, today: TODAY }, stage, checks).lines.join(' '));

  it('counts what is open, and says of a first stage that it has just begun', () => {
    expect(say({ open: 3, ready: 2 })).toEqual(['3 things still open in Starting up', 'بقيت 3 بنود في الانطلاق']);
    expect(say({ open: 5, ready: 0 })[0]).toBe('5 things to do in Starting up');
    expect(say({ open: 6, ready: 0 }, 'planning')[0]).toBe('6 things still open in Planning');
    expect(say({ open: 0, ready: 5 })[0]).toBe('Nothing is open in this stage');
  });

  it('leaves the stage out under its own name', () => {
    const under = (checks: { open: number; ready: number }) => both((locale) => stageStands({ locale, today: TODAY }, 'planning', checks));
    expect(under({ open: 2, ready: 1 })).toEqual(['2 things still open', 'بقي بندان']);
    expect(under({ open: 0, ready: 4 })).toEqual(['Nothing is open in this stage', 'لا شيء معلّق في هذه المرحلة']);
  });

  it('is the management stage alone for whoever is given nothing more, never a fact about the work', () => {
    expect(say(null, 'executing')).toEqual(['The management stage is Delivering', 'مرحلة الإدارة هي التسليم']);
  });
});

describe('the path and the way on', () => {
  it('says a stage with what is ready and whether the project is there', () => {
    const today = '2027-03-10';
    const checks = (ready: number, total: number) => ({ ready, total, open: total - ready });
    expect(both((locale) => stageSaid({ locale, today }, { name: locale === 'en' ? 'Starting up' : 'الانطلاق', is: 'now', checks: checks(2, 5), leftOn: null }))).toEqual(['Starting up, 2 of 5 ready, the management stage now', 'الانطلاق، 2 من 5 جاهزة، مرحلة الإدارة الآن']);
    const en = { locale: 'en', today } as const;
    expect(stageSaid(en, { name: 'Closing', is: 'ahead', checks: null, leftOn: null })).toBe('Closing');
    expect(stageSaid(en, { name: 'Starting up', is: 'passed', checks: null, leftOn: null })).toBe('Starting up, passed');
    expect([stageNote(en, { is: 'now', checks: checks(2, 5), leftOn: null }), stageNote(en, { is: 'ahead', checks: null, leftOn: null })]).toEqual(['2 of 5 ready', null]);
  });

  it('says of a stage behind the project the day it was passed and what it was left with, never how much was ready', () => {
    const today = '2027-03-10';
    const passed = (ready: number, leftOn: string | null) => both((locale) => stageNote({ locale, today }, { is: 'passed', checks: { ready, total: 6, open: 6 - ready }, leftOn })!.replaceAll('\u00a0', ' '));
    expect(passed(6, '2027-02-03')).toEqual(['Passed on 3 February', 'اجتازها المشروع في 3 فبراير']);
    expect(passed(1, '2026-03-15')).toEqual(['Passed on 15 March 2026, 5 still open', 'اجتازها المشروع في 15 مارس 2026، بقيت 5 بنود مفتوحة']);
    // No day is guessed where none is known.
    expect(passed(5, null)).toEqual(['Passed, 1 still open', 'مرحلة سابقة، بقي بند واحد مفتوحًا']);
    expect(stageSaid({ locale: 'en', today }, { name: 'Planning', is: 'passed', checks: { ready: 1, total: 6, open: 5 }, leftOn: '2027-02-03' }).replaceAll('\u00a0', ' ')).toBe('Planning, passed on 3 February, 5 still open');
  });

  it('says how much stays open when the project moves on', () => {
    expect(both((l) => startWithOpen(l, 'planning', 1))).toEqual(['Start Planning with this one open', 'بدء التخطيط مع بقاء بند مفتوح']);
    expect(both((l) => startWithOpen(l, 'planning', 3))).toEqual(['Start Planning with these open', 'بدء التخطيط مع بقائها مفتوحة']);
  });
});

describe('the words of a stage', () => {
  it('say what a stage is for, never that it is done', () => {
    for (const [key, text] of Object.entries(stagesPageWords('en').aims)) expect(text, key).toMatch(/^To /);
    expect(LOCALES.map((l) => stagesPageWords(l).aims.closing)).toEqual(['To have the work accepted, paid for and handed over, and its lessons written down', 'قبول العمل وتحصيل مستحقاته وتسليمه وتدوين دروسه']);
  });
});
