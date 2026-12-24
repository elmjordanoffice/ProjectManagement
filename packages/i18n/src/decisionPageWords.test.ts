import { describe, expect, it } from 'vitest';
import { decisionPageWords } from './decisionPageWords';

const TODAY = '2027-03-10';
const en = decisionPageWords('en', TODAY);
const ar = decisionPageWords('ar', TODAY);
const bare = (text: string) => text.replace(/[\u2066-\u2069]/g, '').replaceAll('\u00a0', ' ');

describe('the words of a decision', () => {
  it('say whose question it is, and since when', () => {
    expect(bare(en.sinceOf({ me: true, name: 'Layla Haddad' }, '2027-03-09'))).toBe('Your question, since 9 March');
    expect(bare(en.sinceOf({ me: false, name: 'Layla Haddad' }, '2027-03-09'))).toBe('Asked by Layla Haddad, since 9 March');
    expect(bare(en.sinceOf({ me: false, name: null }, '2027-03-09'))).toBe('Asked on 9 March');
    expect(bare(ar.sinceOf({ me: true, name: null }, '2027-03-09'))).toBe('السؤال منك، منذ 9 مارس');
  });

  it('call the one who is asked by their first name in English, and by what they are in Arabic, where a name can’t stand inside a sentence', () => {
    expect(bare(en.remindOf('Omar Saleh'))).toBe('Remind Omar');
    expect(bare(en.askOf('Omar Saleh'))).toBe('Ask Omar');
    expect(ar.remindOf('Omar Saleh')).not.toContain('Omar');
    expect(ar.askOf('Omar Saleh')).not.toContain('Omar');
  });

  it('say that they were reminded today, or on which day', () => {
    expect(bare(en.remindedOf('2027-03-10'))).toBe('Reminded today');
    expect(bare(en.remindedOf('2027-03-08'))).toBe('Reminded on 8 March');
  });

  it('say what stays as it is when nothing is changed', () => {
    expect(bare(en.staysAt('Integration complete', '2027-05-30', 30))).toBe('Integration complete stays at 30 May, 30 days past its date.');
    expect([1, 2, 30].map((late) => bare(ar.staysAt('Integration complete', '2027-05-30', late)).split('، ')[1])).toEqual(['بعد موعده بيوم واحد.', 'بعد موعده بيومين.', 'بعد موعده بـ30 يومًا.']);
  });

  it('name who decided, and who agreed', () => {
    expect(bare(en.decidedOf('Layla Haddad', []))).toBe('Decided by Layla Haddad');
    expect(bare(en.decidedOf('Layla Haddad', ['Yousef Karim', 'Hana Aziz']))).toBe('Decided by Layla Haddad, agreed with Yousef Karim and Hana Aziz');
  });

  it('give a date in another year its year, where it is written short', () => {
    expect(bare(en.shortDay('2027-04-15'))).toBe('15 Apr');
    expect(bare(en.shortDay('2028-04-15'))).toContain('2028');
  });

  it('count options and decisions in the numbers each language has', () => {
    expect([0, 1, 3].map((n) => bare(en.optionsOf(n)))).toEqual(['no option yet', 'one option', '3 options']);
    expect(new Set([0, 1, 2, 3, 11].map((n) => ar.optionsOf(n))).size).toBe(5);
    expect(ar.optionsOf(2)).not.toMatch(/\d/);
  });

  it('keep an option’s own words apart, without the stop they end with', () => {
    expect(bare(en.choseOf('One review workshop with the client.'))).toBe('Chosen: One review workshop with the client');
  });
});
