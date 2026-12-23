/**
 * The words of the status rule, Today's warning, the finish forecast, the forecast to completion,
 * the health rings, the confidence trend and the custom reports (docs/reports-and-sponsor.md sections
 * 5 to 7, 9, 10 and 12), composed from what packages/domain computed. The same functions serve the
 * sponsor's screen and the project manager's, so both read the same words. Each takes the domain's
 * result as it is (the types below are the parts the words read); nothing here computes a figure.
 * In an Arabic sentence, names, clauses and other words written in English keep their own direction.
 */
import { formatAmountMinor, formatDate, formatNumber, interpolate, intlTag, isolate, pluralise, type Locale, type Plural } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { nameList } from './registerWords';
import { contractDateText, deliveredText, dueDayText, expectedText, finishedInFull, missedCountText, type DeliveredForWords } from './finishWords';
import { agileCheckReason, type AgileCheckForWords } from './agileWords';

const all = (locale: Locale) => (locale === 'ar' ? ar : en);
const words = (locale: Locale) => all(locale).reporting;

/** A name, a clause or any text of the project's own, set apart from an Arabic sentence. */
const own = (locale: Locale, text: string) => (locale === 'ar' ? isolate(text) : text);
const longDate = (locale: Locale, date: string) => formatDate(locale, date, 'long');

/** A deadline's source that names a clause, in either language: "Clause 4.4", «البند 4.4». */
const CLAUSE_SOURCE = [/^clause\s+(\S+)$/i, /^البند\s+(\S+)$/];

/**
 * Where the contract sets a date, in the reader's own words: a clause as the reader's language names
 * it ("Clause 4.4", «البند 4.4»), and any other source as the contract has it ("Annex B, M2"), set
 * apart from an Arabic sentence. A report keeps an annex's reference as the contract writes it; the
 * screens of Phase 4 name it in the reader's language with clauseLabel.
 */
export function contractSource(locale: Locale, source: string): string {
  for (const pattern of CLAUSE_SOURCE) {
    const clause = pattern.exec(source.trim())?.[1];
    if (clause) return interpolate(all(locale).plans.labels.clause, { ref: clause });
  }
  return own(locale, source);
}

/**
 * Words on a visual kept on one line: a date, or a clause, never broken between its parts, so "31 Aug"
 * or "Clause 4.4" never ends one line and starts the next.
 */
export function noBreak(text: string): string {
  return text.replace(/ /g, '\u00a0');
}

/** "Monday 15 March 2027", «الاثنين 15 مارس 2027»: the day the warning names. */
export function weekdayDate(locale: Locale, date: string): string {
  const weekday = new Intl.DateTimeFormat(intlTag(locale), { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
  return `${weekday} ${longDate(locale, date)}`;
}

/** An amount in whole minor units with its currency, as the budget writes it: "SAR 406,500.00", «406,500.00 ريال». */
export function moneyText(locale: Locale, minor: bigint, money: { currency: string; digits: number }): string {
  const b = all(locale).money.budget;
  return interpolate(b.figure, { amount: formatAmountMinor(locale, minor, money.digits), currency: (b.currency as Record<string, string>)[money.currency] ?? money.currency });
}

/** A date with where the contract sets it: "7 March 2027 (Annex B, M2)", or the date alone. */
function dueText(locale: Locale, date: string, source: string | null, form: 'withSource' | 'comma' = 'withSource'): string {
  const d = words(locale).due;
  return source ? interpolate(d[form], { date: longDate(locale, date), source: contractSource(locale, source) }) : interpolate(d.plain, { date: longDate(locale, date) });
}

const lowerFirst = (locale: Locale, text: string) => (locale === 'en' ? text.charAt(0).toLowerCase() + text.slice(1) : text);

const nextDay = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

// ---------------------------------------------------------------------------------------------
// The status
// ---------------------------------------------------------------------------------------------

/** The status as shown (packages/domain `ShownStatus`): the rule's status, or "Finished" once the key date's milestone is done with nothing counting against it. */
export type ProjectStatusWord = 'on_track' | 'at_risk' | 'off_track' | 'finished';

export function projectStatusWord(locale: Locale, status: ProjectStatusWord): string {
  return words(locale).status.words[status];
}

/** "Since 8 March 2027". */
export function sinceLine(locale: Locale, date: string): string {
  return interpolate(words(locale).status.since, { date: longDate(locale, date) });
}

/**
 * "Last changed 10 March 2027, 09:00": the latest snapshot's time, in the project's time zone. `day` is
 * the project's day the rule ran for, when known: the demo pins the project's day but not the clock,
 * and outside tests and the demo it is the day of `at` in the project's time zone.
 */
export function updatedLine(locale: Locale, at: Date | string, timeZone: string, day?: string): string {
  const when = typeof at === 'string' ? new Date(at) : at;
  const date = day ? longDate(locale, day) : new Intl.DateTimeFormat(intlTag(locale), { day: 'numeric', month: 'long', year: 'numeric', timeZone }).format(when);
  const time = new Intl.DateTimeFormat(intlTag(locale), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone }).format(when);
  return interpolate(words(locale).status.updated, { date, time });
}

/**
 * "What the sponsor sees: At risk, since 8 March 2027.", in the project at a glance on Today. A finished
 * project's line carries its finish: "What the sponsor sees: Finished on 28 October 2026, 28 days after its
 * contract date, 30 September 2026."
 */
export function atAGlanceLine(locale: Locale, status: ProjectStatusWord, since: string, forecast?: Pick<ForecastForWords, 'case' | 'contract' | 'done' | 'key'> | null): string {
  const finished = status === 'finished' && forecast ? finishedSentence(locale, forecast) : null;
  if (finished) return interpolate(words(locale).status.atAGlanceFinished, { finished });
  return interpolate(words(locale).status.atAGlance, { status: projectStatusWord(locale, status), date: longDate(locale, since) });
}

/** "Counts from 24 March 2027 if it still holds.", under a reason the managers see under "Not counting yet". */
export function countsFromLine(locale: Locale, date: string): string {
  return interpolate(words(locale).status.countsFrom, { date: longDate(locale, date) });
}

type Back = { since: string; clearsOn: string } | null;

/** A contract date passed with its work undone. `other`: the contract's second date for it, while it gives two and neither is settled; both are then said. */
export interface MissedDateForWords {
  name: string;
  due: string;
  source: string | null;
  other?: { date: string; source: string | null } | null;
  owedToParty: boolean;
}

/** The parts of a status reason its words read (packages/domain `StatusReason`). */
export type ReasonForWords =
  | { key: 'key_date_missed' | 'contract_date_missed'; items: readonly MissedDateForWords[] }
  | { key: 'duty_missed'; items: readonly { label: string; due: string; clause: string | null }[] }
  | { key: 'payment_overdue'; items: readonly { label: string; due: string; amountMinor: bigint }[] }
  | { key: 'spent_over_budget'; spentMinor: bigint; plannedMinor: bigint; currency: string; digits: number }
  | { key: 'likely_after_contract'; firstOn: string; likely: string | null; contract: string; back: Back }
  | { key: 'cost_forecast_over'; firstOn: string; forecastMinor: bigint | null; plannedMinor: bigint; currency: string; digits: number; back: Back }
  | { key: 'owed_work_at_risk'; firstOn: string; count: number; back: Back };

/**
 * Who reads the reasons: the managers, with the names behind the confidence reason; the sponsor,
 * who reads amounts; everyone else outside `app.budget_summary`, who reads no amount.
 */
export type StatusReader = 'manager' | 'sponsor' | 'other';

export interface ReasonContext {
  /** The project's currency, for payment requests. */
  money: { currency: string; digits: number };
  /** For the managers: the commitments behind the confidence reason, each with its owners, worded on the server from the check-ins they read. */
  owedNames?: readonly { task: string; owners: readonly string[] }[];
}

const backLine = (locale: Locale, template: string, from: string, back: { since: string; clearsOn: string }, contract?: string) =>
  interpolate(template, { date: longDate(locale, from), back: longDate(locale, back.since), clears: longDate(locale, back.clearsOn), contract: contract ? longDate(locale, contract) : '' });

/** A missed date's sentence: its one day, or both days and that the contract gives two, with the earlier counting, while neither is settled. */
function missedLine(locale: Locale, i: MissedDateForWords, sentence: string): string {
  const w = words(locale);
  const due = i.other ? interpolate(w.due.either, { first: dueText(locale, i.due, i.source), second: dueText(locale, i.other.date, i.other.source) }) : dueText(locale, i.due, i.source);
  const line = interpolate(sentence, { key: own(locale, i.name), task: own(locale, i.name), due });
  return i.other ? `${line} ${w.reasons.two_dates}` : line;
}

/** A reason in the reader's words, one sentence for each thing it counts. */
export function reasonLines(locale: Locale, reason: ReasonForWords, reader: StatusReader, context: ReasonContext): string[] {
  const r = words(locale).reasons;
  const plain = words(locale).readerReasons;
  switch (reason.key) {
    case 'key_date_missed':
      return reason.items.map((i) => missedLine(locale, i, r.key_date_missed));
    case 'contract_date_missed':
      return reason.items.map((i) => missedLine(locale, i, i.owedToParty ? r.contract_date_missed_owed : r.contract_date_missed));
    case 'duty_missed':
      return reason.items.map((i) =>
        interpolate(r.duty_missed, {
          duty: own(locale, i.label),
          due: i.clause ? interpolate(words(locale).due.clause, { date: longDate(locale, i.due), clause: own(locale, i.clause) }) : dueText(locale, i.due, null),
        }),
      );
    case 'payment_overdue':
      if (reader !== 'manager') return reason.items.map((i) => interpolate(plain.payment_overdue, { date: longDate(locale, nextDay(i.due)) }));
      return reason.items.map((i) => interpolate(r.payment_overdue, { payment: own(locale, i.label), amount: moneyText(locale, i.amountMinor, context.money), date: longDate(locale, i.due) }));
    case 'spent_over_budget':
      if (reader === 'other') return [plain.spent_over_budget];
      return [interpolate(r.spent_over_budget, { spent: moneyText(locale, reason.spentMinor, reason), budget: moneyText(locale, reason.plannedMinor, reason) })];
    case 'likely_after_contract':
      if (reason.back) return [backLine(locale, r.likelyBack, reason.firstOn, reason.back, reason.contract)];
      return [
        reason.likely
          ? interpolate(r.likely_after_contract, { likely: longDate(locale, reason.likely), contract: longDate(locale, reason.contract), date: longDate(locale, reason.firstOn) })
          : interpolate(r.likely_too_slow, { contract: longDate(locale, reason.contract), date: longDate(locale, reason.firstOn) }),
      ];
    case 'cost_forecast_over':
      if (reason.back) return [backLine(locale, r.costBack, reason.firstOn, reason.back)];
      if (reader === 'other' || reason.forecastMinor === null) return [interpolate(plain.cost_forecast_over, { date: longDate(locale, reason.firstOn) })];
      return [interpolate(r.cost_forecast_over, { forecast: moneyText(locale, reason.forecastMinor, reason), budget: moneyText(locale, reason.plannedMinor, reason), date: longDate(locale, reason.firstOn) })];
    case 'owed_work_at_risk': {
      if (reason.back) return [backLine(locale, r.owedBack, reason.firstOn, reason.back)];
      const named = context.owedNames;
      if (reader !== 'manager' || !named || named.length === 0) return [pluralise(locale, plain.owed_work_at_risk, reason.count)];
      const names = named.map((n) => interpolate(r.named, { task: own(locale, n.task), owners: nameList(locale, n.owners) })).join(locale === 'ar' ? '، ' : '; ');
      return [pluralise(locale, r.owed_work_at_risk, named.length, { names })];
    }
  }
}

// ---------------------------------------------------------------------------------------------
// "How this status is set"
// ---------------------------------------------------------------------------------------------

export interface RuleWording {
  title: string;
  intro: string;
  offTrack: { heading: string; lines: string[] };
  atRisk: { heading: string; lines: string[] };
  onTrack: string;
  closing: string;
  version: string;
}

/** The project's time zone as the rule names it: "Riyadh time", «الرياض». */
export function zoneName(locale: Locale, timeZone: string): string {
  const rule = words(locale).rule;
  const named = (rule.cities as Record<string, string>)[timeZone];
  // A zone with no name in the reader's language is named by its city as the time zone database writes it.
  const city = named ?? own(locale, (timeZone.split('/').at(-1) ?? timeZone).replaceAll('_', ' '));
  return interpolate(rule.zone, { city });
}

/**
 * The plain words of the rule (section 9.3), the same on the sponsor's screen and the project
 * manager's. `key` is the key date, the milestone due on the contract's finish date, when the
 * Schedule has one; `rule` is the rule's version and the day it came into use (packages/domain
 * `STATUS_RULE`).
 */
export function ruleWording(locale: Locale, input: { key: { name: string; due: string; source: string | null } | null; timeZone: string; rule: { version: number; since: string } }): RuleWording {
  const w = words(locale);
  const r = w.rule;
  const keyLine = input.key
    ? interpolate(r.offTrack.keyDate, { key: own(locale, input.key.name), due: dueText(locale, input.key.due, input.key.source, 'comma') })
    : r.offTrack.noKeyDate;
  return {
    title: r.title,
    intro: r.intro,
    offTrack: { heading: w.status.words.off_track, lines: [keyLine, r.offTrack.spent, r.offTrack.likely] },
    atRisk: { heading: w.status.words.at_risk, lines: [r.atRisk.contractDate, r.atRisk.duty, r.atRisk.payment, r.atRisk.cost, r.atRisk.confidence] },
    onTrack: interpolate(r.onTrack, { status: w.status.words.on_track }),
    closing: interpolate(r.closing, { zone: zoneName(locale, input.timeZone) }),
    version: interpolate(r.version, { version: formatNumber(locale, input.rule.version), date: longDate(locale, input.rule.since) }),
  };
}

// ---------------------------------------------------------------------------------------------
// Today's warning
// ---------------------------------------------------------------------------------------------

/** What would have to happen for each reason of a change for the worse not to happen, in the warning's words. */
function conditions(locale: Locale, reason: ReasonForWords, context: ReasonContext): string[] {
  const c = words(locale).warning.conditions;
  const condition = (i: MissedDateForWords, text: string) => {
    const said = interpolate(text, { key: own(locale, i.name), task: own(locale, i.name) });
    return i.other ? interpolate(c.two_dates, { condition: said, dates: dueDayText(locale, i.due, i.other.date) }) : said;
  };
  switch (reason.key) {
    case 'key_date_missed':
      return reason.items.map((i) => condition(i, c.key_date_missed));
    case 'contract_date_missed':
      return reason.items.map((i) => condition(i, i.owedToParty ? c.contract_date_missed_owed : c.contract_date_missed));
    case 'duty_missed':
      return reason.items.map((i) => interpolate(c.duty_missed, { duty: own(locale, i.label) }));
    case 'payment_overdue':
      return reason.items.map((i) => interpolate(c.payment_overdue, { payment: own(locale, i.label) }));
    case 'likely_after_contract':
      return [interpolate(c.likely_after_contract, { contract: longDate(locale, reason.contract) })];
    case 'cost_forecast_over':
      return [c.cost_forecast_over];
    case 'owed_work_at_risk': {
      const owners = [...new Set((context.owedNames ?? []).flatMap((n) => n.owners))];
      return owners.length > 0 ? [interpolate(c.owed_work_at_risk, { names: nameList(locale, owners) })] : [];
    }
    case 'spent_over_budget':
      // It follows a cost being entered, so it is never foreseen.
      return [];
  }
}

function joined(locale: Locale, parts: readonly string[]): string {
  const w = words(locale).warning;
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(w.join)}${w.joinLast}${parts.at(-1)}`;
}

/**
 * Today's warning: "From Monday 15 March 2027, Omar Saleh will see At risk unless Clinic list loaded
 * is done." `sponsor` is the sponsor's name, or null when the project has none.
 */
export function warningLine(locale: Locale, change: { on: string; status: ProjectStatusWord; reasons: readonly ReasonForWords[] }, sponsor: string | null, context: ReasonContext): string {
  const w = words(locale).warning;
  const params = { date: weekdayDate(locale, change.on), status: projectStatusWord(locale, change.status), sponsor: sponsor ? own(locale, sponsor) : '', conditions: joined(locale, change.reasons.flatMap((r) => conditions(locale, r, context))) };
  return interpolate(sponsor ? w.worse : w.worseNoSponsor, params);
}

/** A change for the better, a plain line under the status: "From Sunday 4 April 2027, Omar Saleh will see On track." */
export function betterLine(locale: Locale, change: { on: string; status: ProjectStatusWord }, sponsor: string | null): string {
  const w = words(locale).warning;
  return interpolate(sponsor ? w.better : w.betterNoSponsor, { date: weekdayDate(locale, change.on), status: projectStatusWord(locale, change.status), sponsor: sponsor ? own(locale, sponsor) : '' });
}

// ---------------------------------------------------------------------------------------------
// The finish forecast
// ---------------------------------------------------------------------------------------------

/** The parts of the finish forecast its words read (packages/domain `FinishForecast`). */
export interface ForecastForWords {
  case: 'range' | 'no_baseline' | 'too_early' | 'too_slow' | 'no_schedule' | 'finished';
  key: { name: string } | null;
  contract: { date: string; source: string | null } | null;
  earliest: string | null;
  likely: string | null;
  pace: { doneDays: number; plannedDays: number; value: number } | null;
  remaining: number | null;
  needed: number | null;
  baselineSavedOn: string | null;
  /** How far the finish falls from the contract date: `days` in calendar days, as every distance in time is said. */
  against: { side: 'before' | 'on' | 'after'; days: number | null; workingDays: number | null } | null;
  oneDate: boolean;
  /** Once the key date's milestone is done: the day it was done, the calendar days from the contract date, and the later day the client accepted it (packages/domain `FinishForecast.done`). */
  done?: { on: string | null; days: number | null; accepted?: string } | null;
  /** While the key date's milestone is delivered and waits for its party: said in place of the dates (packages/domain `FinishForecast.delivered`). */
  delivered?: DeliveredForWords;
}

/** Whether the reader can act on a missing piece: the managers are told what to do; everyone else, the sponsor included, what is missing. */
export type ForecastReader = 'manager' | 'other';

const days = (locale: Locale, n: number, phrase: 'days' | 'workingDays' | 'daysOfWork') => pluralise(locale, words(locale).phrases[phrase], n);

/** The line that stands for the forecast when it has too little data; null when it has a range. */
function tooLittle(locale: Locale, f: ForecastForWords, reader: ForecastReader): string | null {
  const w = words(locale).forecast;
  switch (f.case) {
    case 'range':
      return null;
    case 'no_baseline':
      return interpolate(reader === 'manager' ? w.noBaselineManagers : w.noBaselineOthers, { key: f.key ? own(locale, f.key.name) : w.theFinish, date: longDate(locale, f.earliest!) });
    case 'too_early':
      return w.tooEarly;
    case 'too_slow':
      return w.tooSlow;
    case 'no_schedule':
      return reader === 'manager' ? w.noScheduleManagers : w.noScheduleOthers;
    case 'finished':
      return f.done?.on ? null : interpolate(w.finished.noDay, { key: f.key ? own(locale, f.key.name) : w.theFinish });
  }
}

/**
 * A finished project's sentence (decision of 20 December 2026): the day its key date's milestone was done,
 * against the contract date, in calendar days, as every screen says it: "Finished on 28 October 2026, 28
 * days after its contract date, 30 September 2026." and, where the reader reads acceptances, "Accepted on 3
 * November 2026." Null unless the forecast is finished with its day recorded.
 */
export function finishedSentence(locale: Locale, f: Pick<ForecastForWords, 'case' | 'contract' | 'done' | 'key'>): string | null {
  if (f.case !== 'finished') return null;
  if (!f.done?.on) return interpolate(words(locale).forecast.finished.noDay, { key: f.key ? own(locale, f.key.name) : words(locale).forecast.theFinish });
  return finishedInFull(locale, { ...f.done, days: f.contract ? f.done.days : null }, f.contract?.date);
}

/**
 * The forecast card's title, which states the answer: "Likely to finish on 8 December 2027, after
 * the contract date." With too little data, that case's line stands as the title. An observer's
 * Report sentence carries the same title after the status.
 */
/** The likely date with what it rests on, wherever a sentence gives it: "8 December 2027 at the pace so far". */
const atPaceText = (locale: Locale, on: string): string => expectedText(locale, { restToPlan: null, atPace: on })!;

export function forecastTitle(locale: Locale, f: ForecastForWords, reader: ForecastReader): string {
  if (f.delivered) return `${deliveredText(locale, f.delivered)}.`;
  const missing = tooLittle(locale, f, reader);
  if (missing) return missing;
  if (f.case === 'finished') {
    const t = words(locale).forecast.finished.title;
    return interpolate(f.against ? t[f.against.side] : t.noContract, { done: longDate(locale, f.done!.on!) });
  }
  const t = words(locale).forecast.title;
  return interpolate(f.against ? t[f.against.side] : t.noContract, { likely: atPaceText(locale, f.likely!) });
}

/** The sentence under the band: the range against the contract date, or one date with the calendar days between; the delivery alone while it waits for its party. */
export function forecastSentence(locale: Locale, f: ForecastForWords, reader: ForecastReader): string {
  if (f.delivered) return `${deliveredText(locale, f.delivered)}.`;
  const w = words(locale).forecast;
  const missing = tooLittle(locale, f, reader);
  if (missing) return f.case === 'no_baseline' && !f.contract ? `${missing} ${w.noContract}` : missing;
  if (f.case === 'finished') return finishedSentence(locale, f)!;
  const likely = atPaceText(locale, f.likely!);
  const earliest = () => expectedText(locale, { restToPlan: f.earliest, atPace: null })!;
  if (!f.contract || !f.against) return `${interpolate(w.sentence.rangeNoContract, { likely, earliest: earliest() })} ${w.noContract}`;
  const contract = dueText(locale, f.contract.date, f.contract.source);
  if (!f.oneDate) return interpolate(w.sentence.range, { likely, earliest: earliest(), contract });
  if (f.against.side === 'on') return f.contract.source ? interpolate(w.sentence.on, { likely, source: contractSource(locale, f.contract.source) }) : interpolate(w.sentence.onPlain, { likely });
  return interpolate(w.sentence[f.against.side], { likely, contract, days: days(locale, Math.abs(f.against.days ?? 0), 'days') });
}

/** "Likely to miss the contract date", beside the red part of the band. */
export function likelyToMissLabel(locale: Locale): string {
  return words(locale).forecast.likelyToMiss;
}

const weekdayName = (locale: Locale, weekday: number) => new Intl.DateTimeFormat(intlTag(locale), { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2023, 0, 1 + weekday)));

/**
 * "How this forecast is worked out": the two dates, each from its assumption, with the pace's
 * figures, and the basis it rests on. Null unless the forecast has a range.
 */
export function forecastMethod(
  locale: Locale,
  f: ForecastForWords,
  calendar: { workingWeekdays: readonly number[]; holidays: readonly string[] },
): { title: string; earliest: string; earliestBody: string; likely: string; likelyBody: string; closing: string; basis: string } | null {
  if (f.case !== 'range' || !f.pace || f.baselineSavedOn === null) return null;
  const m = words(locale).forecast.method;
  const baselineDate = longDate(locale, f.baselineSavedOn);
  const sorted = [...calendar.workingWeekdays].sort((a, b) => a - b);
  // A week that runs over its end (Saturday to Wednesday) starts after its gap.
  const start = sorted.find((d) => !sorted.includes((d + 6) % 7)) ?? sorted[0]!;
  const ordered = [...sorted.filter((d) => d >= start), ...sorted.filter((d) => d < start)];
  const week = interpolate(m.week, { first: weekdayName(locale, ordered[0]!), last: weekdayName(locale, ordered.at(-1)!) });
  const holidays = calendar.holidays.length === 0 ? m.noHolidays : pluralise(locale, m.holidays, calendar.holidays.length);
  return {
    title: m.title,
    earliest: interpolate(m.earliest, { earliest: longDate(locale, f.earliest!) }),
    earliestBody: m.earliestBody,
    likely: interpolate(m.likely, { likely: longDate(locale, f.likely!) }),
    likelyBody: interpolate(m.likelyBody, {
      baselineDate,
      done: days(locale, f.pace.doneDays, 'daysOfWork'),
      planned: days(locale, f.pace.plannedDays, 'daysOfWork'),
      pace: new Intl.NumberFormat(intlTag(locale), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(f.pace.value),
      remaining: formatNumber(locale, f.remaining ?? 0),
      needed: days(locale, f.needed ?? 0, 'workingDays'),
    }),
    closing: m.closing,
    basis: interpolate(m.basis, { baselineDate, week, holidays }),
  };
}

// ---------------------------------------------------------------------------------------------
// Budget spent against work done
// ---------------------------------------------------------------------------------------------

/** The parts of the forecast to completion its words read (packages/domain `BudgetForecast`). */
export interface BudgetForWords {
  case: 'no_lines' | 'no_costs' | 'too_early' | 'forecast';
  plannedMinor: bigint;
  spentMinor: bigint;
  earnedMinor: bigint;
  asBudgetedMinor: bigint;
  atRateMinor: bigint | null;
  overMinor: bigint | null;
  rateMinor: bigint | null;
  costsTo: string | null;
}

/**
 * The card's sentence and detail (section 7.3), or what is missing (section 7.4). The managers are
 * told how to add a budget; the sponsor, that none is entered.
 */
export function budgetWords(
  locale: Locale,
  b: BudgetForWords,
  money: { currency: string; digits: number },
  reader: 'manager' | 'sponsor',
): { sentence: string; forecastLine: string | null; overBy: string | null; asBudgeted: string | null; rate: string | null; costsTo: string | null } {
  const w = words(locale).budget;
  const amount = (minor: bigint) => moneyText(locale, minor, money);
  const costsTo = b.costsTo ? interpolate(w.costsTo, { date: longDate(locale, b.costsTo) }) : null;
  // Money spent past the budget is over it; a forecast past it is only likely to be.
  const over = b.overMinor && b.overMinor > 0n ? b.overMinor : null;
  const overBy = b.spentMinor > b.plannedMinor ? interpolate(all(locale).money.budget.overBy, { amount: amount(b.spentMinor - b.plannedMinor) }) : over ? interpolate(w.overBy, { amount: amount(over) }) : null;
  const none = { forecastLine: null, overBy: null, asBudgeted: null, rate: null, costsTo };
  if (b.case === 'no_lines') return { sentence: reader === 'manager' ? w.noLinesManagers : w.noLinesSponsor, ...none, costsTo: null };
  if (b.case === 'no_costs') return { sentence: w.noCosts, ...none };
  const asBudgeted = interpolate(w.asBudgeted, { amount: amount(b.asBudgetedMinor) });
  // "SAR 1.00 of work has cost SAR 1.09"; Arabic says «كلّف كل ريال من العمل 1.09 ريال».
  const currencyWord = (all(locale).money.budget.currency as Record<string, string>)[money.currency] ?? money.currency;
  const one = locale === 'ar' ? currencyWord : amount(10n ** BigInt(money.digits));
  const rate = b.rateMinor !== null ? interpolate(w.rate, { one, rate: amount(b.rateMinor) }) : null;
  const plain = interpolate(w.sentenceAsBudgeted, { spent: amount(b.spentMinor), earned: amount(b.earnedMinor), budget: amount(b.plannedMinor) });
  if (b.case === 'too_early') return { sentence: `${plain} ${w.tooEarly}`, forecastLine: null, overBy, asBudgeted, rate, costsTo };
  return {
    sentence: interpolate(w.sentence, { spent: amount(b.spentMinor), earned: amount(b.earnedMinor), forecast: amount(b.atRateMinor!), budget: amount(b.plannedMinor) }),
    forecastLine: over
      ? interpolate(w.forecastOver, { forecast: amount(b.atRateMinor!), over: amount(over) })
      : interpolate(w.forecastWithin, { forecast: amount(b.atRateMinor!), budget: amount(b.plannedMinor) }),
    overBy,
    asBudgeted,
    rate,
    costsTo,
  };
}

// ---------------------------------------------------------------------------------------------
// The health rings
// ---------------------------------------------------------------------------------------------

export type RingDomainWord = 'governance' | 'scope' | 'schedule' | 'finance' | 'stakeholders' | 'resources' | 'risk';

export function ringTitle(locale: Locale, domain: RingDomainWord): string {
  return words(locale).rings.domains[domain];
}

/** The words under a ring: "All fine" when every check has data and none needs attention, "Nothing needs attention · 2 without data", "4 need attention · 2 without data", or "Too little data". */
export function ringState(locale: Locale, ring: { attention: number; noData: number; tooLittleData: boolean }): string {
  return ringStateParts(locale, ring).join(' · ');
}

function ringStateParts(locale: Locale, ring: { attention: number; noData: number; tooLittleData: boolean }): string[] {
  const w = words(locale).rings;
  if (ring.tooLittleData) return [w.tooLittleData];
  const first = ring.attention > 0 ? pluralise(locale, w.needAttention, ring.attention) : ring.noData === 0 ? w.allFine : w.nothingNeedsAttention;
  return ring.noData === 0 ? [first] : [first, pluralise(locale, w.withoutData, ring.noData)];
}

/**
 * The same words as lines for under the ring: what needs attention, then what has no data on a line
 * of its own, each count kept on one line with the word after it, so "2 without data" never breaks
 * between the two: ["4 need attention", "2 without data"].
 */
export function ringStateLines(locale: Locale, ring: { attention: number; noData: number; tooLittleData: boolean }): string[] {
  return ringStateParts(locale, ring).map((part) => part.replace(/(\d)\s+/g, '$1\u00a0'));
}

/** What would feed a ring with no data, for the managers: "Confirm the risk register to see this." */
export function ringFeed(locale: Locale, feed: keyof typeof en.reporting.rings.feeds): string {
  return words(locale).rings.feeds[feed];
}

/** Report's "Show more" line for Health: "2 of 7 rings need attention." */
export function ringsShowMore(locale: Locale, needingAttention: number): string {
  const w = words(locale).rings;
  return needingAttention === 0 ? w.noneNeedAttention : pluralise(locale, w.showMore, needingAttention);
}

/** The parts of a ring's check its reason reads (packages/domain `RingCheck`): step 3c's checks and those of work in sprints. */
export interface RingCheckForWords {
  key: keyof typeof en.reporting.rings.checks | AgileCheckForWords['key'];
  state: 'fine' | 'attention' | 'late' | 'no_data';
  count: number;
  items: readonly {
    name: string;
    date?: string | null;
    source?: string | null;
    other?: { date: string; source: string | null } | null;
    expected?: string | null;
    late?: true;
    owners?: readonly { name: string; confidence: 'sure' | 'likely' | 'at_risk' | 'will_miss'; on: string }[];
    waitingFor?: { name: string; since: string } | null;
    reasons?: readonly string[];
    gap?: 'none' | 'two';
    issue?: 'no_owner' | 'past_review';
    lacks?: readonly ('owner' | 'response' | 'review_date' | 'review' | 'retrospective')[];
    amountMinor?: bigint;
    likely?: string | null;
    due?: string | null;
    count?: number;
    limit?: number;
    number?: number;
  }[];
}

type CheckItem = RingCheckForWords['items'][number];
type StepCheckKey = keyof typeof en.reporting.rings.checks;
/** The checks whose reason lists the items it counts; the others say it in one sentence. */
type ListedCheck = Exclude<StepCheckKey, 'finish_after_contract' | 'forecast_over' | 'engagement_gaps' | 'over_capacity'>;
const isAgileCheck = (check: RingCheckForWords): check is RingCheckForWords & { key: AgileCheckForWords['key'] } => check.key in en.agile.rings.checks;

/** A due date of a check, with both dates while the contract gives two: "due 7 March 2027 (Annex B, M2)". */
const contractDueText = (locale: Locale, i: CheckItem) => contractDateText(locale, { due: i.date!, source: i.source ?? null, other: i.other ?? null }, { sources: true });

/** How many pieces are late and how many at risk, counted apart as on every page: "1 commitment owed to the client late, and 2 at risk". */
function lateAndAtRisk(locale: Locale, w: { heading: Plural; late: Plural; lateAndAtRisk: Plural }, items: RingCheckForWords['items']): string {
  const late = items.filter((i) => i.late).length;
  const atRisk = items.length - late;
  if (late === 0) return pluralise(locale, w.heading, atRisk);
  const first = pluralise(locale, w.late, late);
  return atRisk === 0 ? first : pluralise(locale, w.lateAndAtRisk, atRisk, { late: first });
}

/** One item of a check, in the words of its reason. */
function checkItem(locale: Locale, key: ListedCheck, i: CheckItem, money: { currency: string; digits: number }): string {
  const c = words(locale).rings.checks;
  // A name typed as a sentence loses its full stop inside the line; the record keeps it as typed.
  const name = own(locale, i.name.trim().replace(/(?<![.])[.。]$/u, ''));
  const date = i.date ? longDate(locale, i.date) : '';
  switch (key) {
    case 'decisions_late':
      return i.waitingFor
        ? interpolate(c.decisions_late.waiting, { name, date, who: own(locale, i.waitingFor.name), since: longDate(locale, i.waitingFor.since) })
        : interpolate(c.decisions_late.item, { name, date });
    case 'requests_late':
      return interpolate(c.requests_late.item, { name, date });
    case 'dates_missed':
      return interpolate(c.dates_missed.item, { name, due: contractDueText(locale, i) });
    case 'dates_expected_missed':
      return interpolate(c.dates_expected_missed.item, { name, expected: expectedText(locale, { restToPlan: i.expected!, atPace: null })!, due: contractDueText(locale, i) });
    case 'critical_at_risk': {
      const owners = i.owners ?? [];
      const due = i.late ? contractDueText(locale, i) : '';
      if (owners.length === 0) return interpolate(c.critical_at_risk.past, { name, due });
      const worst = owners.some((o) => o.confidence === 'will_miss') ? 'will_miss' : 'at_risk';
      const saying = owners.filter((o) => o.confidence === worst);
      const on = saying.map((o) => o.on).sort().at(-1)!;
      return interpolate(c.critical_at_risk[i.late ? (`past_${worst}` as const) : worst], { name, due, owners: nameList(locale, saying.map((o) => o.name)), date: longDate(locale, on) });
    }
    case 'dependencies_late':
      return interpolate(c.dependencies_late.item, { name, date });
    case 'duties_late':
      return interpolate(c.duties_late.item, {
        name,
        due: i.source ? interpolate(words(locale).due.clause, { date, clause: own(locale, i.source) }) : dueText(locale, i.date!, null),
      });
    case 'lines_over':
      return interpolate(c.lines_over.item, { name, amount: moneyText(locale, i.amountMinor ?? 0n, money) });
    case 'acceptances_unbilled':
      return interpolate(c.acceptances_unbilled.item, { name, date });
    case 'payments_overdue':
      return interpolate(c.payments_overdue.item, { name, date, amount: moneyText(locale, i.amountMinor ?? 0n, money) });
    case 'reports_late':
      return interpolate(c.reports_late.item, { name, date });
    case 'owed_to_client_at_risk': {
      const why = (i.reasons ?? []).map((r) => lowerFirst(locale, (all(locale).riskReasons as Record<string, string>)[r] ?? r)).join(locale === 'ar' ? '، ' : '; ');
      return interpolate(c.owed_to_client_at_risk.item, { name, why });
    }
    case 'accountability':
      return interpolate(i.gap === 'two' ? c.accountability.two : c.accountability.none, { name });
    case 'risks_incomplete':
      return interpolate(c.risks_incomplete.item, {
        name,
        lacks: (i.lacks ?? [])
          .filter((l): l is keyof typeof c.risks_incomplete.lacks => l in c.risks_incomplete.lacks)
          .map((l) => c.risks_incomplete.lacks[l])
          .join(c.risks_incomplete.lacksJoin),
      });
    case 'risks_past_review':
      return interpolate(c.risks_past_review.item, { name, date });
    case 'assumptions_unverified':
      return i.date ? interpolate(c.assumptions_unverified.item, { name, date }) : interpolate(c.assumptions_unverified.none, { name });
    case 'issues':
      return i.issue === 'past_review' ? interpolate(c.issues.pastReview, { name, date }) : interpolate(c.issues.noOwner, { name });
    case 'parties_quiet':
      return i.date ? interpolate(c.parties_quiet.item, { name, date }) : interpolate(c.parties_quiet.never, { name });
    case 'changes_unsent':
    case 'no_criteria':
    case 'checks_not_passed':
    case 'parties_unreached':
    case 'unassigned':
      return interpolate(c[key].item, { name });
  }
}

/**
 * A check's reason: what it counts, then the items it names, each of which opens its record.
 * "1 contract date missed: Solution design accepted, due 7 March 2027 (Annex B, M2)." Null for a
 * check that is fine or has no data.
 */
export function checkReason(locale: Locale, check: RingCheckForWords, money: { currency: string; digits: number }): { heading: string; items: string[]; line: string } | null {
  if (check.state === 'fine' || check.state === 'no_data') return null;
  if (isAgileCheck(check)) return agileCheckReason(locale, check);
  const w = words(locale).rings;
  const c = w.checks;
  // Sentences that count without listing: the forecast, the budget, and the counts of people.
  if (check.key === 'finish_after_contract') {
    const i = check.items[0]!;
    const line = i.expected ? interpolate(c.finish_after_contract.likely, { likely: longDate(locale, i.expected), contract: longDate(locale, i.date!) }) : c.finish_after_contract.tooSlow;
    return { heading: line, items: [], line };
  }
  if (check.key === 'forecast_over') {
    const line = interpolate(c.forecast_over.sentence, { amount: moneyText(locale, check.items[0]?.amountMinor ?? 0n, money) });
    return { heading: line, items: [], line };
  }
  if (check.key === 'engagement_gaps' || check.key === 'over_capacity') {
    const line = pluralise(locale, c[check.key].sentence, check.count);
    return { heading: line, items: [], line };
  }
  const key = check.key as ListedCheck;
  const heading =
    key === 'dates_missed' || key === 'dates_expected_missed'
      ? missedCountText(locale, key === 'dates_missed' ? 'missed' : 'expected', check.count)
      : key === 'critical_at_risk' || key === 'owed_to_client_at_risk'
        ? lateAndAtRisk(locale, c[key], check.items)
        : pluralise(locale, (c[key] as { heading: Plural }).heading, check.count);
  const items = check.items.map((i) => checkItem(locale, key, i, money));
  return { heading, items, line: interpolate(w.line, { heading, items: items.join(w.itemJoin) }) };
}

// ---------------------------------------------------------------------------------------------
// The project's confidence trend
// ---------------------------------------------------------------------------------------------

/** "Not enough check-ins yet to show a trend: 5 check-ins over 2 weeks." Null once the line is drawn. */
export function trendTooFewLine(locale: Locale, trend: { checkins: number; weeks: number; enough: boolean }): string | null {
  if (trend.enough) return null;
  const t = words(locale).trend;
  if (trend.checkins === 0) return all(locale).commitments.noHistory;
  return interpolate(t.tooFew, { checkins: pluralise(locale, t.checkins, trend.checkins), weeks: pluralise(locale, t.weeks, trend.weeks) });
}

// ---------------------------------------------------------------------------------------------
// Reports and custom reports
// ---------------------------------------------------------------------------------------------

export type ReportKindWord = keyof typeof en.reporting.reportKinds;

export function reportKindName(locale: Locale, kind: ReportKindWord): string {
  return words(locale).reportKinds[kind];
}

export function audienceName(locale: Locale, audience: keyof typeof en.reporting.audiences): string {
  return words(locale).audiences[audience];
}

/** Why a flagged item is flagged for its audience (packages/domain `flagReason`). */
export function flagLine(locale: Locale, reason: 'internal' | 'not_whole_team'): string {
  return words(locale).flags[reason];
}

/** Why a role's tick is greyed out when marking a report sent (packages/domain `shareRefusals`). */
export function shareRefusalLine(locale: Locale, role: 'team' | 'observer', refusal: keyof typeof en.reporting.shareRefusals.team): string {
  return words(locale).shareRefusals[role][refusal];
}

/** The parts of a custom report's refusal its words read (packages/domain `Refusal`). */
export type RefusalForWords =
  | { kind: 'person' | 'free_text' | 'no_period' | 'no_baseline' | 'no_sprints' }
  | { kind: 'not_held'; thing: keyof typeof en.reporting.custom.notHeld }
  | { kind: 'pair'; measure: keyof typeof en.reporting.custom.measures; by: keyof typeof en.reporting.custom.dimensions }
  | { kind: 'unknown'; name: string }
  | { kind: 'too_many'; what: string };

/**
 * The explanation under "This report cannot be made", from code, never from Deputy: "Open risks
 * cannot be grouped by party."; "Almodeer does not report on individual people, and holds no
 * overtime." One line for each refusal, the person and what is not held said together.
 */
export function refusalLines(locale: Locale, refusals: readonly RefusalForWords[]): string[] {
  const c = words(locale).custom;
  const r = c.refusals;
  const things = [...new Set(refusals.flatMap((x) => (x.kind === 'not_held' ? [c.notHeld[x.thing]] : [])))];
  const thing = locale === 'ar' ? things.join(' و') : nameList(locale, things);
  const out: string[] = [];
  const person = refusals.some((x) => x.kind === 'person');
  if (person) out.push(things.length > 0 ? interpolate(r.personAndNotHeld, { thing }) : r.person);
  else if (things.length > 0) out.push(interpolate(r.not_held, { thing }));
  for (const x of refusals) {
    let line: string | null = null;
    if (x.kind === 'free_text' || x.kind === 'no_period' || x.kind === 'no_baseline' || x.kind === 'no_sprints') line = r[x.kind];
    else if (x.kind === 'pair') line = interpolate(r.pair, { measure: c.measures[x.measure], dimension: c.dimensions[x.by] });
    else if (x.kind === 'unknown') line = interpolate(r.unknown, { name: x.name });
    else if (x.kind === 'too_many') line = r.too_many;
    if (line && !out.includes(line)) out.push(line);
  }
  return out;
}

/** "This report cannot be made", the heading over the refusals; "Nothing to show for this period.", for an empty result. */
export function customReportWords(locale: Locale): { cannotBeMade: string; nothingToShow: string } {
  const c = words(locale).custom;
  return { cannotBeMade: c.cannotBeMade, nothingToShow: c.nothingToShow };
}
