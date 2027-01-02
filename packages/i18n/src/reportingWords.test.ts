import { describe, expect, it } from 'vitest';
import { budgetForecast } from '../../domain/src/budgetForecast';
import { finishForecast } from '../../domain/src/forecast';
import { validateQuery } from '../../domain/src/reportCatalogue';
import { firstStatusAhead, foreseeStatus, projectStatus, STATUS_HOLDS, STATUS_RULE, type StatusEvidence } from '../../domain/src/status';
import { planId, seedEvidence, seedProject } from '../../domain/src/test/seedProject';
import { ISOLATE_END, ISOLATE_START } from './format';
import { ar, en, type Locale } from './index';
import { aheadSaid, type ChangeAhead } from './reportHomeWords';
import {
  budgetWords,
  contractSource,
  behindUpdatedLine,
  countsFromLine,
  datesWhole,
  firstStatusLines,
  forecastMethod,
  forecastSentence,
  forecastTitle,
  projectStatusWord,
  noBreak,
  reasonLines,
  refusalLines,
  ruleWording,
  trendTooFewLine,
  updatedLine,
  weekdayDate,
  type FirstStatusForWords,
} from './reportingWords';

const SAR = { currency: 'SAR', digits: 2 };
/** Arabic text with its isolating marks taken out, to compare with the words as written. */
const plain = (text: string) => text.replaceAll(ISOLATE_START, '').replaceAll(ISOLATE_END, '');

/** Jabal Sahr clinics booking (docs/reports-and-sponsor.md section 18.2), as the status tests build it. */
function jabalSahr(): StatusEvidence {
  const task = (id: string, name: string, duration: number, extra: object = {}) => ({
    id,
    parentId: null,
    position: 0,
    name,
    duration,
    mode: 'auto' as const,
    manualStart: null,
    constraintType: 'ASAP' as const,
    constraintDate: null,
    deadline: null,
    deadlineSource: null,
    altDeadline: null,
    altDeadlineSource: null,
    percentComplete: 0,
    status: 'not_started' as const,
    owedToParty: false,
    ...extra,
  });
  const fs = (a: string, b: string) => ({ id: `${a}>${b}`, predecessorId: a, successorId: b, type: 'FS' as const, lag: 0, lagUnit: 'd' as const });
  return {
    schedule: {
      startsOn: '2027-02-01',
      finishesOn: '2027-06-30',
      calendar: { workingWeekdays: [0, 1, 2, 3, 4], holidays: [] },
      tasks: [
        task('load', 'Load the clinic list', 10, { constraintType: 'SNET', constraintDate: '2027-03-01', percentComplete: 70, status: 'in_progress' }),
        task('loaded', 'Clinic list loaded', 0, { deadline: '2027-03-14', deadlineSource: 'Clause 3.2' }),
        task('booking', 'Open booking to patients', 20),
        task('live', 'Booking live', 0, { deadline: '2027-06-30', deadlineSource: 'Clause 3.4' }),
      ],
      links: [fs('load', 'loaded'), fs('loaded', 'booking'), fs('booking', 'live')],
      baseline: null,
    },
    accepted: [],
    duties: [],
    payments: [],
    budget: null,
    confidence: [],
  };
}

describe('the status words', () => {
  it('name the three statuses, with one word for at risk whether a project or a commitment is', () => {
    expect([projectStatusWord('en', 'on_track'), projectStatusWord('en', 'at_risk'), projectStatusWord('en', 'off_track')]).toEqual(['On track', 'At risk', 'Off track']);
    expect([projectStatusWord('ar', 'on_track'), projectStatusWord('ar', 'at_risk'), projectStatusWord('ar', 'off_track')]).toEqual(['في المسار الصحيح', 'معرّض للخطر', 'خارج المسار']);
    expect(ar.confidence.at_risk).toBe(ar.reporting.status.words.at_risk);
  });

  it('say since when, and when it was updated, in the project’s time zone', () => {
    expect(updatedLine('en', '2027-03-10T06:00:00Z', 'Asia/Riyadh')).toBe('Last changed 10 March 2027, 09:00');
    expect(updatedLine('ar', '2027-03-10T06:00:00Z', 'Asia/Riyadh')).toBe('آخر تغيير في 10 مارس 2027، 09:00');
    expect(behindUpdatedLine('en', '2027-03-10T06:00:00Z', 'Asia/Riyadh')).toBe('The dates and reasons behind it last changed 10 March 2027, 09:00');
    expect([null, { days: 0, of: 10 }].map((held) => countsFromLine('en', '2027-03-24', held))).toEqual(Array(2).fill('Counts from 24 March 2027 if it still holds.'));
    expect([1, 3].map((days) => countsFromLine('en', '2027-03-24', { days, of: 10 }))).toEqual(['Counts from 24 March 2027 if it still holds: 1 of 10 working days so far.', 'Counts from 24 March 2027 if it still holds: 3 of 10 working days so far.']);
    expect([1, 2, 3].map((days) => countsFromLine('ar', '2027-03-24', { days, of: 10 }))).toEqual(['ومضى منه يوم عمل واحد', 'ومضى منه يوما عمل', 'ومضت منه 3 أيام عمل'].map((so) => `يُحتسب من 24 مارس 2027 إذا استمر، ${so} من أصل 10.`));
  });
});

describe('the seeded patient portal on 10 March 2027', () => {
  it('reads At risk since 8 March 2027, for the reason of section 9.8, with the two reasons not counting yet', async () => {
    const seed = await seedProject();
    const r = projectStatus({ day: '2027-03-10', evidence: seedEvidence(seed), previous: null });
    expect(reasonLines('en', r.reasons[0]!, 'sponsor', { money: SAR })).toEqual(['Solution design accepted was due on 7 March 2027 (Annex B, M2) and is not done or accepted.']);
    expect(plain(reasonLines('ar', r.reasons[0]!, 'sponsor', { money: SAR })[0]!)).toBe('كان موعد Solution design accepted في 7 مارس 2027 (الملحق ب، M2)، ولم يُنجَز ولم يُقبَل بعد.');
    expect(r.building.flatMap((b) => reasonLines('en', b, 'manager', { money: SAR }))).toEqual([
      'The likely finish at the pace so far, 8 December 2027, has been after the contract date, 31 August 2027, since 10 March 2027.',
      'Since 10 March 2027, the work would cost SAR\u00a03,908,653.85 if costs carry on as they have so far, above the budget of SAR\u00a03,600,000.',
    ]);
    // Team members and observers read the cost reason without an amount.
    expect(reasonLines('en', r.building[1]!, 'other', { money: SAR })).toEqual(['Since 10 March 2027, the work would cost more than the budget if costs carry on as they have so far.']);
  });

  it('forecasts "Likely to finish on 8 December 2027 at the pace so far; 26 September 2027 if the rest goes to plan." (section 6.4)', async () => {
    const seed = await seedProject();
    const f = finishForecast(seed.schedule, seed.plan.today);
    expect(forecastSentence('en', f, 'other')).toBe('Likely to finish on 8 December 2027 at the pace so far; 26 September 2027 if the rest goes to plan. The contract date is 31 August 2027 (Clause 4.4).');
    expect(forecastTitle('en', f, 'manager')).toBe('Likely to finish on 8 December 2027 at the pace so far, after the contract date.');
    expect(forecastTitle('ar', f, 'manager')).toBe('يُتوقَّع الانتهاء في 8 ديسمبر 2027 بالوتيرة الحالية، بعد موعد العقد.');
    expect(plain(forecastSentence('ar', f, 'other'))).toBe('موعد الانتهاء المتوقَّع 8 ديسمبر 2027 بالوتيرة الحالية، أو 26 سبتمبر 2027 إذا سار باقي العمل وفق الخطة. وموعد العقد 31 أغسطس 2027 (البند 4.4).');
    const method = forecastMethod('en', f, seed.schedule.calendar)!;
    expect(method.likelyBody).toBe('Of the 50 days of work planned by today, 36.5 got done. At that pace, the 142 working days left take 195 working days.');
    // Work that was freed owes only the days since, and how the pace is counted says so in both languages (E180).
    expect(method.paceBody).toBe(
      'The pace counts the work that was free to go ahead since the baseline was saved on 1 December 2026. Work that waits for something unfinished is left out, and work that no longer waits counts only from the day it could go ahead, because the date to plan already counts the delay before that.',
    );
    expect(plain(forecastMethod('ar', f, seed.schedule.calendar)!.paceBody)).toContain('أما العمل الذي لم يعد ينتظر فلا يُحتسب إلا من اليوم الذي صار فيه متاحًا للتنفيذ، لأن الموعد المحسوب إذا سار باقي العمل وفق الخطة يشمل أصلًا ما سبق ذلك من تأخّر.');
    expect(method.earliest).toBe('If the rest goes to plan: 26 September 2027.');
    // A sponsor reads it too, and has no such button: what the date assumes is said, not the command that would do it.
    expect(method.earliestBody).toBe('The unfinished work starts from today, and the rest of the plan stays as it is.');
    expect(method.basis).toBe('Worked out from the baseline saved on 1 December 2026, the Schedule as it is today, the progress recorded on each task, and the project calendar: Sunday to Thursday, with no holidays entered.');
    expect(forecastMethod('ar', f, seed.schedule.calendar)!.likelyBody).toBe('كان المخطط حتى اليوم 50 يوم عمل، وأُنجز منه 36.5. وبهذه الوتيرة تحتاج أيام العمل المتبقية، وعددها 142، إلى 195 يوم عمل.');
    // Where as much got done as was planned, the rest isn't stretched, and no pace is spoken of.
    const kept = { ...f, pace: { ...f.pace!, doneDays: 52, value: 1 } };
    expect(forecastMethod('en', kept, seed.schedule.calendar)!.likelyBody).toBe('By today 50 days of work were planned and 52 got done, so the rest is counted as planned.');
  });

  it('says what the dates follow on work in sprints with steps of its own beside it, and what is awaited while it is too early', async () => {
    const seed = await seedProject();
    const f = { ...finishForecast(seed.schedule, seed.plan.today), agile: { releases: [{ case: 'forecast' }], tooEarly: [] as ('releases' | 'pace')[] } };
    const method = forecastMethod('en', f, seed.schedule.calendar)!;
    expect(method.likelyBody).toBe('Of the 50 days of work planned by today in step-by-step work, 36.5 got done. Each step-by-step task left goes at that pace. The work in each release lasts until that release is likely done.');
    expect(method.earliestBody).toMatch(/Each release is counted on the day planned for it\.$/);
    expect(plain(forecastMethod('ar', f, seed.schedule.calendar)!.likelyBody)).toContain('وتسير كل مهمة متبقية منه بهذه الوتيرة. ويمتد العمل في كل إصدار حتى الموعد المتوقَّع لإنجازه.');
    // Until the sprints or the weeks say how much gets done, a release stands on its planned day.
    const counted = (early: ('releases' | 'pace')[], releases: { case: string; flow?: unknown }[]) => forecastMethod('en', { ...f, agile: { releases, tooEarly: early } }, seed.schedule.calendar)!.likelyBody;
    expect(counted(['releases'], [{ case: 'too_early' }])).toMatch(/goes at that pace\. Each release is counted on the day planned for it\.$/);
    expect(counted([], [{ case: 'delivered' }])).toMatch(/goes at that pace\.$/);
    const early = (reasons: ('releases' | 'pace')[], flow?: unknown) => forecastSentence('en', { ...f, case: 'too_early', agile: { releases: [{ case: 'too_early', flow }], tooEarly: reasons } }, 'other');
    expect(early(['releases'])).toBe('Done per sprint is measured once three sprints have closed.');
    expect(early(['releases'], {})).toBe('What is finished per week is measured once four weeks have finished items.');
    expect(early(['releases', 'pace'])).toBe('Done per sprint is measured once three sprints have closed. The pace of the step-by-step work is measured once enough of it was due by today.');
  });

  it('says a finished project’s actual finish against its contract date, never a planned date (decision of 20 December 2026)', () => {
    const f = {
      case: 'finished' as const,
      key: { name: 'Go-live' },
      contract: { date: '2026-09-30', source: 'Clause 4.3' },
      earliest: '2026-10-28',
      likely: '2026-10-28',
      pace: null,
      remaining: 0,
      needed: null,
      baselineSavedOn: '2026-03-01',
      against: { side: 'after' as const, days: 28, workingDays: 20 },
      oneDate: true,
      done: { on: '2026-10-28', days: 28 },
    };
    expect(forecastSentence('en', f, 'other')).toBe('Finished on 28 October 2026, 28 days after its contract date, 30 September 2026.');
    expect(forecastTitle('en', f, 'manager')).toBe('Finished on 28 October 2026, after its contract date.');
    expect(plain(forecastSentence('ar', f, 'other'))).toBe('انتهى في 28 أكتوبر 2026، بعد موعد العقد 30 سبتمبر 2026 بـ28 يومًا.');
    expect(forecastSentence('en', { ...f, against: { side: 'before', days: 1, workingDays: 1 }, done: { on: '2026-09-29', days: -1 } }, 'other')).toBe('Finished on 29 September 2026, 1 day before its contract date, 30 September 2026.');
    expect(forecastSentence('en', { ...f, likely: null, earliest: null, against: null, done: { on: null, days: null } }, 'other')).toBe('Go-live is done; the day it was done is not recorded.');
    // The client's acceptance, on a later day, is said beside it and never counted.
    const accepted = { ...f, done: { ...f.done, accepted: '2026-11-03' } };
    expect(forecastSentence('en', accepted, 'other')).toBe('Finished on 28 October 2026, 28 days after its contract date, 30 September 2026. Accepted on 3 November 2026.');
    expect(forecastTitle('en', accepted, 'manager')).toBe('Finished on 28 October 2026, after its contract date.');
    expect(projectStatusWord('ar', 'finished')).toBe('انتهى');
  });

  it('counts how far a likely finish falls from its contract date in calendar days, as every lateness is counted', () => {
    const f = { case: 'range' as const, key: { name: 'Go-live' }, contract: { date: '2027-08-31', source: 'Clause 4.4' }, earliest: '2027-12-08', likely: '2027-12-08', pace: null, remaining: 1, needed: 1, baselineSavedOn: null, against: { side: 'after' as const, days: 99, workingDays: 71 }, oneDate: true };
    expect(forecastSentence('en', f, 'other')).toBe('Likely to finish on 8 December 2027 at the pace so far, 99 days after the contract date, 31 August 2027 (Clause 4.4).');
    expect(forecastSentence('en', { ...f, likely: '2027-08-30', against: { side: 'before', days: -1, workingDays: 1 } }, 'other')).toBe('Likely to finish on 30 August 2027 at the pace so far, 1 day before the contract date, 31 August 2027 (Clause 4.4).');
    expect(plain(forecastSentence('ar', f, 'other'))).toBe('موعد الانتهاء المتوقَّع 8 ديسمبر 2027 بالوتيرة الحالية، أي بعد موعد العقد 31 أغسطس 2027 (البند 4.4) بـ99 يومًا.');
    expect(plain(forecastSentence('ar', { ...f, against: { side: 'after', days: 2, workingDays: 2 } }, 'other'))).toContain(' بيومين.');
  });

  it('says "working days" of amounts of work and of a reason that must hold, never of how late something is', () => {
    const strings = (x: unknown): string[] => (typeof x === 'string' ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(strings) : []);
    for (const s of [en.reporting, en.foresight, en.customReports].flatMap(strings)) expect(s).not.toMatch(/working days? (late|early|earlier|later|before|after)\b|\blate by [^.]*working day/i);
    for (const s of [ar.reporting, ar.foresight, ar.customReports].flatMap(strings)) expect(s).not.toMatch(/(تأخّر|التأخّر)[^.،]*(أيام|يوم|يوما|يومَي) عمل/);
    expect([en.reporting.custom.measures.working_days_late, ar.reporting.custom.measures.working_days_late]).toEqual(['Days late at the finish', 'أيام التأخّر عند الإنجاز']);
    // Late alone is past due and not done; what counts more says that it finishes late, and the report says what that holds.
    expect([en.reporting.custom.measures.tasks_overdue, en.reporting.custom.measures.milestones_overdue, en.reporting.custom.measures.commitments_overdue]).toEqual(['Late tasks', 'Late milestones', 'Late commitments']);
    for (const m of ['tasks_late', 'milestones_missed'] as const) expect([en.reporting.custom.measures[m], ar.reporting.custom.measures[m]]).toEqual([expect.stringMatching(/ that finish late$/), expect.stringMatching(/ التي تنتهي بعد موعدها$/)]);
  });

  it('reads the budget of section 7.5', async () => {
    const seed = await seedProject();
    const w = budgetWords('en', budgetForecast({ ...seed.budget, digits: 2 }), SAR, 'sponsor');
    expect(w).toEqual({
      sentence: 'SAR\u00a0406,500 spent for work worth SAR\u00a0374,400. If costs carry on as they have so far, the work will cost SAR\u00a03,908,653.85, against a budget of SAR\u00a03,600,000.',
      forecastLine: 'If costs carry on as they have so far, the work will cost SAR\u00a03,908,653.85, SAR\u00a0308,653.85 over the budget.',
      overBy: 'Likely to go over by SAR\u00a0308,653.85 at the pace so far',
      asBudgeted: 'SAR\u00a03,632,100 if the rest goes as budgeted',
      rate: 'SAR\u00a01 of work has cost SAR\u00a01.09',
      costsTo: 'Costs entered up to 28 February 2027',
    });
    expect(budgetWords('ar', budgetForecast({ ...seed.budget, digits: 2 }), SAR, 'sponsor').rate).toBe('كلّف كل ريال من العمل 1.09\u00a0ريال');
    expect(budgetWords('ar', budgetForecast({ ...seed.budget, digits: 2 }), SAR, 'sponsor').sentence).toBe(
      'أُنفق 406,500\u00a0ريال مقابل عمل قيمته 374,400\u00a0ريال. وإذا استمرت التكاليف على معدلها الحالي فستبلغ التكلفة 3,908,653.85\u00a0ريال، والميزانية 3,600,000\u00a0ريال.',
    );
  });

  it('calls money over the budget only when it is spent: a forecast above it is likely, not done', async () => {
    const seed = await seedProject();
    const f = budgetForecast({ ...seed.budget, digits: 2 });
    expect(budgetWords('ar', f, SAR, 'manager').overBy).toBe('يُرجَّح تجاوز الميزانية بمبلغ 308,653.85\u00a0ريال بالوتيرة الحالية');
    const spent = { ...f, spentMinor: f.plannedMinor + 1_000_000n };
    expect(budgetWords('en', spent, SAR, 'manager').overBy).toBe('Over budget by SAR\u00a010,000');
    expect(budgetWords('ar', spent, SAR, 'manager').overBy).toBe('تجاوز الميزانية بـ10,000\u00a0ريال');
    // Money spent past the budget is said even when it is too early to forecast.
    expect(budgetWords('en', { ...spent, case: 'too_early', atRateMinor: null, overMinor: null }, SAR, 'sponsor').overBy).toBe('Over budget by SAR\u00a010,000');
    expect(budgetWords('en', { ...f, overMinor: null }, SAR, 'manager').overBy).toBeNull();
  });

  it('warns the managers on 17 March 2027 of Off track on 24 March (section 10)', async () => {
    const seed = await seedProject();
    const evidence = seedEvidence(seed);
    let previous = projectStatus({ day: '2027-03-10', evidence, previous: null });
    for (const day of ['2027-03-11', '2027-03-14', '2027-03-15', '2027-03-16']) previous = projectStatus({ day, evidence, previous });
    const { worse } = foreseeStatus({ day: '2027-03-17', evidence, previous });
    expect(ahead('en', '2027-03-17', { worse })).toBe('Off track from 24 March, unless the likely finish comes back to 31 August or earlier.');
    expect(ahead('ar', '2027-03-17', { worse })).toBe('اعتبارًا من 24 مارس تصبح الحالة «خارج المسار» ما لم يَعُدْ موعد الانتهاء المتوقَّع إلى 31 أغسطس أو قبله.');
  });
});

/** What the managers read of a change ahead, on the page that says what the sponsor sees. */
const ahead = (locale: Locale, today: string, change: Partial<ChangeAhead>) => plain(aheadSaid({ locale, today }, { worse: null, better: null, ...change }, { money: SAR })!).replaceAll('\u00a0', ' ');

describe("Today's warning on Jabal Sahr clinics booking (section 1, item 11)", () => {
  it('reads "At risk from 15 March, unless Clinic list loaded is done."', () => {
    const { worse } = foreseeStatus({ day: '2027-03-10', evidence: jabalSahr(), previous: null });
    expect(ahead('en', '2027-03-10', { worse })).toBe('At risk from 15 March, unless Clinic list loaded is done.');
    expect(ahead('ar', '2027-03-10', { worse })).toBe('اعتبارًا من 15 مارس تصبح الحالة «معرّض للخطر» ما لم يُنجَزْ Clinic list loaded.');
  });

  it('gives both days of a missed date the contract gives twice, and that neither is settled', () => {
    const two = { name: 'Integration complete', due: '2027-03-05', source: 'Clause 4.2', other: { date: '2027-04-30', source: 'Annex B, M3' }, owedToParty: true };
    const missed = { key: 'contract_date_missed' as const, items: [two] };
    expect(reasonLines('en', missed, 'sponsor', { money: SAR })).toEqual([
      'Integration complete was due on 5 March 2027 (Clause 4.2) or 30 April 2027 (Annex B, M3) and is not done or accepted. The contract gives two dates for it, and the earlier counts until one is kept.',
    ]);
    expect(plain(reasonLines('ar', missed, 'sponsor', { money: SAR })[0]!)).toBe(
      'كان موعد Integration complete في 5 مارس 2027 (البند 4.2) أو 30 أبريل 2027 (الملحق ب، M3)، ولم يُنجَز ولم يُقبَل بعد. وفي العقد موعدان له، ويُحتسب الأسبق منهما إلى أن يُعتمد أحدهما.',
    );
    expect(reasonLines('en', { key: 'key_date_missed', items: [two] }, 'manager', { money: SAR })[0]).toContain('5 March 2027 (Clause 4.2) or 30 April 2027 (Annex B, M3) and is not done. The contract gives two dates');
    // One date, or two that were settled, reads as before.
    expect(reasonLines('en', { ...missed, items: [{ ...two, other: null }] }, 'sponsor', { money: SAR })).toEqual(['Integration complete was due on 5 March 2027 (Clause 4.2) and is not done or accepted.']);
    // Where a report gives its dates under Milestones, the reason names it alone, and leaves that there are two to them.
    expect(reasonLines('en', { ...missed, items: [{ ...two, dated: true }] }, 'sponsor', { money: SAR })).toEqual(['Integration complete is past its date in the contract and is not done or accepted.']);
    expect(plain(reasonLines('ar', { ...missed, items: [{ ...two, dated: true, owedToParty: false }] }, 'sponsor', { money: SAR })[0]!)).toBe('فات موعد Integration complete في العقد، ولم يُنجَز بعد.');
    const worse = { on: '2027-03-06', status: 'at_risk' as const, reasons: [missed] };
    expect(ahead('en', '2027-03-01', { worse })).toBe('At risk from 6 March, unless Integration complete is done or accepted (the contract gives two dates for it, 5 March or 30 April 2027).');
    expect(ahead('ar', '2027-03-01', { worse })).toContain('ما لم يُنجَزْ Integration complete أو يُقبَلْ (وفي العقد موعدان له: 5 مارس أو 30 أبريل 2027).');
  });

  it('says a missed date on a day off as the contract gives it, with the working day its work was due by', () => {
    const ready = { name: 'Production environment ready', due: '2027-05-13', source: 'Annex B, B.5', other: null, off: { on: '2027-05-15', by: '2027-05-13', holiday: false }, owedToParty: false };
    const missed = { key: 'contract_date_missed' as const, items: [ready] };
    expect(reasonLines('en', missed, 'other', { money: SAR })).toEqual(['Production environment ready was due on 15 May 2027 (a Saturday, so by 13 May; Annex B, B.5) and is not done.']);
    expect(plain(reasonLines('ar', missed, 'other', { money: SAR })[0]!)).toBe('كان موعد Production environment ready في 15 مايو 2027 (يوم السبت، أي بحلول 13 مايو؛ الملحق ب، B.5)، ولم يُنجَز بعد.');
    expect(reasonLines('en', { ...missed, items: [{ ...ready, source: null }] }, 'other', { money: SAR })).toEqual(['Production environment ready was due on 15 May 2027 (a Saturday, so by 13 May) and is not done.']);
  });

  it('joins several conditions with "and", and words a change for the better as a plain line', () => {
    const reasons = [
      { key: 'contract_date_missed' as const, items: [{ name: 'A', due: '2027-03-14', source: 'Clause 1', owedToParty: true }, { name: 'B', due: '2027-03-14', source: 'Clause 2', owedToParty: false }] },
      { key: 'payment_overdue' as const, items: [{ label: 'Payment request 1', due: '2027-03-14', amountMinor: 100n }] },
    ];
    const worse = { on: '2027-03-15', status: 'at_risk' as const, reasons };
    expect(ahead('en', '2027-03-01', { worse })).toBe('At risk from 15 March, unless A is done or accepted, B is done and Payment request 1 is marked paid.');
    expect(ahead('ar', '2027-03-01', { worse })).toBe('اعتبارًا من 15 مارس تصبح الحالة «معرّض للخطر» ما لم يُنجَزْ A أو يُقبَلْ ويُنجَزْ B ويُسجَّلْ Payment request 1 مدفوعًا.');
    expect(ahead('en', '2027-03-01', { better: { on: '2027-04-04', status: 'on_track' } })).toBe('On track from 4 April.');
    expect(weekdayDate('ar', '2027-03-24')).toBe('الأربعاء 24 مارس 2027');
  });
});

describe('the other readers’ words (section 9.2)', () => {
  it('name no person and no commitment behind the confidence reason for the sponsor', () => {
    const reason = { key: 'owed_work_at_risk' as const, firstOn: '2027-03-10', count: 2, back: null };
    const names = [{ task: 'Production environment ready', owners: ['Rami Aoun'] }, { task: 'Go-live', owners: ['Layla Haddad', 'Yousef Karim'] }];
    expect(reasonLines('en', reason, 'sponsor', { money: SAR, owedNames: names })).toEqual([
      '2 commitments owed to another party or carrying a contract date have been reported at risk for 5 working days or more.',
    ]);
    expect(reasonLines('en', reason, 'manager', { money: SAR, owedNames: names })).toEqual([
      '2 commitments owed to another party or carrying a contract date have their owner’s latest answer at risk or will miss: Production environment ready (Rami Aoun); Go-live (Layla Haddad and Yousef Karim).',
    ]);
    expect(reasonLines('ar', { ...reason, count: 3 }, 'sponsor', { money: SAR })).toEqual([
      'معرّضة للخطر منذ 5 أيام عمل أو أكثر، بحسب ما أُفيد: 3 التزامات من الالتزامات المستحقة لطرف آخر أو التي يحدد العقد موعدها.',
    ]);
  });

  it('give the sponsor a payment overdue without its amount, and the team the costs without amounts', () => {
    const payment = { key: 'payment_overdue' as const, items: [{ label: 'Payment request 1', due: '2027-03-11', amountMinor: 96_000_000n }] };
    expect(reasonLines('en', payment, 'sponsor', { money: SAR })).toEqual(['A payment the client owes has been overdue since 12 March 2027.']);
    expect(reasonLines('en', payment, 'manager', { money: SAR })).toEqual(['Payment request 1, SAR\u00a0960,000, was due on 11 March 2027 and is not marked paid.']);
    const spent = { key: 'spent_over_budget' as const, spentMinor: 11_000_000n, plannedMinor: 10_000_000n, ...SAR };
    expect(reasonLines('en', spent, 'sponsor', { money: SAR })).toEqual(['Costs entered, SAR\u00a0110,000, are more than the whole budget, SAR\u00a0100,000.']);
    expect(reasonLines('en', spent, 'other', { money: SAR })).toEqual(['The costs entered are more than the whole budget.']);
  });
});

describe('why a project has no status yet while something builds up against it (section 9.3)', () => {
  const lands = (days: number) => ({ case: 'no_baseline' as const, key: { name: 'Go-live' }, against: { side: 'after' as const, days, workingDays: null } });
  const late = { key: 'likely_after_contract' as const, firstOn: '2026-12-31', likely: '2027-11-30', contract: '2027-09-30', back: null };
  const owed = (count: number) => ({ key: 'owed_work_at_risk' as const, firstOn: '2026-12-31', count, back: null });

  it('says what it is today, and what the status becomes if it stays so', () => {
    const ahead = [{ on: '2027-01-14', status: 'off_track' as const, reasons: [late] }];
    const said = (locale: Locale, days = 61) => firstStatusLines(locale, ahead, lands(days), 'sponsor', { money: SAR }).map(plain);
    expect(said('en')).toEqual(['Go-live lands 61 days after its contract date. If that stays so, the status is Off track from 14 January 2027.']);
    expect(said('ar')).toEqual(['يقع موعد Go-live بعد موعد العقد بـ61 يومًا. وإذا بقي الأمر كذلك، تصبح الحالة «خارج المسار» من 14 يناير 2027.']);
    expect([1, 2, 3].map((n) => said('ar', n)[0]!.split('.')[0])).toEqual(['بيوم واحد', 'بيومين', 'بـ3 أيام'].map((so) => `يقع موعد Go-live بعد موعد العقد ${so}`));
    // With no milestone on the contract's date, and at a pace that gives no day to count.
    expect(firstStatusLines('en', ahead, { ...lands(1), key: null }, 'sponsor', { money: SAR })[0]).toContain('The finish lands 1 day after its contract date.');
    expect(firstStatusLines('en', ahead, { case: 'too_slow', key: { name: 'Go-live' }, against: { side: 'after', days: null, workingDays: null } }, 'sponsor', { money: SAR })[0]).toContain('so Go-live lands after its contract date.');
  });

  it('gives each day its paragraph, and says again what the status becomes only where it gets worse', () => {
    const ahead: FirstStatusForWords[] = [
      { on: '2027-01-07', status: 'at_risk', reasons: [owed(2)] },
      { on: '2027-01-14', status: 'off_track', reasons: [late] },
    ];
    const said = (of: typeof ahead, reader: 'manager' | 'sponsor') => firstStatusLines('en', of, lands(61), reader, { money: SAR, owedNames: [{ task: 'Clinic list', owners: ['Sami'] }] });
    expect(said(ahead, 'sponsor')).toEqual([
      '2 commitments owed to another party or carrying a contract date have been reported at risk. If that stays so, the status is At risk from 7 January 2027.',
      'Go-live lands 61 days after its contract date. If that stays so, the status is Off track from 14 January 2027.',
    ]);
    // The managers read whose answer it is; the sponsor reads no person's name.
    expect(said(ahead, 'manager')[0]).toContain('Clinic list (Sami)');
    expect(said([ahead[1]!, { on: '2027-01-17', status: 'off_track', reasons: [owed(1)] }], 'sponsor')[1]).toBe('1 commitment owed to another party or carrying a contract date has been reported at risk.');
  });

  it('gives the cost’s amounts to those who read them, and tells whoever isn’t told the reason that there is one', async () => {
    const seed = await seedProject();
    const r = projectStatus({ day: '2027-03-10', evidence: seedEvidence(seed), previous: null });
    const ahead = firstStatusAhead(r.building);
    expect(firstStatusLines('en', ahead, r.forecast, 'sponsor', { money: SAR }).map(plain)).toEqual([
      'Go-live lands 99 days after its contract date at the pace so far. The work would cost SAR\u00a03,908,653.85 if costs carry on as they have so far, above the budget of SAR\u00a03,600,000. If that stays so, the status is Off track from 24 March 2027.',
    ]);
    expect(firstStatusLines('en', ahead, r.forecast, 'other', { money: SAR })[0]).not.toContain('SAR');
    expect((['en', 'ar'] as const).flatMap((locale) => firstStatusLines(locale, [], r.forecast, 'other', { money: SAR }))).toEqual([
      'Something may count against it, but it hasn’t lasted long enough yet. If it lasts, it sets the project’s first status.',
      'ظهر ما قد يُحتسب على المشروع، لكنه لم يستمر بعدُ ما يكفي من الأيام. وإذا استمر، حُدِّدت به أول حالة للمشروع.',
    ]);
  });
});

describe('"How this status is set" (section 9.3)', () => {
  it('reads the same for every reader, with the demo’s key date, time zone and rule version', () => {
    const w = ruleWording('en', { key: { name: 'Go-live', due: '2027-08-31', source: 'Clause 4.4' }, timeZone: 'Asia/Riyadh', rule: STATUS_RULE });
    expect(w.offTrack).toEqual({
      heading: 'Off track',
      lines: [
        'at once, when the contract’s finish date for Go-live (31 August 2027, Clause 4.4) has passed and Go-live is not done;',
        'at once, when the costs entered are more than the whole budget;',
        'after 10 working days in a row in which the likely finish is after that date.',
      ],
    });
    expect(w.atRisk.lines).toHaveLength(5);
    expect(w.onTrack).toBe('On track when none of these applies.');
    expect(w.closing).toContain('Days are working days on the project’s calendar, in Riyadh time.');
    expect(w.version).toBe('Rule version 3, in use since 31 December 2026.');
    expect([w.noneYet, w.first]).toEqual([
      'While the project has no Schedule, or no work in it leads to go-live yet, and none of these applies, there is no status yet.',
      'A new project has none either while something that must hold for some days is building up. Once a reason has applied, or On track has stood for 10 working days in a row, the project keeps its status until such a reason has held for all its days.',
    ]);
    const a = ruleWording('ar', { key: { name: 'Go-live', due: '2027-08-31', source: 'Clause 4.4' }, timeZone: 'Asia/Riyadh', rule: STATUS_RULE });
    expect(a.closing).toContain('بتوقيت الرياض.');
    expect(a.version).toBe('النسخة 3 من القاعدة، المعمول بها منذ 31 ديسمبر 2026.');
    expect(plain(a.first)).toContain('أو بقيت الحالة «في المسار الصحيح» 10 أيام عمل متتالية');
    // A zone with no name in the reader's language is named by its city, and with no key date the rule says so.
    expect(ruleWording('en', { key: null, timeZone: 'America/New_York', rule: STATUS_RULE }).closing).toContain('in New York time.');
    expect(ruleWording('en', { key: null, timeZone: 'Asia/Riyadh', rule: STATUS_RULE }).offTrack.lines[0]).toBe(en.reporting.rule.offTrack.noKeyDate);
    // Whoever isn't told of the milestone isn't told that there is none.
    expect((['en', 'ar'] as const).map((locale) => ruleWording(locale, { key: 'untold', timeZone: 'Asia/Riyadh', rule: STATUS_RULE }).offTrack.lines[0])).toEqual([
      'at once, when the contract’s finish date has passed and the milestone due on it is not done;',
      'فورًا، إذا مضى موعد الانتهاء الذي يحدده العقد ولم يُنجَز المَعلَم المستحق فيه.',
    ]);
  });

  it('writes the rule’s thresholds as version 1 of the rule sets them', () => {
    const rule = en.reporting.rule;
    expect(rule.offTrack.likely).toContain(`${STATUS_HOLDS.figures} working days in a row`);
    expect(rule.atRisk.cost).toContain(`${STATUS_HOLDS.figures} working days in a row`);
    expect(rule.atRisk.confidence).toContain(`${STATUS_HOLDS.confidence} working days in a row`);
    expect(rule.closing).toContain(`${STATUS_HOLDS.clearing} working days in a row`);
    expect(ar.reporting.rule.offTrack.likely).toContain(`${STATUS_HOLDS.figures} أيام عمل متتالية`);
    expect(ar.reporting.rule.atRisk.confidence).toContain(`${STATUS_HOLDS.confidence} أيام عمل متتالية`);
  });
});

describe('what stands on a drawing (section 5)', () => {
  it('names where the contract sets a date in the reader’s words: a clause and an annex as their language says them, and a milestone’s code as the contract has it', () => {
    expect(contractSource('en', 'Clause 4.4')).toBe('Clause 4.4');
    expect(contractSource('ar', 'Clause 4.4')).toBe('البند 4.4');
    expect(contractSource('en', 'البند 2.1')).toBe('Clause 2.1');
    expect(contractSource('en', 'Annex B, M2')).toBe('Annex B, M2');
    expect(contractSource('ar', 'Annex B, M2')).toBe(`الملحق ب، ${ISOLATE_START}M2${ISOLATE_END}`);
    // On a visual a date or a clause is one unit, never split across lines.
    expect(noBreak('31 Aug 2027')).toBe('31\u00a0Aug\u00a02027');
  });
});

describe('the confidence trend and the custom reports', () => {
  it('say how few check-ins there are, in the plural forms Arabic sets', () => {
    expect(trendTooFewLine('en', { checkins: 5, weeks: 2, enough: false })).toBe('Not enough check-ins yet to show a trend: 5 check-ins over 2 weeks.');
    expect(trendTooFewLine('ar', { checkins: 5, weeks: 2, enough: false })).toBe('لا تكفي التقديرات بعد لإظهار اتجاه: 5 تقديرات على مدى أسبوعين.');
    expect(trendTooFewLine('ar', { checkins: 12, weeks: 1, enough: false })).toBe('لا تكفي التقديرات بعد لإظهار اتجاه: 12 تقديرًا على مدى أسبوع واحد.');
    expect(trendTooFewLine('en', { checkins: 0, weeks: 0, enough: false })).toBe('No check-ins yet.');
    expect(trendTooFewLine('en', { checkins: 6, weeks: 3, enough: true })).toBeNull();
  });

  it('refuse "Open risks by party" and "each person’s overtime" in code’s words (section 12.11)', () => {
    const byParty = validateQuery({ measures: ['risks_open'], dimensions: ['party'], filters: [], period: { kind: 'year', year: 2027 }, sort: null }, { baselineSaved: true });
    expect(byParty.ok).toBe(false);
    if (!byParty.ok) expect(refusalLines('en', byParty.refusals)).toEqual(['Open risks cannot be grouped by party.']);
    if (!byParty.ok) expect(refusalLines('ar', byParty.refusals)).toEqual(['لا يمكن تجميع المخاطر المفتوحة حسب الطرف.']);
    expect(refusalLines('en', [{ kind: 'person' }, { kind: 'not_held', thing: 'overtime' }])).toEqual(['Almodeer does not report on individual people, and holds no overtime.']);
    expect(refusalLines('ar', [{ kind: 'person' }, { kind: 'not_held', thing: 'overtime' }])).toEqual(['لا يُعِدّ التطبيق تقارير عن أفراد بأعينهم، ولا يحتفظ بالعمل الإضافي.']);
    expect(refusalLines('en', [{ kind: 'not_held', thing: 'salaries' }, { kind: 'not_held', thing: 'margins' }])).toEqual(['Almodeer holds no salaries and margins.']);
    expect(refusalLines('en', [{ kind: 'no_baseline' }, { kind: 'no_period' }])).toEqual(['No baseline is saved, so lateness cannot be measured.', 'Say which period, such as “this quarter” or “March 2027”.']);
  });

  it('use the seeded task names as written, isolated in Arabic', async () => {
    const seed = await seedProject();
    const r = projectStatus({ day: '2027-03-10', evidence: seedEvidence(seed), previous: null });
    const line = reasonLines('ar', r.reasons[0]!, 'manager', { money: SAR })[0]!;
    expect(line).toContain(`${ISOLATE_START}Solution design accepted${ISOLATE_END}`);
    expect(r.reasons[0]).toMatchObject({ items: [{ taskId: planId('m2') }] });
  });
});

describe('people’s own words on a paper', () => {
  it('keep a day with its month in both languages, and are otherwise as they were written', () => {
    expect(datesWhole('en', 'It was due on 7 March and 3 marches took 12 May out.')).toBe('It was due on 7\u00a0March and 3 marches took 12\u00a0May out.');
    expect(datesWhole('en', 'We signed 2 Marchetti forms.')).toBe('We signed 2 Marchetti forms.');
    expect(datesWhole('ar', 'كان موعد تصميم الحل 7 مارس، وموعد التكامل 30 أبريل.')).toBe('كان موعد تصميم الحل 7\u00a0مارس، وموعد التكامل 30\u00a0أبريل.');
  });
});

it('names the clause of a duty past its date as every other clause is named, in the app’s digits', () => {
  const missed = (clause: string | null) => ({ key: 'duty_missed', items: [{ label: 'Written progress report', due: '2027-03-11', clause }] }) as const;
  const said = (locale: 'en' | 'ar', clause: string | null) => plain(reasonLines(locale, missed(clause), 'manager', { money: SAR })[0]!);
  expect([said('en', '6.2'), said('en', 'Clause 6.2')].every((line) => line.includes('11 March 2027 (Clause 6.2)'))).toBe(true);
  expect(said('en', 'Annex B, B.3')).toContain('11 March 2027 (Annex B, B.3)');
  expect(said('ar', '٦-٢')).toContain('(البند 6-2)');
  expect(said('en', null)).not.toContain('(');
});
