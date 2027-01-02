import { describe, expect, it } from 'vitest';
import { assessReadiness, NO_REGISTER_EVIDENCE, type ReadinessEvidence } from './readiness';
import { reportDatesDue, reportsOnTime } from './reportSchedule';
import type { DueContext, DueRule } from './dueDates';
import { saudiCalendar } from './test/saudiCalendar';

const calendar = saudiCalendar();

/** Clause 6.2's written progress report, every two weeks from Thursday 11 March 2027, confirmed on Monday 1 March 2027. */
const RULE: DueRule = {
  id: 'rule-6.2',
  kind: 'report',
  mode: 'repeats',
  label: 'Written progress report',
  owedBy: 'supplier',
  source: 'manager',
  fact: null,
  anchor: null,
  offset: null,
  every: { n: 2, unit: 'weeks' },
  firstOn: '2027-03-11',
  untilOn: null,
  event: null,
  onSilence: 'nothing',
  silence: null,
  remindDays: 5,
  status: 'active',
  confirmedOn: '2027-03-01',
  confirmedByName: 'Layla Haddad',
  clause: '6.2',
};

const ctxOn = (today: string, marks: DueContext['marks'] = []): DueContext => ({
  today,
  calendar,
  projectFinish: '2027-08-31',
  facts: [],
  tasks: new Map(),
  issues: [],
  settled: [],
  events: [],
  marks,
  extra: [],
});

describe('the dates a report rule prepares (section 12.9)', () => {
  it('prepares each date once its reminder has started, on the dates of section 1 item 6', () => {
    expect(reportDatesDue(RULE, ctxOn('2027-03-01'))).toEqual([]);
    expect(reportDatesDue(RULE, ctxOn('2027-03-08'))).toEqual(['2027-03-11']);
    // 11 March has passed: it is still the latest date passed, and its report already exists by then.
    expect(reportDatesDue(RULE, ctxOn('2027-03-15'))).toEqual(['2027-03-11']);
    expect(reportDatesDue(RULE, ctxOn('2027-03-22'))).toEqual(['2027-03-11', '2027-03-25']);
    expect(reportDatesDue(RULE, ctxOn('2027-03-29'))).toEqual(['2027-03-25']);
    expect(reportDatesDue(RULE, ctxOn('2027-04-01'))).toEqual(['2027-03-25', '2027-04-08']);
  });

  it('leaves out a date marked done, a date before the rule was confirmed, and every date of a stopped rule or a duty', () => {
    expect(reportDatesDue(RULE, ctxOn('2027-03-15', [{ ruleId: RULE.id, occursOn: '2027-03-11', status: 'done', note: null }]))).toEqual([]);
    expect(reportDatesDue({ ...RULE, confirmedOn: '2027-03-12' }, ctxOn('2027-03-15'))).toEqual([]);
    expect(reportDatesDue({ ...RULE, status: 'stopped' }, ctxOn('2027-03-08'))).toEqual([]);
    expect(reportDatesDue({ ...RULE, kind: 'duty' }, ctxOn('2027-03-08'))).toEqual([]);
  });
});

const evidence = (reports: ReadinessEvidence['reports']): ReadinessEvidence => ({
  reading: { finished: true, proposed: 0, confirmed: 1 },
  findings: { open: 0, total: 0 },
  questions: { open: 0, total: 0 },
  sponsorNamed: true,
  clientEmailSent: false,
  approved: {},
  acceptances: { recorded: 0, waiting: 0 },
  payments: { due: 0, sent: 0 },
  registers: NO_REGISTER_EVIDENCE,
  reports,
});
const itemOf = (e: ReadinessEvidence) => assessReadiness('executing', e, []).find((i) => i.key === 'reportsOnTime')!;

describe('reports going out on schedule (section 17)', () => {
  it('counts a report as late from the day after its date, whether or not it was prepared', () => {
    const sent = [{ ruleId: RULE.id, on: '2027-03-11', sentOn: '2027-03-10' }];
    const marks = [{ ruleId: RULE.id, occursOn: '2027-03-11', status: 'done' as const, note: null }];
    expect(reportsOnTime([RULE], ctxOn('2027-03-25', marks), sent)).toEqual({ rules: 1, due: 1, unsent: 0, latestLate: false });
    expect(reportsOnTime([RULE], ctxOn('2027-03-26', marks), sent)).toEqual({ rules: 1, due: 2, unsent: 1, latestLate: false });
  });

  it('says when the latest went late, and is ready when every report went out', () => {
    const marks = [
      { ruleId: RULE.id, occursOn: '2027-03-11', status: 'done' as const, note: null },
      { ruleId: RULE.id, occursOn: '2027-03-25', status: 'done' as const, note: null },
    ];
    const late = reportsOnTime([RULE], ctxOn('2027-03-29', marks), [
      { ruleId: RULE.id, on: '2027-03-11', sentOn: '2027-03-10' },
      { ruleId: RULE.id, on: '2027-03-25', sentOn: '2027-03-28' },
    ]);
    expect(late).toEqual({ rules: 1, due: 2, unsent: 0, latestLate: true });
    expect(itemOf(evidence(late))).toMatchObject({ status: 'missing', reason: 'reports_late', auto: true });
    const onTime = reportsOnTime([RULE], ctxOn('2027-03-29', marks), [
      { ruleId: RULE.id, on: '2027-03-11', sentOn: '2027-03-10' },
      { ruleId: RULE.id, on: '2027-03-25', sentOn: '2027-03-25' },
    ]);
    expect(itemOf(evidence(onTime))).toMatchObject({ status: 'ready', reason: 'reports_on_time', count: 2 });
  });

  it('asks for a schedule when no report rule exists, and counts what is unsent', () => {
    expect(itemOf(evidence(undefined))).toMatchObject({ status: 'missing', reason: 'no_report_rule' });
    expect(itemOf(evidence(reportsOnTime([], ctxOn('2027-03-29'), [])))).toMatchObject({ status: 'missing', reason: 'no_report_rule' });
    expect(itemOf(evidence(reportsOnTime([RULE], ctxOn('2027-03-29'), [])))).toMatchObject({ status: 'missing', reason: 'reports_unsent', count: 2 });
  });
});
