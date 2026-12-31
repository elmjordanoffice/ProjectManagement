/**
 * The visuals reports carry: the finish forecast's range against the contract date, budget against
 * work done with the forecast to completion, and the milestone track, on the demo's figures
 * (docs/reports-and-sponsor.md sections 6.4, 7.5 and 11.1).
 */
import { describe, expect, it } from 'vitest';
import { light } from '@almodeer/tokens';
import { layoutBudgetChart } from './budget';
import { layoutFinishForecast } from './forecast';
import { estimateTextWidth } from './geometry';
import { drawingFor, type Dir } from './sizes';
import { budgetForecastSvg, finishForecastSvg, milestoneTrackSvg, wrapWords } from './svgReport';

const month = (day: number) => new Date(day * 86_400_000).toISOString().slice(5, 7);

/** The words that a line drawn before them, a gridline, the budget's or a date's, still runs through with nothing of the card's colour between. */
function runThrough(svg: string): string[] {
  const num = (tag: string, key: string) => Number(new RegExp(` ${key}="([^"]+)"`).exec(tag)?.[1]);
  const lines: { x: number; y1: number; y2: number }[] = [];
  const out: string[] = [];
  for (const [tag, words] of [...svg.matchAll(/<(?:line|rect)[^>]*>|<text[^>]*>([^<]*)/g)].map((m) => [m[0], m[1]] as const)) {
    const x = num(tag, 'x');
    if (tag.startsWith('<line')) {
      if (num(tag, 'x1') === num(tag, 'x2')) lines.push({ x: num(tag, 'x1'), y1: num(tag, 'y1'), y2: num(tag, 'y2') });
    } else if (tag.startsWith('<rect') && x >= 0 && tag.includes(`fill="${light.card}"`)) {
      // What the line shows above and below a card's own rectangle is left out here: no words stand on its edge.
      for (let i = lines.length - 1; i >= 0; i--) {
        const l = lines[i]!;
        if (l.x < x || l.x > x + num(tag, 'width')) continue;
        const [top, bottom] = [num(tag, 'y'), num(tag, 'y') + num(tag, 'height')];
        lines.splice(i, 1, ...[{ ...l, y2: Math.min(l.y2, top) }, { ...l, y1: Math.max(l.y1, bottom) }].filter((part) => part.y2 > part.y1));
      }
    } else if (words) {
      const size = num(tag, 'font-size');
      const width = estimateTextWidth(words, size);
      const from = tag.includes('text-anchor="end"') ? x - width : tag.includes('text-anchor="middle"') ? x - width / 2 : x;
      const base = num(tag, 'y');
      if (lines.some((l) => l.x > from + 1 && l.x < from + width - 1 && l.y1 < base - 2 && l.y2 > base - size + 2)) out.push(words);
    }
  }
  return out;
}

describe('the finish forecast', () => {
  const demo = { today: '2027-03-10', earliest: '2027-09-26', likely: '2027-12-08', contract: '2027-08-31' };

  it('draws the band from 26 September to 8 December 2027, all past 31 August, red because the likely date is past it', () => {
    const l = layoutFinishForecast({ ...demo, width: 600 });
    expect(l.state).toBe('after');
    // 12 in from each end, so the likely date's dot is whole there.
    expect(l.today.x).toBe(12);
    expect(l.likely!.x).toBe(588);
    expect(l.band).toEqual({ x: 433.98, width: 154.02 });
    expect(l.earliest.x).toBe(433.98);
    expect(l.past).toEqual({ x: 433.98, width: 154.02, red: true });
    expect(l.contract!.x).toBeLessThan(l.earliest.x);
  });

  it('turns only the part past the contract date amber when the likely date is before it', () => {
    const l = layoutFinishForecast({ today: '2027-03-10', earliest: '2027-08-01', likely: '2027-08-31', latest: '2027-09-30', contract: '2027-09-15', width: 400 });
    expect(l.state).toBe('before');
    expect(l.past).toMatchObject({ x: l.contract!.x, red: false });
    expect(l.past!.x + l.past!.width).toBeCloseTo(l.band!.x + l.band!.width, 1);
  });

  it('runs right to left in Arabic', () => {
    const ltr = layoutFinishForecast({ ...demo, width: 600 });
    const rtl = layoutFinishForecast({ ...demo, width: 600, dir: 'rtl' });
    expect(rtl.today.x).toBe(600 - ltr.today.x);
    expect(rtl.likely!.x).toBe(600 - ltr.likely!.x);
    expect(rtl.band!.x).toBeCloseTo(600 - (ltr.band!.x + ltr.band!.width), 1);
  });

  it('draws no band and no likely dot with too little data, and no reference line with no contract date', () => {
    const l = layoutFinishForecast({ today: '2027-03-10', earliest: '2027-09-26', likely: null, contract: null, width: 400 });
    expect(l.band).toBeNull();
    expect(l.likely).toBeNull();
    expect(l.contract).toBeNull();
    expect(l.state).toBe('unknown');
  });

  it('places labels so none overlaps, today and the contract above, the likely and earliest dates below', () => {
    const l = layoutFinishForecast({ ...demo, width: 600, labelWidths: { today: 40, contract: 160, likely: 180, earliest: 260 } });
    expect(l.today.label).not.toBeNull();
    expect(l.contract!.label).not.toBeNull();
    const below = [l.likely!.label!, l.earliest.label!];
    if (below[0]!.row === below[1]!.row) {
      const [a, b] = below.sort((x, y) => x.x - y.x);
      expect(a!.x + a!.width).toBeLessThanOrEqual(b!.x);
    }
  });

  it('draws the same SVG for the same data, with its title, its words and red for a likely miss', () => {
    const draw = () =>
      finishForecastSvg({
        ...demo,
        width: 640,
        dir: 'ltr',
        month,
        title: 'Likely to finish on 8 December 2027 at the pace so far, after the contract date.',
        words: { today: 'Today', contract: '31 August 2027, Clause 4.4', likely: 'Likely 8 December 2027', earliest: '26 September 2027 if the rest goes to plan', miss: 'Likely to miss the contract date' },
      });
    const a = draw();
    expect(draw()).toEqual(a);
    expect(a.svg).toContain('<title>Likely to finish on 8 December 2027 at the pace so far, after the contract date.</title>');
    expect(a.svg).toContain('>Likely to miss the contract date<');
    expect(a.svg).toContain('>31 August 2027, Clause 4.4<');
    expect(a.height).toBeGreaterThanOrEqual(120);
  });

  it('lets no gridline run through the words under the axis', () => {
    const words = { today: 'اليوم', contract: '31 أغسطس 2027، البند 4.4', likely: 'المتوقَّع 8 ديسمبر 2027', earliest: '26 سبتمبر 2027 إذا سار باقي العمل وفق الخطة', miss: 'يُرجَّح أن يفوت موعد العقد' };
    for (const width of [470, 640, 1184]) for (const dir of ['ltr', 'rtl'] as const) expect(runThrough(finishForecastSvg({ ...demo, width, dir, month, title: 'The forecast', words }).svg)).toEqual([]);
  });
});

describe('budget against work done with the forecast to completion', () => {
  /** The bars as the app and the exports lay them out, in the drawing their width gives, with no words to place. */
  const bars = (o: { plannedMinor: bigint; spentMinor: bigint; earnedMinor: bigint; forecastMinor?: bigint; width: number; dir?: Dir }) =>
    layoutBudgetChart({ ...o, drawing: drawingFor(o.width), line: 16, widths: { spent: 0, earned: 0, budget: 0, forecast: null, over: null } }).bars;

  it('continues spending to the forecast, the demo SAR 3,908,653.85 against SAR 3,600,000.00, red past the budget', () => {
    const l = bars({ plannedMinor: 360_000_000n, spentMinor: 40_650_000n, earnedMinor: 37_440_000n, forecastMinor: 390_865_385n, width: 400 });
    // The scale reaches the forecast, so the budget falls short of the full width.
    expect(l.track.width).toBeCloseTo((400 * 360_000_000) / 390_865_385, 1);
    const spentEnd = l.bars[0]!.width;
    expect(l.forecast!.x).toBeCloseTo(spentEnd, 1);
    expect(l.forecast!.x + l.forecast!.width).toBeCloseTo(l.track.width, 1);
    expect(l.forecast!.overX).toBeCloseTo(l.track.width, 1);
    expect(l.forecast!.overX + l.forecast!.overWidth).toBeCloseTo(400, 1);
  });

  it('has no forecast part when none is given, so the step 3b bars are unchanged', () => {
    const l = bars({ plannedMinor: 360_000_000n, spentMinor: 40_650_000n, earnedMinor: 37_440_000n, width: 360 });
    expect(l.forecast).toBeNull();
    expect(l.track).toEqual({ x: 0, width: 360 });
  });

  it('mirrors the forecast right to left', () => {
    const ltr = bars({ plannedMinor: 100n, spentMinor: 20n, earnedMinor: 10n, forecastMinor: 150n, width: 300 });
    const rtl = bars({ plannedMinor: 100n, spentMinor: 20n, earnedMinor: 10n, forecastMinor: 150n, width: 300, dir: 'rtl' });
    expect(rtl.forecast!.x).toBe(300 - ltr.forecast!.x - ltr.forecast!.width);
    expect(rtl.forecast!.overX).toBe(0);
  });

  it('draws 12-thick bars with labels beneath on a phone width and 16-thick bars elsewhere', () => {
    const words = { spent: 'SAR 406,500.00 spent', earned: 'SAR 374,400.00 of work done', budget: 'Budget SAR 3,600,000.00', forecast: 'If costs carry on: SAR 3,908,653.85', over: 'Likely to go over by SAR 308,653.85 at the pace so far' };
    const input = { plannedMinor: '360000000', spentMinor: '40650000', earnedMinor: '37440000', forecastMinor: '390865385', words, title: 'Budget', dir: 'ltr' as const };
    const phone = budgetForecastSvg({ ...input, width: 470 });
    const tablet = budgetForecastSvg({ ...input, width: 640 });
    expect(phone.svg).toContain('height="12"');
    expect(tablet.svg).toContain('height="16"');
    expect(tablet.svg).toContain('stroke-dasharray="4 3"');
    expect(tablet.svg).toContain('>Likely to go over by SAR 308,653.85 at the pace so far<');
    expect(budgetForecastSvg({ ...input, width: 640 })).toEqual(tablet);
    // The budget's own line passes behind the words over the bars.
    const arabic = { spent: 'أُنفق 406,500.00 ريال', earned: 'عمل قيمته 374,400.00 ريال', budget: 'الميزانية 3,600,000.00 ريال', forecast: 'إذا استمرت التكاليف هكذا: 3,908,653.85 ريال', over: 'يُرجَّح تجاوز الميزانية بمبلغ 308,653.85 ريال بالوتيرة الحالية' };
    for (const width of [470, 640, 1184]) for (const [dir, said] of [['ltr', words], ['rtl', arabic]] as const) expect(runThrough(budgetForecastSvg({ ...input, width, dir, words: said }).svg)).toEqual([]);
  });
});

describe('the milestone track', () => {
  const milestones = [
    { id: 'kick', name: 'Project kick-off', date: '2027-01-17', done: true, dateText: '17 Jan 2027' },
    { id: 'design', name: 'Solution design accepted', date: '2027-03-07', done: false, late: true, dateText: '7 Mar 2027 · Late' },
    { id: 'go', name: 'Go-live', date: '2027-08-31', done: false, key: true, dateText: '31 Aug 2027' },
  ];
  const input = { milestones, today: '2027-03-10', contractDate: '2027-08-31', month, title: 'Solution design accepted is late.', words: { today: 'Today', contract: 'Contract date · 31 Aug 2027 · Clause 4.4' } };

  it('draws across from the tablet width, one diamond per milestone with none outlined, a red one for the late milestone, and every name', () => {
    const v = milestoneTrackSvg({ ...input, width: 640, dir: 'ltr' });
    for (const width of [640, 1184]) for (const dir of ['ltr', 'rtl'] as const) expect(runThrough(milestoneTrackSvg({ ...input, width, dir }).svg)).toEqual([]);
    // The link's outline marks a selected mark, and a file selects none, so the milestone now is a plain diamond.
    expect(v.svg.match(/<polygon /g)!.length).toBe(milestones.length);
    expect(v.svg).not.toContain('stroke-width="2"');
    expect(v.svg).toContain('fill="#DB1F45"');
    for (const m of milestones) expect(v.svg).toContain(`>${m.dateText}<`);
    expect(v.svg).toContain('>Go-live<');
  });

  it('fills the mark of what is done alone, across and down, also where a client is told that its day has passed', () => {
    // A client reads "Not done yet" of a milestone of ours whose day has passed, and no "late": its mark is open like those to come.
    const told = milestones.map((m) => (m.id === 'design' ? { ...m, late: false, dateText: '7 Mar 2027 · Not done yet' } : m));
    for (const width of [640, 400]) {
      const marks = [...milestoneTrackSvg({ ...input, milestones: told, width, dir: 'ltr' }).svg.matchAll(/<polygon points="[^"]*" fill="([^"]*)"( stroke="([^"]*)")?/g)].map(([, fill, , edge]) => [fill, edge]);
      expect(marks).toHaveLength(3);
      const [done, now, next] = marks as [string, string][];
      expect(done).toEqual([light.ink, undefined]);
      expect(now).toEqual([light.card, light.ink]);
      expect(next).toEqual([light.card, light.inkMuted]);
    }
  });

  it('draws down on a phone width, one row per milestone and a contract-date row', () => {
    const v = milestoneTrackSvg({ ...input, width: 400, dir: 'rtl' });
    expect(v.svg).toContain('>Contract date · 31 Aug 2027 · Clause 4.4<');
    expect(v.svg).toContain('text-anchor="end"');
    expect(v.height).toBeGreaterThan(4 * 44);
  });
});

describe('wrapping a name', () => {
  it('breaks at spaces into at most the lines allowed', () => {
    expect(wrapWords('Release for user acceptance testing', 120, 11, 2)).toHaveLength(2);
    expect(wrapWords('Go-live', 120, 11, 2)).toEqual(['Go-live']);
  });
});
