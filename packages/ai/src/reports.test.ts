import { describe, expect, it } from 'vitest';
import { checkReportWords, draftReportWords, renderReportLines, type ReportWordsInput } from './reports';
import { FixtureProvider } from './fixture';

const INPUT: ReportWordsInput = {
  kindName: 'Client progress report',
  audience: 'client',
  period: '1 February to 11 March 2027',
  lines: [
    { ref: 'E1', text: 'Project kick-off: done on 17 January 2027.' },
    { ref: 'E2', text: 'Solution design accepted: due 7 March 2027 (Annex B, M2), planned 4 April 2027, not done or accepted, late.' },
    { ref: 'E3', text: 'Integration complete: due 30 April 2027 (Annex B, M3), planned 30 May 2027.' },
  ],
  slides: [],
};

const ARABIC: ReportWordsInput = {
  ...INPUT,
  kindName: 'تقرير التقدّم للعميل',
  period: '1 فبراير إلى 11 مارس 2027',
  lines: [
    { ref: 'E1', text: 'Project kick-off: أُنجز في 17 يناير 2027.' },
    { ref: 'E2', text: 'Solution design accepted: مستحق في 7 مارس 2027 (Annex B, M2)، ولم يُنجَز ولم يُقبَل بعد، متأخر.' },
  ],
};

describe('the checks on a report’s words (section 14)', () => {
  it('keeps words whose numbers and dates are in the lines they cite, and says how many were kept', () => {
    const out = checkReportWords(
      {
        summary: { text: 'Project kick-off was completed on 17 January 2027. Solution design accepted was due on 7 March 2027 and is not yet accepted.', refs: ['E1', 'E2'] },
        points: [{ text: 'Integration complete is due on 30 April 2027.', refs: ['e3'] }],
        slides: [],
      },
      INPUT,
    );
    expect(out.summary?.refs).toEqual(['E1', 'E2']);
    expect(out.points).toHaveLength(1);
    expect(out).toMatchObject({ kept: 2, dropped: 0 });
  });

  it('drops a point with a date its lines do not hold, an unknown line, no line, and words that are not Deputy’s to say', () => {
    const out = checkReportWords(
      {
        summary: { text: 'Solution design accepted was due on 7 March 2027.', refs: ['E2'] },
        points: [
          { text: 'Integration complete is due on 30 April 2027.', refs: ['E1'] },
          { text: 'Integration complete is due on 30 April 2027.', refs: ['E9'] },
          { text: 'Integration complete is due on 30 April 2027.', refs: [] },
          { text: 'We will finish integration by 30 April 2027.', refs: ['E3'] },
          { text: 'Unfortunately integration is planned for 30 May 2027.', refs: ['E3'] },
        ],
        slides: [],
      },
      INPUT,
    );
    // Four points are read; the fifth is over the limit and counted as dropped.
    expect(out.points).toEqual([]);
    expect(out).toMatchObject({ kept: 1, dropped: 5 });
  });

  it('drops a sentence with a web or e-mail address its lines do not hold, in either language', () => {
    const say = (text: string) => checkReportWords({ summary: { text, refs: ['E2'] }, points: [], slides: [] }, INPUT).summary;
    expect(say('Solution design accepted was due on 7 March 2027.')).not.toBeNull();
    for (const text of ['Solution design accepted was due on 7 March 2027; confirm at www.example.com.', 'قبول تصميم الحل كان مستحقًا في 7 مارس 2027، للتأكيد: pay@example.com.']) expect(say(text), text).toBeNull();
  });

  it('says late, accepted, on track, at risk or off track only when a cited line says so', () => {
    const say = (text: string, refs: string[]) => checkReportWords({ summary: { text, refs }, points: [], slides: [] }, INPUT).summary;
    expect(say('Integration complete is late.', ['E3'])).toBeNull();
    expect(say('Solution design accepted is late.', ['E2'])).not.toBeNull();
    expect(say('Project kick-off was accepted on 17 January 2027.', ['E1'])).toBeNull();
    expect(say('The project is on track.', ['E1'])).toBeNull();
    // The pages' Arabic for late is «فات موعده»: it holds a claim to the same proof, and proves one.
    const lines = [...INPUT.lines, { ref: 'E9', text: 'قبول تصميم الحل: الاستحقاق 7 مارس 2027. فات موعده.' }];
    const sayAr = (text: string, refs: string[]) => checkReportWords({ summary: { text, refs }, points: [], slides: [] }, { ...INPUT, lines }).summary;
    expect(sayAr('فات موعد اكتمال التكامل.', ['E3'])).toBeNull();
    expect(sayAr('قبول تصميم الحل متأخر.', ['E9'])).not.toBeNull();
  });

  it('reads Eastern Arabic digits and Arabic month names, and drops an Arabic point with a date not in its lines', () => {
    const out = checkReportWords(
      {
        summary: { text: 'أُنجز Project kick-off في ١٧ يناير ٢٠٢٧.', refs: ['E1'] },
        points: [
          { text: 'كان موعد Solution design accepted في 7 مارس 2027، ولم يُقبَل بعد.', refs: ['E2'] },
          { text: 'يُتوقَّع قبول التصميم في 21 مارس 2027.', refs: ['E2'] },
        ],
        slides: [],
      },
      ARABIC,
    );
    expect(out.summary).not.toBeNull();
    expect(out.points.map((p) => p.refs)).toEqual([['E2']]);
    expect(out).toMatchObject({ kept: 2, dropped: 1 });
  });

  it('holds a day and month without a year to the cited dates, and counts no number inside a cited date as a figure', () => {
    const forecast: ReportWordsInput = {
      kindName: 'Weekly status report',
      audience: 'sponsor',
      period: '4 to 10 March 2027',
      slides: [],
      lines: [
        { ref: 'E1', text: 'At risk since 8 March 2027.' },
        { ref: 'E2', text: 'Likely to finish on 8 December 2027; 26 September 2027 if the rest goes to plan. The contract date is 31 August 2027 (Clause 4.4).' },
      ],
    };
    const kept = (text: string) => checkReportWords({ summary: { text, refs: ['E2'] }, points: [], slides: [] }, forecast).summary !== null;
    // A day and month the cited lines do not date, in English and in Arabic, with either digits.
    expect(kept('The likely finish is 26 December, after the contract date of 31 August 2027.')).toBe(false);
    expect(kept('The finish moved to 8 September.')).toBe(false);
    expect(kept('The finish moved to September 8.')).toBe(false);
    expect(kept('يُتوقَّع الانتهاء في 26 ديسمبر.')).toBe(false);
    expect(kept('يُتوقَّع الانتهاء في ٢٦ ديسمبر.')).toBe(false);
    // A figure whose digits the lines hold only inside a date.
    expect(kept('Go-live is now 31 days past the contract date.')).toBe(false);
    expect(kept('بقي ٢٦ يومًا على موعد العقد.')).toBe(false);
    // A day and month the lines do date, and a figure they write outside their dates.
    expect(kept('The likely finish is 8 December, after the contract date of 31 August 2027 (Clause 4.4).')).toBe(true);
    expect(kept('If the rest goes to plan, it finishes on 26 September.')).toBe(true);
    expect(kept('يُتوقَّع الانتهاء في ٨ ديسمبر، بعد موعد العقد في 31 أغسطس 2027 (البند 4.4).')).toBe(true);
    expect(kept('أو في ٢٦ سبتمبر إذا سار الباقي وفق الخطة.')).toBe(true);
  });

  it('keeps one line per slide of a steering committee pack, for slides it was given', () => {
    const pack = { ...INPUT, slides: [{ key: 'milestones', heading: 'Milestones' }, { key: 'coming_up', heading: 'Coming up' }] };
    const out = checkReportWords(
      {
        summary: { text: 'Project kick-off was completed on 17 January 2027.', refs: ['E1'] },
        points: [],
        slides: [
          { slide: 'milestones', text: 'Solution design accepted was due on 7 March 2027.', refs: ['E2'] },
          { slide: 'milestones', text: 'Project kick-off was completed on 17 January 2027.', refs: ['E1'] },
          { slide: 'budget', text: 'Integration complete is due on 30 April 2027.', refs: ['E3'] },
        ],
      },
      pack,
    );
    expect(out.slides.map((s) => s.slide)).toEqual(['milestones']);
    expect(out).toMatchObject({ kept: 2, dropped: 2 });
  });

  it('hands Deputy the numbered lines, and the answer of a hand-written fixture goes through the same checks', async () => {
    expect(renderReportLines(INPUT)).toContain('E2: Solution design accepted: due 7 March 2027');
    const provider = new FixtureProvider({
      draft_report: () => ({ summary: { text: 'Project kick-off was completed on 17 January 2027.', refs: ['E1'] }, points: [{ text: 'Integration is due on 1 May 2027.', refs: ['E3'] }], slides: [] }),
    });
    const result = await draftReportWords(provider, INPUT, 'en', { effort: 'medium' });
    expect(result.words).toMatchObject({ kept: 1, dropped: 1 });
  });
});
