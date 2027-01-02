import { describe, expect, it } from 'vitest';
import {
  addOffset,
  ALL_DATES,
  anchorDate,
  calendarView,
  candidateDocument,
  comingUp,
  dateThatHolds,
  gaveWay,
  occurrences,
  proposeRule,
  remindFrom,
  reviewDue,
  type CalendarRow,
  type DueContext,
  type DueFact,
  type DueRule,
  type ExtraDate,
  type OpenIssue,
  type RecordedEvent,
} from './dueDates';
import type { FactLink } from './factLink';
import { saudiCalendar } from './test/saudiCalendar';
import { addMonthsClamped, weekdayOf } from './workCalendar';

const cal = saudiCalendar();
const CONFIRMED = '2027-03-10';

let seq = 0;
const uuid = () => `01a2309f-0000-7000-8000-${String(++seq).padStart(12, '0')}`;
const hash = (c: string) => c.repeat(64);

/** A confirmed fact of the demo reading, with the passage it cites. */
function fact(label: string, clause: string, date: string | null = null): DueFact & { link: FactLink } {
  const id = uuid();
  const key = `key:${label}`;
  return { id, key, hash: hash('a'), date, spans: [{ passageId: `passage-${clause}`, clause }], link: { id, key, hash: hash('a'), label } };
}

const F = {
  start: fact('Start Date', '3.1', '2027-01-10'),
  release: fact('Release for user acceptance testing', '4.3', '2027-06-15'),
  design: fact('Solution design document', '4.2'),
  sponsor: fact('Name a project sponsor and a single point of contact', '5.1'),
  environments: fact('Give access to test environments of the hospital information system', '5.2'),
  testData: fact('Provide anonymised test data for user acceptance testing', '5.3'),
  report: fact('Send the Client a written progress report', '6.2'),
  steering: fact('Report progress to the steering committee', 'B.3'),
  review: fact('Review each deliverable and accept it or list its defects in writing', '7.1'),
  silence: fact('A deliverable is deemed accepted if the Client does not respond within the review period', '7.3'),
  breach: fact('Notify the Client of any personal data breach', '11.3'),
  confidentiality: fact("Keep the other party's confidential information secret", '13.1'),
};

/** The open issues of the demo reading, with the dates code finds in their quotes. */
const ISSUES: OpenIssue[] = [
  {
    findingId: uuid(),
    title: 'Two dates for the testing release',
    kind: 'contradiction',
    spans: [{ passageId: 'passage-4.3', clause: '4.3' }, { passageId: 'passage-B.2', clause: 'B.2' }],
    quoteDates: [{ date: '2027-06-22', clause: 'B.2' }, { date: '2027-06-15', clause: '4.3' }],
  },
  { findingId: uuid(), title: 'Annex A is missing', kind: 'gap', spans: [{ passageId: 'passage-1.1', clause: '1.1' }], quoteDates: [] },
  {
    findingId: uuid(),
    title: 'No date for approving the hosting company',
    kind: 'gap',
    spans: [{ passageId: 'passage-11.2', clause: '11.2' }, { passageId: 'passage-B.5', clause: 'B.5' }],
    quoteDates: [{ date: '2027-05-15', clause: 'B.5' }],
  },
  {
    findingId: uuid(),
    title: 'Two reporting rhythms',
    kind: 'ambiguity',
    spans: [{ passageId: 'passage-6.2', clause: '6.2' }, { passageId: 'passage-B.3', clause: 'B.3' }],
    quoteDates: [],
  },
];
const [releaseIssue, , , rhythmsIssue] = ISSUES;

function rule(label: string, over: Partial<DueRule>): DueRule {
  return {
    id: uuid(),
    kind: 'duty',
    mode: 'once',
    label,
    owedBy: 'client',
    source: 'fact',
    fact: null,
    anchor: null,
    offset: null,
    every: null,
    firstOn: null,
    untilOn: null,
    event: null,
    onSilence: 'nothing',
    silence: null,
    remindDays: 5,
    status: 'active',
    confirmedOn: CONFIRMED,
    confirmedByName: 'Layla Haddad',
    clause: null,
    ...over,
  };
}

const wd = (n: number, direction: 'before' | 'after' = 'after') => ({ n, unit: 'working_days' as const, direction });
const fromStart = { kind: 'fact' as const, link: F.start.link };
const UAT = uuid();

/** The rules Layla confirms in journey J1, as docs/living-plans.md 4.6 lists them. */
const R = {
  sponsor: rule(F.sponsor.link.label, { fact: F.sponsor.link, anchor: fromStart, offset: wd(5), clause: '5.1' }),
  environments: rule(F.environments.link.label, { fact: F.environments.link, anchor: fromStart, offset: wd(20), clause: '5.2' }),
  design: rule(F.design.link.label, { owedBy: 'supplier', fact: F.design.link, anchor: fromStart, offset: { n: 45, unit: 'calendar_days', direction: 'after' }, clause: '4.2' }),
  release: rule(F.release.link.label, {
    owedBy: 'supplier',
    fact: F.release.link,
    anchor: { kind: 'fact', link: F.release.link },
    offset: { n: 0, unit: 'calendar_days', direction: 'after' },
    clause: '4.3',
  }),
  testData: rule(F.testData.link.label, { fact: F.testData.link, anchor: { kind: 'task_start', taskId: UAT }, offset: wd(10, 'before'), clause: '5.3' }),
  report: rule(F.report.link.label, { owedBy: 'supplier', mode: 'repeats', fact: F.report.link, every: { n: 2, unit: 'weeks' }, firstOn: '2027-03-11', clause: '6.2' }),
  steering: rule(F.steering.link.label, { owedBy: 'supplier', mode: 'repeats', fact: F.steering.link, every: { n: 1, unit: 'months' }, firstOn: '2027-03-31', clause: 'B.3' }),
  review: rule(F.review.link.label, {
    mode: 'on_event',
    fact: F.review.link,
    event: 'delivery',
    offset: wd(10),
    onSilence: 'deemed_accepted',
    silence: F.silence.link,
    clause: '7.1',
  }),
  change: rule('Assess a requested change', { owedBy: 'supplier', mode: 'on_event', source: 'clause', event: 'request', offset: wd(10), clause: '10.1' }),
  breach: rule(F.breach.link.label, { owedBy: 'supplier', mode: 'on_event', fact: F.breach.link, event: 'other', offset: { n: 24, unit: 'hours', direction: 'after' }, clause: '11.3' }),
  confidentiality: rule(F.confidentiality.link.label, { owedBy: 'both', mode: 'ongoing', fact: F.confidentiality.link, clause: '13.1' }),
};
const RULES = Object.values(R);

const M2 = uuid();
const DELIVERY: RecordedEvent = { ruleId: R.review.id, on: '2027-03-10', subject: { kind: 'acceptance', id: uuid(), label: 'Solution design accepted' }, closed: false };
const PAYMENT: ExtraDate = {
  source: 'payment',
  id: uuid(),
  on: '2027-04-24',
  label: 'Payment request 1',
  owedBy: 'client',
  sourceLabel: { kind: 'clause', clause: '8.3' },
  done: false,
  doneOn: null,
  remindDays: 5,
};

function context(over: Partial<DueContext> = {}): DueContext {
  return {
    today: CONFIRMED,
    calendar: cal,
    projectFinish: '2027-08-31',
    facts: Object.values(F),
    tasks: new Map([[UAT, { name: 'User acceptance testing', start: '2027-06-07', finish: '2027-07-23' }]]),
    issues: ISSUES,
    settled: [],
    events: [DELIVERY],
    marks: [],
    extra: [PAYMENT],
    ...over,
  };
}

const dates = (rows: readonly CalendarRow[]) => rows.map((r) => [r.label, r.occurrence?.on ?? null]);
const only = (r: DueRule, ctx = context()) => occurrences(r, ctx, ALL_DATES);

describe('the document a candidate date comes from', () => {
  it('names an annex by the short name its title gives, and the main agreement not at all', () => {
    expect(candidateDocument('annex', 'Annex B: delivery schedule')).toBe('Annex B');
    expect(candidateDocument('annex', 'الملحق ب： جدول التسليم')).toBe('الملحق ب');
    expect(candidateDocument('proposal', 'Technical proposal')).toBe('Technical proposal');
    expect(candidateDocument('contract', 'Services agreement: Qamar patient portal')).toBeNull();
  });
});

describe('moving a date by an offset', () => {
  it('counts calendar days, working days, weeks and months, in both directions', () => {
    expect(addOffset('2027-01-10', { n: 45, unit: 'calendar_days', direction: 'after' }, cal)).toBe('2027-02-24');
    expect(addOffset('2027-01-10', { n: 45, unit: 'calendar_days', direction: 'before' }, cal)).toBe('2026-11-26');
    expect(addOffset('2027-01-10', wd(5), cal)).toBe('2027-01-17');
    expect(addOffset('2027-06-07', wd(10, 'before'), cal)).toBe('2027-05-24');
    expect(addOffset('2027-03-11', { n: 2, unit: 'weeks', direction: 'after' }, cal)).toBe('2027-03-25');
    expect(addOffset('2027-03-11', { n: 2, unit: 'weeks', direction: 'before' }, cal)).toBe('2027-02-25');
    expect(addOffset('2027-01-31', { n: 1, unit: 'months', direction: 'after' }, cal)).toBe('2027-02-28');
    expect(addOffset('2027-03-31', { n: 1, unit: 'months', direction: 'before' }, cal)).toBe('2027-02-28');
  });

  it('never turns hours into a date', () => {
    expect(() => addOffset('2027-03-10', { n: 24, unit: 'hours', direction: 'after' }, cal)).toThrow(RangeError);
  });

  it('does not count the anchor day, and counts from a weekend as the contract reads', () => {
    expect(addOffset('2027-01-07', wd(1), cal)).toBe('2027-01-10'); // Thursday + 1 is Sunday
    expect(addOffset('2027-01-08', wd(1), cal)).toBe('2027-01-10'); // from Friday, Sunday is the first working day
    expect(addOffset('2027-01-09', wd(1, 'before'), cal)).toBe('2027-01-07'); // from Saturday, Thursday is the last
  });

  it('skips the holidays entered on the plan’s calendar', () => {
    expect(addOffset('2027-01-10', wd(5), saudiCalendar(['2027-01-12']))).toBe('2027-01-18');
  });

  it('gives the same date when the anchor day itself is a holiday, since the anchor day is not counted', () => {
    expect(addOffset('2027-01-10', wd(5), saudiCalendar(['2027-01-10']))).toBe('2027-01-17');
    expect(addOffset('2027-06-07', wd(10, 'before'), saudiCalendar(['2027-06-07']))).toBe('2027-05-24');
  });

  it('clamps months to the month’s end and never drifts over twelve steps', () => {
    const steps = Array.from({ length: 13 }, (_, k) => addMonthsClamped('2027-01-31', k));
    expect(steps).toEqual([
      '2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31', '2027-06-30', '2027-07-31',
      '2027-08-31', '2027-09-30', '2027-10-31', '2027-11-30', '2027-12-31', '2028-01-31',
    ]);
    expect(addMonthsClamped('2028-01-31', 1)).toBe('2028-02-29');
    const monthly = rule('Monthly from the 31st', { mode: 'repeats', every: { n: 1, unit: 'months' }, firstOn: '2027-01-31', confirmedOn: '2027-01-01' });
    expect(only(monthly, context({ projectFinish: '2028-01-31' })).map((o) => o.on)).toEqual(steps);
  });
});

describe('reminders', () => {
  it('starts the given number of working days before the date', () => {
    expect(remindFrom('2027-05-24', 5, cal)).toBe('2027-05-17');
    expect(remindFrom('2027-06-15', 5, cal)).toBe('2027-06-08');
    expect(remindFrom('2027-03-24', 5, cal)).toBe('2027-03-17');
    expect(remindFrom('2027-03-24', 0, cal)).toBe('2027-03-24');
  });

  it('skips a holiday inside the reminder window', () => {
    expect(remindFrom('2027-03-24', 5, saudiCalendar(['2027-03-21']))).toBe('2027-03-16');
  });

  it('flags a date that falls on a holiday, keeps it, and reminds from the working day before', () => {
    const holiday = saudiCalendar(['2027-03-24']);
    const [review] = only(R.review, context({ calendar: holiday }));
    expect(review).toMatchObject({ on: '2027-03-25', nonWorking: false }); // the holiday is skipped while counting
    const typed = rule('Hand over the site', { anchor: { kind: 'date', on: '2027-03-24' }, offset: { n: 0, unit: 'calendar_days', direction: 'after' } });
    expect(only(typed, context({ calendar: holiday }))[0]).toMatchObject({ on: '2027-03-24', nonWorking: true, remindFrom: '2027-03-16' });
  });

  it('counts back from the working day before a date that falls on a weekend', () => {
    expect(weekdayOf('2027-04-24')).toBe(6);
    expect(remindFrom('2027-04-24', 5, cal)).toBe('2027-04-15'); // Saturday: from Thursday 22 April
    expect(remindFrom('2027-04-30', 5, cal)).toBe('2027-04-22'); // Friday: from Thursday 29 April
    expect(remindFrom('2027-05-15', 5, cal)).toBe('2027-05-06'); // Saturday: from Thursday 13 May
  });
});

describe('the demo’s dates (docs/living-plans.md 4.6)', () => {
  const view = calendarView(RULES, [], context());
  const { groups } = view;

  it('puts the dates that fell before confirmation under Earlier, with no reminder', () => {
    expect(dates(groups.earlier)).toEqual([
      [F.sponsor.link.label, '2027-01-17'],
      [F.environments.link.label, '2027-02-07'],
      [F.design.link.label, '2027-02-24'],
    ]);
    expect(groups.earlier.every((r) => r.occurrence?.state === 'earlier' && r.occurrence.remindFrom === null)).toBe(true);
    expect(groups.earlier.map((r) => weekdayOf(r.occurrence!.on!))).toEqual([0, 0, 3]); // Sunday, Sunday, Wednesday
  });

  it('shows the 11 March report under Coming up, with the two rhythms notice', () => {
    expect(dates(groups.coming_up)).toEqual([[F.report.link.label, '2027-03-11']]);
    expect(groups.coming_up[0]!.occurrence).toMatchObject({ state: 'window', remindFrom: '2027-03-04', issueIds: [rhythmsIssue!.findingId], nonWorking: false });
    expect(groups.coming_up[0]).toMatchObject({ linkState: 'current', issueIds: [rhythmsIssue!.findingId] });
    expect(comingUp(view).map((r) => r.label)).toEqual([F.report.link.label]);
  });

  it('shows both release dates while the issue is open, reminding from the earlier', () => {
    const release = groups.later.find((r) => r.rule?.id === R.release.id)!;
    expect(release.occurrence).toMatchObject({
      on: '2027-06-15',
      candidates: [
        { date: '2027-06-15', clause: '4.3', nonWorking: false },
        { date: '2027-06-22', clause: 'B.2', nonWorking: false },
      ],
      remindFrom: '2027-06-08',
      issueIds: [releaseIssue!.findingId],
      state: 'upcoming',
    });
    expect(release.month).toBe('2027-06');
  });

  it('flags each candidate that falls on a non-working day', () => {
    const weekend = { ...releaseIssue!, quoteDates: [{ date: '2027-06-15', clause: '4.3' }, { date: '2027-06-19', clause: 'B.2' }] };
    const [release] = only(R.release, context({ issues: [weekend] }));
    expect(release!.candidates).toEqual([
      { date: '2027-06-15', clause: '4.3', nonWorking: false },
      { date: '2027-06-19', clause: 'B.2', nonWorking: true }, // a Saturday
    ]);
    expect(release!.nonWorking).toBe(false);
  });

  it('keeps the annex a candidate comes from, through an offset counted from the disputed date', () => {
    const annexed = { ...releaseIssue!, quoteDates: [{ date: '2027-06-22', clause: 'B.2', document: 'Annex B' }, { date: '2027-06-15', clause: '4.3', document: null }] };
    const [release] = only(R.release, context({ issues: [annexed] }));
    expect(release!.candidates).toEqual([
      { date: '2027-06-15', clause: '4.3', document: null, nonWorking: false },
      { date: '2027-06-22', clause: 'B.2', document: 'Annex B', nonWorking: false },
    ]);
    const prepare = rule('Prepare the test release', { anchor: { kind: 'fact', link: F.release.link }, offset: wd(5, 'before') });
    const [before] = only(prepare, context({ issues: [annexed] }));
    expect(before!.candidates).toEqual([
      { date: '2027-06-08', clause: '4.3', document: null, nonWorking: false },
      { date: '2027-06-15', clause: 'B.2', document: 'Annex B', nonWorking: false },
    ]);
  });

  it('holds to the date an answer settled, for the fact that gave the other one and what is counted from it', () => {
    const holds = dateThatHolds(releaseIssue!.quoteDates, ['2027-06-22'])!;
    const ctx = context({ issues: [], settled: [{ ...releaseIssue!, holds }] });
    expect(only(R.release, ctx)).toEqual([expect.objectContaining({ on: '2027-06-22', candidates: null, issueIds: [] })]);
    expect(only(rule('Prepare the test release', { anchor: { kind: 'fact', link: F.release.link }, offset: wd(5, 'before') }), ctx)).toEqual([expect.objectContaining({ on: '2027-06-15' })]);
    expect(gaveWay(F.release, ctx.settled)?.holds).toEqual({ date: '2027-06-22', clause: 'B.2' });
    // The fact that gives the date that holds gave way to nothing, and neither did another date of the same passage.
    for (const on of ['2027-06-22', '2027-08-03']) expect(gaveWay(fact('M4', 'B.2', on), ctx.settled)).toBeNull();
    // Settled on its own date, it stands.
    expect(gaveWay(F.release, [{ ...releaseIssue!, holds: { date: '2027-06-15', clause: '4.3' } }])).toBeNull();
  });

  it('takes no date from an answer that writes neither of the two, or both', () => {
    expect(dateThatHolds(releaseIssue!.quoteDates, [])).toBeNull();
    expect(dateThatHolds(releaseIssue!.quoteDates, ['2027-07-01'])).toBeNull();
    expect(dateThatHolds(releaseIssue!.quoteDates, ['2027-06-15', '2027-06-22'])).toBeNull();
  });

  it('takes no candidates from a gap issue, even when its quotes hold a date', () => {
    const hosting = fact('Hosting ready', 'B.5', '2027-05-15');
    const ready = rule('Confirm the hosting is ready', { anchor: { kind: 'fact', link: hosting.link }, offset: wd(5, 'before') });
    const [occurrence] = only(ready, context({ facts: [...Object.values(F), hosting] }));
    expect(occurrence).toMatchObject({ on: '2027-05-09', candidates: null, issueIds: [] }); // Thursday 13 May is the first working day before
  });

  it('takes no candidates for another date in the same passage: a rule counted from M5 keeps M5’s date', () => {
    // Annex B.2 holds M4, M5 and M6 in one passage; the open issue quotes M4's date and clause 4.3's.
    const m4 = fact('M4 Release for user acceptance testing', 'B.2', '2027-06-22');
    const m5 = fact('M5 User acceptance testing complete', 'B.2', '2027-08-03');
    const ctx = context({ facts: [...Object.values(F), m4, m5] });
    const handbook = rule('Operations handbook', { owedBy: 'supplier', anchor: { kind: 'fact', link: m5.link }, offset: wd(10) });
    expect(only(handbook, ctx)).toEqual([expect.objectContaining({ on: '2027-08-17', candidates: null, remindFrom: '2027-08-10', issueIds: [] })]);
    expect(calendarView([handbook], [], ctx).groups.later.find((r) => r.rule?.id === handbook.id)).toMatchObject({ issueIds: [] });
    // M4, whose date the issue quotes, still shows both.
    const prepare = rule('Prepare the test release', { anchor: { kind: 'fact', link: m4.link }, offset: wd(0) });
    expect(only(prepare, ctx)[0]).toMatchObject({ on: '2027-06-15', issueIds: [releaseIssue!.findingId] });
    expect(only(prepare, ctx)[0]!.candidates!.map((c) => c.date)).toEqual(['2027-06-15', '2027-06-22']);
  });

  it('shows the same candidates and issues whatever order the open issues come in', () => {
    const unclear: OpenIssue = { findingId: uuid(), title: 'What counts as the release', kind: 'ambiguity', spans: [{ passageId: 'passage-4.3', clause: '4.3' }], quoteDates: [] };
    const candidates = [
      { date: '2027-06-15', clause: '4.3', nonWorking: false },
      { date: '2027-06-22', clause: 'B.2', nonWorking: false },
    ];
    for (const issues of [[releaseIssue!, unclear], [unclear, releaseIssue!]]) {
      expect(only(R.release, context({ issues }))[0]).toMatchObject({ on: '2027-06-15', candidates, issueIds: [releaseIssue!.findingId, unclear.findingId] });
    }
    // Two issues whose quotes both hold dates: every date is a candidate, each once.
    const third: OpenIssue = { ...unclear, quoteDates: [{ date: '2027-06-29', clause: '4.3' }, { date: '2027-06-15', clause: '4.3' }] };
    for (const issues of [[releaseIssue!, third], [third, releaseIssue!]]) {
      const [release] = only(R.release, context({ issues }));
      expect(release!.candidates!.map((c) => c.date)).toEqual(['2027-06-15', '2027-06-22', '2027-06-29']);
      expect(release!.issueIds).toEqual([releaseIssue!.findingId, third.findingId].sort());
    }
  });

  it('dates the client’s test data from the plan task, and follows the task when it moves', () => {
    const testData = groups.later.find((r) => r.rule?.id === R.testData.id)!;
    expect(testData.occurrence).toMatchObject({ on: '2027-05-24', remindFrom: '2027-05-17', nonWorking: false });
    expect(weekdayOf('2027-05-24')).toBe(1); // Monday
    expect(testData.planTask).toEqual({ id: UAT, name: 'User acceptance testing', edge: 'start' });
    expect(testData.standsFor).toBeNull();
    expect(testData.sourceLabel).toEqual({ kind: 'clause', clause: '5.3' });
    const moved = context({ tasks: new Map([[UAT, { name: 'User acceptance testing', start: '2027-06-14', finish: '2027-07-30' }]]) });
    expect(only(R.testData, moved)[0]!.on).toBe('2027-05-31');
  });

  it('repeats the reports from the first date Layla typed, to the project’s finish', () => {
    expect(only(R.report).map((o) => o.on).slice(0, 4)).toEqual(['2027-03-11', '2027-03-25', '2027-04-08', '2027-04-22']);
    expect(only(R.report).at(-1)!.on).toBe('2027-08-26');
    expect(only(R.steering).map((o) => [o.on, o.nonWorking])).toEqual([
      ['2027-03-31', false],
      ['2027-04-30', true], // a Friday, flagged and never moved
      ['2027-05-31', false],
      ['2027-06-30', false],
      ['2027-07-31', true],
      ['2027-08-31', false],
    ]);
    expect(only(R.steering)[1]).toMatchObject({ remindFrom: '2027-04-22', issueIds: [rhythmsIssue!.findingId] });
    expect(only({ ...R.report, untilOn: '2027-04-08' }).map((o) => o.on)).toEqual(['2027-03-11', '2027-03-25', '2027-04-08']);
  });

  it('shows the first date of a repeating rule that starts after the project’s finish, and no repeats', () => {
    const late = { ...R.report, firstOn: '2027-09-02' };
    expect(only(late).map((o) => o.on)).toEqual(['2027-09-02']);
    expect(calendarView([late], [], context({ extra: [], events: [] })).groups.coming_up.map((r) => r.occurrence!.on)).toEqual(['2027-09-02']);
  });

  it('cannot date a repeating rule whose step is below one', () => {
    expect(only({ ...R.report, every: { n: 0, unit: 'weeks' } })).toEqual([expect.objectContaining({ on: null, ruleId: R.report.id })]);
  });

  it('lists event rules under When it happens, with the review of the delivered design', () => {
    expect(groups.when_it_happens.map((r) => [r.rule!.id, r.source, r.occurrence?.on ?? null])).toEqual([
      [R.review.id, 'rule', null],
      [R.review.id, 'review', '2027-03-24'],
      [R.change.id, 'rule', null],
      [R.breach.id, 'rule', null],
    ]);
    expect(groups.when_it_happens[1]!.occurrence).toMatchObject({ remindFrom: '2027-03-17', state: 'upcoming', subject: DELIVERY.subject });
    expect(groups.when_it_happens[2]!.sourceLabel).toEqual({ kind: 'clause', clause: '10.1' });
    expect(reviewDue('2027-03-10', R.review, cal)).toBe('2027-03-24');
    expect(addOffset('2027-03-10', R.change.offset!, cal)).toBe('2027-03-24'); // 10.1 for a request received on 10 March
  });

  it('dates the assessment of a change requested on 10 March from clause 10.1', () => {
    const request: RecordedEvent = { ruleId: R.change.id, on: '2027-03-10', subject: { kind: 'request', id: uuid(), label: 'Add Arabic discharge summaries' }, closed: false };
    const { groups } = calendarView(RULES, [], context({ events: [DELIVERY, request] }));
    const assessment = groups.when_it_happens.find((r) => r.rule?.id === R.change.id && r.occurrence !== null)!;
    expect(assessment).toMatchObject({ source: 'rule', sourceLabel: { kind: 'clause', clause: '10.1' }, occurrence: { on: '2027-03-24', remindFrom: '2027-03-17', subject: request.subject } });
    const assessed = calendarView(RULES, [], context({ today: '2027-03-25', events: [DELIVERY, { ...request, closed: true }] }));
    expect(assessed.groups.earlier.find((r) => r.rule?.id === R.change.id)!.occurrence!.mark).toEqual({ status: 'done', note: null, on: null });
  });

  it('keeps hours as a duration: an event in hours gives no date', () => {
    expect(only(R.breach, context({ events: [{ ...DELIVERY, ruleId: R.breach.id }] }))).toEqual([]);
  });

  it('lists confidentiality under Always applies', () => {
    expect(groups.always.map((r) => r.rule!.id)).toEqual([R.confidentiality.id]);
  });

  it('puts the payment due date in Later, flagged as not a working day', () => {
    const payment = groups.later.find((r) => r.source === 'payment')!;
    expect(payment.occurrence).toMatchObject({ on: '2027-04-24', nonWorking: true, remindFrom: '2027-04-15', state: 'upcoming', ruleId: null });
    expect(payment.occurrence!.subject).toEqual({ kind: 'payment', id: PAYMENT.id, label: 'Payment request 1' });
    expect(payment.month).toBe('2027-04');
  });

  it('orders Later by date and leaves Needs a date empty once every fact has a place', () => {
    const later = groups.later.map((r) => r.occurrence!.on!);
    expect(later).toEqual([...later].sort());
    expect(groups.needs_a_date).toEqual([]);
  });
});

describe('the states of a date as the weeks pass', () => {
  it('opens the review window a week before it ends, and moves it out of Coming up once it has passed', () => {
    const at = (today: string) => calendarView(RULES, [], context({ today }));
    // The reminder has not started, and the review is only the next date there is.
    expect(at('2027-03-16').groups.coming_up.map((r) => [r.source, r.occurrence!.state])).toEqual([['review', 'upcoming']]);
    const window = at('2027-03-17').groups.coming_up.find((r) => r.source === 'review')!;
    expect(window.occurrence).toMatchObject({ on: '2027-03-24', state: 'window' });
    expect(at('2027-03-24').groups.coming_up.find((r) => r.source === 'review')!.occurrence!.state).toBe('window');
    expect(at('2027-03-25').groups.passed.find((r) => r.source === 'review')!.occurrence!.state).toBe('passed');
    expect(at('2027-03-25').groups.coming_up.some((r) => r.source === 'review')).toBe(false);
    // Once the client answers, the review is done and has passed with an answer.
    const answered = calendarView(RULES, [], context({ today: '2027-03-25', events: [{ ...DELIVERY, closed: true }] }));
    expect(answered.groups.passed.some((r) => r.source === 'review')).toBe(false);
    expect(answered.groups.earlier.find((r) => r.source === 'review')!.occurrence!.mark).toEqual({ status: 'done', note: null, on: null });
  });

  it('shows a passed date as passed until it is marked, and a marked one under Earlier', () => {
    const may5 = calendarView(RULES, [], context({ today: '2027-05-05' }));
    const steering = (rows: readonly CalendarRow[]) => rows.filter((r) => r.rule?.id === R.steering.id).map((r) => [r.occurrence!.on, r.occurrence!.state]);
    expect(steering(may5.groups.passed)).toEqual([
      ['2027-03-31', 'passed'],
      ['2027-04-30', 'passed'],
    ]);
    const marked = calendarView(RULES, [], context({ today: '2027-05-05', marks: [{ ruleId: R.steering.id, occursOn: '2027-04-30', status: 'done', note: 'Sent on 29 April' }] }));
    expect(steering(marked.groups.passed)).toEqual([['2027-03-31', 'passed']]);
    expect(marked.groups.earlier.find((r) => r.rule?.id === R.steering.id && r.occurrence?.on === '2027-04-30')!.occurrence).toMatchObject({
      state: 'marked',
      mark: { status: 'done', note: 'Sent on 29 April' },
    });
  });

  it('keeps a payment due on 15 May out of its window until 6 May', () => {
    const due = { ...PAYMENT, on: '2027-05-15' };
    const state = (today: string) => calendarView([], [], context({ today, extra: [due] }));
    expect(state('2027-05-05').groups.coming_up[0]!.occurrence!.state).toBe('upcoming');
    expect(state('2027-05-06').groups.coming_up[0]!.occurrence!.state).toBe('window');
  });

  it('marks a date done or not needed, and an earlier one keeps its place', () => {
    const marks = [
      { ruleId: R.sponsor.id, occursOn: '2027-01-17', status: 'done' as const, note: null },
      { ruleId: R.environments.id, occursOn: '2027-02-07', status: 'not_needed' as const, note: 'Access was given before the contract' },
    ];
    const { groups } = calendarView(RULES, [], context({ marks }));
    expect(dates(groups.earlier).map(([, on]) => on)).toEqual(['2027-01-17', '2027-02-07', '2027-02-24']);
    expect(groups.earlier.map((r) => r.occurrence!.state)).toEqual(['marked', 'marked', 'earlier']);
  });

  it('shows a plan milestone that is late as passed, and a done one under Earlier', () => {
    const milestone: ExtraDate = { source: 'plan', id: M2, on: '2027-03-07', label: 'Solution design accepted', owedBy: 'supplier', sourceLabel: { kind: 'plan', taskName: 'Solution design accepted' }, done: false, doneOn: null, remindDays: 5 };
    expect(calendarView([], [], context({ extra: [milestone] })).groups.passed[0]).toMatchObject({ source: 'plan', occurrence: { state: 'passed' } });
    expect(calendarView([], [], context({ extra: [{ ...milestone, done: true }] })).groups.earlier[0]).toMatchObject({ source: 'plan', occurrence: { state: 'marked' } });
  });

  it('gives a done milestone the day it was done beside the day it was due, and none when no day is recorded', () => {
    const goLive = (over: Partial<ExtraDate>) => calendarView([], [], context({ extra: [extra({ on: '2026-09-30', label: 'Go-live', done: true, ...over })] })).groups.earlier[0]!.occurrence;
    expect(goLive({ doneOn: '2026-10-28' })).toMatchObject({ on: '2026-09-30', mark: { status: 'done', on: '2026-10-28' } });
    expect(goLive({})).toMatchObject({ on: '2026-09-30', mark: { status: 'done', on: null } });
  });

  it('never shows a milestone delivered and waiting for its party as passed, and asks no reminder of it', () => {
    const delivered = { on: '2027-03-05', daysAfter: 0, to: 'client' as const };
    const past = calendarView([], [], context({ extra: [extra({ delivered })] })).groups;
    expect(past.passed).toEqual([]);
    expect(past.earlier[0]).toMatchObject({ occurrence: { on: '2027-03-07', state: 'marked', mark: null, delivered } });
    // Delivered ahead of its date, it keeps its place under Later, and is not the next thing coming up.
    const ahead = calendarView([], [], context({ extra: [extra({ on: '2027-04-30', delivered })] })).groups;
    expect([ahead.coming_up, ahead.later.map((r) => r.occurrence!.state)]).toEqual([[], ['marked']]);
    // Sent back, the delivery does not stand: it is passed again.
    expect(calendarView([], [], context({ extra: [extra({ delivered: null })] })).groups.passed).toHaveLength(1);
    // Accepted, it is done.
    expect(calendarView([], [], context({ extra: [extra({ done: true, doneOn: '2027-03-05', delivered: null })] })).groups.earlier[0]!.occurrence!.mark!.status).toBe('done');
  });

  const extra = (over: Partial<ExtraDate>): ExtraDate => ({ source: 'plan', id: uuid(), on: '2027-03-07', label: 'Solution design accepted', owedBy: 'supplier', sourceLabel: { kind: 'plan', taskName: 'Solution design accepted' }, done: false, doneOn: null, remindDays: 5, ...over });

  it('keeps a date gone by out of Coming up, and a date due today in it', () => {
    const { groups } = calendarView([], [], context({ extra: [extra({}), extra({ on: '2027-03-10', label: 'Due today' })] }));
    expect(groups.passed.map((r) => [r.label, r.group])).toEqual([['Solution design accepted', 'passed']]);
    expect(groups.coming_up.map((r) => [r.label, r.occurrence!.state])).toEqual([['Due today', 'window']]);
  });

  it('starts Coming up with the next date when no reminder has started, and leaves the rest under Later', () => {
    const next = [extra({}), extra({ on: '2027-08-31', label: 'Go-live' }), extra({ on: '2027-04-30', label: 'Integration complete' })];
    const view = calendarView([], [], context({ extra: next }));
    expect(view.groups.coming_up.map((r) => [r.label, r.group, r.occurrence!.state])).toEqual([['Integration complete', 'coming_up', 'upcoming']]);
    expect(view.groups.later.map((r) => r.label)).toEqual(['Go-live']);
    // Plan's home, Today and All my projects read the two groups together, each row saying which it is in.
    expect(comingUp(view).map((r) => [r.group, r.label])).toEqual([['passed', 'Solution design accepted'], ['coming_up', 'Integration complete']]);
    // A next date that is already marked is not what comes next.
    expect(calendarView([], [], context({ extra: [extra({ on: '2027-04-30', done: true })] })).groups.coming_up).toEqual([]);
  });

  it('says both dates while the contract gives two, and which issue is open', () => {
    const two = extra({
      on: '2027-06-15', label: 'Release for user acceptance testing', issueIds: [releaseIssue!.findingId],
      candidates: [{ date: '2027-06-15', clause: '4.3' }, { date: '2027-06-19', clause: 'B.2', document: 'Annex B' }],
    });
    const row = calendarView([], [], context({ extra: [two] })).groups.coming_up[0]!;
    expect(row.issueIds).toEqual([releaseIssue!.findingId]);
    expect(row.occurrence).toMatchObject({
      on: '2027-06-15', issueIds: [releaseIssue!.findingId], remindFrom: '2027-06-08',
      candidates: [{ date: '2027-06-15', clause: '4.3', nonWorking: false }, { date: '2027-06-19', clause: 'B.2', document: 'Annex B', nonWorking: true }],
    });
  });

  describe('a contract date that a confirmed rule gives and the plan carries too', () => {
    const inPlan = extra({ on: '2027-06-15', label: 'Release for user acceptance testing', sourceLabel: { kind: 'written', source: 'Clause 4.3' } });
    const both = (plan: ExtraDate, over: Partial<DueContext> = {}, from: DueRule = R.release) =>
      Object.values(calendarView([from], [], context({ events: [], extra: [plan], ...over })).groups).flat().map((r) => [r.source, r.group, r.planTask?.id ?? null]);

    it('stands once, as the rule’s row, with the plan’s task to open from it', () => {
      expect(both(inPlan)).toEqual([['rule', 'coming_up', inPlan.id]]);
      // What draws the plan's own milestones finds this one by the row it stands in.
      expect(calendarView([R.release], [], context({ events: [], extra: [inPlan] })).groups.coming_up[0]!.standsFor).toEqual({ id: inPlan.id, name: inPlan.label });
      // Settled in the contract, and both dates still kept in the plan until the manager keeps one: the page says one thing.
      const kept = { ...inPlan, candidates: [{ date: '2027-06-15', clause: '4.3' }, { date: '2027-06-22', clause: 'B.2', document: 'Annex B' }] };
      const [row] = calendarView([R.release], [], context({ events: [], issues: [], extra: [kept] })).groups.coming_up;
      expect(row!.occurrence).toMatchObject({ on: '2027-06-15', candidates: null, issueIds: [] });
    });

    it('says the day the plan’s task was done once both are done', () => {
      const marks = [{ ruleId: R.release.id, occursOn: '2027-06-15', status: 'done' as const, note: null }];
      const rows = Object.values(calendarView([R.release], [], context({ events: [], marks, extra: [{ ...inPlan, done: true, doneOn: '2027-06-18' }] })).groups).flat();
      expect(rows.map((r) => [r.source, r.occurrence!.on, r.occurrence!.mark])).toEqual([['rule', '2027-06-15', { status: 'done', note: null, on: '2027-06-18' }]]);
    });

    it('goes with one task of the plan, and a second on the same clause and day keeps its own row', () => {
      const handover = { ...inPlan, id: uuid(), label: 'Handover of the source code' };
      const rows = (extras: ExtraDate[]) =>
        Object.values(calendarView([R.release], [], context({ events: [], extra: extras })).groups).flat().map((r) => [r.source, r.label, r.planTask?.name ?? null]);
      const each = [['plan', handover.label, null], ['rule', R.release.label, inPlan.label]];
      // Whichever the plan lists first, the rule's row goes with the task named as it is.
      expect(rows([inPlan, handover]).sort()).toEqual(each);
      expect(rows([handover, inPlan]).sort()).toEqual(each);
      // With one task alone on that clause and day the rule's row takes it, and names it.
      expect(rows([handover])).toEqual([['rule', R.release.label, handover.label]]);
    });

    it('stands twice where the two differ: another day, another clause, done in the plan alone, marked on the calendar alone, or late in the plan alone', () => {
      expect(both({ ...inPlan, on: '2027-06-22' })).toHaveLength(2);
      expect(both({ ...inPlan, sourceLabel: { kind: 'written', source: 'Annex B, M4' } })).toHaveLength(2);
      expect(both({ ...inPlan, done: true })).toHaveLength(2);
      expect(both(inPlan, { marks: [{ ruleId: R.release.id, occursOn: '2027-06-15', status: 'done', note: null }] })).toHaveLength(2);
      // The rule was confirmed after its date, so it is only on record; the plan's piece is still not done.
      expect(both(inPlan, { today: '2027-07-01' }, { ...R.release, confirmedOn: '2027-06-20' })).toEqual([['plan', 'passed', null], ['rule', 'earlier', null]]);
    });
  });

  it('limits Coming up on the Overview to five, the earliest first', () => {
    const many = Array.from({ length: 7 }, (_, i): ExtraDate => ({ ...PAYMENT, id: uuid(), on: `2027-03-1${i}`, label: `Payment ${i}` }));
    const rows = comingUp(calendarView([], [], context({ today: '2027-03-10', extra: many })));
    expect(rows.map((r) => r.label)).toEqual(['Payment 0', 'Payment 1', 'Payment 2', 'Payment 3', 'Payment 4']);
  });
});

describe('when a source changes or disappears', () => {
  it('keeps a changed fact’s date and reminder, and says to check it again', () => {
    const corrected = { ...F.start, hash: hash('b') };
    const ctx = context({ facts: [...Object.values(F).filter((f) => f !== F.start), corrected] });
    expect(only(R.sponsor, ctx)[0]).toMatchObject({ on: '2027-01-17', linkState: 'changed' });
    expect(anchorDate(R.sponsor, ctx)).toMatchObject({ on: '2027-01-10', linkState: 'changed' });
  });

  it('moves a rule whose fact is gone to Needs a date, needing a new source', () => {
    const ctx = context({ facts: Object.values(F).filter((f) => f !== F.start) });
    const { groups } = calendarView([R.sponsor], [], ctx);
    expect(groups.needs_a_date).toHaveLength(1);
    expect(groups.needs_a_date[0]).toMatchObject({ needs: 'source', linkState: 'gone', occurrence: { on: null, linkState: 'gone' } });
    expect(groups.earlier).toEqual([]);
  });

  it('says to check again, and links an open issue, on rows with no date', () => {
    const facts = Object.values(F).map((f) => (f === F.confidentiality || f === F.silence ? { ...f, hash: hash('b') } : f));
    const unclear: OpenIssue = { findingId: uuid(), title: 'How long confidentiality lasts', kind: 'ambiguity', spans: [{ passageId: 'passage-13.1', clause: '13.1' }], quoteDates: [] };
    const { groups } = calendarView(RULES, [], context({ facts, issues: [...ISSUES, unclear] }));
    expect(groups.always).toEqual([expect.objectContaining({ occurrence: null, linkState: 'changed', issueIds: [unclear.findingId] })]);
    // Clause 7.3, the silence clause of the review rule, was corrected: the rule row and its review both say so.
    const review = groups.when_it_happens.filter((r) => r.rule?.id === R.review.id);
    expect(review.map((r) => [r.source, r.linkState])).toEqual([
      ['rule', 'changed'],
      ['review', 'changed'],
    ]);
    expect(groups.when_it_happens.find((r) => r.rule?.id === R.breach.id)).toMatchObject({ linkState: 'current', issueIds: [] });
    // An open issue citing the silence clause is linked from the review rule.
    const silenceIssue: OpenIssue = { ...unclear, findingId: uuid(), spans: [{ passageId: 'passage-7.3', clause: '7.3' }] };
    const linked = calendarView([R.review], [], context({ issues: [silenceIssue] }));
    expect([...linked.groups.when_it_happens, ...linked.groups.coming_up].filter((r) => r.rule?.id === R.review.id).map((r) => r.issueIds)).toEqual([[silenceIssue.findingId], [silenceIssue.findingId]]);
  });

  it('links an open issue on a fact with no rule yet', () => {
    const { groups } = calendarView([], [{ fact: F.report.link, kind: 'obligation', owedBy: 'supplier', clause: '6.2' }], context());
    expect(groups.needs_a_date[0]).toMatchObject({ source: 'fact', linkState: 'current', issueIds: [rhythmsIssue!.findingId] });
  });

  it('needs a new anchor when the plan task was deleted', () => {
    const deleted = { ...R.testData, anchor: { kind: 'task_start' as const, taskId: null } };
    expect(calendarView([deleted], [], context()).groups.needs_a_date[0]).toMatchObject({ needs: 'anchor', occurrence: { on: null } });
    const missing = { ...R.testData, anchor: { kind: 'task_start' as const, taskId: uuid() } };
    expect(calendarView([missing], [], context()).groups.needs_a_date[0]).toMatchObject({ needs: 'anchor' });
  });

  it('needs a date when what it counts from has none', () => {
    const fromDesign = rule('Ten days after the design', { anchor: { kind: 'fact', link: F.design.link }, offset: wd(10) });
    expect(calendarView([fromDesign], [], context()).groups.needs_a_date[0]).toMatchObject({ needs: 'date' });
  });

  it('lists facts with no rule yet under Needs a date, first', () => {
    const { groups } = calendarView([R.design], [{ fact: F.testData.link, kind: 'obligation', owedBy: 'client', clause: '5.3' }], context());
    expect(groups.needs_a_date).toEqual([
      expect.objectContaining({ source: 'fact', needs: 'rule', rule: null, label: F.testData.link.label, owedBy: 'client', sourceLabel: { kind: 'clause', clause: '5.3' } }),
    ]);
  });

  it('leaves out rules that are stopped or kept off the calendar', () => {
    const stopped = { ...R.report, status: 'stopped' as const };
    const off = { ...R.design, status: 'off_calendar' as const, mode: null };
    const { groups } = calendarView([stopped, off], [], context({ extra: [], events: [] }));
    expect(Object.values(groups).flat()).toEqual([]);
    expect(only(stopped)).toEqual([]);
  });

  it('names the person who entered a rule of their own', () => {
    const own = rule('Monthly call with the hosting company', { source: 'manager', mode: 'repeats', every: { n: 1, unit: 'months' }, firstOn: '2027-04-05', owedBy: 'supplier' });
    expect(calendarView([own], [], context()).groups.later.find((r) => r.rule?.id === own.id)!.sourceLabel).toEqual({ kind: 'manager', personName: 'Layla Haddad' });
  });

  it('counts from a date the manager typed', () => {
    const typed = rule('Hand over the site', { anchor: { kind: 'date', on: '2027-04-01' }, offset: wd(3) });
    expect(only(typed)[0]!.on).toBe('2027-04-06');
  });
});

describe('proposing a rule from a confirmed fact', () => {
  const anchors = [
    { link: F.start.link, title: 'Start Date', date: '2027-01-10' },
    { link: F.release.link, title: 'Release for user acceptance testing', date: '2027-06-15' },
  ];
  const obligation = (f: { link: FactLink }, fields: Record<string, unknown>) => ({ link: f.link, kind: 'obligation' as const, fields });

  it('matches "the Start Date" to the milestone "Start Date" exactly', () => {
    const p = proposeRule(obligation(F.sponsor, { owedBy: 'client', dueRule: 'Within five working days of the Start Date', recurrence: null }), 'en', anchors);
    expect(p).toMatchObject({ anchorMatched: 'exact_title', conflict: null, unread: [], basis: ['Within five working days of the Start Date'] });
    expect(p.rule).toMatchObject({ mode: 'once', offset: wd(5), anchor: { kind: 'fact', link: F.start.link }, owedBy: 'client', source: 'fact', fact: F.sponsor.link, remindDays: 5 });
  });

  it('leaves the anchor empty when the words are not a title, such as "testing starts", and says so', () => {
    const near = [
      ...anchors,
      { link: F.environments.link, title: 'User acceptance testing', date: '2027-06-07' },
      { link: F.design.link, title: 'Start of testing', date: '2027-06-07' },
      { link: F.testData.link, title: 'Testing', date: null },
    ];
    const p = proposeRule(obligation(F.testData, { owedBy: 'client', dueRule: 'At least ten working days before testing starts', recurrence: null }), 'en', near);
    expect(p.anchorMatched).toBeNull();
    expect(p.rule.anchor).toBeUndefined();
    expect(p.rule).toMatchObject({ mode: 'once', offset: wd(10, 'before') });
    expect(p.unread).toEqual(['testing starts']);
  });

  it('reports the words after the anchor that it could not read', () => {
    const p = proposeRule(obligation(F.report, { owedBy: 'supplier', dueRule: 'Within five working days of the Start Date and monthly thereafter' }), 'en', anchors);
    expect(p).toMatchObject({ anchorMatched: 'exact_title', unread: ['and monthly thereafter'], basis: ['Within five working days of the Start Date'] });
    const or = proposeRule(obligation(F.sponsor, { owedBy: 'client', dueRule: 'Within 5 days of the Start Date or 10 days of signature' }), 'en', anchors);
    expect(or.unread).toEqual(['or 10 days of signature']);
  });

  it('never matches an anchor that two facts share', () => {
    const twice = [...anchors, { link: F.design.link, title: 'the start date', date: null }];
    const p = proposeRule(obligation(F.sponsor, { owedBy: 'client', dueRule: 'Within five working days of the Start Date' }), 'en', twice);
    expect(p.anchorMatched).toBeNull();
    expect(p.unread).toEqual(['the Start Date']);
  });

  it('dates a deliverable by its own date, or by a rule after the Start Date', () => {
    const release = proposeRule({ link: F.release.link, kind: 'deliverable', fields: { title: 'Release', dueDate: '2027-06-15', dueRule: null } }, 'en', anchors);
    expect(release.rule).toMatchObject({ mode: 'once', anchor: { kind: 'fact', link: F.release.link }, offset: { n: 0, unit: 'calendar_days', direction: 'after' }, owedBy: 'supplier' });
    expect(release).toMatchObject({ basis: ['2027-06-15'], unread: [] });
    // A due rule beside the date is not combined with it: it is shown as unread.
    const both = proposeRule({ link: F.release.link, kind: 'deliverable', fields: { title: 'Release', dueDate: '2027-06-15', dueRule: '45 days after the Start Date' } }, 'en', anchors);
    expect(both).toMatchObject({ basis: ['2027-06-15'], unread: ['45 days after the Start Date'], rule: { anchor: { kind: 'fact', link: F.release.link } } });
    const design = proposeRule({ link: F.design.link, kind: 'deliverable', fields: { title: 'Design', dueDate: null, dueRule: '45 days after the Start Date' } }, 'en', anchors);
    expect(design.rule).toMatchObject({ mode: 'once', offset: { n: 45, unit: 'calendar_days', direction: 'after' }, anchor: { kind: 'fact', link: F.start.link } });
    const handbook = proposeRule({ link: F.design.link, kind: 'deliverable', fields: { title: 'Operations handbook', dueDate: null, dueRule: null } }, 'en', anchors);
    expect(handbook).toMatchObject({ basis: [], unread: [], anchorMatched: null });
    expect(handbook.rule.mode).toBeUndefined();
  });

  it('proposes repeats, events and duties that always apply', () => {
    expect(proposeRule(obligation(F.report, { owedBy: 'supplier', dueRule: null, recurrence: 'Every two weeks' }), 'en', anchors).rule).toMatchObject({ mode: 'repeats', every: { n: 2, unit: 'weeks' } });
    const review = proposeRule(obligation(F.review, { owedBy: 'client', dueRule: 'Within ten working days of receipt', noticeDays: 10 }), 'en', anchors);
    expect(review.rule).toMatchObject({ mode: 'on_event', event: 'delivery', offset: wd(10), onSilence: 'nothing' });
    expect(review.notice).toEqual({ days: 10, fits: 'matches' });
    expect(proposeRule(obligation(F.confidentiality, { owedBy: 'both', dueRule: 'During the agreement and for five years after' }), 'en', anchors).rule).toMatchObject({ mode: 'ongoing', owedBy: 'both' });
  });

  it('reads an Arabic fact against Arabic titles, dropping the article', () => {
    const arabic = [{ link: F.start.link, title: 'البدء', date: '2027-01-10' }];
    const p = proposeRule(obligation(F.sponsor, { owedBy: 'client', dueRule: 'خلال خمسة أيام عمل من البدء' }), 'ar', arabic);
    expect(p.anchorMatched).toBe('exact_title');
    expect(p.rule.anchor).toEqual({ kind: 'fact', link: F.start.link });
  });

  it('checks the due rule against the fact’s notice period', () => {
    const review = (fields: Record<string, unknown>) => proposeRule(obligation(F.review, { owedBy: 'client', ...fields }), 'en', anchors);
    expect(review({ dueRule: 'Within two weeks of receipt', noticeDays: 14 })).toMatchObject({ conflict: null, notice: { days: 14, fits: 'matches' }, rule: { offset: { n: 2, unit: 'weeks' } } });
    expect(review({ dueRule: 'Within ten working days of receipt', noticeDays: null }).notice).toBeNull();
    // Two numbers for one period: nothing is proposed, and the manager sees both.
    const differs = review({ dueRule: 'Within ten working days of receipt', noticeDays: 15 });
    expect(differs).toMatchObject({ conflict: 'notice_period_differs', notice: { days: 15, fits: 'differs' }, basis: [], unread: ['Within ten working days of receipt'] });
    expect(differs.rule.mode).toBeUndefined();
    expect(differs.rule.offset).toBeUndefined();
    expect(review({ dueRule: 'Within one month of receipt', noticeDays: 30 })).toMatchObject({ conflict: 'notice_period_differs' });
    // A notice period alone proposes nothing: its unit and what it counts from are the manager's to choose.
    const alone = review({ dueRule: null, noticeDays: 10 });
    expect(alone).toMatchObject({ conflict: null, notice: { days: 10, fits: 'unused' }, basis: [], unread: [] });
    expect(alone.rule.offset).toBeUndefined();
    expect(review({ dueRule: 'As agreed by the steering committee', noticeDays: 10 })).toMatchObject({ notice: { fits: 'unused' }, unread: ['As agreed by the steering committee'] });
  });

  it('proposes nothing from "ten (11)" and says why', () => {
    const p = proposeRule(obligation(F.review, { owedBy: 'client', dueRule: 'Within ten (11) working days of receipt' }), 'en', anchors);
    expect(p).toMatchObject({ conflict: 'word_digit_mismatch', basis: [], unread: ['Within ten (11) working days of receipt'] });
    expect(p.rule.mode).toBeUndefined();
    expect(p.rule.offset).toBeUndefined();
  });

  it('leaves a second reading for the manager rather than combining the two', () => {
    const p = proposeRule(obligation(F.report, { owedBy: 'supplier', recurrence: 'Monthly', dueRule: 'Within five working days of the Start Date' }), 'en', anchors);
    expect(p.rule).toMatchObject({ mode: 'repeats', every: { n: 1, unit: 'months' } });
    expect(p.rule.offset).toBeUndefined();
    expect(p.unread).toEqual(['Within five working days of the Start Date']);
  });

  it('proposes no rhythm when a word before it changes its meaning', () => {
    for (const recurrence of ['bi-weekly', 'Bi-weekly', 'twice monthly', 'مرتين شهريًا']) {
      const p = proposeRule(obligation(F.report, { owedBy: 'supplier', dueRule: null, recurrence }), 'en', anchors);
      expect(p).toMatchObject({ basis: [], unread: [recurrence], conflict: null });
      expect(p.rule.mode).toBeUndefined();
      expect(p.rule.every).toBeUndefined();
    }
  });

  it('leaves the event and the anchor for the manager when the receipt is of something else', () => {
    const p = proposeRule(obligation(F.review, { owedBy: 'supplier', dueRule: 'Within ten (10) working days of receipt of a change request' }), 'en', anchors);
    expect(p).toMatchObject({ basis: ['Within ten (10) working days of'], unread: ['receipt of a change request'], anchorMatched: null, rule: { offset: wd(10) } });
    expect(p.rule.mode).toBeUndefined();
    expect(p.rule.event).toBeUndefined();
    expect(p.rule.anchor).toBeUndefined();
  });

  it('reads a field written in the other language than the contract’s', () => {
    const english = proposeRule(obligation(F.sponsor, { owedBy: 'client', dueRule: 'Within five working days of the Start Date' }), 'ar', anchors);
    expect(english).toMatchObject({ anchorMatched: 'exact_title', unread: [], rule: { mode: 'once', offset: wd(5), anchor: { kind: 'fact', link: F.start.link } } });
    const arabic = proposeRule(obligation(F.report, { owedBy: 'supplier', recurrence: 'كل أسبوعين' }), 'en', anchors);
    expect(arabic).toMatchObject({ unread: [], rule: { mode: 'repeats', every: { n: 2, unit: 'weeks' } } });
    // Phrases of both languages: read in the contract's language, and the other phrase is reported.
    const mixed = proposeRule(obligation(F.report, { owedBy: 'supplier', recurrence: 'Every two weeks (كل شهر)' }), 'en', anchors);
    expect(mixed).toMatchObject({ basis: ['Every two weeks'], unread: ['كل شهر'], rule: { every: { n: 2, unit: 'weeks' } } });
  });
});
