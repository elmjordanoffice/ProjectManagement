/**
 * The words of the status rule, Today's warning, the finish forecast, the forecast to completion,
 * the health rings, the confidence trend and the custom reports (docs/reports-and-sponsor.md sections
 * 5 to 7, 9, 10 and 12), composed from what packages/domain computed. The same functions serve the
 * sponsor's screen and the project manager's, so both read the same words. Each takes the domain's
 * result as it is (the types below are the parts the words read); nothing here computes a figure.
 * In an Arabic sentence, names, clauses and other words written in English keep their own direction.
 */
import { eitherOf } from './bothDays';
import { clauseLabel } from './clauseLabel';
import { dayOffInFull, dueDays, dueInside, type OffDay } from './dayOff';
import { formatDate, formatNumber, interpolate, intlTag, isolate, pluralise, type Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { currencyName, formatMoneyMinor } from './moneyFormat';
import { nameList } from './registerWords';
import { deliveredText, dueDayText, expectedText, finishedInFull, unlinkedDates, unlinkedWords, yearlessOn, type DeliveredForWords } from './finishWords';

const all = (locale: Locale) => (locale === 'ar' ? ar : en);
const words = (locale: Locale) => all(locale).reporting;

/** A name, a clause or any text of the project's own, set apart from an Arabic sentence. */
const own = (locale: Locale, text: string) => (locale === 'ar' ? isolate(text) : text);
const longDate = (locale: Locale, date: string) => formatDate(locale, date, 'long');

/**
 * Where the contract sets a date, as the reader's language names it, on a page and on a paper alike:
 * "Clause 4.4" «البند 4.4», "Annex B, M2" «الملحق ب، M2».
 */
export const contractSource = clauseLabel;

/**
 * Words on a visual kept on one line: a date, or a clause, never broken between its parts, so "31 Aug"
 * or "Clause 4.4" never ends one line and starts the next.
 */
export function noBreak(text: string): string {
  return text.replace(/ /g, '\u00a0');
}

/** What people wrote, with each day and its month kept on one line: the 7 of "7 March" never ends one and the month starts the next. */
export function datesWhole(locale: Locale, text: string): string {
  const name = new Intl.DateTimeFormat(intlTag(locale), { month: 'long', timeZone: 'UTC' });
  const months = Array.from({ length: 12 }, (_, m) => name.format(Date.UTC(2027, m, 1)));
  return text.replace(new RegExp(`(\\d) (?=(?:${months.join('|')})(?![\\p{L}\\p{M}]))`, 'gu'), '$1\u00a0');
}

/** "Monday 15 March 2027", «الاثنين 15 مارس 2027»: the day the warning names. */
export function weekdayDate(locale: Locale, date: string): string {
  const weekday = new Intl.DateTimeFormat(intlTag(locale), { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
  return `${weekday} ${longDate(locale, date)}`;
}

/** An amount in whole minor units of the project's money: "SAR 406,500", «406,500 ريال». */
export const moneyText = (locale: Locale, minor: bigint, money: { currency: string; digits: number }): string => formatMoneyMinor(locale, minor, money.digits, money.currency);

/** A date with where the contract sets it: "7 March 2027 (Annex B, M2)", or the date alone. */
function dueText(locale: Locale, date: string, source: string | null, form: 'withSource' | 'comma' = 'withSource'): string {
  const d = words(locale).due;
  return source ? interpolate(d[form], { date: longDate(locale, date), source: contractSource(locale, source) }) : interpolate(d.plain, { date: longDate(locale, date) });
}

/** The same where the contract's own day may be a day off: "15 May 2027 (a Saturday, so by 13 May; Annex B, B.5)". */
const dayText = (locale: Locale, date: string, source: string | null, off?: OffDay | null): string =>
  off ? dayOffInFull(locale, off, source && contractSource(locale, source)) : dueText(locale, date, source);

/** And inside brackets that stand already: "(31 August 2027, Clause 4.4)", "(28 August 2027, a Saturday, so by 26 August, Clause 4.4)". */
function dayInside(locale: Locale, { due, source, off }: { due: string; source: string | null; off?: OffDay | null }): string {
  if (!off) return dueText(locale, due, source, 'comma');
  const date = dueInside(locale, { on: due, off }, (on) => (on === off.by && on.slice(0, 4) === off.on.slice(0, 4) ? formatDate(locale, on, 'dayMonth') : longDate(locale, on)));
  return source ? interpolate(words(locale).due.comma, { date, source: contractSource(locale, source) }) : date;
}

const nextDay = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

// ---------------------------------------------------------------------------------------------
// The status
// ---------------------------------------------------------------------------------------------

/** The status as shown (packages/domain `ShownStatus`): the rule's status, or "Finished" once the key date's milestone is done with nothing counting against it. */
export type ProjectStatusWord = 'on_track' | 'at_risk' | 'off_track' | 'finished';

export function projectStatusWord(locale: Locale, status: ProjectStatusWord): string {
  return words(locale).status.words[status];
}

/**
 * "Last changed 10 March 2027, 09:00": when what the status shows was first recorded, in the project's time zone. `day` is
 * the project's day the rule ran for, when known: the demo pins the project's day but not the clock,
 * and outside tests and the demo it is the day of `at` in the project's time zone.
 */
export function updatedLine(locale: Locale, at: Date | string, timeZone: string, day?: string): string {
  return interpolate(words(locale).status.updated, whenOf(locale, at, timeZone, day));
}

/** The same moment under the reasons, where "last changed" would read as the status's own day: "The dates and reasons behind it last changed 10 March 2027, 09:00". */
export function behindUpdatedLine(locale: Locale, at: Date | string, timeZone: string, day?: string): string {
  return interpolate(words(locale).status.behind, whenOf(locale, at, timeZone, day));
}

function whenOf(locale: Locale, at: Date | string, timeZone: string, day?: string): { date: string; time: string } {
  const when = typeof at === 'string' ? new Date(at) : at;
  const date = day ? longDate(locale, day) : new Intl.DateTimeFormat(intlTag(locale), { day: 'numeric', month: 'long', year: 'numeric', timeZone }).format(when);
  const time = new Intl.DateTimeFormat(intlTag(locale), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone }).format(when);
  return { date, time };
}

/** "Counts from 24 March 2027 if it still holds: 3 of 10 working days so far.", under a reason the managers see under "Not counting yet". Before its first working day is over, only the day. */
export function countsFromLine(locale: Locale, date: string, held: { days: number; of: number } | null): string {
  const w = words(locale).status;
  const on = { date: longDate(locale, date) };
  return held?.days ? pluralise(locale, w.countsAfter, held.days, { ...on, of: formatNumber(locale, held.of) }) : interpolate(w.countsFrom, on);
}

type Back = { since: string; clearsOn: string } | null;

/** A contract date passed with its work undone. `other`: the contract's second date for it, while it gives two and neither is settled; both are then said. */
export interface MissedDateForWords {
  name: string;
  due: string;
  source: string | null;
  other?: { date: string; source: string | null } | null;
  /** The contract's own day, where that is a day off and `due` the working day before it: both are then said. */
  off?: OffDay | null;
  owedToParty: boolean;
  /** Its date is given with its source elsewhere on the same page, so the sentence names it alone. */
  dated?: boolean;
}

/** The parts of a status reason its words read (packages/domain `StatusReason`). */
export type ReasonForWords =
  | { key: 'key_date_missed' | 'contract_date_missed'; items: readonly MissedDateForWords[] }
  | { key: 'duty_missed'; items: readonly { label: string; due: string; clause: string | null }[] }
  | { key: 'payment_overdue'; items: readonly { label: string; due: string; amountMinor: bigint }[] }
  | { key: 'spent_over_budget'; spentMinor: bigint; plannedMinor: bigint; currency: string; digits: number }
  | { key: 'likely_after_contract'; firstOn: string; likely: string | null; contract: string; /** The contract's own day, where that is a day off. */ off?: OffDay | null; back: Back; /** No work leads to go-live any more, so there is no likely finish now (packages/domain `StatusReason`). */ unlinked?: boolean }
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
  /** On a page: its today, whose year isn't said in the day a first status may come. A report, which is kept, gives none. */
  today?: string;
}

const backLine = (locale: Locale, template: string, from: string, back: { since: string; clearsOn: string }, contract = '') =>
  interpolate(template, { date: longDate(locale, from), back: longDate(locale, back.since), clears: longDate(locale, back.clearsOn), contract });

/** A missed date's sentence: its one day, or both days and that the contract gives two, with the earlier counting, while neither is settled. `past`, where its date stands elsewhere. */
function missedLine(locale: Locale, i: MissedDateForWords, sentence: string, past: string): string {
  const w = words(locale);
  if (i.dated) return interpolate(past, { task: own(locale, i.name) });
  const due = i.other ? eitherOf(locale, dueText(locale, i.due, i.source), dueText(locale, i.other.date, i.other.source)) : dayText(locale, i.due, i.source, i.off);
  const line = interpolate(sentence, { key: own(locale, i.name), task: own(locale, i.name), due });
  return i.other ? `${line} ${w.reasons.two_dates}` : line;
}

/** A reason in the reader's words, one sentence for each thing it counts. */
export function reasonLines(locale: Locale, reason: ReasonForWords, reader: StatusReader, context: ReasonContext): string[] {
  const r = words(locale).reasons;
  const plain = words(locale).readerReasons;
  switch (reason.key) {
    case 'key_date_missed':
      return reason.items.map((i) => missedLine(locale, i, r.key_date_missed, r.past));
    case 'contract_date_missed':
      return reason.items.map((i) => (i.owedToParty ? missedLine(locale, i, r.contract_date_missed_owed, r.past_owed) : missedLine(locale, i, r.contract_date_missed, r.past)));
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
    case 'likely_after_contract': {
      const contract = dayText(locale, reason.contract, null, reason.off);
      if (reason.unlinked) {
        const was = backLine(locale, r.likelyWas, reason.firstOn, reason.back ?? { since: reason.firstOn, clearsOn: reason.firstOn }, contract);
        // A client's report says only that it was: how our plan stands is never told there.
        return [reason.back ? `${was} ${interpolate(r.likelyUnlinked, { clears: longDate(locale, reason.back.clearsOn) })}` : was];
      }
      if (reason.back) return [backLine(locale, r.likelyBack, reason.firstOn, reason.back, contract)];
      return [
        reason.likely
          ? interpolate(r.likely_after_contract, { likely: longDate(locale, reason.likely), contract, date: longDate(locale, reason.firstOn) })
          : interpolate(r.likely_too_slow, { contract, date: longDate(locale, reason.firstOn) }),
      ];
    }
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

/** One day a project without a status yet may be told one, with what would bring it (packages/domain `firstStatusAhead`). */
export interface FirstStatusForWords {
  on: string;
  status: ProjectStatusWord;
  reasons: readonly ReasonForWords[];
}

/** What builds up, said as it is today: "Go-live lands 61 days after its contract date." */
function firstLine(locale: Locale, reason: ReasonForWords, { key, against, case: basis }: Pick<ForecastForWords, 'case' | 'key' | 'against'>, reader: StatusReader, context: ReasonContext): string[] {
  const w = words(locale).first;
  switch (reason.key) {
    case 'likely_after_contract': {
      const named = { key: key ? own(locale, key.name) : w.finish };
      return [against?.days ? pluralise(locale, basis === 'range' ? w.landsAtPace : w.lands, against.days, named) : interpolate(w.tooSlow, named)];
    }
    case 'cost_forecast_over':
      if (reader === 'other' || reason.forecastMinor === null) return [w.costPlain];
      return [interpolate(w.cost, { forecast: moneyText(locale, reason.forecastMinor, reason), budget: moneyText(locale, reason.plannedMinor, reason) })];
    case 'owed_work_at_risk':
      return reader === 'manager' && context.owedNames?.length ? reasonLines(locale, reason, reader, context) : [pluralise(locale, w.owed, reason.count)];
    default:
      return reasonLines(locale, reason, reader, context);
  }
}

/**
 * Why a project has no status yet while something builds up against it, a paragraph for each day a status may come: "Go-live
 * lands 61 days after its contract date. If that stays so, the status is Off track from 14 January 2027." Whoever isn't told
 * what it is (`ahead` is empty) reads that there is something.
 */
export function firstStatusLines(locale: Locale, ahead: readonly FirstStatusForWords[], forecast: Pick<ForecastForWords, 'case' | 'key' | 'against'>, reader: StatusReader, context: ReasonContext): string[] {
  const w = words(locale).first;
  if (!ahead.length) return [w.untold];
  return ahead.map(({ on, status, reasons }, i) =>
    [
      ...reasons.flatMap((reason) => firstLine(locale, reason, forecast, reader, context)),
      ...(status === ahead[i - 1]?.status ? [] : [interpolate(w.ahead, { status: projectStatusWord(locale, status), date: formatDate(locale, on, yearlessOn(context.today, on)) })]),
    ].join(' '),
  );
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
  /** When it has no status yet (packages/domain `NoStatusReason`), a new project's first status apart. */
  noneYet: string;
  first: string;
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
export function ruleWording(locale: Locale, input: { /** Untold for whoever isn't given it: that no milestone carries the date would be false there. */ key: { name: string; due: string; source: string | null; off?: OffDay | null } | null | 'untold'; timeZone: string; rule: { version: number; since: string } }): RuleWording {
  const w = words(locale);
  const r = w.rule;
  const keyLine = input.key === 'untold' ? r.offTrack.untold : input.key
    ? interpolate(r.offTrack.keyDate, { key: own(locale, input.key.name), due: dayInside(locale, input.key) })
    : r.offTrack.noKeyDate;
  return {
    title: r.title,
    intro: r.intro,
    offTrack: { heading: w.status.words.off_track, lines: [keyLine, r.offTrack.spent, r.offTrack.likely] },
    atRisk: { heading: w.status.words.at_risk, lines: [r.atRisk.contractDate, r.atRisk.duty, r.atRisk.payment, r.atRisk.cost, r.atRisk.confidence] },
    onTrack: interpolate(r.onTrack, { status: w.status.words.on_track }),
    noneYet: r.noneYet,
    first: interpolate(r.first, { status: w.status.words.on_track }),
    closing: interpolate(r.closing, { zone: zoneName(locale, input.timeZone) }),
    version: interpolate(r.version, { version: formatNumber(locale, input.rule.version), date: longDate(locale, input.rule.since) }),
  };
}

// ---------------------------------------------------------------------------------------------
// Today's warning
// ---------------------------------------------------------------------------------------------

/** What would have to happen for each reason of a change for the worse not to happen, in the warning's words. */
function conditions(locale: Locale, reason: ReasonForWords, context: ReasonContext, day: (date: string) => string): string[] {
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
      return [interpolate(c.likely_after_contract, { contract: reason.off ? dayText(locale, reason.contract, null, reason.off) : day(reason.contract) })];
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

/** Everything that would have to happen, in one phrase: "Clinic list loaded is done and Payment request 1 is marked paid". `day` writes a date as the sentence around it does. */
export function conditionsSaid(locale: Locale, reasons: readonly ReasonForWords[], context: ReasonContext, day: (date: string) => string = (date) => longDate(locale, date)): string {
  const w = words(locale).warning;
  const parts = reasons.flatMap((reason) => conditions(locale, reason, context, day));
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(w.join)}${w.joinLast}${parts.at(-1)}`;
}

// ---------------------------------------------------------------------------------------------
// The finish forecast
// ---------------------------------------------------------------------------------------------

/** The parts of the finish forecast its words read (packages/domain `FinishForecast`). */
export interface ForecastForWords {
  case: 'range' | 'no_baseline' | 'too_early' | 'too_slow' | 'no_schedule' | 'unlinked' | 'finished';
  key: { name: string } | null;
  /** `off`: the contract's own day, where that is a day off and `date` the working day before it. */
  contract: { date: string; source: string | null; off?: OffDay | null } | null;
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
  /** Work in sprints or in a flow, all of it or part: its releases decide the dates too, and `pace` is that of the work done step by step (packages/domain `AgileForecast`). */
  agile?: AgileForWords | null;
  /** While no work leads to go-live (case `unlinked`): the day the open work ends, never given as the finish (packages/domain `FinishForecast`). */
  unlinked?: { workEnds: string | null };
}

export interface AgileForWords {
  releases: readonly { case: string; flow?: unknown }[];
  /** What can't be measured yet, so that the plan's own days stand for it. */
  tooEarly: readonly ('releases' | 'pace')[];
}

/** Why what the dates of work in sprints or in a flow follow can't be measured yet, a sentence each. */
export function earlyReasons(locale: Locale, of: AgileForWords): Partial<Record<'releases' | 'pace', string>> {
  const w = all(locale).agile.status.tooEarly;
  const said = { releases: of.releases.some((r) => r.flow) ? w.releasesFlow : w.releases, pace: w.pace };
  return Object.fromEntries(of.tooEarly.map((what) => [what, said[what]]));
}

/**
 * Whether the reader can act on a missing piece: the managers are told what to do; everyone else, the sponsor included, what is
 * missing. A client, in a report a manager put the forecast into, is never told that our plan has no work leading to go-live.
 */
export type ForecastReader = 'manager' | 'other' | 'client';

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
      return f.agile?.tooEarly.length ? Object.values(earlyReasons(locale, f.agile)).join(' ') : w.tooEarly;
    case 'too_slow':
      return w.tooSlow;
    case 'unlinked':
      if (reader === 'client') return f.contract ? interpolate(w.contractAlone, { contract: dayText(locale, f.contract.date, f.contract.source, f.contract.off) }) : w.noContract;
      return `${unlinkedWords(locale).title}. ${unlinkedDates(locale, f)}`;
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
  return finishedInFull(locale, { ...f.done, days: f.contract ? f.done.days : null }, f.contract?.date, f.contract?.off);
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
  if (f.case === 'unlinked' && reader !== 'client') return `${unlinkedWords(locale).title}.`;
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
  const contract = dayText(locale, f.contract.date, f.contract.source, f.contract.off);
  if (!f.oneDate) return interpolate(w.sentence.range, { likely, earliest: earliest(), contract });
  if (f.against.side === 'on') return f.contract.source ? interpolate(w.sentence.on, { likely, source: contractSource(locale, f.contract.source) }) : interpolate(w.sentence.onPlain, { likely });
  return interpolate(w.sentence[f.against.side], { likely, contract, days: days(locale, Math.abs(f.against.days ?? 0), 'days') });
}

/** "Likely to miss the contract date", beside the red part of the band. */
export function likelyToMissLabel(locale: Locale): string {
  return words(locale).forecast.likelyToMiss;
}

/** The pace so far as it is written: "0.73". */
export const paceText = (locale: Locale, pace: number): string => new Intl.NumberFormat(intlTag(locale), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(pace);

const weekdayName = (locale: Locale, weekday: number) => new Intl.DateTimeFormat(intlTag(locale), { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2023, 0, 1 + weekday)));

/**
 * "How this forecast is worked out": the two dates, each with what it assumes and what it comes from in a sentence, the
 * basis, and how the pace is counted for whoever asks. Null unless the forecast has a range.
 */
export function forecastMethod(
  locale: Locale,
  f: ForecastForWords,
  calendar: { workingWeekdays: readonly number[]; holidays: readonly string[] },
): { title: string; likely: string; likelyBody: string; earliest: string; earliestBody: string; closing: string; basis: string; paceTitle: string; paceBody: string } | null {
  if (f.case !== 'range' || !f.pace || f.baselineSavedOn === null) return null;
  const m = words(locale).forecast.method;
  const baselineDate = longDate(locale, f.baselineSavedOn);
  const sorted = [...calendar.workingWeekdays].sort((a, b) => a - b);
  // A week that runs over its end (Saturday to Wednesday) starts after its gap.
  const start = sorted.find((d) => !sorted.includes((d + 6) % 7)) ?? sorted[0]!;
  const ordered = [...sorted.filter((d) => d >= start), ...sorted.filter((d) => d < start)];
  const week = interpolate(m.week, { first: weekdayName(locale, ordered[0]!), last: weekdayName(locale, ordered.at(-1)!) });
  const holidays = calendar.holidays.length === 0 ? m.noHolidays : pluralise(locale, m.holidays, calendar.holidays.length);
  const released = f.agile?.releases.some((r) => r.case !== 'delivered');
  const { doneDays, plannedDays } = f.pace;
  return {
    title: m.title,
    earliest: interpolate(m.earliest, { earliest: longDate(locale, f.earliest!) }),
    earliestBody: released ? `${m.earliestBody} ${m.releasePlanned}` : m.earliestBody,
    likely: interpolate(m.likely, { likely: longDate(locale, f.likely!) }),
    likelyBody: [
      interpolate(doneDays >= plannedDays ? (f.agile ? m.likelyMixedKept : m.likelyKept) : f.agile ? m.likelyMixed : m.likelyBody, {
        done: new Intl.NumberFormat(intlTag(locale), { maximumFractionDigits: 2 }).format(doneDays),
        planned: days(locale, plannedDays, 'daysOfWork'),
        remaining: formatNumber(locale, f.remaining ?? 0),
        needed: days(locale, f.needed ?? 0, 'workingDays'),
      }),
      ...(released ? [f.agile!.tooEarly.includes('releases') ? m.releasePlanned : m.releaseLikely] : []),
    ].join(' '),
    closing: m.closing,
    basis: interpolate(m.basis, { baselineDate, week, holidays }),
    paceTitle: m.paceTitle,
    paceBody: interpolate(m.paceBody, { baselineDate }),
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
  // "SAR 1 of work has cost SAR 1.09"; Arabic says «كلّف كل ريال من العمل 1.09 ريال».
  const one = locale === 'ar' ? currencyName(locale, money.currency) : amount(10n ** BigInt(money.digits));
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

/** Why a role's tick is greyed out when marking a report sent (`app.share_refusals` in the database). */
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
