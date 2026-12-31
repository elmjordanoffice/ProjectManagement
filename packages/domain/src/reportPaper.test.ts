import { describe, expect, it } from 'vitest';
import { onOnePage, openingOf, outsidePaper, ReportPaper, roundingApart, roundTo, samePage, type PaperDates, type PaperRow, type PaperRows } from './reportPaper';

const M = 100_000_000n; // A million, in halalas.
/** The two ends and the budget as they are read after rounding. */
const rounded = (low: bigint, high: bigint, budget: bigint, digits = 2) => {
  const r = roundingApart([low, high, budget], digits);
  return { millions: r.millions, step: r.step, low: roundTo(low, r), high: roundTo(high, r), budget: roundTo(budget, r) };
};

describe('a forecast rounded beside its budget', () => {
  const budget = (36n * M) / 10n;

  it('never hides that the budget is passed by a little', () => {
    // SAR 3,632,100: at one decimal it would read 3.6, the budget itself.
    expect(rounded(363_210_000n, 390_865_385n, budget)).toMatchObject({ millions: 2, low: 363_000_000n, high: 391_000_000n });
    expect(rounded(360_210_000n, 390_865_385n, budget)).toMatchObject({ millions: 3, low: 360_200_000n });
    // One riyal over is said to the riyal, one halala over to the halala.
    expect(rounded(budget + 100n, 390_865_385n, budget)).toMatchObject({ millions: null, low: budget + 100n, high: 390_865_400n });
    expect(rounded(budget + 1n, 390_865_385n, budget)).toMatchObject({ millions: null, low: budget + 1n, high: 390_865_385n });
  });

  it('never makes a cost just under the budget read as the budget', () => {
    expect(rounded(359_600_000n, 390_865_385n, budget)).toMatchObject({ millions: 3, low: 359_600_000n });
    expect(rounded(355_800_000n, 390_865_385n, budget)).toMatchObject({ millions: 2, low: 356_000_000n });
  });

  it('keeps a cost that is exactly the budget as the budget, and rounds no further than it must', () => {
    expect(rounded(budget, 390_865_385n, budget)).toMatchObject({ millions: 1, low: budget, high: 390_000_000n, budget });
    expect(rounded(budget, budget, budget)).toMatchObject({ millions: 1, low: budget, high: budget });
  });

  it('keeps the two ends apart as well', () => {
    expect(rounded(384_000_000n, 391_000_000n, budget)).toMatchObject({ millions: 1 });
    expect(rounded(388_000_000n, 391_000_000n, budget)).toMatchObject({ millions: 2, low: 388_000_000n, high: 391_000_000n });
  });

  it('says less than a million in full, to the thousand and nearer where it must', () => {
    expect(rounded(36_321_000n, 39_086_538n, 36_000_000n)).toMatchObject({ millions: null, low: 36_300_000n, high: 39_100_000n });
    expect(rounded(36_010_000n, 39_086_538n, 36_000_000n)).toMatchObject({ millions: null, low: 36_010_000n, high: 39_090_000n });
    // Under ten thousand a forecast is said to the unit.
    expect(rounded(512_340n, 618_770n, 500_000n)).toMatchObject({ low: 512_300n, high: 618_800n });
  });

  it('counts in the currency’s own minor digits, three of them or none', () => {
    expect(rounded(3_632_100_000n, 3_908_653_850n, 3_600_000_000n, 3)).toMatchObject({ millions: 2, low: 3_630_000_000n, high: 3_910_000_000n });
    expect(rounded(3_632_100n, 3_908_654n, 3_600_000n, 0)).toMatchObject({ millions: 2, low: 3_630_000n, high: 3_910_000n });
  });
});

describe('what a paper opens with', () => {
  it('is as many of its first sentences as read as a headline', () => {
    const text = 'The solution design was due on 7 March and is still being written. It hasn’t reached you for review yet. Integration, the next milestone, is due on 30 April.';
    expect(openingOf(text)).toEqual({ head: 'The solution design was due on 7 March and is still being written. It hasn’t reached you for review yet.', sub: 'Integration, the next milestone, is due on 30 April.' });
    expect(openingOf('كان موعد التصميم 7 مارس. ولم يُقبَل بعد.')).toEqual({ head: 'كان موعد التصميم 7 مارس. ولم يُقبَل بعد.', sub: null });
  });

  it('keeps a long first sentence whole, and never breaks an amount', () => {
    const long = `The work costs SAR 3.6 million ${'and more '.repeat(20)}now.`;
    expect(openingOf(`${long} It goes on.`)).toEqual({ head: long, sub: 'It goes on.' });
  });
});

const row = (name: string, rest: Partial<PaperRow> = {}): PaperRow => ({ day: { text: '7 March', marks: [{ id: `due.${name}`, start: 0, end: 7 }] }, dayIs: 'set', name, state: null, end: null, note: null, mark: null, from: 'milestones', id: name, ...rest });
const cols = { day: 'Contract', name: 'Work', end: 'Expected', quiet: false };
const paperOf = (dates: number, before: number, risks: number, language: 'en' | 'ar' = 'en'): ReportPaper => ({
  language,
  title: 'One page',
  period: 'As it stands on 10 March 2027',
  to: null,
  head: 'At risk since 8 March.',
  sub: null,
  points: [],
  parts: [
    { kind: 'dates', blocks: ['milestones'], heading: 'The dates', lead: null, cols, rows: Array.from({ length: dates }, (_, i) => row(`m${i}`, { mark: 'open' })), now: { before, day: '10 March', words: 'This page' }, fold: null, more: null },
    { kind: 'rows', blocks: ['risks'], heading: 'What could make it worse', lead: null, cols, rows: Array.from({ length: risks }, (_, i) => row(`r${i}`, { from: 'risks' })), more: null },
  ],
  quiet: [],
  notes: ['Edited by hand by Layla.'],
});
const lines = (p: ReportPaper) => p.parts.reduce((n, part) => n + ('rows' in part ? part.rows.length + (part.more ? 1 : 0) + (part.kind === 'dates' && part.fold ? 1 : 0) : 0), 0);
const fit = (paper: ReportPaper | ReportPaper[], room: number) =>
  onOnePage([paper].flat(), { fits: (all) => all.every((p) => lines(p) <= room), say: (language, left) => ({ risks: `${language} ${left.risks} risks`, dates: `${language} ${left.dates} dates` }) });
const datesOf = (p: ReportPaper) => p.parts[0] as PaperDates;
const risksOf = (p: ReportPaper) => p.parts[1] as PaperRows;

describe('a page that must be one', () => {
  it('stays whole where it fits', () => {
    const paper = paperOf(7, 2, 3);
    expect(fit(paper, 10)).toEqual([paper]);
  });

  it('lets the lowest risks go first, says how many, and keeps the highest', () => {
    const [p] = fit(paperOf(7, 2, 5), 11);
    expect(risksOf(p!).rows.map((r) => r.name)).toEqual(['r0', 'r1', 'r2']);
    expect(risksOf(p!).more).toBe('en 2 risks');
    expect(datesOf(p!).rows).toHaveLength(7);
    expect(datesOf(p!).fold).toBeNull();
  });

  it('then folds the dates in the middle into one line: what has passed, the next one and the last stay', () => {
    const [p] = fit(paperOf(7, 2, 3), 8);
    expect(risksOf(p!).rows).toHaveLength(1);
    // Seven dates, two passed: the next one is m2 and the last m6. Two of the three between them fold.
    expect(datesOf(p!).rows.map((r) => r.name)).toEqual(['m0', 'm1', 'm2', 'm3', 'm6']);
    expect(datesOf(p!).fold).toEqual({ before: 4, words: 'en 2 dates' });
  });

  it('gives way alike in each language, by the one that needs more room', () => {
    const [en, ar] = onOnePage([paperOf(7, 2, 3), paperOf(7, 2, 3, 'ar')], { fits: (all) => all.every((p) => lines(p) <= (p.language === 'ar' ? 9 : 10)), say: (language, left) => ({ risks: `${language} ${left.risks}`, dates: `${language} ${left.dates}` }) });
    expect(risksOf(en!).more).toBe('en 2');
    expect(risksOf(ar!).more).toBe('ar 2');
    expect(samePage(en!, ar!)).toBe(true);
  });

  it('keeps everything else and runs on where nothing more can give way', () => {
    const [p] = fit(paperOf(7, 2, 3), 3);
    expect(datesOf(p!).rows.map((r) => r.name)).toEqual(['m0', 'm1', 'm2', 'm6']);
    expect(datesOf(p!).fold).toEqual({ before: 3, words: 'en 3 dates' });
    expect(risksOf(p!).rows).toHaveLength(1);
  });

  it('never folds a single date, which would save nothing', () => {
    const [p] = fit(paperOf(5, 2, 1), 2);
    expect(datesOf(p!).rows).toHaveLength(5);
    expect(datesOf(p!).fold).toBeNull();
  });
});

describe('a paper that leaves our organisation', () => {
  it('says the same words in the same places, and holds no way to a record and no note of ours', () => {
    const ours = paperOf(3, 1, 2);
    const theirs = outsidePaper(ours);
    expect(JSON.stringify(theirs)).not.toMatch(/marks|"id"|"from"|Layla/);
    expect(datesOf(theirs).rows.map((r) => [r.day.text, r.name])).toEqual(datesOf(ours).rows.map((r) => [r.day.text, r.name]));
    expect(ReportPaper.parse(theirs)).toEqual(theirs);
  });

  it('is one page with its other language only while each row has its other half', () => {
    expect(samePage(paperOf(3, 1, 2), paperOf(3, 1, 2, 'ar'))).toBe(true);
    expect(samePage(paperOf(3, 1, 2), paperOf(3, 1, 1, 'ar'))).toBe(false);
  });
});
