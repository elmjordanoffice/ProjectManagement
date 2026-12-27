import { describe, expect, it } from 'vitest';
import { fitsLine, foundAbout, lacksLine, lessonsFrom, toCheckWords } from './knowledgePageWords';

/** Without the marks that set a name apart, as a reader sees it. */
const plainText = (s: string) => s.replace(/[\u2066-\u2069\u200e\u200f]/g, '').replaceAll('\u00a0', ' ');

const at = (locale: 'en' | 'ar') => ({ locale, today: '2027-03-10' });

describe('what Knowledge says', () => {
  it('names the records a lesson fits, the one that nobody owns last with its day', () => {
    const touches = [
      { kind: 'dependency', owner: null, dueOn: '2027-03-15' },
      { kind: 'risk', owner: 'Hana Aziz', dueOn: '2027-03-15' },
    ] as const;
    expect(plainText(fitsLine(at('en'), touches))).toBe('Fits a risk that Hana Aziz owns and a dependency with no owner, needed by 15 March');
    expect(plainText(fitsLine(at('ar'), touches))).toContain('Hana Aziz');
  });

  it('says one record once, however many are like it', () => {
    const open = { kind: 'risk', owner: null, dueOn: null } as const;
    expect(plainText(fitsLine(at('en'), [open, open]))).toBe('Fits a risk with no owner');
  });

  it('says where the lessons come from, and that it was the same client', () => {
    expect(plainText(lessonsFrom('en', ['Qamar lab results app'], true))).toBe('From Qamar lab results app, with the same client.');
    expect(plainText(lessonsFrom('en', ['Permits portal', 'Meter readings'], false))).toBe('From Permits portal and Meter readings.');
  });

  it('counts what was found, or says that nothing was', () => {
    expect(plainText(foundAbout('en', 'hosting', 3))).toBe('3 things about hosting');
    expect(plainText(foundAbout('en', 'parking', 0))).toBe('Nothing about parking');
  });

  it('tells the keeper what colleagues asked them to check, one by its name and more by their number', () => {
    const said = (locale: 'en' | 'ar', n: number) => Object.values(toCheckWords(locale, n, 'Getting hosting approval')).map(plainText);
    expect(said('en', 1)).toEqual(['thing to check in Knowledge: “Getting hosting approval”', 'Something to check in Knowledge: “Getting hosting approval”']);
    expect(said('en', 3)).toEqual(['things to check in Knowledge', '3 things to check in Knowledge']);
    expect(said('ar', 1)[1]).toBe('بانتظار مراجعتك في المعرفة: «Getting hosting approval»');
    expect(said('ar', 2)[1]).toBe('أمران بانتظار مراجعتك في المعرفة');
    expect(said('ar', 3)[1]).toBe('3 أمور بانتظار مراجعتك في المعرفة');
  });

  it('says what a new item still needs', () => {
    expect(plainText(lacksLine('en', ['english', 'arabic', 'meaning']))).toBe('Needs the word in English, the word in Arabic and what it means');
  });
});
