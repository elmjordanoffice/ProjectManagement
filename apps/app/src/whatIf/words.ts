/**
 * The time machine's sentences, worded from a result by code (docs/foresight.md sections 3.2 and 6):
 * the list's answer, a scenario's first sentence, each change in a line, the refusals, the comparison's
 * sentence and the money. Apart from React so they can be checked on their own.
 */
import { budgetAmount, detachWaw, expectedText, finishSentence, interpolate, isolate, noBreak, pluralise, quoteMarksInside, wholeName, type Locale, type Messages } from '@almodeer/i18n';
import { calendarDaysBetween, type Finish, type WhatIfBase, type WhatIfChange, type WhatIfNames, type WhatIfPlan, type WhatIfResult } from '@almodeer/domain';
import { day, personName, weekdayName } from '../plan/format';

type M = Messages['whatIf'];

/**
 * A sentence filled in, with «و» kept apart from Latin text and digits in Arabic (design-system
 * section 11): «و 24 التزامًا», never «و24 التزامًا»; and a long quoted name keeping «…» at its own
 * ends if it wraps.
 */
export function say(locale: Locale, template: string, params: Record<string, string | number> = {}): string {
  return arabic(locale, interpolate(template, params));
}

const arabic = (locale: Locale, text: string): string => (locale === 'ar' ? quoteMarksInside(detachWaw(text)) : text);

/** A date inside a sentence, never broken across two lines: "26 Sep 2027". */
export const dateIn = (locale: Locale, iso: string): string => noBreak(day(locale, iso, 'medium'));

/** A record's name inside a sentence: set apart in its own direction, and kept on one line when short (`wholeName`). */
export const nameIn = (text: string): string => isolate(wholeName(text));

/**
 * An amount of the project's money as the budget writes it, the one form every phase uses: "SAR
 * 24,000.00", «24,000.00 ريال»; the bare figure when the project has no money confirmed.
 */
export function amount(locale: Locale, plan: Pick<WhatIfPlan, 'money'>, minor: string): string {
  const money = plan.money;
  return money ? budgetAmount(locale, minor, money.digits, money.currency) : minor;
}

/** A key date's day with what it rests on, as every page words it, held on one line: "26 Sep 2027 if the rest goes to plan". */
function dateWithBasis(locale: Locale, base: WhatIfBase, iso: string): string {
  const said = expectedText(locale, base === 'pace' ? { restToPlan: null, atPace: iso } : { restToPlan: iso, atPace: null }, 'medium')!;
  return said.replace(day(locale, iso, 'medium'), dateIn(locale, iso));
}

/**
 * The list's answer, in two sentences: how many scenarios are kept, then when the plan as it is
 * finishes, with what that date rests on, as every page of the project has it: "4 scenarios kept. The plan
 * as it is finishes Go-live on 26 Sep 2027 if the rest goes to plan." A finished project says when it
 * finished, and with no date to give, why.
 */
export function listSentence(m: M, locale: Locale, count: number, planAsIs: Finish): string {
  const kept = count === 0 ? (planAsIs.finished ? null : m.list.countNone) : say(locale, m.list.count, { scenarios: pluralise(locale, m.phrases.scenarios, count) });
  return [kept, asIsSentence(m, locale, planAsIs)].filter(Boolean).join(' ');
}

function asIsSentence(m: M, locale: Locale, f: Finish): string {
  if (f.finished || !f.restToPlan) return finishSentence(locale, f);
  const when = dateWithBasis(locale, 'plan', f.restToPlan.on);
  return f.key ? say(locale, m.list.asIs, { key: nameIn(f.key.name), when }) : say(locale, m.list.asIsNoKey, { when });
}

/**
 * A scenario's answer, first (section 3.2): "Go-live on 4 October 2027 if the rest goes to plan, 8 days
 * later than the plan as it is; 24 commitments land after their due dates." The distance is in calendar
 * days, as every page counts distance in time.
 */
export function firstSentence(m: M, locale: Locale, result: Pick<WhatIfResult, 'key' | 'headline' | 'base'> & { late: number }): string {
  const h = result.headline;
  if (!h) return m.sentence.noPace;
  const when = dateWithBasis(locale, result.base, h.date);
  if (!result.key.name) return say(locale, m.sentence.noKey, { when });
  const late = result.late === 0 ? m.sentence.noneLate : pluralise(locale, m.phrases.commitmentsLate, result.late);
  const moved = calendarDaysBetween(h.asIs, h.date);
  const days = pluralise(locale, m.results.calendarDays, Math.abs(moved));
  const template = moved > 0 ? m.sentence.later : moved < 0 ? m.sentence.earlier : m.sentence.same;
  return say(locale, template, { key: nameIn(result.key.name), when, days, late });
}

/** A result's first sentence, from the result itself. */
export const resultSentence = (m: M, locale: Locale, result: WhatIfResult): string => firstSentence(m, locale, { key: result.key, base: result.base, headline: result.headline, late: result.commitments.late.length });

/**
 * Each change in a line, naming the records it changes by their own names: from the plan the page
 * holds, or, for an applied scenario, from the names kept when it was applied.
 */
export function changeLine(m: M, locale: Locale, change: WhatIfChange, plan: WhatIfNames & Pick<WhatIfPlan, 'money'>): string {
  return arabic(locale, changeWords(m, locale, change, plan));
}

function changeWords(m: M, locale: Locale, change: WhatIfChange, plan: WhatIfNames & Pick<WhatIfPlan, 'money'>): string {
  const task = (id: string) => plan.schedule.tasks.find((t) => t.id === id)?.name;
  const named = (text: string | undefined) => (text ? nameIn(text) : null);
  const d = (iso: string) => day(locale, iso, 'medium');
  const s = m.says;
  switch (change.kind) {
    case 'duration': {
      const t = named(task(change.taskId));
      return t ? interpolate(s.duration, { task: t, days: pluralise(locale, m.phrases.workingDays, change.days) }) : s.unknown;
    }
    case 'start': {
      const t = named(task(change.taskId));
      return t ? interpolate(s.start, { task: t, date: d(change.on) }) : s.unknown;
    }
    case 'dependency': {
      const e = plan.dependencies.find((x) => x.id === change.entryId);
      return e ? interpolate(s.dependency, { entry: nameIn(e.title), date: d(change.on) }) : s.unknown;
    }
    case 'assumption': {
      const e = plan.assumptions.find((x) => x.id === change.entryId);
      const t = named(e?.taskId ? task(e.taskId) : undefined);
      return e && t ? interpolate(s.assumption, { entry: nameIn(e.title), task: t, days: pluralise(locale, m.phrases.workingDays, change.days) }) : s.unknown;
    }
    case 'duty': {
      const duty = plan.clientDuties.find((x) => x.id === change.itemId);
      const t = named(task(change.taskId));
      return duty && t ? interpolate(s.duty, { duty: nameIn(duty.label), task: t, date: d(change.on) }) : s.unknown;
    }
    case 'overlap': {
      const link = plan.schedule.links.find((l) => l.id === change.linkId);
      const t = named(link ? task(link.successorId) : undefined);
      const from = named(task(change.fromTaskId));
      return t && from ? interpolate(s.overlap, { task: t, from, percent: change.percent }) : s.unknown;
    }
    case 'daysOff':
      return interpolate(s.daysOff, { from: d(change.from), to: d(change.to) });
    case 'weekdays':
      return interpolate(s.weekdays, { days: change.workingWeekdays.map((w) => weekdayName(locale, w)).join(locale === 'ar' ? '، ' : ', ') });
    case 'defer': {
      const t = named(task(change.taskId));
      return t ? interpolate(s.defer, { task: t }) : s.unknown;
    }
    case 'cost': {
      const line = plan.lines.find((l) => l.id === change.lineId);
      return line ? interpolate(s.cost, { amount: amount(locale, plan, change.amountMinor), line: nameIn(line.name) }) : s.unknown;
    }
  }
}

/**
 * What the server answered when applying or undoing was refused: each task and who changed it, a link,
 * the calendar, a dependency or assumption now linked elsewhere (`entry`), or a change that can no
 * longer be applied at all (`reason`).
 */
export interface Changed {
  taskId: string | null;
  name: string | null;
  by: string | null;
  link?: boolean;
  calendar?: boolean;
  entry?: boolean;
  entryId?: string;
  reason?: 'gone' | 'summary' | 'kind' | 'link' | 'entry';
}

/**
 * "Since this was worked out, Hana Aziz changed Build appointment booking. Work it out again before
 * applying." A change that can no longer be applied, or an entry linked elsewhere, is said first, as what
 * changed. A person is named only when every task changed names the same one; otherwise the sentence says
 * the history does not say who.
 */
export function refusal(m: M, locale: Locale, changed: readonly Changed[], plan: Pick<WhatIfPlan, 'schedule'>, kind: 'apply' | 'undo'): string {
  const a = m.apply;
  const nameOf = (c: Changed) => c.name ?? plan.schedule.tasks.find((t) => t.id === c.taskId)?.name ?? '';
  const gone = changed.find((c) => c.reason);
  if (gone && kind === 'apply') {
    switch (gone.reason!) {
      case 'gone':
        return a.refusedGone;
      case 'summary':
        return interpolate(a.refusedSummary, { task: isolate(nameOf(gone)) });
      case 'kind':
        return interpolate(a.refusedKind, { task: isolate(nameOf(gone)) });
      case 'link':
        return nameOf(gone) ? interpolate(a.refusedLink, { task: isolate(nameOf(gone)) }) : a.refusedLinkGone;
      case 'entry':
        return interpolate(a.refusedEntry, { entry: isolate(gone.name ?? '') });
    }
  }
  const entry = changed.find((c) => c.entry);
  if (entry && kind === 'apply') return interpolate(a.refusedEntry, { entry: isolate(entry.name ?? '') });
  const words = kind === 'apply' ? { named: a.refused, unnamed: a.refusedNoName, calendar: a.refusedCalendar } : { named: a.undoRefused, unnamed: a.undoRefusedNoName, calendar: a.undoRefusedCalendar };
  const tasks = changed.filter((c) => c.taskId && !c.calendar);
  if (tasks.length === 0) return words.calendar;
  const names = [...new Set(tasks.map(nameOf))].filter(Boolean).map(nameIn);
  const list = names.join(locale === 'ar' ? '، ' : ', ');
  const people = new Set(tasks.map((c) => c.by));
  const by = people.size === 1 ? tasks[0]!.by : null;
  return by ? say(locale, words.named, { name: personName(locale, by), task: list }) : say(locale, words.unnamed, { task: list });
}

/**
 * The comparison's sentence: which finishes first and which keeps the most commitments, in facts,
 * never a pick (section 6.6), both read if the rest goes to plan, as the rows under that heading are:
 * the earliest key date, then the fewest commitments late. Ties name the first in the order given.
 */
export function compareSentence(m: M, locale: Locale, key: string | null, scenarios: readonly { name: string; result: Pick<WhatIfResult, 'key' | 'commitments'> }[]): string | null {
  if (!key || scenarios.length === 0) return null;
  const first = scenarios.reduce((a, b) => (b.result.key.dates.earliest < a.result.key.dates.earliest ? b : a));
  const keeps = scenarios.reduce((a, b) => (b.result.commitments.late.length < a.result.commitments.late.length ? b : a));
  const date = dateIn(locale, first.result.key.dates.earliest);
  if (first === keeps) return say(locale, m.compare.sentenceSame, { first: nameIn(first.name), key: nameIn(key), date });
  return say(locale, m.compare.sentence, { first: nameIn(first.name), key: nameIn(key), date, keeps: nameIn(keeps.name) });
}

/**
 * What is said of the payments that move when none does, and of those that could not be compared: "No
 * payment moves" only when every instalment was, otherwise the reason.
 */
export function paymentsNote(m: M, locale: Locale, money: Pick<WhatIfResult['money'], 'payments' | 'unread'>): string[] {
  const r = m.results;
  const unread = money.unread;
  if (unread?.payments) return [r.paymentsUnread[unread.payments]];
  const left = unread?.instalments ?? [];
  const lines: string[] = [];
  if (money.payments.length === 0) lines.push(unread && left.length === 0 ? r.noPayment : r.noPaymentCompared);
  if (left.length > 0) lines.push(pluralise(locale, r.notCompared, left.length, { names: left.map(nameIn).join(locale === 'ar' ? '، ' : ', ') }));
  return lines;
}

/** "26 days after its date": how far past its contract date a date falls, in words beside it. */
export function lateBy(m: M, locale: Locale, deadline: string, date: string): string {
  const days = calendarDaysBetween(deadline, date);
  // The count and its word stay together on one line: "26 days", «26 يومًا».
  return say(locale, m.results.lateBy, { days: noBreak(pluralise(locale, m.results.calendarDays, days)) });
}

/** A change request's words for a scenario that moves work after go-live: the change, and its effect worked out (section 6.7). */
export function changeRequestText(m: M, locale: Locale, name: string, changes: readonly WhatIfChange[], plan: WhatIfPlan, result: WhatIfResult, today: string): string {
  const lines = changes.map((c) => changeLine(m, locale, c, plan)).join(locale === 'ar' ? '؛ ' : '; ');
  const text = interpolate(m.own.changeText, { name, changes: lines, date: day(locale, today, 'medium'), result: resultSentence(m, locale, result) });
  // Kept as the request's words on Scope → Changes: names and dates hold no marks for keeping them on one line there.
  return text.replace(/\u00a0/g, ' ').replace(/\u2060/g, '').slice(0, 4000);
}
