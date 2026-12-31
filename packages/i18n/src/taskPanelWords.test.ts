import { describe, expect, it } from 'vitest';
import { taskPanelWords } from './index';
import { taskPanelAr } from './messages/taskPanelAr';
import { taskPanelEn } from './messages/taskPanelEn';

const en = taskPanelWords('en', '2027-03-10');
const ar = taskPanelWords('ar', '2027-03-10');
/** Without the marks that keep a name or a figure in its own direction. */
const bare = (text: string) => text.replace(/[\u2066-\u2069]/g, '').replaceAll('\u00A0', ' ');

type Leaf = [string, string];
const leaves = (of: object, at = ''): Leaf[] => Object.entries(of).flatMap(([k, v]) => (typeof v === 'string' ? [[`${at}.${k}`, v] as Leaf] : leaves(v as object, `${at}.${k}`)));
const holes = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!).sort();
/** Said to its owner of the one manager everybody knows, so Arabic says the role and guesses nobody's gender. */
const NAMELESS = new Set(['.lands.saidTo']);
const COUNTS = new Set(['zero', 'one', 'two', 'few', 'many', 'other']);

describe('the words of the task panel', () => {
  it('say the same in both languages, and leave nothing in English on an Arabic page', () => {
    const arabic = new Map(leaves(taskPanelAr));
    for (const [key, words] of leaves(taskPanelEn)) {
      const last = key.slice(key.lastIndexOf('.') + 1);
      const other = arabic.get(key);
      if (COUNTS.has(last)) continue;
      expect(other, key).toBeDefined();
      if (!NAMELESS.has(key)) expect(holes(other!), key).toEqual(holes(words));
      // A key is called what stands on it, as on every other page: «مفتاح Enter».
      if (other) expect(other.replaceAll('مفتاح Enter', ''), key).not.toMatch(/[A-Za-z]{3,}(?![^{]*\})/);
    }
  });

  it('count in all the shapes Arabic has', () => {
    const counted = leaves(taskPanelAr).filter(([key]) => key.endsWith('.other'));
    expect(counted.length).toBeGreaterThan(10);
    const keys = new Set(leaves(taskPanelAr).map(([key]) => key));
    for (const [key] of counted) for (const shape of COUNTS) expect(keys, `${key} ${shape}`).toContain(key.replace(/other$/, shape));
  });
});

describe('where a task belongs', () => {
  const of = (o: Partial<Parameters<typeof en.belongs>[0]>) => ({ milestone: false, phase: 'Design', party: null, holds: false, ...o });
  it('is its phase, and whether go-live rests on it', () => {
    expect(en.belongs(of({}))).toBe('In Design');
    expect(en.belongs(of({ holds: true }))).toBe('In Design, holds go-live');
    expect(en.belongs(of({ phase: null, holds: true }))).toBe('Holds go-live');
    expect(en.belongs(of({ phase: null }))).toBe('');
  });
  it('is who a milestone was promised to', () => {
    expect(en.belongs(of({ milestone: true, party: 'Qamar Health Cluster' }))).toBe('A milestone promised to Qamar Health Cluster');
    expect(bare(ar.belongs(of({ milestone: true, party: 'Qamar Health Cluster' })))).toBe('مَعلَم والتزام تجاه Qamar Health Cluster');
    expect(en.belongs(of({ milestone: true, holds: true }))).toBe('A milestone in Design');
  });
});

describe('how two pieces of work are tied', () => {
  it('is said only where the second doesn’t simply start once the first is done', () => {
    expect(en.tie('FS', 0, 'd')).toBe('');
    expect(en.tie('SS', 5, 'd')).toBe('Starts 5 working days after it starts');
    expect(en.tie('FS', -5, 'd')).toBe('Can start 5 working days before it ends');
    expect(bare(en.tie('SS', 50, '%'))).toBe('Starts 50% of its length after it starts');
  });
  it('joins its number in Arabic in every count', () => {
    expect(ar.tie('SS', 1, 'd')).toBe('البدء بعد بدئها بيوم عمل واحد');
    expect(ar.tie('SS', 2, 'd')).toBe('البدء بعد بدئها بيومي عمل');
    expect(bare(ar.tie('SS', 5, 'd'))).toBe('البدء بعد بدئها بـ5 أيام عمل');
    expect(bare(ar.tie('FS', -11, 'd'))).toBe('يمكن البدء قبل انتهائها بـ11 يوم عمل');
  });
});

describe('the folded rows', () => {
  it('say what stands on either side', () => {
    expect(en.between(1, 2)).toBe('One before it, two after');
    expect(en.between(0, 1)).toBe('One after it');
    expect(en.between(3, 0)).toBe('3 before it');
    expect(en.between(0, 0)).toBe('Stands alone');
    expect(ar.between(1, 2)).toBe('قبلها مهمة وبعدها مهمتان');
    expect(bare(ar.between(0, 3))).toBe('بعدها 3 مهام');
  });
  it('count a note and the files', () => {
    expect(en.notesLine(true, 2)).toBe('One note, 2 files');
    expect(en.notesLine(false, 0)).toBe('None');
    expect(ar.notesLine(true, 2)).toBe('ملاحظة واحدة، ملفان');
  });
  it('never say that nothing is there while the files load, or when they did not', () => {
    expect([en, ar].map((w) => w.notesLine(false, null))).toEqual(['', '']);
    expect(en.notesLine(true, null)).toBe('One note');
    expect([en, ar].map((w) => w.notesLine(false, 'failed'))).toEqual(['The files didn’t load', 'تعذّر تحميل الملفات']);
    expect(en.notesLine(true, 'failed')).toBe('One note. The files didn’t load');
  });
  it('say what waits, and on how many other late tasks', () => {
    expect(en.waitOn(19, 0)).toBe('19 commitments wait on it');
    expect(en.waitOn(19, 1)).toBe('19 commitments wait on it and on one other late task');
    expect(bare(ar.waitOn(19, 1))).toBe('19 التزامًا بانتظارها مع مهمة متأخرة أخرى');
  });
  it('have words for two where English has no plural of its own', () => {
    expect(en.count(en.path.once, 2)).toBe('Once the two tasks below are done');
    expect(en.count(en.path.once, 3)).toBe('Once the 3 tasks below are done');
  });

  it('gives a day off in the contract with the working day before it', () => {
    const off = { on: '2027-05-15', by: '2027-05-13', holiday: false };
    const says = (locale: 'en' | 'ar') => [{ on: off.by, off }, { on: off.by }, { on: '2027-06-15', or: '2027-06-22' }].map((due) => taskPanelWords(locale, '2027-03-10').due(due).replace(/[\u2066-\u2069]/g, '').replace(/\u00a0/g, ' '));
    expect(says('en')).toEqual(['15 May (a Saturday, so by 13 May)', '13 May', '15 or 22 Jun']);
    expect(says('ar')).toEqual(['15 مايو (يوم السبت، أي بحلول 13 مايو)', '13 مايو', '15 أو 22 يونيو']);
  });

  it('gives two days their month once where they share it, and one day alone', () => {
    const spans = (locale: 'en' | 'ar') => [['2027-01-18', '2027-01-31'], ['2027-01-24', '2027-02-04'], ['2027-03-10', '2027-03-10']].map(([from, to]) => taskPanelWords(locale, '2027-03-10').span(from!, to!).replace(/\u00a0/g, ' '));
    expect(spans('en')).toEqual(['18 to 31 January', '24 January to 4 February', '10 March']);
    expect(spans('ar')).toEqual(['من 18 إلى 31 يناير', 'من 24 يناير إلى 4 فبراير', '10 مارس']);
  });
});
