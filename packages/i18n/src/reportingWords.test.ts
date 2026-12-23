import { describe, expect, it } from 'vitest';
import { budgetForecast } from '../../domain/src/budgetForecast';
import { finishForecast } from '../../domain/src/forecast';
import { validateQuery } from '../../domain/src/reportCatalogue';
import { foreseeStatus, projectStatus, STATUS_HOLDS, STATUS_RULE, type StatusEvidence } from '../../domain/src/status';
import { planId, seedEvidence, seedProject } from '../../domain/src/test/seedProject';
import { ISOLATE_END, ISOLATE_START } from './format';
import { ar, budgetDriverText, en } from './index';
import {
  atAGlanceLine,
  betterLine,
  budgetWords,
  checkReason,
  contractSource,
  countsFromLine,
  forecastMethod,
  forecastSentence,
  forecastTitle,
  projectStatusWord,
  noBreak,
  reasonLines,
  refusalLines,
  ringState,
  ringStateLines,
  ringsShowMore,
  ruleWording,
  sinceLine,
  trendTooFewLine,
  updatedLine,
  warningLine,
  weekdayDate,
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
  it('name the three statuses apart from a check-in’s confidence levels', () => {
    expect([projectStatusWord('en', 'on_track'), projectStatusWord('en', 'at_risk'), projectStatusWord('en', 'off_track')]).toEqual(['On track', 'At risk', 'Off track']);
    expect([projectStatusWord('ar', 'on_track'), projectStatusWord('ar', 'at_risk'), projectStatusWord('ar', 'off_track')]).toEqual(['في المسار الصحيح', 'معرّض للخطر', 'خارج المسار']);
    expect(Object.values(ar.reporting.status.words)).not.toContain(ar.confidence.at_risk);
  });

  it('say since when, and when it was updated, in the project’s time zone', () => {
    expect(sinceLine('en', '2027-03-08')).toBe('Since 8 March 2027');
    expect(sinceLine('ar', '2027-03-08')).toBe('منذ 8 مارس 2027');
    expect(updatedLine('en', '2027-03-10T06:00:00Z', 'Asia/Riyadh')).toBe('Last changed 10 March 2027, 09:00');
    expect(updatedLine('ar', '2027-03-10T06:00:00Z', 'Asia/Riyadh')).toBe('آخر تغيير في 10 مارس 2027، 09:00');
    expect(atAGlanceLine('en', 'at_risk', '2027-03-08')).toBe('What the sponsor sees: At risk, since 8 March 2027.');
    expect(countsFromLine('en', '2027-03-24')).toBe('Counts from 24 March 2027 if it still holds.');
  });
});

describe('the seeded patient portal on 10 March 2027', () => {
  it('reads At risk since 8 March 2027, for the reason of section 9.8, with the two reasons not counting yet', async () => {
    const seed = await seedProject();
    const r = projectStatus({ day: '2027-03-10', evidence: seedEvidence(seed), previous: null });
    expect(reasonLines('en', r.reasons[0]!, 'sponsor', { money: SAR })).toEqual(['Solution design accepted was due on 7 March 2027 (Annex B, M2) and is not done or accepted.']);
    expect(plain(reasonLines('ar', r.reasons[0]!, 'sponsor', { money: SAR })[0]!)).toBe('كان موعد Solution design accepted في 7 مارس 2027 (Annex B, M2)، ولم يُنجَز ولم يُقبَل بعد.');
    expect(r.building.flatMap((b) => reasonLines('en', b, 'manager', { money: SAR }))).toEqual([
      'The likely finish at the pace so far, 8 December 2027, has been after the contract date, 31 August 2027, since 10 March 2027.',
      'At the rate so far the work would cost SAR 3,908,653.85, above the budget of SAR 3,600,000.00, since 10 March 2027.',
    ]);
    // Team members and observers read the cost reason without an amount.
    expect(reasonLines('en', r.building[1]!, 'other', { money: SAR })).toEqual(['At the rate so far the work would cost more than the budget, since 10 March 2027.']);
  });

  it('forecasts "Likely to finish on 8 December 2027 at the pace so far; 26 September 2027 if the rest goes to plan." (section 6.4)', async () => {
    const seed = await seedProject();
    const f = finishForecast(seed.schedule, seed.plan.today);
    expect(forecastSentence('en', f, 'other')).toBe('Likely to finish on 8 December 2027 at the pace so far; 26 September 2027 if the rest goes to plan. The contract date is 31 August 2027 (Clause 4.4).');
    expect(forecastTitle('en', f, 'manager')).toBe('Likely to finish on 8 December 2027 at the pace so far, after the contract date.');
    expect(forecastTitle('ar', f, 'manager')).toBe('يُتوقَّع الانتهاء في 8 ديسمبر 2027 بالوتيرة الحالية، بعد موعد العقد.');
    expect(plain(forecastSentence('ar', f, 'other'))).toBe('موعد الانتهاء المتوقَّع 8 ديسمبر 2027 بالوتيرة الحالية، أو 26 سبتمبر 2027 إذا سار باقي العمل وفق الخطة. وموعد العقد 31 أغسطس 2027 (البند 4.4).');
    const method = forecastMethod('en', f, seed.schedule.calendar)!;
    expect(method.likelyBody).toBe(
      'Since the baseline was saved on 1 December 2026, the work free to go ahead got 36.5 days of work done, of the 50 days of work the baseline planned by today: a pace of 0.73. At that pace, the 142 working days left take 195 working days.',
    );
    expect(method.earliest).toBe('If the rest goes to plan: 26 September 2027.');
    expect(method.basis).toBe('Worked out from the baseline saved on 1 December 2026, the Schedule as it is today, the progress recorded on each task, and the project calendar: Sunday to Thursday, with no holidays entered.');
    expect(forecastMethod('ar', f, seed.schedule.calendar)!.likelyBody).toBe(
      'منذ حفظ خط الأساس في 1 ديسمبر 2026، أُنجز من العمل المتاح للتنفيذ ما يعادل 36.5 يوم عمل، وكان خط الأساس يخطط لإنجاز ما يعادل 50 يوم عمل حتى اليوم، أي بوتيرة 0.73. وبهذه الوتيرة تحتاج أيام العمل المتبقية، وعددها 142، إلى 195 يوم عمل.',
    );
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
    expect(atAGlanceLine('en', 'finished', '2026-11-10', f)).toBe('What the sponsor sees: Finished on 28 October 2026, 28 days after its contract date, 30 September 2026.');
    expect(projectStatusWord('ar', 'finished')).toBe('انتهى');
  });

  it('counts how far a likely finish falls from its contract date in calendar days, as every lateness is counted', () => {
    const f = { case: 'range' as const, key: { name: 'Go-live' }, contract: { date: '2027-08-31', source: 'Clause 4.4' }, earliest: '2027-12-08', likely: '2027-12-08', pace: null, remaining: 1, needed: 1, baselineSavedOn: null, against: { side: 'after' as const, days: 99, workingDays: 71 }, oneDate: true };
    expect(forecastSentence('en', f, 'other')).toBe('Likely to finish on 8 December 2027 at the pace so far, 99 days after the contract date, 31 August 2027 (Clause 4.4).');
    expect(forecastSentence('en', { ...f, likely: '2027-08-30', against: { side: 'before', days: -1, workingDays: 1 } }, 'other')).toBe('Likely to finish on 30 August 2027 at the pace so far, 1 day before the contract date, 31 August 2027 (Clause 4.4).');
    expect(plain(forecastSentence('ar', f, 'other'))).toBe('موعد الانتهاء المتوقَّع 8 ديسمبر 2027 بالوتيرة الحالية، أي بعد موعد العقد 31 أغسطس 2027 (البند 4.4) بـ99 يومًا.');
    expect(plain(forecastSentence('ar', { ...f, against: { side: 'after', days: 2, workingDays: 2 } }, 'other'))).toContain('بـيومين.');
  });

  it('says "working days" of amounts of work and of a reason that must hold, never of how late something is', () => {
    const strings = (x: unknown): string[] => (typeof x === 'string' ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(strings) : []);
    for (const s of [en.reporting, en.foresight, en.customReports].flatMap(strings)) expect(s).not.toMatch(/working days? (late|early|earlier|later|before|after)\b|\blate by [^.]*working day/i);
    for (const s of [ar.reporting, ar.foresight, ar.customReports].flatMap(strings)) expect(s).not.toMatch(/(تأخّر|التأخّر)[^.،]*(أيام|يوم|يوما|يومَي) عمل/);
    expect([en.reporting.custom.measures.working_days_late, ar.reporting.custom.measures.working_days_late]).toEqual(['Days late at the finish', 'أيام التأخّر عند الإنجاز']);
    // Late alone is past due and not done; what counts more says so in its name.
    expect([en.reporting.custom.measures.tasks_overdue, en.reporting.custom.measures.milestones_overdue, en.reporting.custom.measures.commitments_overdue]).toEqual(['Late tasks', 'Late milestones', 'Late commitments']);
    for (const m of ['tasks_late', 'milestones_missed'] as const) expect([en.reporting.custom.measures[m], ar.reporting.custom.measures[m]]).toEqual([expect.stringMatching(/finished late or expected to$/), expect.stringMatching(/أو المتوقَّع إنجازها بعده$/)]);
  });

  it('reads the budget of section 7.5', async () => {
    const seed = await seedProject();
    const w = budgetWords('en', budgetForecast({ ...seed.budget, digits: 2 }), SAR, 'sponsor');
    expect(w).toEqual({
      sentence: 'SAR 406,500.00 spent for work worth SAR 374,400.00. At the rate so far the work will cost SAR 3,908,653.85, against a budget of SAR 3,600,000.00.',
      forecastLine: 'At the rate so far the work will cost SAR 3,908,653.85, SAR 308,653.85 over the budget.',
      overBy: 'Likely to go over by SAR 308,653.85 at the pace so far',
      asBudgeted: 'SAR 3,632,100.00 if the rest goes as budgeted',
      rate: 'SAR 1.00 of work has cost SAR 1.09',
      costsTo: 'Costs entered up to 28 February 2027',
    });
    expect(budgetWords('ar', budgetForecast({ ...seed.budget, digits: 2 }), SAR, 'sponsor').rate).toBe('كلّف كل ريال من العمل 1.09 ريال');
    expect(budgetWords('ar', budgetForecast({ ...seed.budget, digits: 2 }), SAR, 'sponsor').sentence).toBe(
      'أُنفق 406,500.00 ريال مقابل عمل قيمته 374,400.00 ريال. وبمعدل الإنفاق الحالي ستبلغ التكلفة 3,908,653.85 ريال، والميزانية 3,600,000.00 ريال.',
    );
  });

  it('calls money over the budget only when it is spent: a forecast above it is likely, not done', async () => {
    const seed = await seedProject();
    const f = budgetForecast({ ...seed.budget, digits: 2 });
    expect(budgetWords('ar', f, SAR, 'manager').overBy).toBe('يُرجَّح تجاوز الميزانية بمبلغ 308,653.85 ريال بالوتيرة الحالية');
    const spent = { ...f, spentMinor: f.plannedMinor + 1_000_000n };
    expect(budgetWords('en', spent, SAR, 'manager').overBy).toBe('Over budget by SAR 10,000.00');
    expect(budgetWords('ar', spent, SAR, 'manager').overBy).toBe('تجاوز الميزانية بـ10,000.00 ريال');
    // Money spent past the budget is said even when it is too early to forecast.
    expect(budgetWords('en', { ...spent, case: 'too_early', atRateMinor: null, overMinor: null }, SAR, 'sponsor').overBy).toBe('Over budget by SAR 10,000.00');
    expect(budgetWords('en', { ...f, overMinor: null }, SAR, 'manager').overBy).toBeNull();
  });

  it('names the line whose spending runs furthest ahead of its work, and says no line is over only when none is', () => {
    const line = (name: string, plannedMinor: number, spentMinor: number, earnedMinor: number) => ({ name, plannedMinor: String(plannedMinor), spentMinor: String(spentMinor), earnedMinor: String(earnedMinor) });
    const lines = [line('Start-up', 12_000_000, 11_850_000, 12_000_000), line('Design', 48_000_000, 28_800_000, 25_440_000)];
    const riyals = { currency: 'SAR', digits: 2 };
    expect(budgetDriverText('en', lines, riyals)).toBe('No line has spent more than its budget so far. Design has spent SAR 33,600.00 more than its work is worth.');
    expect(plain(budgetDriverText('ar', lines, riyals)!)).toBe('لم يتجاوز الإنفاق على أي بند ميزانيته حتى الآن. أكبر فرق في بند «Design»: زاد المُنفَق عليه على قيمة عمله بمبلغ 33,600.00 ريال.');
    expect(budgetDriverText('en', [line('Design', 20_000_000, 28_800_000, 25_440_000)], riyals)).toBe('Design has spent SAR 33,600.00 more than its work is worth.');
    expect(budgetDriverText('en', [lines[0]!], riyals)).toBeNull();
  });

  it('warns the managers on 17 March 2027 of Off track on Wednesday 24 March (section 10)', async () => {
    const seed = await seedProject();
    const evidence = seedEvidence(seed);
    let previous = projectStatus({ day: '2027-03-10', evidence, previous: null }).stored;
    for (const day of ['2027-03-11', '2027-03-14', '2027-03-15', '2027-03-16']) previous = projectStatus({ day, evidence, previous }).stored;
    const ahead = foreseeStatus({ day: '2027-03-17', evidence, previous });
    expect(warningLine('en', ahead.worse!, 'Omar Saleh', { money: SAR })).toBe('From Wednesday 24 March 2027, Omar Saleh will see Off track unless the likely finish comes back to 31 August 2027 or earlier.');
    expect(plain(warningLine('ar', ahead.worse!, 'Omar Saleh', { money: SAR }))).toBe('اعتبارًا من الأربعاء 24 مارس 2027، ستظهر لـOmar Saleh الحالة «خارج المسار» ما لم يَعُدْ موعد الانتهاء المتوقَّع إلى 31 أغسطس 2027 أو قبله.');
  });
});

describe("Today's warning on Jabal Sahr clinics booking (section 1, item 11)", () => {
  it('reads "From Monday 15 March 2027, Omar Saleh will see At risk unless Clinic list loaded is done."', () => {
    const ahead = foreseeStatus({ day: '2027-03-10', evidence: jabalSahr(), previous: null });
    expect(warningLine('en', ahead.worse!, 'Omar Saleh', { money: SAR })).toBe('From Monday 15 March 2027, Omar Saleh will see At risk unless Clinic list loaded is done.');
    expect(plain(warningLine('ar', ahead.worse!, 'عمر صالح', { money: SAR }))).toBe('اعتبارًا من الاثنين 15 مارس 2027، ستظهر لـعمر صالح الحالة «معرّض للخطر» ما لم يُنجَزْ Clinic list loaded.');
    expect(warningLine('en', ahead.worse!, null, { money: SAR })).toBe('From Monday 15 March 2027, the project will be At risk unless Clinic list loaded is done.');
  });

  it('gives both days of a missed date the contract gives twice, and that neither is settled', () => {
    const two = { name: 'Integration complete', due: '2027-03-05', source: 'Clause 4.2', other: { date: '2027-04-30', source: 'Annex B, M3' }, owedToParty: true };
    const missed = { key: 'contract_date_missed' as const, items: [two] };
    expect(reasonLines('en', missed, 'sponsor', { money: SAR })).toEqual([
      'Integration complete was due on 5 March 2027 (Clause 4.2) or 30 April 2027 (Annex B, M3) and is not done or accepted. The contract gives two dates for it, and the earlier counts until one is kept.',
    ]);
    expect(plain(reasonLines('ar', missed, 'sponsor', { money: SAR })[0]!)).toBe(
      'كان موعد Integration complete في 5 مارس 2027 (البند 4.2) أو 30 أبريل 2027 (Annex B, M3)، ولم يُنجَز ولم يُقبَل بعد. وفي العقد موعدان له، ويُحتسب الأسبق منهما إلى أن يُعتمد أحدهما.',
    );
    expect(reasonLines('en', { key: 'key_date_missed', items: [two] }, 'manager', { money: SAR })[0]).toContain('5 March 2027 (Clause 4.2) or 30 April 2027 (Annex B, M3) and is not done. The contract gives two dates');
    // One date, or two that were settled, reads as before.
    expect(reasonLines('en', { ...missed, items: [{ ...two, other: null }] }, 'sponsor', { money: SAR })).toEqual(['Integration complete was due on 5 March 2027 (Clause 4.2) and is not done or accepted.']);
    expect(warningLine('en', { on: '2027-03-06', status: 'at_risk', reasons: [missed] }, 'Omar Saleh', { money: SAR })).toBe(
      'From Saturday 6 March 2027, Omar Saleh will see At risk unless Integration complete is done or accepted (the contract gives two dates for it, 5 March or 30 April 2027).',
    );
    expect(plain(warningLine('ar', { on: '2027-03-06', status: 'at_risk', reasons: [missed] }, 'عمر صالح', { money: SAR }))).toContain('ما لم يُنجَزْ Integration complete أو يُقبَلْ (وفي العقد موعدان له: 5 مارس أو 30 أبريل 2027).');
  });

  it('joins several conditions with "and", and words a change for the better as a plain line', () => {
    const reasons = [
      { key: 'contract_date_missed' as const, items: [{ name: 'A', due: '2027-03-14', source: 'Clause 1', owedToParty: true }, { name: 'B', due: '2027-03-14', source: 'Clause 2', owedToParty: false }] },
      { key: 'payment_overdue' as const, items: [{ label: 'Payment request 1', due: '2027-03-14', amountMinor: 100n }] },
    ];
    expect(warningLine('en', { on: '2027-03-15', status: 'at_risk', reasons }, 'Omar Saleh', { money: SAR })).toBe(
      'From Monday 15 March 2027, Omar Saleh will see At risk unless A is done or accepted, B is done and Payment request 1 is marked paid.',
    );
    expect(plain(warningLine('ar', { on: '2027-03-15', status: 'at_risk', reasons }, 'عمر صالح', { money: SAR }))).toBe(
      'اعتبارًا من الاثنين 15 مارس 2027، ستظهر لـعمر صالح الحالة «معرّض للخطر» ما لم يُنجَزْ A أو يُقبَلْ ويُنجَزْ B ويُسجَّلْ Payment request 1 مدفوعًا.',
    );
    expect(betterLine('en', { on: '2027-04-04', status: 'on_track' }, 'Omar Saleh')).toBe('From Sunday 4 April 2027, Omar Saleh will see On track.');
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
      'في خطر منذ 5 أيام عمل أو أكثر، بحسب ما أُفيد: 3 التزامات من الالتزامات المستحقة لطرف آخر أو التي يحدد العقد موعدها.',
    ]);
  });

  it('give the sponsor a payment overdue without its amount, and the team the costs without amounts', () => {
    const payment = { key: 'payment_overdue' as const, items: [{ label: 'Payment request 1', due: '2027-03-11', amountMinor: 96_000_000n }] };
    expect(reasonLines('en', payment, 'sponsor', { money: SAR })).toEqual(['A payment the client owes has been overdue since 12 March 2027.']);
    expect(reasonLines('en', payment, 'manager', { money: SAR })).toEqual(['Payment request 1, SAR 960,000.00, was due on 11 March 2027 and is not marked paid.']);
    const spent = { key: 'spent_over_budget' as const, spentMinor: 11_000_000n, plannedMinor: 10_000_000n, ...SAR };
    expect(reasonLines('en', spent, 'sponsor', { money: SAR })).toEqual(['Costs entered, SAR 110,000.00, are more than the whole budget, SAR 100,000.00.']);
    expect(reasonLines('en', spent, 'other', { money: SAR })).toEqual(['The costs entered are more than the whole budget.']);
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
    expect(w.version).toBe('Rule version 1, in use since 7 December 2026.');
    const a = ruleWording('ar', { key: { name: 'Go-live', due: '2027-08-31', source: 'Clause 4.4' }, timeZone: 'Asia/Riyadh', rule: STATUS_RULE });
    expect(a.closing).toContain('بتوقيت الرياض.');
    expect(a.version).toBe('النسخة 1 من القاعدة، المعمول بها منذ 7 ديسمبر 2026.');
    // A zone with no name in the reader's language is named by its city, and with no key date the rule says so.
    expect(ruleWording('en', { key: null, timeZone: 'America/New_York', rule: STATUS_RULE }).closing).toContain('in New York time.');
    expect(ruleWording('en', { key: null, timeZone: 'Asia/Riyadh', rule: STATUS_RULE }).offTrack.lines[0]).toBe(en.reporting.rule.offTrack.noKeyDate);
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

describe('the rings’ words (section 5)', () => {
  it('say what each check counts, then the items it names', () => {
    const check = { key: 'dates_missed' as const, state: 'late' as const, count: 1, items: [{ name: 'Solution design accepted', date: '2027-03-07', source: 'Annex B, M2' }] };
    expect(checkReason('en', check, SAR)!.line).toBe('1 contract date already missed: Solution design accepted, due 7 March 2027 (Annex B, M2).');
    expect(plain(checkReason('ar', check, SAR)!.line)).toBe('فات موعد واحد في العقد. «Solution design accepted»، الاستحقاق 7 مارس 2027 (Annex B, M2).');
    // A date still ahead says what its expected date rests on, and both dates while the contract gives two.
    const release = { name: 'Release for user acceptance testing', date: '2027-06-15', source: 'Clause 4.3', other: { date: '2027-06-22', source: 'Annex B, M4' }, expected: '2027-07-11' };
    const ahead = { key: 'dates_expected_missed' as const, state: 'attention' as const, count: 1, items: [release] };
    expect(checkReason('en', ahead, SAR)!.line).toBe(
      '1 contract date expected to be missed: Release for user acceptance testing is expected on 11 July 2027 if the rest goes to plan, due 15 June 2027 (Clause 4.3) or 22 June 2027 (Annex B, M4); the contract gives two dates.',
    );
    expect(plain(checkReason('ar', ahead, SAR)!.line)).toContain('متوقَّع في 11 يوليو 2027 إذا سار باقي العمل وفق الخطة، الاستحقاق 15 يونيو 2027 (البند 4.3) أو 22 يونيو 2027 (Annex B, M4)؛ وفي العقد موعدان');
    expect(checkReason('en', { ...ahead, items: [{ ...release, other: null }] }, SAR)!.line).toBe(
      '1 contract date expected to be missed: Release for user acceptance testing is expected on 11 July 2027 if the rest goes to plan, due 15 June 2027 (Clause 4.3).',
    );
    const critical = { key: 'critical_at_risk' as const, state: 'attention' as const, count: 1, items: [{ name: 'UX design and clickable prototype', owners: [{ name: 'Dana Yassin', confidence: 'at_risk' as const, on: '2027-03-04' }] }] };
    expect(checkReason('en', critical, SAR)!.line).toBe('1 piece of critical-path work whose owner says it is at risk: UX design and clickable prototype, which Dana Yassin said was at risk on 4 March 2027.');
    // Past its date it is late, and never counted at risk (trouble.ts), here as on every page.
    const past = { ...critical, state: 'late' as const, items: [{ ...critical.items[0]!, late: true as const, date: '2027-02-28' }] };
    expect(checkReason('en', past, SAR)!.line).toBe('1 piece of critical-path work late: UX design and clickable prototype, due 28 February 2027, which Dana Yassin said was at risk on 4 March 2027.');
    expect(plain(checkReason('ar', past, SAR)!.line)).toBe('أعمال على المسار الحرج فات موعدها: عمل واحد. «UX design and clickable prototype»، الاستحقاق 28 فبراير 2027، وتقدير Dana Yassin في 4 مارس 2027: «في خطر».');
    expect(checkReason('en', { ...past, count: 3, items: [{ name: 'Write the design', late: true, date: '2027-02-14' }, ...critical.items, ...critical.items] }, SAR)!).toMatchObject({
      heading: '1 piece of critical-path work late, and 2 whose owners say they are at risk',
      items: ['Write the design, due 14 February 2027', expect.any(String), expect.any(String)],
    });
    const owed = { key: 'owed_to_client_at_risk' as const, state: 'late' as const, count: 1, items: [{ name: 'Solution design accepted', late: true as const, reasons: ['overdue'] }] };
    expect(checkReason('en', owed, SAR)!.heading).toBe('1 commitment owed to the client late');
    const risk = { name: 'Integration complete', reasons: ['lands_late'] };
    expect(checkReason('en', { ...owed, count: 2, items: [...owed.items, risk] }, SAR)!.heading).toBe('1 commitment owed to the client late, and 1 at risk');
    expect(checkReason('en', { ...owed, state: 'attention', items: [risk] }, SAR)!.heading).toBe('1 commitment owed to the client at risk');
    expect(checkReason('ar', { ...owed, count: 3, items: [...owed.items, risk, risk] }, SAR)!.heading).toBe('التزامات مستحقة للعميل فات موعدها: التزام واحد، وفي خطر: التزامان');
    expect(checkReason('en', { key: 'finish_after_contract', state: 'late', count: 1, items: [{ name: 'Go-live', date: '2027-08-31', expected: '2027-12-08' }] }, SAR)!.line).toBe(
      'The likely finish at the pace so far, 8 December 2027, is after the contract date, 31 August 2027.',
    );
    expect(checkReason('en', { key: 'over_capacity', state: 'attention', count: 2, items: [] }, SAR)!.line).toBe('2 people are over capacity this week or next.');
    expect(checkReason('en', { key: 'dates_missed', state: 'fine', count: 0, items: [] }, SAR)).toBeNull();
  });

  it('ends a name once, whether it was typed with a full stop or not', () => {
    const risk = { key: 'risks_incomplete' as const, state: 'attention' as const, count: 1, items: [{ name: 'The hosting is not approved.', lacks: ['owner' as const] }] };
    expect(checkReason('en', risk, SAR)!.line).toBe('1 open risk lacks an owner, a response or a review date: The hosting is not approved: no owner.');
    expect(plain(checkReason('ar', { ...risk, items: [{ ...risk.items[0]!, name: 'لم تُعتمد الاستضافة.' }] }, SAR)!.items[0]!)).toMatch(/^«لم تُعتمد الاستضافة»/);
    const review = { key: 'risks_past_review' as const, state: 'late' as const, count: 1, items: [{ name: 'The hosting is not approved.', date: '2027-03-01' }] };
    expect(checkReason('en', review, SAR)!.line).toBe('1 risk past its review date: The hosting is not approved, to review by 1 March 2027.');
    // A name that ends its line gives one stop, and an ellipsis someone typed stays.
    expect(checkReason('en', { key: 'no_criteria', state: 'attention', count: 1, items: [{ name: 'Clinic list.' }] }, SAR)!.line).toBe('1 deliverable with no acceptance criteria: Clinic list.');
  });

  it('names where the contract sets a date in the reader’s words: a clause as their language says it, any other source as the contract has it', () => {
    expect(contractSource('en', 'Clause 4.4')).toBe('Clause 4.4');
    expect(contractSource('ar', 'Clause 4.4')).toBe('البند 4.4');
    expect(contractSource('en', 'البند 2.1')).toBe('Clause 2.1');
    expect(contractSource('en', 'Annex B, M2')).toBe('Annex B, M2');
    expect(contractSource('ar', 'Annex B, M2')).toBe(`${ISOLATE_START}Annex B, M2${ISOLATE_END}`);
    // On a visual a date or a clause is one unit, never split across lines.
    expect(noBreak('31 Aug 2027')).toBe('31\u00a0Aug\u00a02027');
  });

  it('read under the ring as the demo’s schedule and finance rings do', () => {
    expect(ringState('en', { attention: 4, noData: 2, tooLittleData: false })).toBe('4 need attention · 2 without data');
    expect(ringState('en', { attention: 1, noData: 0, tooLittleData: false })).toBe('1 needs attention');
    // "All fine" is said only of a ring whose every check has data.
    expect(ringState('en', { attention: 0, noData: 2, tooLittleData: false })).toBe('Nothing needs attention · 2 without data');
    expect(ringState('ar', { attention: 0, noData: 2, tooLittleData: false })).toBe('لا شيء بحاجة إلى انتباه · بلا بيانات: فحصان');
    expect([ringState('en', { attention: 0, noData: 0, tooLittleData: false }), ringState('ar', { attention: 0, noData: 0, tooLittleData: false })]).toEqual(['All fine', 'كلها سليمة']);
    expect([en.sponsor.health.noReasons, ar.sponsor.health.noReasons]).toEqual(['No check with data needs attention.', 'لا فحص له بيانات بحاجة إلى انتباه.']);
    expect(ringState('en', { attention: 0, noData: 4, tooLittleData: true })).toBe('Too little data');
    expect(ringState('ar', { attention: 4, noData: 2, tooLittleData: false })).toBe('بحاجة إلى انتباه: 4 فحوص · بلا بيانات: فحصان');
    // Under the ring, what has no data takes a line of its own, and no count is parted from its word.
    expect(ringStateLines('en', { attention: 4, noData: 2, tooLittleData: false })).toEqual(['4\u00a0need attention', '2\u00a0without data']);
    expect(ringStateLines('ar', { attention: 1, noData: 3, tooLittleData: false })).toEqual(['بحاجة إلى انتباه: فحص واحد', 'بلا بيانات: 3\u00a0فحوص']);
    expect(ringStateLines('en', { attention: 0, noData: 4, tooLittleData: true })).toEqual(['Too little data']);
    expect(ringsShowMore('en', 2)).toBe('2 of 7 rings need attention.');
    expect(ringsShowMore('ar', 2)).toBe('تحتاج إلى انتباه: حلقتان من 7.');
    expect(ringsShowMore('en', 0)).toBe('No ring needs attention.');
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
