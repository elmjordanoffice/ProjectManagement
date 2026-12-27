import { describe, expect, it } from 'vitest';
import { FSI, PDI } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { commentReaders, noteMeta, sponsorStatusSentence, trendHeard, trendTitle } from './sponsorWords';
import { updatedLine, type ForecastForWords } from './reportingWords';

describe('the sponsor’s pages’ titles', () => {
  it('claim no number of risks and no exactness', () => {
    expect(en.sponsor.report.pageLines.sponsorView).toBe('The sponsor’s home as they see it, with a place for your note beside the status.');
    expect(ar.sponsor.report.pageLines.sponsorView).toBe('الصفحة الرئيسية للراعي كما يراها، مع مكان لملاحظتك بجانب الحالة.');
  });
});

/** The text as read, without the marks that keep a name's own direction in Arabic. */
const plain = (s: string) => s.replaceAll(FSI, '').replaceAll(PDI, '');

/** The demo's forecast on 10 March 2027 (docs/reports-and-sponsor.md section 6.4). */
const DEMO_FORECAST: ForecastForWords = {
  case: 'range',
  key: { name: 'Go-live' },
  contract: { date: '2027-08-31', source: 'Clause 4.4' },
  earliest: '2027-09-26',
  likely: '2027-12-08',
  pace: { doneDays: 36.5, plannedDays: 50, value: 0.73 },
  remaining: 142,
  needed: 195,
  baselineSavedOn: '2026-12-01',
  against: { side: 'after', days: 99, workingDays: 71 },
  oneDate: false,
};

describe('the sponsor’s home', () => {
  it('block 1 reads the status and the forecast as the sponsor reads them', () => {
    expect(sponsorStatusSentence('en', 'at_risk', DEMO_FORECAST)).toBe(
      'At risk. Likely to finish on 8 December 2027 at the pace so far; 26 September 2027 if the rest goes to plan. The contract date is 31 August 2027 (Clause 4.4).',
    );
    expect(updatedLine('en', '2026-12-11T06:00:00.000Z', 'Asia/Riyadh', '2027-03-10')).toBe('Last changed 10 March 2027, 09:00');
    // A finished project's sentence is its finish alone, never "On track" with a planned date.
    const finished = { ...DEMO_FORECAST, case: 'finished' as const, key: { name: 'Go-live' }, contract: { date: '2026-09-30', source: 'Clause 4.3' }, done: { on: '2026-10-28', days: 28 } };
    expect(sponsorStatusSentence('en', 'finished', finished)).toBe('Finished on 28 October 2026, 28 days after its contract date, 30 September 2026.');
    expect(sponsorStatusSentence('en', 'at_risk', finished)).toBe('At risk. Finished on 28 October 2026, 28 days after its contract date, 30 September 2026.');
  });

  it('says a milestone delivered and waiting for its party as that, never as late or likely to come (E168)', () => {
    // The key date's own milestone: the status says it.
    const forecast = { ...DEMO_FORECAST, delivered: { on: '2027-09-05', daysAfter: 5, to: 'client' as const } };
    expect(sponsorStatusSentence('en', 'on_track', forecast)).toBe('On track. Delivered on 5 September 2027, 5 days after its date, waiting for the client.');
  });

  it('the note says who wrote it, when, and under which status; a comment box says who can read it', () => {
    expect(noteMeta('en', { byName: 'Layla Haddad', on: '2027-03-10', under: 'at_risk' })).toBe('Layla Haddad, 10 March 2027, written when the status was At risk.');
    expect(plain(noteMeta('ar', { byName: 'ليلى حداد', on: '2027-03-10', under: 'at_risk' }))).toBe('ليلى حداد، 10 مارس 2027، كُتبت والحالة «معرّض للخطر».');
    expect(commentReaders('en', { kind: 'status' })).toBe('The project manager, the co-manager, the team and the sponsor can read this.');
    expect(commentReaders('ar', { kind: 'status' })).toBe('تقرأ هذا التعليق إدارة المشروع والفريق والراعي.');
    expect(commentReaders('en', { kind: 'report', team: false, sponsor: false })).toBe('Only the project manager and the co-manager can read this.');
  });

  it('the trend’s title says which way the line moves, and that it counts what owners say', () => {
    // Late work whose owner says "at risk" is in this count and not in the page's own "at risk", so the title names whose word it is.
    expect(trendTitle('en', [{ count: 0 }, { count: 0 }, { count: 1 }, { count: 1 }])).toBe('Owners say 1 commitment is at risk or will miss, as many as last week.');
    expect(trendTitle('en', [{ count: 0 }, { count: 4 }])).toBe('Owners say 4 commitments are at risk or will miss, more than last week.');
    expect(trendTitle('ar', [{ count: 3 }, { count: 1 }])).toBe('التزام واحد يقول المسؤولون عنه إنه معرّض للخطر أو سيتأخر، أقل من الأسبوع الماضي.');
    expect(trendTitle('ar', [{ count: 1 }, { count: 4 }])).toBe('4 التزامات يقول المسؤولون عنها إنها معرّضة للخطر أو ستتأخر، أكثر من الأسبوع الماضي.');
    expect(trendTitle('en', [{ count: 0 }, { count: 0 }])).toBe('No owner says that a commitment is at risk or will miss, this week or last week.');
    expect(trendTitle('en', [{ count: 2 }, { count: 0 }])).toBe('No owner says that a commitment is at risk or will miss. Last week 2 were.');
    expect(trendTitle('ar', [{ count: 2 }, { count: 0 }])).toBe('لا التزام يقول المسؤولون عنه إنه معرّض للخطر أو سيتأخر، وكان في الأسبوع الماضي التزامان.');
  });

  it('the trend is heard as each count and the week it begins in, once', () => {
    const points = [['2027-02-14', 0], ['2027-02-21', 0], ['2027-02-28', 1], ['2027-03-07', 3]].map(([weekOf, count]) => ({ weekOf: String(weekOf), count: Number(count) }));
    expect(trendHeard('en', points, [0, 2, 3])).toBe('By week: none from the week of 14 February 2027, 1 from the week of 28 February 2027 and 3 this week.');
    expect(trendHeard('ar', points, [0, 2, 3])).toBe('بالأسابيع: لا التزام من أسبوع 14 فبراير 2027، التزام واحد من أسبوع 28 فبراير 2027 و3 التزامات هذا الأسبوع.');
  });
});
