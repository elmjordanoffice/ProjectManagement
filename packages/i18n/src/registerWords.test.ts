import { describe, expect, it } from 'vitest';
import { ar, en } from './index';
import {
  benefitsSentence,
  checksSentence,
  communicationSentence,
  deliverablesSentence,
  emptyLogSentence,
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
/** The text without the marks that keep each name's own direction. */
const plain = (text: string) => text.replace(/[\u2068\u2069]/g, '');
/** A log's counts on the demo's day, with nothing unanswered unless the test says so. */
const log = (c: Partial<Parameters<typeof logSentence>[2]>) => ({ total: 0, open: 0, late: 0, unanswered: 0, asks: 0, due: null, today: '2027-03-10', ...c });
/** The deliverables of a contract whose every deliverable is linked to the plan and whose every criterion is tied to one. */
const scope = (c: Partial<Parameters<typeof deliverablesSentence>[1]>) => ({ total: 5, accepted: 0, noCriteria: 0, unlinked: 0, unattached: { count: 0, clauses: [] }, ...c });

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
    expect(logSentence(EN, 'assumptions', log({ total: 4, open: 3, late: 2 }))).toBe('3 assumptions not yet verified, 2 past their date.');
    expect(logSentence(AR, 'assumptions', log({ total: 4, open: 3, late: 2 }))).toBe('3 افتراضات لم يُتحقَّق منها بعد، فات موعد اثنين منها.');
    expect(logSentence(EN, 'issues', log({ total: 1, open: 1, late: 0, due: '2027-03-15' }))).toBe('1 open issue, not past its date.');
    expect(logSentence(AR, 'dependencies', log({ total: 2, open: 2, late: 1 }))).toBe('اعتماديتان ما زالتا منتظرتين، فات موعد إحداهما.');
    expect(logSentence(EN, 'dependencies', log({ total: 2, open: 0, late: 0 }))).toBe('No dependency is still waiting.');
    expect(logSentence(EN, 'issues', log({ total: 12, open: 12, late: 11 }))).toBe('12 open issues, 11 past their date.');
    expect(logSentence(AR, 'issues', log({ total: 12, open: 12, late: 11 }))).toBe('12 مشكلةً مفتوحة، فات موعد 11 منها.');
    expect(logSentence(EN, 'issues', log({ total: 0, open: 0, late: 0 }))).toBe('No issue recorded yet.');
  });

  it('chooses a log’s sentence by how many are past their date, and says nothing of them when none is', () => {
    const said = (w: typeof EN | typeof AR, open: number, late: number) => logSentence(w, 'assumptions', log({ total: open, open, late }));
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
    expect(logSentence(AR, 'issues', log({ total: 2, open: 2, late: 2 }))).toBe('مشكلتان مفتوحتان، فات موعد كلتيهما.');
    expect(logSentence(AR, 'issues', log({ total: 5, open: 5, late: 1 }))).toBe('5 مشكلات مفتوحة، فات موعد واحدة منها.');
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
    expect(deliverablesSentence(EN, scope({ accepted: 0, noCriteria: 5 }))).toBe('0 of 5 deliverables accepted; 5 have no criteria of their own.');
    expect(deliverablesSentence(AR, scope({ accepted: 0, noCriteria: 5 }))).toBe('لم يُقبَل أي مُخرَج من 5 بعد، و5 منها بلا معايير قبول خاصة بها.');
    expect(deliverablesSentence(AR, scope({ accepted: 2, noCriteria: 3 }))).toBe('قُبل 2 من أصل 5 مُخرَجات، و3 منها بلا معايير قبول خاصة بها.');
    expect(deliverablesSentence(EN, scope({ accepted: 1, noCriteria: 0 }))).toBe('1 of 5 deliverables accepted.');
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
    expect(communicationSentence(EN, { total: 4, notices: 1, unscheduled: 0, unreached: ['Bayan Hosting'] })).toBe('3 regular messages and 1 notice; nothing reaches Bayan Hosting.');
    expect(communicationSentence(AR, { total: 4, notices: 1, unscheduled: 0, unreached: ['Bayan Hosting'] })).toBe('3 رسائل منتظمة وإشعار واحد، ولا يصل شيء منها إلى \u2068Bayan Hosting\u2069.');
    expect(communicationSentence(EN, { total: 4, notices: null, unscheduled: 0, unreached: [] })).toBe('4 messages.');
    expect(communicationSentence(EN, { total: 0, notices: 0, unscheduled: 0, unreached: [] })).toBe('No message is planned yet.');
    // A message with neither a rhythm, a date nor an event is not counted among the regular ones.
    expect(communicationSentence(EN, { total: 5, notices: 1, unscheduled: 1, unreached: [] })).toBe('3 regular messages, 1 notice and 1 message with no timing yet.');
    expect(communicationSentence(AR, { total: 5, notices: 1, unscheduled: 1, unreached: [] })).toBe('3 رسائل منتظمة، إشعار واحد ورسالة واحدة بلا توقيت بعد.');
    expect(communicationSentence(EN, { total: 2, notices: 0, unscheduled: 0, unreached: [] })).toBe('2 regular messages.');
    expect(nextMessageTitle(EN, { what: 'Send the Client a written progress report', audience: 'Qamar Health Cluster', on: '2027-03-11', kind: 'report' }, [])).toBe(
      'Next: a report to Qamar Health Cluster on 11 March 2027.',
    );
    expect(nextMessageTitle(AR, { what: 'Send the Client a written progress report', audience: 'Qamar Health Cluster', on: '2027-03-11', kind: 'report' }, [])).toBe(
      'التالي: تقرير إلى \u2068Qamar Health Cluster\u2069 في 11 مارس 2027.',
    );
    // A message of no known kind is named by its own words.
    expect(nextMessageTitle(EN, { what: 'Send the Client a written progress report', audience: 'Qamar Health Cluster', on: '2027-03-11' }, [])).toBe(
      'Next: Send the Client a written progress report to Qamar Health Cluster on 11 March 2027.',
    );
    expect(nextMessageTitle(AR, null, [])).toBe('لا موعد لأي رسالة بعد.');
    expect(nextMessageTitle(AR, { what: 'Team stand-up', audience: 'Delivery team', on: '2027-03-11' }, [])).toBe('الرسالة التالية: \u2068Team stand-up\u2069 إلى \u2068Delivery team\u2069 في 11 مارس 2027.');
  });

  it('says whether every deliverable has one person accountable', () => {
    expect(matrixSentence(EN, { deliverables: 5, gaps: 0, started: true })).toBe('Every deliverable has one person accountable.');
    expect(matrixSentence(EN, { deliverables: 5, gaps: 2, started: true })).toBe('2 deliverables need one person accountable.');
    expect(matrixSentence(AR, { deliverables: 5, gaps: 1, started: true })).toBe('مُخرَج واحد يحتاج إلى شخص واحد يُسأل عن نتيجته.');
    expect(matrixSentence(EN, { deliverables: 0, gaps: 0, started: true })).toBe('No deliverable is confirmed yet.');
  });

  it('says no one is named accountable yet over an empty matrix, never that every deliverable has someone', () => {
    const empty = (w: typeof EN | typeof AR, deliverables: number) => matrixSentence(w, { deliverables, gaps: 0, started: false });
    expect(empty(EN, 5)).toBe('No one is named accountable yet for the 5 deliverables.');
    expect(empty(EN, 1)).toBe('No one is named accountable yet for the deliverable.');
    expect(empty(AR, 5)).toBe('لم يُسمَّ بعد مَن يُسأل عن نتائج المُخرَجات، وعددها 5.');
    expect(empty(AR, 2)).toBe('لم يُسمَّ بعد مَن يُسأل عن نتيجة المُخرَجين.');
    for (const w of [EN, AR]) expect(empty(w, 5)).not.toBe(w.m.registerPages.matrix.sentenceAll);
    expect(matrixSentence(EN, { deliverables: 0, gaps: 0, started: false })).toBe('No deliverable is confirmed yet.');
  });

  it('says why an entry of a log needs attention when its date has not passed', () => {
    const one = { total: 1, open: 1, unanswered: 1, due: '2027-03-15' };
    expect(logSentence(EN, 'dependencies', log(one))).toBe('1 dependency still waiting. No one owns it, and it is needed by 15 March.');
    expect(logSentence(AR, 'dependencies', log(one))).toBe('اعتمادية واحدة ما زالت منتظرة. لا مسؤول عنها، وهي لازمة بحلول 15 مارس.');
    expect(logSentence(EN, 'dependencies', log({ ...one, due: '2028-01-04' }))).toBe('1 dependency still waiting. No one owns it, and it is needed by 4 January 2028.');
    expect(logSentence(EN, 'dependencies', log({ ...one, due: null }))).toBe('1 dependency still waiting. No one owns it.');
    expect(logSentence(EN, 'dependencies', log({ ...one, late: 1, due: '2027-03-01' }))).toBe('1 dependency still waiting, past its date. No one owns it.');
    // With an owner and a date still to come, nothing calls for attention; with no date, no date is claimed.
    expect(logSentence(EN, 'dependencies', log({ ...one, unanswered: 0 }))).toBe('1 dependency still waiting, not past its date.');
    expect(logSentence(EN, 'dependencies', log({ ...one, unanswered: 0, due: null }))).toBe('1 dependency still waiting.');
    expect(logSentence(EN, 'issues', log({ total: 3, open: 3, late: 1, unanswered: 2 }))).toBe('3 open issues, 1 past its date. 2 have no owner.');
    expect(logSentence(AR, 'issues', log({ total: 3, open: 3, unanswered: 1 }))).toBe('3 مشكلات مفتوحة. واحدة منها بلا مسؤول.');
    expect(logSentence(AR, 'dependencies', log({ total: 2, open: 2, unanswered: 2 }))).toBe('اعتماديتان ما زالتا منتظرتين. كلتاهما بلا مسؤول.');
    expect(logSentence(EN, 'assumptions', log(one))).toBe('1 assumption not yet verified. No one is named to verify it, and it is to be verified by 15 March.');
  });

  it('asks whether an assumption held once the work that rests on it is done', () => {
    expect(logSentence(EN, 'assumptions', log({ total: 1, open: 1, asks: 1, due: '2027-01-10' }))).toBe('1 assumption not yet verified. The work that rests on it is done. Did it hold?');
    expect(logSentence(EN, 'assumptions', log({ total: 3, open: 3, late: 1, asks: 1 }))).toBe('3 assumptions not yet verified, 1 past its date. The work that rests on 1 of them is done: did it hold?');
    expect(logSentence(AR, 'assumptions', log({ total: 3, open: 3, late: 1, asks: 1 }))).toBe('3 افتراضات لم يُتحقَّق منها بعد، فات موعد واحد منها. أُنجز العمل المبني على واحد منها، فهل صحّ؟');
  });

  it('names what waits below an empty log instead of saying nothing was found', () => {
    expect(emptyLogSentence(EN, 'issues', { drafted: 1, found: 4 })).toBe('No issue confirmed yet: 1 drafted for you to check, and 4 found in the contract.');
    expect(emptyLogSentence(EN, 'issues', { drafted: 0, found: 4 })).toBe('No issue confirmed yet: 4 found in the contract.');
    expect(emptyLogSentence(EN, 'assumptions', { drafted: 3, found: 0 })).toBe('No assumption confirmed yet: 3 drafted for you to check.');
    expect(emptyLogSentence(EN, 'dependencies', { drafted: 0, found: 0 })).toBe('No dependency recorded yet.');
    expect(emptyLogSentence(AR, 'issues', { drafted: 1, found: 4 })).toBe('لم تُؤكَّد أي مشكلة بعد: مسودة واحدة بانتظار مراجعتك، و4 مسائل في العقد.');
    expect(emptyLogSentence(AR, 'issues', { drafted: 0, found: 2 })).toBe('لم تُؤكَّد أي مشكلة بعد: مسألتان في العقد.');
  });

  it('counts a message with a rhythm as scheduled', () => {
    const standUp = { what: 'Team stand-up', rhythm: { every: 'day' as const, n: 1 }, written: 'Daily' };
    expect(nextMessageTitle(EN, null, [standUp])).toBe('Team stand-up, every day.');
    expect(nextMessageTitle(AR, null, [standUp])).toBe('\u2068Team stand-up\u2069، كل يوم.');
    for (const w of [EN, AR]) expect(nextMessageTitle(w, null, [standUp])).not.toBe(w.m.registerPages.communication.noDated);
    expect(nextMessageTitle(EN, null, [{ ...standUp, rhythm: { every: 'week', n: 2 } }])).toBe('Team stand-up, every 2 weeks.');
    expect(nextMessageTitle(EN, null, [{ ...standUp, rhythm: 'as_written', written: 'Every sprint' }])).toBe('Team stand-up, every sprint.');
    expect(nextMessageTitle(EN, null, [standUp, { ...standUp, what: 'Status note' }])).toBe('2 messages go out regularly, such as Team stand-up, every day.');
    // A message with a date is still the next one.
    expect(nextMessageTitle(EN, { what: 'Report', audience: 'Client', on: '2027-03-11' }, [standUp])).toBe('Next: Report to Client on 11 March 2027.');
  });

  it('says which criteria of the contract are tied to no deliverable, and nothing of acceptance while no deliverable is linked to the plan', () => {
    const demo = scope({ noCriteria: 5, unlinked: 5, unattached: { count: 2, clauses: ['7.2', '7.3'] } });
    expect(deliverablesSentence(EN, demo)).toBe('5 deliverables have no criteria of their own. The contract has 2 not tied to one: clauses 7.2 and 7.3.');
    expect(plain(deliverablesSentence(AR, demo))).toBe('5 مُخرَجات بلا معايير قبول خاصة بها. وفي العقد معياران غير مرتبطين بأي مُخرَج: البندان 7.2 و7.3.');
    expect(deliverablesSentence(EN, scope({ noCriteria: 1, accepted: 1, unlinked: 2, unattached: { count: 1, clauses: ['7.2'] } }))).toBe(
      '1 of 5 deliverables accepted; 1 has no criteria of its own. 2 are not linked to the plan yet. The contract has 1 not tied to one: clause 7.2.',
    );
    expect(deliverablesSentence(EN, scope({ unlinked: 5, unattached: { count: 1, clauses: [] } }))).toBe('All 5 deliverables have acceptance criteria. The contract also has 1 criterion not tied to a deliverable.');
    expect(deliverablesSentence(EN, scope({ total: 0 }))).toBe('No deliverable is confirmed yet.');
  });

  it('joins names as each language joins a list', () => {
    expect(nameList('en', ['Salma Rahman', 'Khalid Mansour', 'Rami Aoun'])).toBe('Salma Rahman, Khalid Mansour and Rami Aoun');
    expect(nameList('ar', ['أ', 'ب'])).toBe('\u2068أ\u2069 و\u2068ب\u2069');
  });
});
