import { describe, expect, it } from 'vitest';
import { FSI, PDI } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { commentReaders, milestonesTitle, noteMeta, riskLines, sponsorFinishLine, sponsorStatusSentence, trendHeard, trendTitle } from './sponsorWords';
import { updatedLine, type ForecastForWords } from './reportingWords';

describe('the sponsor’s list of projects', () => {
  const contract = { date: '2027-08-31', source: 'Clause 4.4' };
  const open = { key: { name: 'Go-live' }, contract, finished: null, oneDate: false, noDate: null };

  it('says "likely" only of a date at the pace so far, and each date with what it rests on', () => {
    const range = { ...open, restToPlan: { on: '2027-09-26', days: 26 }, atPace: { on: '2027-12-08', days: 99 } };
    expect(sponsorFinishLine('en', range)).toBe('Likely 8 December 2027, at the pace so far · contract 31 August 2027');
    expect(sponsorFinishLine('ar', range)).toBe('المتوقَّع 8 ديسمبر 2027 بالوتيرة الحالية · العقد 31 أغسطس 2027');
    const earliest = { ...open, restToPlan: { on: '2027-09-26', days: 26 }, atPace: null, noDate: 'no_baseline' as const };
    expect(sponsorFinishLine('en', earliest)).toBe('If the rest goes to plan, 26 September 2027 · contract 31 August 2027');
    expect(sponsorFinishLine('ar', earliest)).toBe('إذا سار باقي العمل وفق الخطة: 26 سبتمبر 2027 · العقد 31 أغسطس 2027');
    expect(sponsorFinishLine('en', { ...earliest, contract: null })).toBe('If the rest goes to plan, 26 September 2027');
  });

  it('gives no date when none can be given, and a finished project’s day alone', () => {
    const none = { ...open, restToPlan: null, atPace: null, noDate: 'no_schedule' as const };
    expect(sponsorFinishLine('en', none)).toBe('Too early to say when it will finish · contract 31 August 2027');
    expect(sponsorFinishLine('ar', none)).toBe('من السابق لأوانه تحديد موعد الانتهاء · العقد 31 أغسطس 2027');
    expect(sponsorFinishLine('en', { ...none, contract: { date: '2026-09-30', source: null }, finished: { on: '2026-10-28', days: 28 }, noDate: null })).toBe('Finished on 28 October 2026, 28 days after its contract date, 30 September 2026');
  });
});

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

const DEMO_MILESTONES = [
  { name: 'Project kick-off', done: true, due: null, other: null, restToPlan: null, atPace: null, late: false, after: false },
  { name: 'Solution design accepted', done: false, due: '2027-03-07', other: null, restToPlan: '2027-04-04', atPace: null, late: true, after: false },
  { name: 'Integration complete', done: false, due: '2027-04-30', other: null, restToPlan: '2027-05-30', atPace: null, late: false, after: true },
];
const RELEASE = { name: 'Release for user acceptance testing', done: false, due: '2027-06-15', other: { date: '2027-06-22' }, restToPlan: '2027-07-11', atPace: null, late: false, after: true };
const GO_LIVE = { name: 'Go-live', done: false, due: '2027-08-31', other: null, restToPlan: '2027-09-26', atPace: '2027-12-08', late: false, after: true };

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

  it('block 2 is titled by the milestone that matters most, and says what the date it is expected on rests on', () => {
    expect(milestonesTitle('en', DEMO_MILESTONES)).toBe('Solution design accepted is late, now expected on 4 April 2027 if the rest goes to plan.');
    expect(plain(milestonesTitle('ar', DEMO_MILESTONES))).toBe('«Solution design accepted» فات موعده، ويُتوقَّع إنجازه في 4 أبريل 2027 إذا سار باقي العمل وفق الخطة.');
    expect(milestonesTitle('en', DEMO_MILESTONES.slice(2))).toBe('Integration complete is expected on 30 May 2027 if the rest goes to plan, after its due date, 30 April 2027.');
    expect(milestonesTitle('en', [{ ...DEMO_MILESTONES[2]!, after: false, restToPlan: '2027-04-20' }])).toBe(
      'Integration complete is next, expected on 20 April 2027 if the rest goes to plan, by its due date, 30 April 2027.',
    );
    // The key date gives both its dates, each with its basis.
    expect(milestonesTitle('en', [GO_LIVE])).toBe('Go-live is expected on 26 September 2027 if the rest goes to plan, or 8 December 2027 at the pace so far, after its due date, 31 August 2027.');
    // With no date to give, none is made up.
    expect(milestonesTitle('en', [{ ...DEMO_MILESTONES[1]!, restToPlan: null }])).toBe('Solution design accepted is late.');
    expect(milestonesTitle('en', [{ ...DEMO_MILESTONES[2]!, after: false, restToPlan: null }])).toBe('Integration complete is next, due 30 April 2027.');
    expect(milestonesTitle('en', DEMO_MILESTONES.slice(0, 1))).toBe('Every milestone is done.');
    expect(milestonesTitle('en', [])).toBe('The Schedule has no milestones yet. Milestones show here once the project manager adds them.');
  });

  it('says a milestone delivered and waiting for its party as that, never as late or likely to come (E168)', () => {
    const waits = { ...DEMO_MILESTONES[1]!, late: false, restToPlan: null, delivered: { on: '2027-03-05', daysAfter: 0, to: 'client' as const } };
    expect(milestonesTitle('en', [DEMO_MILESTONES[0]!, waits, DEMO_MILESTONES[2]!])).toBe('Integration complete is expected on 30 May 2027 if the rest goes to plan, after its due date, 30 April 2027.');
    expect(milestonesTitle('en', [DEMO_MILESTONES[0]!, waits])).toBe('Solution design accepted. Delivered on 5 March 2027, waiting for the client.');
    expect(plain(milestonesTitle('ar', [waits]))).toBe('«Solution design accepted»: سُلِّم في 5 مارس 2027، وهو بانتظار العميل.');
    // The key date's own milestone: the status and the sponsor's list both say it.
    const forecast = { ...DEMO_FORECAST, delivered: { on: '2027-09-05', daysAfter: 5, to: 'client' as const } };
    expect(sponsorStatusSentence('en', 'on_track', forecast)).toBe('On track. Delivered on 5 September 2027, 5 days after its date, waiting for the client.');
    const finish = { key: { name: 'Go-live' }, contract: { date: '2027-08-31', source: null }, finished: null, restToPlan: { on: '2027-09-26', days: 26 }, atPace: null, oneDate: false, noDate: null };
    expect(sponsorFinishLine('en', { ...finish, delivered: forecast.delivered })).toBe('Delivered on 5 September 2027, 5 days after its date, waiting for the client · contract 31 August 2027');
  });

  it('block 2 gives both dates of a milestone the contract gives two for, until they are settled', () => {
    expect(milestonesTitle('en', [RELEASE])).toBe('Release for user acceptance testing is expected on 11 July 2027 if the rest goes to plan. It is due 15 June or 22 June 2027; the contract gives two dates.');
    expect(plain(milestonesTitle('ar', [RELEASE]))).toBe('يُتوقَّع إنجاز «Release for user acceptance testing» في 11 يوليو 2027 إذا سار باقي العمل وفق الخطة. الاستحقاق 15 يونيو أو 22 يونيو 2027؛ وفي العقد موعدان.');
    expect(milestonesTitle('en', [{ ...RELEASE, late: true, after: false }])).toBe(
      'Release for user acceptance testing is late, now expected on 11 July 2027 if the rest goes to plan. It was due 15 June or 22 June 2027; the contract gives two dates.',
    );
    expect(milestonesTitle('en', [{ ...RELEASE, other: null }])).toBe('Release for user acceptance testing is expected on 11 July 2027 if the rest goes to plan, after its due date, 15 June 2027.');
  });

  it('a risk reads its rating, its owner and its review date, or says what it lacks', () => {
    expect(riskLines('en', { likelihood: 'Likely', impact: 'Major', owner: 'Yousef Karim', reviewOn: '2027-03-20', hasResponse: true })).toEqual({
      rating: 'Likelihood: Likely; impact: Major.',
      line: 'Yousef Karim owns it; review by 20 March 2027.',
    });
    expect(riskLines('en', { likelihood: null, impact: null, owner: null, reviewOn: null, hasResponse: false }).line).toBe('No owner yet; no review date yet. No response yet.');
  });

  it('the note says who wrote it, when, and under which status; a comment box says who can read it', () => {
    expect(noteMeta('en', { byName: 'Layla Haddad', on: '2027-03-10', under: 'at_risk' })).toBe('Layla Haddad, 10 March 2027, written when the status was At risk.');
    expect(plain(noteMeta('ar', { byName: 'ليلى حداد', on: '2027-03-10', under: 'at_risk' }))).toBe('ليلى حداد، 10 مارس 2027، كُتبت والحالة «معرّض للخطر».');
    expect(commentReaders('en', { kind: 'status' })).toBe('The project manager, the co-manager, the team and the sponsor can read this.');
    expect(commentReaders('ar', { kind: 'status' })).toBe('يقرأ هذا التعليق مدير المشروع والمدير المشارك والفريق والراعي.');
    expect(commentReaders('en', { kind: 'report', team: false, sponsor: false })).toBe('Only the project manager and the co-manager can read this.');
  });

  it('the trend’s title says which way the line moves, and that it counts what owners say', () => {
    // Late work whose owner says "at risk" is in this count and not in the page's own "at risk", so the title names whose word it is.
    expect(trendTitle('en', [{ count: 0 }, { count: 0 }, { count: 1 }, { count: 1 }])).toBe('Owners say 1 commitment is at risk or will miss, as many as last week.');
    expect(trendTitle('en', [{ count: 0 }, { count: 4 }])).toBe('Owners say 4 commitments are at risk or will miss, more than last week.');
    expect(trendTitle('ar', [{ count: 3 }, { count: 1 }])).toBe('التزام واحد يقول المسؤولون عنه إنه في خطر أو سيتأخر، أقل من الأسبوع الماضي.');
    expect(trendTitle('ar', [{ count: 1 }, { count: 4 }])).toBe('4 التزامات يقول المسؤولون عنها إنها في خطر أو ستتأخر، أكثر من الأسبوع الماضي.');
    expect(trendTitle('en', [{ count: 0 }, { count: 0 }])).toBe('No owner says that a commitment is at risk or will miss, this week or last week.');
    expect(trendTitle('en', [{ count: 2 }, { count: 0 }])).toBe('No owner says that a commitment is at risk or will miss. Last week 2 were.');
    expect(trendTitle('ar', [{ count: 2 }, { count: 0 }])).toBe('لا التزام يقول المسؤولون عنه إنه في خطر أو سيتأخر، وكان في الأسبوع الماضي التزامان.');
  });

  it('the trend is heard as each count and the week it begins in, once', () => {
    const points = [['2027-02-14', 0], ['2027-02-21', 0], ['2027-02-28', 1], ['2027-03-07', 3]].map(([weekOf, count]) => ({ weekOf: String(weekOf), count: Number(count) }));
    expect(trendHeard('en', points, [0, 2, 3])).toBe('By week: none from the week of 14 February 2027, 1 from the week of 28 February 2027 and 3 this week.');
    expect(trendHeard('ar', points, [0, 2, 3])).toBe('بالأسابيع: لا التزام من أسبوع 14 فبراير 2027، التزام واحد من أسبوع 28 فبراير 2027 و 3 التزامات هذا الأسبوع.');
  });
});
