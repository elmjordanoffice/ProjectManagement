import { describe, expect, it } from 'vitest';
import { FSI, PDI } from './format';
import {
  askCaption,
  commentReaders,
  milestonesTitle,
  needsHeading,
  needsLine,
  noteMeta,
  partyReportsSentence,
  reportEyebrow,
  reportStatusSentence,
  reportsLine,
  riskLines,
  sponsorStatusSentence,
  trendTitle,
} from './sponsorWords';
import { updatedLine, type ForecastForWords } from './reportingWords';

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
  against: { side: 'after', workingDays: 71 },
  oneDate: false,
};

const DEMO_MILESTONES = [
  { name: 'Project kick-off', done: true, due: null, expected: null, late: false, expectedAfter: false },
  { name: 'Solution design accepted', done: false, due: '2027-03-07', expected: '2027-04-04', late: true, expectedAfter: false },
  { name: 'Integration complete', done: false, due: '2027-04-30', expected: '2027-05-30', late: false, expectedAfter: true },
];

describe('the sponsor’s home and Report’s words', () => {
  it('Report’s sentence names what the sponsor sees, or the project’s status, with the observer’s forecast', () => {
    expect(reportStatusSentence('en', { status: 'at_risk', since: '2027-03-08', sponsor: 'Omar Saleh' })).toBe('Omar Saleh sees At risk, since 8 March 2027.');
    expect(plain(reportStatusSentence('ar', { status: 'at_risk', since: '2027-03-08', sponsor: 'عمر صالح' }))).toBe('حالة المشروع كما تظهر لـعمر صالح: «معرّض للخطر»، منذ 8 مارس 2027.');
    expect(reportStatusSentence('en', { status: 'at_risk', since: '2027-03-08', sponsor: null, forecast: DEMO_FORECAST })).toBe(
      'The project is At risk, since 8 March 2027. Likely to finish on 8 December 2027, after the contract date.',
    );
    expect(plain(reportStatusSentence('ar', { status: 'at_risk', since: '2027-03-08', sponsor: null, forecast: DEMO_FORECAST }))).toBe(
      'حالة المشروع «معرّض للخطر» منذ 8 مارس 2027. يُتوقَّع الانتهاء في 8 ديسمبر 2027، بعد موعد العقد.',
    );
    expect(reportsLine('en', { waiting: 0, nextDue: null })).toBe('No report is scheduled yet.');
    expect(reportsLine('en', { waiting: 2, nextDue: '2027-03-11' })).toBe('2 reports wait for your approval.');
    expect(reportsLine('ar', { waiting: 12, nextDue: null })).toBe('بانتظار اعتمادك: 12 تقريرًا.');
    expect(reportsLine('ar', { waiting: 0, nextDue: '2027-03-11' })).toBe('موعد استحقاق التقرير التالي 11 مارس 2027.');
    // The party's name is one unit, never broken across lines.
    expect(plain(partyReportsSentence('ar', { party: 'Qamar Health Cluster', sent: 0 }))).toBe('لم يُرسَل أي تقرير إلى Qamar\u00a0Health\u00a0Cluster بعد.');
    expect(partyReportsSentence('en', { party: 'Qamar Health Cluster', sent: 1 })).toBe('1 report has been sent to Qamar\u00a0Health\u00a0Cluster.');
    expect(reportEyebrow('en', 1, 'Starting up')).toBe('Report · Stage 1 of 4 · Starting up');
    expect(reportEyebrow('ar', 1, 'الانطلاق')).toBe('التقارير · المرحلة 1 من 4 · الانطلاق');
  });

  it('block 1 reads the status and the forecast as the sponsor reads them', () => {
    expect(sponsorStatusSentence('en', 'at_risk', DEMO_FORECAST)).toBe(
      'At risk. Likely to finish on 8 December 2027; 26 September 2027 if the rest goes to plan. The contract date is 31 August 2027 (Clause 4.4).',
    );
    expect(updatedLine('en', '2026-12-11T06:00:00.000Z', 'Asia/Riyadh', '2027-03-10')).toBe('Updated 10 March 2027, 09:00');
    // A finished project's sentence is its finish alone, never "On track" with a planned date.
    const finished = { ...DEMO_FORECAST, case: 'finished' as const, key: { name: 'Go-live' }, contract: { date: '2026-09-30', source: 'Clause 4.3' }, done: { on: '2026-11-03', days: 34 } };
    expect(sponsorStatusSentence('en', 'finished', finished)).toBe('Finished on 3 November 2026, 34 days after its contract date, 30 September 2026.');
    expect(sponsorStatusSentence('en', 'at_risk', finished)).toBe('At risk. Finished on 3 November 2026, 34 days after its contract date, 30 September 2026.');
    expect(reportStatusSentence('en', { status: 'finished', since: '2026-11-10', sponsor: 'Omar Saleh', forecast: finished })).toBe('Finished on 3 November 2026, 34 days after its contract date, 30 September 2026.');
  });

  it('block 2 is titled by the milestone that matters most', () => {
    expect(milestonesTitle('en', DEMO_MILESTONES)).toBe('Solution design accepted is late, now expected on 4 April 2027.');
    expect(plain(milestonesTitle('ar', DEMO_MILESTONES))).toBe('«Solution design accepted» متأخر، ويُتوقَّع إنجازه في 4 أبريل 2027.');
    expect(milestonesTitle('en', DEMO_MILESTONES.slice(2))).toBe('Integration complete is expected on 30 May 2027, after its due date, 30 April 2027.');
    expect(milestonesTitle('en', [{ ...DEMO_MILESTONES[2]!, expectedAfter: false, expected: '2027-04-20' }])).toBe(
      'Integration complete is next, expected on 20 April 2027, by its due date, 30 April 2027.',
    );
    expect(milestonesTitle('en', DEMO_MILESTONES.slice(0, 1))).toBe('Every milestone is done.');
    expect(milestonesTitle('en', [])).toBe('The Schedule has no milestones yet. Milestones show here once the project manager adds them.');
  });

  it('block 5 names the project manager after the role in Arabic, and dates each question', () => {
    expect(needsHeading('en', 'Layla Haddad')).toBe('What Layla Haddad needs from you');
    expect(plain(needsHeading('ar', 'ليلى حداد'))).toBe('ما يحتاجه منك مدير المشروع، ليلى حداد');
    expect(needsLine('en', 'Layla Haddad', 2)).toBe('Layla Haddad needs 2 things from you');
    expect(plain(needsLine('ar', 'ليلى حداد', 2))).toBe('ما ينتظره منك مدير المشروع، ليلى حداد: أمران');
    expect(plain(needsLine('ar', 'ليلى حداد', 3))).toBe('ما ينتظره منك مدير المشروع، ليلى حداد: 3 أمور');
    expect(askCaption('en', { asks: 'approve', decideBy: '2027-03-15', late: false })).toEqual({ kind: 'Approve', date: 'Needed by Monday 15 March 2027' });
    expect(askCaption('ar', { asks: 'escalate', decideBy: '2027-03-24', late: false })).toEqual({ kind: 'مُصعَّد إليك', date: 'مطلوب بحلول الأربعاء 24 مارس 2027' });
    expect(askCaption('en', { asks: 'decide', decideBy: '2027-03-09', late: true }).date).toBe('Was needed by Tuesday 9 March 2027');
  });

  it('a risk reads its rating, its owner and its review date, or says what it lacks', () => {
    expect(riskLines('en', { likelihood: 'Likely', impact: 'Major', owner: 'Yousef Karim', reviewOn: '2027-03-20', hasResponse: true })).toEqual({
      rating: 'Likelihood: Likely; impact: Major.',
      line: 'Yousef Karim owns it; review by 20 March 2027.',
    });
    expect(riskLines('en', { likelihood: null, impact: null, owner: null, reviewOn: null, hasResponse: false }).line).toBe('No owner yet; no review date yet. No response yet.');
  });

  it('the note says who wrote it, when, and under which status; a comment box says who can read it', () => {
    expect(noteMeta('en', { byName: 'Layla Haddad', at: '2027-03-10T07:00:00Z', under: 'at_risk' }, 'Asia/Riyadh')).toBe('Layla Haddad, 10 March 2027, written when the status was At risk.');
    expect(plain(noteMeta('ar', { byName: 'ليلى حداد', at: '2027-03-10T07:00:00Z', under: 'at_risk' }, 'Asia/Riyadh'))).toBe('ليلى حداد، 10 مارس 2027، كُتبت والحالة «معرّض للخطر».');
    expect(commentReaders('en', { kind: 'status' })).toBe('The project manager, the co-manager, the team and the sponsor can read this.');
    expect(commentReaders('ar', { kind: 'status' })).toBe('يقرأ هذا التعليق مدير المشروع والمدير المشارك والفريق والراعي.');
    expect(commentReaders('en', { kind: 'report', team: false, sponsor: false })).toBe('Only the project manager and the co-manager can read this.');
  });

  it('the trend’s title says which way the line moves', () => {
    expect(trendTitle('en', [{ count: 0 }, { count: 0 }, { count: 1 }, { count: 1 }])).toBe('As many commitments are at risk this week as last week: 1.');
    expect(trendTitle('en', [{ count: 0 }, { count: 2 }])).toBe('More commitments are at risk this week than last week: 2.');
    expect(trendTitle('ar', [{ count: 3 }, { count: 1 }])).toBe('الالتزامات المعرّضة للخطر هذا الأسبوع أقل منها في الأسبوع الماضي: التزام واحد.');
    expect(trendTitle('en', [{ count: 0 }, { count: 0 }])).toBe('No commitment is at risk this week or last week.');
  });
});
