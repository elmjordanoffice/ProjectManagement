import { describe, expect, it } from 'vitest';
import { ar, en } from './index';
import {
  benefitsSentence,
  checksSentence,
  communicationSentence,
  deliverablesSentence,
  lessonsSentence,
  logSentence,
  matrixSentence,
  nameList,
  nextMessageTitle,
  raidSentence,
  openRisksSentence,
  risksSentence,
  stakeholdersSentence,
} from './registerWords';

const EN = { m: en, locale: 'en' as const };
const AR = { m: ar, locale: 'ar' as const };

/** The demo's registers once the journeys have confirmed them (docs/spaces-and-registers.md section 18.2). */
describe('the register sentences, as the demo reads them', () => {
  it('says how many risks need attention', () => {
    expect(risksSentence(EN, { total: 5, attention: 3 })).toBe('3 risks need attention.');
    expect(risksSentence(AR, { total: 5, attention: 3 })).toBe('3 مخاطر تحتاج إلى انتباه.');
    expect(risksSentence(AR, { total: 5, attention: 1 })).toBe('خطر واحد يحتاج إلى انتباه.');
    expect(risksSentence(AR, { total: 5, attention: 2 })).toBe('خطران يحتاجان إلى انتباه.');
    expect(risksSentence(EN, { total: 5, attention: 0 })).toBe('No risk needs attention.');
    // Over a map of every open risk, the title says how many are open as well.
    expect(openRisksSentence(EN, { total: 3, open: 2, attention: 1 })).toBe('2 risks are open; 1 needs attention.');
    expect(openRisksSentence(EN, { total: 3, open: 3, attention: 2 })).toBe('3 risks are open; 2 need attention.');
    expect(openRisksSentence(EN, { total: 3, open: 3, attention: 3 })).toBe('3 risks are open; all need attention.');
    expect(openRisksSentence(EN, { total: 1, open: 1, attention: 1 })).toBe('1 risk is open, and it needs attention.');
    expect(openRisksSentence(EN, { total: 2, open: 2, attention: 0 })).toBe('2 risks are open; none needs attention.');
    expect(openRisksSentence(EN, { total: 1, open: 1, attention: 0 })).toBe('1 risk is open; it needs no attention now.');
    expect(openRisksSentence(EN, { total: 2, open: 0, attention: 0 })).toBe('No risk is open.');
    expect(openRisksSentence(EN, { total: 0, open: 0, attention: 0 })).toBe('No risk confirmed yet.');
    expect(openRisksSentence(AR, { total: 3, open: 2, attention: 1 })).toBe('خطران مفتوحان؛ أحدهما يحتاج إلى انتباه.');
    expect(openRisksSentence(AR, { total: 3, open: 2, attention: 2 })).toBe('خطران مفتوحان؛ كلاهما يحتاج إلى انتباه.');
    expect(openRisksSentence(AR, { total: 5, open: 5, attention: 1 })).toBe('5 مخاطر مفتوحة؛ واحد منها يحتاج إلى انتباه.');
    expect(openRisksSentence(AR, { total: 5, open: 5, attention: 2 })).toBe('5 مخاطر مفتوحة؛ اثنان منها يحتاجان إلى انتباه.');
    expect(openRisksSentence(AR, { total: 5, open: 5, attention: 3 })).toBe('5 مخاطر مفتوحة؛ 3 منها تحتاج إلى انتباه.');
    expect(risksSentence(EN, { total: 0, attention: 0 })).toBe('No risk confirmed yet.');
    expect(risksSentence(AR, { total: 0, attention: 0 })).toBe('لم يُؤكَّد أي خطر بعد.');
  });

  it('counts the RAID log’s entries that need attention, and each log’s open entries and those past their date', () => {
    expect(raidSentence(EN, { total: 12, attention: 7 })).toBe('7 entries need attention.');
    expect(raidSentence(AR, { total: 12, attention: 12 })).toBe('12 بندًا تحتاج إلى انتباه.');
    expect(logSentence(EN, 'assumptions', { total: 4, open: 3, late: 2 })).toBe('3 assumptions not yet verified, 2 past their date.');
    expect(logSentence(AR, 'assumptions', { total: 4, open: 3, late: 2 })).toBe('3 افتراضات لم يُتحقَّق منها بعد، فات موعد اثنين منها.');
    expect(logSentence(EN, 'issues', { total: 1, open: 1, late: 0 })).toBe('1 open issue, not past its date.');
    expect(logSentence(AR, 'dependencies', { total: 2, open: 2, late: 1 })).toBe('اعتماديتان ما زالتا منتظرتين، فات موعد إحداهما.');
    expect(logSentence(EN, 'dependencies', { total: 2, open: 0, late: 0 })).toBe('No dependency is still waiting.');
    expect(logSentence(EN, 'issues', { total: 12, open: 12, late: 11 })).toBe('12 open issues, 11 past their date.');
    expect(logSentence(AR, 'issues', { total: 12, open: 12, late: 11 })).toBe('12 مشكلةً مفتوحة، فات موعد 11 منها.');
    expect(logSentence(EN, 'issues', { total: 0, open: 0, late: 0 })).toBe('No issue recorded yet.');
  });

  it('chooses a log’s sentence by how many are past their date, and says nothing of them when none is', () => {
    const said = (w: typeof EN | typeof AR, open: number, late: number) => logSentence(w, 'assumptions', { total: open, open, late });
    expect([0, 1, 2].map((late) => said(AR, 2, late))).toEqual([
      'افتراضان لم يُتحقَّق منهما بعد.',
      'افتراضان لم يُتحقَّق منهما بعد، فات موعد أحدهما.',
      'افتراضان لم يُتحقَّق منهما بعد، فات موعد كليهما.',
    ]);
    expect([0, 1, 2].map((late) => said(EN, 2, late))).toEqual(['2 assumptions not yet verified.', '2 assumptions not yet verified, 1 past its date.', '2 assumptions not yet verified, both past their date.']);
    expect([0, 1, 4].map((late) => said(AR, 4, late))).toEqual([
      '4 افتراضات لم يُتحقَّق منها بعد.',
      '4 افتراضات لم يُتحقَّق منها بعد، فات موعد واحد منها.',
      '4 افتراضات لم يُتحقَّق منها بعد، فات موعدها كلها.',
    ]);
    expect(said(EN, 4, 4)).toBe('4 assumptions not yet verified, all past their date.');
    expect(logSentence(AR, 'issues', { total: 2, open: 2, late: 2 })).toBe('مشكلتان مفتوحتان، فات موعد كلتيهما.');
    expect(logSentence(AR, 'issues', { total: 5, open: 5, late: 1 })).toBe('5 مشكلات مفتوحة، فات موعد واحدة منها.');
  });

  it('dates the latest lesson, and counts benefits with the deliverables they rest on', () => {
    expect(lessonsSentence(EN, { total: 1, latest: '2027-03-10' })).toBe('1 lesson recorded; the latest on 10 March 2027.');
    expect(lessonsSentence(EN, { total: 0, latest: null })).toBe('No lesson recorded yet.');
    expect(benefitsSentence(EN, { total: 2, deliverables: 1 })).toBe('2 benefits recorded, resting on 1 deliverable; measuring starts after go-live.');
    expect(benefitsSentence(AR, { total: 2, deliverables: 1 }, 'title')).toBe('سُجّلت منفعتان تستندان إلى مُخرَج واحد.');
    expect(benefitsSentence(EN, { total: 2, deliverables: 0 })).toBe('2 benefits recorded, resting on no deliverable yet; measuring starts after go-live.');
    expect(benefitsSentence(AR, { total: 2, deliverables: 0 }, 'title')).toBe('سُجّلت منفعتان لا تستندان إلى أي مُخرَج بعد.');
  });

  it('counts deliverables accepted and those without acceptance criteria, or the checks for those who read only them', () => {
    expect(deliverablesSentence(EN, { total: 5, accepted: 0, noCriteria: 5 })).toBe('0 of 5 deliverables accepted; 5 have no acceptance criteria.');
    expect(deliverablesSentence(AR, { total: 5, accepted: 0, noCriteria: 5 })).toBe('لم يُقبَل أي مُخرَج من 5 بعد، و5 منها بلا معايير قبول.');
    expect(deliverablesSentence(AR, { total: 5, accepted: 2, noCriteria: 3 })).toBe('قُبل 2 من أصل 5 مُخرَجات، و3 منها بلا معايير قبول.');
    expect(deliverablesSentence(EN, { total: 5, accepted: 1, noCriteria: 0 })).toBe('1 of 5 deliverables accepted.');
    expect(checksSentence(EN, { total: 2, passed: 1 })).toBe('1 of 2 checks passed.');
  });

  it('names who must be managed closely, and for the managers how many are less engaged than needed', () => {
    expect(stakeholdersSentence(EN, { placed: 3, closely: ['Salma Rahman'], lessEngaged: null })).toBe('1 person to manage closely: Salma Rahman.');
    expect(stakeholdersSentence(AR, { placed: 3, closely: ['Salma Rahman'], lessEngaged: null })).toBe('شخص واحد ينبغي إدارته عن كثب: \u2068Salma Rahman\u2069.');
    expect(stakeholdersSentence(EN, { placed: 3, closely: ['Salma Rahman', 'Omar Saleh'], lessEngaged: 1 })).toBe(
      '2 people to manage closely: Salma Rahman and Omar Saleh. 1 of them is less engaged than needed.',
    );
    expect(stakeholdersSentence(EN, { placed: 0, closely: [], lessEngaged: null })).toBe('Set influence and interest to place people on the map.');
    expect(stakeholdersSentence(EN, { placed: 2, closely: [], lessEngaged: 0 })).toBe('Nobody needs managing closely.');
  });

  it('counts regular messages and notices, and names each party nothing reaches', () => {
    expect(communicationSentence(EN, { total: 4, notices: 1, unreached: ['Bayan Hosting'] })).toBe('3 regular messages and 1 notice; nothing reaches Bayan Hosting.');
    expect(communicationSentence(AR, { total: 4, notices: 1, unreached: ['Bayan Hosting'] })).toBe('3 رسائل منتظمة وإشعار واحد، ولا يصل شيء منها إلى \u2068Bayan Hosting\u2069.');
    expect(communicationSentence(EN, { total: 4, notices: null, unreached: [] })).toBe('4 messages.');
    expect(communicationSentence(EN, { total: 0, notices: 0, unreached: [] })).toBe('No message is planned yet.');
    expect(nextMessageTitle(EN, { what: 'Send the Client a written progress report', audience: 'Qamar Health Cluster', on: '2027-03-11', kind: 'report' })).toBe(
      'Next: a report to Qamar Health Cluster on 11 March 2027.',
    );
    expect(nextMessageTitle(AR, { what: 'Send the Client a written progress report', audience: 'Qamar Health Cluster', on: '2027-03-11', kind: 'report' })).toBe(
      'التالي: تقرير إلى \u2068Qamar Health Cluster\u2069 في 11 مارس 2027.',
    );
    // A message of no known kind is named by its own words.
    expect(nextMessageTitle(EN, { what: 'Send the Client a written progress report', audience: 'Qamar Health Cluster', on: '2027-03-11' })).toBe(
      'Next: Send the Client a written progress report to Qamar Health Cluster on 11 March 2027.',
    );
    expect(nextMessageTitle(AR, null)).toBe('لا موعد لأي رسالة بعد.');
    expect(nextMessageTitle(AR, { what: 'Team stand-up', audience: 'Delivery team', on: '2027-03-11' })).toBe('الرسالة التالية: \u2068Team stand-up\u2069 إلى \u2068Delivery team\u2069 في 11 مارس 2027.');
  });

  it('says whether every deliverable has one person accountable', () => {
    expect(matrixSentence(EN, { deliverables: 5, gaps: 0 })).toBe('Every deliverable has one person accountable.');
    expect(matrixSentence(EN, { deliverables: 5, gaps: 2 })).toBe('2 deliverables need one person accountable.');
    expect(matrixSentence(AR, { deliverables: 5, gaps: 1 })).toBe('مُخرَج واحد يحتاج إلى شخص واحد يُسأل عن نتيجته.');
    expect(matrixSentence(EN, { deliverables: 0, gaps: 0 })).toBe('No deliverable is confirmed yet.');
  });

  it('joins names as each language joins a list', () => {
    expect(nameList('en', ['Salma Rahman', 'Khalid Mansour', 'Rami Aoun'])).toBe('Salma Rahman, Khalid Mansour and Rami Aoun');
    expect(nameList('ar', ['أ', 'ب'])).toBe('\u2068أ\u2069 و\u2068ب\u2069');
  });
});
