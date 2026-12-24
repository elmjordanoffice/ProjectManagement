import { describe, expect, it } from 'vitest';
import { talkWords } from './index';
import { talkAr } from './messages/talkAr';
import { talkEn } from './messages/talkEn';

const en = talkWords('en', '2027-03-10', 'Asia/Riyadh');
const ar = talkWords('ar', '2027-03-10', 'Asia/Riyadh');
/** Without the marks that keep a name or a figure in its own direction. */
const bare = (text: string) => text.replace(/[\u2066-\u2069]/g, '').replaceAll('\u00A0', ' ');

const leaves = (of: object, at = ''): [string, string][] => Object.entries(of).flatMap(([k, v]) => (typeof v === 'string' ? [[`${at}.${k}`, v] as [string, string]] : leaves(v as object, `${at}.${k}`)));
const holes = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!).sort();
const SHAPES = ['zero', 'one', 'two', 'few', 'many', 'other'];

describe('the words of the Conversation page', () => {
  it('say the same in both languages, and leave nothing in English on an Arabic page', () => {
    const arabic = new Map(leaves(talkAr));
    for (const [key, words] of leaves(talkEn)) {
      if (SHAPES.includes(key.slice(key.lastIndexOf('.') + 1)) && /^\.(waits|waitsShort|yours)\./.test(key)) continue;
      const other = arabic.get(key);
      expect(other, key).toBeDefined();
      expect(holes(other!), key).toEqual(holes(words));
      expect(other!.replace(/Teams|WhatsApp/g, ''), key).not.toMatch(/[A-Za-z]{3,}(?![^{]*\})/);
    }
    for (const kept of ['waits', 'waitsShort', 'yours'] as const) expect(Object.keys(talkAr[kept]).sort()).toEqual([...SHAPES].sort());
  });

  it('name a day by itself, and a time by the project’s clock', () => {
    expect([en.dayLine('2027-03-10'), en.dayLine('2027-03-09'), bare(en.dayLine('2027-03-08'))]).toEqual(['Today', 'Yesterday', 'Monday 8 March']);
    expect([ar.dayLine('2027-03-10'), ar.dayLine('2027-03-09'), bare(ar.dayLine('2027-03-08'))]).toEqual(['اليوم', 'أمس', 'الاثنين 8 مارس']);
    expect(en.time('2027-03-08T07:12:00Z')).toBe('10:12');
    expect(en.when('2027-03-08T07:12:00Z', '2027-03-08', '2027-03-08')).toBe('10:12');
    expect(en.when('2027-03-10T05:55:00Z', '2027-03-10', '2027-03-08')).toBe('Today, 08:55');
    expect(bare(en.when('2027-03-04T05:55:00Z', '2027-03-04', '2027-03-01'))).toBe('4 March, 08:55');
  });

  it('say what waits: everything to a manager, their own words to the team', () => {
    expect([0, 1, 2].map((n) => en.waitLine(n, 'record', false))).toEqual(['Nothing here waits to be recorded', '1 thing said here is not recorded yet', '2 things said here are not recorded yet']);
    expect(en.waitLine(2, 'record', true)).toBe('2 not recorded yet');
    expect([false, true].map((short) => en.waitLine(1, 'propose', short))).toEqual(['1 thing you said may be a commitment', '1 to confirm']);
    expect([1, 2, 3].map((n) => ar.waitLine(n, 'record', false))).toEqual(['أمر واحد قيل هنا ولم يُسجَّل بعد', 'أمران قيلا هنا ولم يُسجَّلا بعد', '3 أمور قيلت هنا ولم تُسجَّل بعد']);
  });

  it('never give words added by hand as the person’s own post', () => {
    expect(bare(en.elsewhere('teams', '2027-03-08', 'Hana Aziz'))).toBe('in Teams on 8 March · added by Hana Aziz');
    expect(bare(ar.elsewhere('teams', '2027-03-08', 'Hana Aziz'))).toBe('عبر Teams في 8 مارس · الإضافة: Hana Aziz');
    expect(en.elsewhere('phone', '2027-03-08', null)).toContain('added by Someone who has left');
  });

  it('say what a message became, with its day', () => {
    const as = { due: null, open: false };
    expect(bare(en.becameWords('commitment', { ...as, due: '2027-03-11' }))).toBe('A commitment, due 11 March');
    expect(bare(ar.becameWords('commitment', { ...as, due: '2027-03-11' }))).toBe('التزام، موعده 11 مارس');
    expect(en.becameWords('commitment', as)).toBe('A commitment');
    expect([en.becameWords('decision', as), en.becameWords('decision', { ...as, open: true })]).toEqual(['A decision', 'A decision, still open']);
    expect(en.becameWords('risk', { ...as, due: '2027-03-11' })).toBe('A risk');
  });

  it('say who reads it, and that Deputy does', () => {
    expect(en.readers(['Layla Haddad', 'Hana Aziz', 'Yousef Karim'], true)).toBe('Layla, Hana and Yousef read this. Deputy reads it too, and suggests what to record.');
    expect(en.readers(['Layla Haddad'], false)).toBe('Layla reads this.');
    expect(bare(ar.readers(['Layla Haddad', 'Hana Aziz'], false))).toBe('القراءة متاحة لـ Layla و Hana.');
  });

  it('say a refusal of the channel or of a record by its name, and leave any other to the app', () => {
    expect(en.refused('tooManyPins')).toBe('10 messages are pinned. Unpin one first.');
    expect(en.refused('dueNeeded')).toBe('A commitment in the plan needs the day it is due.');
    expect(en.refused('FORBIDDEN')).toBeNull();
    expect(en.lettersLeft(-3)).toBe('3 characters too many');
  });
});
