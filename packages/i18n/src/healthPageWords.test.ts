import { describe, expect, it } from 'vitest';
import {
  earlySaid,
  finishDay,
  finishRelease,
  finishSteps,
  finishSum,
  finishTold,
  healthAsk,
  healthCheckSaid,
  healthDatesTitle,
  healthHeadline,
  healthRow,
  healthMeasured,
  healthTitle,
  healthWhy,
  healthWhyFigure,
  overWeeks,
  releaseSoFar,
  releaseStands,
  type HealthAt,
  type HealthCheckKey,
  type HealthCheckSaid,
} from './healthPageWords';
import type { ReleaseForWords } from './agileWords';
import type { Locale } from './format';
import { ar, en } from './index';
import { slipText, type SlipBit } from './slipWords';

/** The words alone: spaces that hold a pair together and the marks that isolate a name are not read. */
const plain = (words: string) => words.replaceAll('\u00a0', ' ').replace(/[\u2060\u2066-\u2069]/g, '');
const said = (bits: readonly SlipBit[]) => plain(slipText(bits));
const red = (bits: readonly SlipBit[]) => plain(slipText(bits.filter((bit) => bit.late)));
const at = (locale: Locale, more: Partial<HealthAt> = {}): HealthAt => ({ locale, today: '2027-03-10', running: true, money: { currency: 'SAR', digits: 2 }, finish: 'no_baseline', ...more });
const check = (key: HealthCheckKey, state: HealthCheckSaid['state'], items: HealthCheckSaid['items'] = [], count = items.length): HealthCheckSaid => ({ key, state, count, items });
const names = (...of: string[]) => of.map((name) => ({ name }));

const finish = check('finish_after_contract', 'late', [{ name: 'Go-live', date: '2027-08-31', source: 'Clause 4.1', expected: '2027-12-08' }]);
const over = check('forecast_over', 'late', [{ name: '', amountMinor: 30_865_400n }]);

describe('an area’s one reason', () => {
  it('leads with what it comes to, in red where it is late or over', () => {
    expect(said(healthWhy(at('en'), finish))).toBe('99 days late at the pace so far');
    expect(red(healthWhy(at('en'), finish))).toBe('99 days late');
    expect(said(healthWhy(at('ar'), finish))).toBe('متأخر 99 يومًا بالوتيرة الحالية');
    expect(said(healthWhy(at('en'), over))).toBe('SAR 308,654 over if costs carry on');
    expect(red(healthWhy(at('en'), over))).toBe('SAR 308,654 over');
  });

  it('names the one party that has gone quiet, and counts several', () => {
    const quiet = check('parties_quiet', 'attention', [{ name: 'Qamar Health Cluster', date: '2027-02-17' }]);
    expect(said(healthWhy(at('en'), quiet))).toBe('No word from Qamar Health Cluster since 17 February');
    expect(said(healthWhy(at('en'), check('parties_quiet', 'attention', [{ name: 'A' }, { name: 'B' }])))).toBe('2 parties gone quiet');
    expect(said(healthWhy(at('en', { running: false }), check('parties_quiet', 'attention', [{ name: 'Bayan Hosting', date: null }])))).toBe('No word from Bayan Hosting');
  });

  it('is red as a whole where a count of dates has passed, and never for work that only needs attention', () => {
    expect(red(healthWhy(at('en'), check('assumptions_unverified', 'late', [{ name: 'a', date: '2027-03-07' }, { name: 'b', date: '2027-02-28' }])))).toBe('2 assumptions past the date to check them');
    expect(red(healthWhy(at('en'), check('over_capacity', 'attention', [], 2)))).toBe('');
  });
});

describe('what was checked', () => {
  it('counts in words, and says dates beside missed ones as more', () => {
    expect(said(healthCheckSaid(at('en'), check('dates_missed', 'late', names('Solution design accepted'))))).toBe('One contract date is missed');
    const five = check('dates_expected_missed', 'attention', names('a', 'b', 'c', 'd', 'e'));
    expect(said(healthCheckSaid(at('en'), five, { missed: 1 }))).toBe('Five more land late if the rest goes to plan');
    expect(said(healthCheckSaid(at('en'), five))).toBe('Five contract dates land late if the rest goes to plan');
    expect(said(healthCheckSaid(at('ar'), five))).toBe('خمسة مواعيد في العقد تتأخر إذا سار باقي العمل وفق الخطة');
  });

  it('says where the finish lands, and why it can’t be measured', () => {
    expect(said(healthCheckSaid(at('en'), finish))).toBe('At the pace so far, Go-live lands on 8 December, 99 days late');
    expect(red(healthCheckSaid(at('en'), finish))).toBe('99 days late');
    expect(said(healthCheckSaid(at('en'), check('finish_after_contract', 'late', [{ name: 'Go-live', date: '2027-08-31', expected: null }])))).toBe('At the pace so far, the work would take more than five times as long as planned');
    expect(said(healthCheckSaid(at('en'), check('finish_after_contract', 'fine'), { finish: { name: 'Go-live', on: '2027-08-20' } }))).toBe('At the pace so far, Go-live lands on 20 August, in time');
    expect(said(healthCheckSaid(at('en'), check('finish_after_contract', 'no_data')))).toBe('The pace isn’t measured yet, as no baseline is saved');
  });

  it('counts what is late and what is at risk apart', () => {
    const items = [{ name: 'a', late: true as const }, { name: 'b' }, { name: 'c' }];
    expect(said(healthCheckSaid(at('en'), check('owed_to_client_at_risk', 'late', items)))).toBe('One thing owed to the client is late, and two more are at risk');
    expect(said(healthCheckSaid(at('ar'), check('critical_at_risk', 'late', items)))).toBe('مهمة واحدة تحدد موعد التشغيل فات موعدها، ومهمتان أخريان قيل إنهما معرّضتان للخطر');
    expect(said(healthCheckSaid(at('en'), check('critical_at_risk', 'attention', names('a'))))).toBe('One task that holds go-live is said to be at risk');
    // While no work leads to go-live, what the last of the work rests on holds the end of it, and is said to hold nothing more.
    const unlinked = { ...at('en'), finish: 'unlinked' as const };
    expect(said(healthCheckSaid(unlinked, check('critical_at_risk', 'attention', names('a'))))).toBe('One task that holds the end of the work is said to be at risk');
    expect(said(healthCheckSaid(unlinked, check('critical_at_risk', 'fine')))).toBe('No task that holds the end of the work is late or at risk');
  });

  it('is exact about what a risk lacks and which assumptions have no date', () => {
    expect(said(healthCheckSaid(at('en'), check('risks_incomplete', 'attention', [{ name: 'a', lacks: ['review_date'] }, { name: 'b', lacks: ['review_date'] }])))).toBe('Two risks have no review date');
    expect(said(healthCheckSaid(at('en'), check('risks_incomplete', 'attention', [{ name: 'a', lacks: ['owner', 'review_date'] }, { name: 'b', lacks: ['review_date'] }])))).toBe('Two risks lack an owner, a response or a review date');
    expect(said(healthCheckSaid(at('en'), check('assumptions_unverified', 'attention', [{ name: 'a', date: null }])))).toBe('One assumption has no date to check it');
  });

  it('says how many milestones of the contract have no work before them', () => {
    const some = (...of: string[]) => check('dates_unlinked', 'attention', names(...of));
    expect([some('a'), some('a', 'b')].flatMap((of) => (['en', 'ar'] as const).map((locale) => said(healthCheckSaid(at(locale), of))))).toEqual([
      'One contract milestone has no work before it yet',
      'مَعلَم واحد في العقد لا عمل قبله بعد',
      'Two contract milestones have no work before them yet',
      'مَعلَمان في العقد لا عمل قبلهما بعد',
    ]);
  });

  it('leaves “yet” out of a project with nothing more to set', () => {
    expect(said(healthCheckSaid(at('en'), check('duties_late', 'no_data')))).toBe('Our other duties have no dates yet');
    expect(said(healthCheckSaid(at('en', { running: false }), check('duties_late', 'no_data')))).toBe('Our other duties have no dates');
    expect(said(healthCheckSaid(at('ar', { running: false }), check('duties_late', 'no_data')))).toBe('بقية التزاماتنا بلا مواعيد');
  });

  it('has every check in both languages, with no slot left open', () => {
    for (const locale of ['en', 'ar'] as const)
      for (const key of Object.keys(en.healthPage.checks) as HealthCheckKey[])
        for (const running of [true, false])
          for (const [state, n] of [['fine', 0], ['no_data', 0], ['attention', 1], ['attention', 2], ['late', 3], ['late', 11]] as const) {
            const one = { name: 'Name', date: '2027-02-01', expected: '2027-05-01', amountMinor: 100n, lacks: ['owner' as const], number: 2, due: '2027-02-01', likely: '2027-03-01' };
            const of = check(key, state, Array.from({ length: n }, () => one), n);
            const told = [slipText(healthCheckSaid(at(locale, { running }), of)), ...(n ? [slipText(healthWhy(at(locale, { running }), of)), healthAsk(locale, of), healthRow(at(locale), of, one).note ?? ''] : [])];
            for (const words of told) expect(words, `${locale} ${key} ${state} ${n}`).not.toMatch(/[{}]|undefined|\s{2}/);
          }
  });
});

describe('an area’s one reason as a large number', () => {
  it('gives the number apart from what it counts and what it rests on', () => {
    const late = check('finish_after_contract', 'late', [{ name: 'Go-live', date: '2027-08-31', expected: '2027-12-08' }]);
    expect(healthWhyFigure(at('en'), late)).toEqual({ figure: '99', words: 'days late', note: 'at the pace so far', late: true });
    expect(healthWhyFigure(at('ar'), late)).toEqual({ figure: '99', words: 'يومًا من التأخير', note: 'بالوتيرة الحالية', late: true });
    const over = check('forecast_over', 'late', [{ name: 'Budget', amountMinor: 30_865_385n }]);
    expect(healthWhyFigure(at('en'), over)).toEqual({ figure: '308,654', unit: 'SAR', words: 'over the budget', note: 'if costs carry on', late: true });
    expect(healthWhyFigure(at('en'), check('no_criteria', 'attention', names('a', 'b', 'c', 'd', 'e')))).toEqual({ figure: '5', words: 'deliverables without acceptance criteria', late: false });
  });

  it('has none where the reason is said in words, as one and two are in Arabic', () => {
    expect(healthWhyFigure(at('en'), null)).toBeNull();
    expect(healthWhyFigure(at('en'), check('finish_after_contract', 'late', [{ name: 'Go-live' }]))).toBeNull();
    expect(healthWhyFigure(at('en'), check('parties_quiet', 'attention', [{ name: 'Qamar Health Cluster', date: '2027-02-17' }]))).toBeNull();
    expect(healthWhyFigure(at('ar'), check('decisions_late', 'late', names('a', 'b')))).toBeNull();
    expect(healthWhyFigure(at('ar'), check('decisions_late', 'late', names('a', 'b', 'c')))?.figure).toBe('3');
  });
});

describe('what an open area is headed by', () => {
  it('is what is wrong in it, what a week holds, or that it is in order', () => {
    expect(plain(healthTitle(at('en'), 'resources', check('over_capacity', 'attention', [], 2)))).toBe('Two people hold more than their week');
    expect(plain(healthTitle(at('ar'), 'resources', check('over_capacity', 'attention', [], 2)))).toBe('لدى شخصين أكثر من سعة أسبوعهما');
    expect(plain(healthTitle(at('en'), 'scope', check('no_criteria', 'attention', names('a', 'b', 'c', 'd', 'e'))))).toBe('Five deliverables have no acceptance criteria');
    expect(healthTitle(at('en'), 'governance', null)).toBe('Decisions and changes are in order');
    // A finished project's dates may have been late: nothing asks for anything any more, and that is all it says.
    expect(healthTitle(at('en'), 'schedule', null)).toBe('No date needs attention');
    expect(healthTitle({ ...at('en'), finish: 'unlinked' }, 'schedule', null)).toBe('No work leads to go-live yet');
    expect(healthTitle({ ...at('ar'), finish: 'unlinked' }, 'schedule', null)).toBe('لا عمل يوصل إلى التشغيل بعد');
    expect(healthDatesTitle(at('en'), 6)).toBe('Six contract dates land late');
    expect(healthDatesTitle(at('ar'), 6)).toBe('ستة مواعيد في العقد تتأخر');
  });

  it('is not that it is in order while a measure has nothing recorded, but what isn’t recorded', () => {
    const requests = check('changes_unsent', 'no_data');
    const more = [requests, check('dependencies_late', 'no_data'), check('duties_late', 'no_data')];
    expect(plain(healthTitle(at('en'), 'governance', null, { silent: [requests] }))).toBe('No change is recorded yet');
    expect(plain(healthTitle(at('ar'), 'governance', null, { silent: [requests] }))).toBe('لم يُسجَّل أي تغيير بعد');
    expect(plain(healthTitle(at('en'), 'schedule', null, { silent: more }))).toBe('Three measures have nothing recorded yet');
    expect(plain(healthTitle(at('ar'), 'schedule', null, { silent: more }))).toBe('ثلاثة مقاييس لم يُسجَّل لها شيء بعد');
    expect(plain(healthTitle(at('ar'), 'schedule', null, { silent: more.slice(1) }))).toBe('مقياسان لم يُسجَّل لهما شيء بعد');
    // Nothing more is expected of a project that is closing, and what is wrong is still said first.
    expect(plain(healthTitle(at('en', { running: false }), 'governance', null, { silent: more }))).toBe('Three measures have nothing recorded');
    expect(plain(healthTitle(at('en'), 'governance', check('decisions_late', 'late', names('a')), { silent: [requests] }))).toBe('One decision is past its date');
    expect(healthTitle(at('en', { finish: 'unlinked' }), 'schedule', null, { silent: more })).toBe('No work leads to go-live yet');
  });

  it('asks for the one thing that helps', () => {
    expect(plain(healthAsk('en', check('parties_unreached', 'attention', names('Qamar Health Cluster', 'Bayan Hosting'))))).toBe('Plan a message to Qamar Health Cluster');
    expect(healthAsk('en', check('assumptions_unverified', 'late', names('a', 'b')))).toBe('Check the first one');
    expect(healthAsk('en', check('assumptions_unverified', 'late', names('a')))).toBe('Check the assumption');
  });
});

describe('what is wrong, record by record', () => {
  it('gives a date, whose it is, and how late', () => {
    expect(healthRow(at('en'), check('assumptions_unverified', 'late'), { name: 'The cluster answers in ten days', date: '2027-03-07' })).toEqual({ name: 'The cluster answers in ten days', note: 'The date to check it', on: '2027-03-07', late: '3 days late' });
    expect(healthRow(at('en'), check('assumptions_unverified', 'late'), { name: 'a', date: null })).toMatchObject({ on: null, undated: true, note: 'An assumption with no date to check it' });
    const waiting = healthRow(at('en'), check('decisions_late', 'late'), { name: 'Which host?', date: '2027-03-01', waitingFor: { name: 'Omar Said', since: '2027-02-20' } });
    expect(plain(waiting.note!)).toBe('The date to decide it. It waits for Omar Said since 20 February');
  });

  it('says what a risk lacks, all of it', () => {
    expect(healthRow(at('en'), check('risks_incomplete', 'attention'), { name: 'a', lacks: ['owner', 'response', 'review_date'] }).note).toBe('A risk with no owner, no response and no review date');
    expect(healthRow(at('ar'), check('risks_incomplete', 'attention'), { name: 'a', lacks: ['review_date'] }).note).toBe('خطر بلا موعد مراجعة');
  });

  it('says who sees the worst, and when they said it', () => {
    const owners = [{ name: 'Sami Khalil', confidence: 'at_risk' as const, on: '2027-03-04' }, { name: 'Tariq Mansour', confidence: 'will_miss' as const, on: '2027-03-02' }];
    expect(plain(healthRow(at('en'), check('critical_at_risk', 'attention'), { name: 'Prototype', owners }).note!)).toBe('Tariq Mansour said on 2 March that it will miss its date');
    expect(healthRow(at('en'), check('critical_at_risk', 'late'), { name: 'Prototype', date: '2027-03-08', late: true })).toMatchObject({ on: '2027-03-08', late: '2 days late', note: null });
  });

  it('says of what is owed to the client that it is past its date once, and what else holds it up', () => {
    const late = { name: 'Solution design accepted', date: '2027-03-07', late: true } as const;
    expect(healthRow(at('en'), check('owed_to_client_at_risk', 'late'), { ...late, reasons: ['overdue'] })).toMatchObject({ late: '3 days late', note: null });
    expect(healthRow(at('en'), check('owed_to_client_at_risk', 'late'), { ...late, reasons: ['overdue', 'behind'] })).toMatchObject({ late: '3 days late', note: en.riskReasons.behind });
  });

  it('keeps the contract’s own day beside the working day before it, and counts how late it is from the working day', () => {
    const off = { on: '2027-03-06', by: '2027-03-04', holiday: false };
    const day = { name: 'Production environment ready', date: '2027-03-04', source: 'Annex B, B.5' };
    for (const key of ['dates_missed', 'dates_unlinked', 'finish_after_contract', 'duties_late', 'critical_at_risk', 'reports_late'] as const) {
      expect(healthRow(at('en'), check(key, 'late'), { ...day, off }), key).toEqual({ ...healthRow(at('en'), check(key, 'late'), day), off });
      expect('off' in healthRow(at('en'), check(key, 'late'), day), key).toBe(false);
    }
    expect(healthRow(at('en'), check('owed_to_client_at_risk', 'late'), { ...day, off, late: true, reasons: ['overdue'] })).toMatchObject({ on: '2027-03-04', off, late: '6 days late' });
    const release = { name: 'Release 1', likely: '2027-06-01', due: '2027-05-13', off: { on: '2027-05-15', by: '2027-05-13', holiday: false } };
    expect(plain(healthRow(at('en'), check('releases_after_due', 'late'), release).note!)).toBe('Likely 1 June at the pace so far, due 15 May (a Saturday, so by 13 May)');
    expect(plain(healthRow(at('ar'), check('releases_after_due', 'late'), { ...release, likely: null }).note!)).toMatch(/وموعده 15 مايو \(يوم السبت، أي بحلول 13 مايو\)$/);
  });

  it('names a board’s own columns and a sprint in the reader’s language', () => {
    expect(healthRow(at('ar'), check('columns_over_limit', 'attention'), { name: 'in_review', count: 5, limit: 3 }).name).toBe(ar.agile.board.columns.in_review);
    expect(healthRow(at('en'), check('sprints_unrecorded', 'attention'), { name: '', number: 4, lacks: ['review', 'retrospective'] })).toMatchObject({ name: 'Sprint 4', note: 'No review and no retrospective' });
  });
});

describe('the finish', () => {
  const sum = { remaining: 142, planned: 50, done: 36.5, needed: 195, on: '2027-12-08', due: '2027-08-31' };
  it('is worked out in the open', () => {
    expect(finishSum('en', sum)).toEqual({ terms: '142 × 50 ÷ 36.5', comes: '194.5 working days' });
    expect(finishSum('ar', sum)!.comes).toBe('194.5 يوم عمل');
    expect(said(finishTold(at('en'), sum))).toBe('142 working days of work remain, and 36.5 of the 50 planned by today are done. That is 195 working days from today, to 8 December, 99 days late.');
    expect(red(finishTold(at('en'), sum))).toBe('99 days late');
    expect(said(finishTold(at('ar'), sum))).toBe('بقي 142 يوم عمل. وكان المخطط حتى اليوم 50، وأُنجز منه 36.5. أي 195 يوم عمل من اليوم، حتى 8 ديسمبر، متأخر 99 يومًا.');
    expect(said(finishDay(at('en'), '2027-09-26', '2027-08-31'))).toBe('26 September, 26 days late');
    expect(said(finishDay(at('en'), '2027-08-20', '2027-08-31'))).toBe('20 August, in time');
  });

  it('has no sum when the work has kept to its plan', () => {
    expect(finishSum('en', { ...sum, done: 50 })).toBeNull();
    expect(said(finishTold(at('en'), { ...sum, done: 50, needed: 142, on: '2027-08-20' }))).toBe('142 working days of work remain. By today 50 were planned and 50 got done, so the rest is counted as planned. That is 142 working days from today, to 20 August, in time.');
    // More may be done than was planned and the end late all the same, which is said.
    const late = { ...sum, remaining: 134, done: 52, needed: 134, on: '2027-09-30' };
    expect(said(finishTold(at('en'), late))).toBe(
      "134 working days of work remain. By today 50 were planned and 52 got done, so the rest is counted as planned. That counts all the work together: the tasks that hold go-live still end after the contract’s date. That is 134 working days from today, to 30 September, 30 days late.",
    );
    expect(red(finishTold(at('en'), late))).toBe('30 days late');
  });

  it('says what the chances and past projects still need', () => {
    expect(earlySaid('en', { what: 'chances', have: 5, need: 8 })).toBe('Needs 8 stretches of four weeks; five have passed');
    expect(earlySaid('ar', { what: 'chances', have: 5, need: 8 })).toBe('يلزم 8 فترات من أربعة أسابيع، وانقضت خمس');
    expect(earlySaid('en', { what: 'past', have: 1, need: 3, approach: 'step_by_step' })).toBe('Needs 3 finished projects run step by step; there is one');
    expect(earlySaid('en', { what: 'past', have: 0, need: 3, approach: 'sprints' })).toBe('Needs 3 finished projects run in sprints; there is none');
  });
});

describe('a release', () => {
  const release = { name: 'Release 1', number: 1, case: 'forecast' as const, unit: 'points' as const, scope: 96, done: 60, leftWithBefore: 36, perSprint: 16, lastThree: [13, 18, 17], sprintsNeeded: 3, likely: '2027-04-22', plannedOn: '2027-04-08', deliveredOn: null };
  const stands = (of: Partial<ReleaseForWords>, due = '2027-04-29') => said(releaseStands(at('en'), { ...release, ...of }, due));

  it('stands against the day it is due, or says why it has no likely day', () => {
    expect(stands({})).toBe('Likely 22 April, 7 days before it is due');
    expect(stands({}, '2027-04-22')).toBe('Likely 22 April, the day it is due');
    expect(stands({}, '2027-04-15')).toBe('Likely 22 April, 7 days late');
    expect(stands({ case: 'too_early', likely: null })).toBe('Too early for a likely date');
    expect(stands({ case: 'nothing_done', likely: null })).toBe('Nothing was finished lately, so it has no likely date');
    expect(stands({ case: 'delivered', likely: null, deliveredOn: '2027-04-20' })).toBe('Delivered on 20 April');
  });

  it('says how its likely day stands to the plan where that is another day than the one it is due, and how much of it is done', () => {
    expect(releaseSoFar(at('en'), release, '2027-04-29').map(plain)).toEqual(['14 days after the plan, 8 April', '60 of 96 points done']);
    expect(releaseSoFar(at('ar'), release, '2027-04-29').map(plain)[0]).toBe('بعد المخطط، 8 أبريل، بـ14 يومًا');
    expect(releaseSoFar(at('en'), { ...release, likely: '2027-04-07' }, '2027-04-29').map(plain)[0]).toBe('1 day before the plan, 8 April');
    expect(releaseSoFar(at('en'), { ...release, likely: null }, '2027-04-29').map(plain)[0]).toBe('Planned for 8 April');
    expect(releaseSoFar(at('en'), { ...release, done: 0, scope: 0 }, '2027-04-08').map(plain)).toEqual(['Nothing is in it yet']);
    expect(releaseSoFar(at('en'), release, '2027-04-08').map(plain)).toEqual(['60 of 96 points done']);
  });

  it('says what its likely day rests on: the last sprints, or the last weeks', () => {
    expect(plain(finishRelease(at('en'), release)!)).toBe('Release 1 is likely done by 22 April, at the average of the last three sprints: 16 points.');
    expect(plain(finishRelease(at('en'), { ...release, flow: { perWeek: 4, weeks: [3, 5, 4, 4, 3, 5], weeksNeeded: 9 } })!)).toBe('Release 1 is likely done by 22 April, at the weekly average of the last six weeks: 4 items.');
    expect(finishRelease(at('en'), { ...release, case: 'too_early', likely: null })).toBeNull();
  });

  it('stands beside the work done step by step, which is counted at its own pace, or as planned', () => {
    const agile = { releases: [release], tooEarly: [] };
    const pace = { doneDays: 7, plannedDays: 10, value: 0.7 };
    expect(finishSteps('en', { pace, agile })).toEqual(['Each step-by-step task left takes its days divided by 0.70, as 7 of the 10 days of that work planned by today are done.']);
    expect(finishSteps('ar', { pace, agile }).map(plain)).toEqual(['تستغرق كل مهمة متبقية من العمل خطوة بخطوة أيامها مقسومة على 0.70، إذ أُنجز 7 من أصل 10 من أيام هذا العمل المخططة حتى اليوم.']);
    expect(finishSteps('en', { pace: { doneDays: 12, plannedDays: 10, value: 1 }, agile })).toEqual(['The step-by-step work has kept to its plan so far, so each of its tasks left takes the days planned for it.']);
    expect(finishSteps('en', { pace: null, agile })).toEqual([]);
    expect(finishSteps('en', { pace, agile: { ...agile, tooEarly: ['releases'] } })[0]).toBe('Each release is counted on the day planned for it. Done per sprint is measured once three sprints have closed.');
    expect(finishSteps('en', { pace: null, agile: { releases: [{ ...release, flow: {} }], tooEarly: ['releases'] } })).toEqual(['Each release is counted on the day planned for it. What is finished per week is measured once four weeks have finished items.']);
  });
});

describe('the page', () => {
  it('counts the areas that need attention, and claims no more than is recorded', () => {
    const lines = (of: Parameters<typeof healthHeadline>[1]) => plain(healthHeadline({ locale: 'en', today: '2027-03-10' }, of).lines.join(' '));
    expect(lines({ of: 7, troubled: 6, judged: 7, whole: 0 })).toBe('6 of 7 areas need attention');
    expect(lines({ of: 7, troubled: 1, judged: 2, whole: 1 })).toBe('One of 7 areas needs attention');
    expect(lines({ of: 7, troubled: 0, judged: 7, whole: 7 })).toBe('Every area is on track');
    // An area with something recorded for part of its measures isn't known to be on track.
    expect(lines({ of: 7, troubled: 0, judged: 7, whole: 5 })).toBe('5 of 7 areas are on track');
    expect(lines({ of: 7, troubled: 0, judged: 7, whole: 2 })).toBe('What is recorded is on track');
    expect(lines({ of: 7, troubled: 0, judged: 1, whole: 1 })).toBe('Too little recorded to judge yet');
  });

  it('says how an area’s measures stand in one line, and what is fine only where nothing is wrong', () => {
    const en = (...states: Parameters<typeof healthMeasured>[1]) => healthMeasured('en', states);
    expect(en('late', 'attention', 'attention', 'fine', 'no_data')).toBe('1 of 5 measures missed, 2 to watch');
    expect(en('late', 'fine', 'fine')).toBe('1 of 3 measures missed');
    expect(en('attention', 'fine', 'no_data')).toBe('1 of 3 measures to watch');
    expect(en('fine', 'fine')).toBe('Both measures are fine');
    expect(en('fine', 'fine', 'fine')).toBe('All 3 measures are fine');
    expect(en('fine', 'fine', 'no_data')).toBe('2 of 3 measures are fine');
    expect(en('no_data', 'no_data')).toBe('No measure has data yet');
    expect(healthMeasured('ar', ['late', 'attention', 'attention', 'fine', 'no_data'])).toBe('لم يتحقق مقياس واحد من أصل 5، واثنان للمتابعة');
    expect(healthMeasured('ar', ['attention', 'attention', 'fine'])).toBe('مقياسان للمتابعة من أصل 3');
  });

  it('says a load over its week without a rank or a red word', () => {
    expect(plain(overWeeks(at('en'), 3, { days: 8, line: 5, starts: '2027-03-06' })!)).toBe('More work than days in three weeks, up to 8 days for 5 in the week of 6 March');
    expect(plain(overWeeks(at('en'), 1, { days: 6, line: 5, starts: '2027-03-06' })!)).toBe('More work than days in one week, 6 days for 5 in the week of 6 March');
    expect(overWeeks(at('en'), 0, null)).toBeNull();
  });
});
