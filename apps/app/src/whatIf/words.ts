/**
 * The time machine's sentences, worded from a result by code (docs/foresight.md sections 3.2 and 6):
 * the list's answer, a scenario's first sentence, each change in a line, the refusals, the comparison's
 * sentence and the money. Apart from React so they can be checked on their own.
 */
import { formatMoneyMinor, interpolate, isolate, pluralise, type Locale, type Messages } from '@almodeer/i18n';
import type { WhatIfChange, WhatIfPlan, WhatIfResult } from '@almodeer/domain';
import { day, weekdayName } from '../plan/format';

type M = Messages['whatIf'];

/** An amount of the project's money, or the bare figure when the project has none confirmed. */
export function amount(locale: Locale, plan: Pick<WhatIfPlan, 'money'>, minor: string): string {
  const money = plan.money;
  return money ? formatMoneyMinor(locale, minor, money.digits, money.currency) : minor;
}

/** "{n} scenarios; the plan as it is finishes Go-live on 26 September 2027." */
export function listSentence(m: M, locale: Locale, count: number, planAsIs: Pick<WhatIfResult, 'key' | 'headline'>): string {
  const date = day(locale, planAsIs.key.dates.earliest, 'medium');
  const scenarios = pluralise(locale, m.phrases.scenarios, count);
  if (planAsIs.key.name) return interpolate(count === 0 ? m.list.sentenceNone : m.list.sentence, { scenarios, key: isolate(planAsIs.key.name), date });
  return interpolate(count === 0 ? m.list.sentenceNoneNoKey : m.list.sentenceNoKey, { scenarios, date });
}

/**
 * A scenario's answer, first (section 3.2): "Go-live on 4 October 2027, 6 working days later than the
 * plan as it is; 24 commitments land after their due dates."
 */
export function firstSentence(m: M, locale: Locale, result: Pick<WhatIfResult, 'key' | 'headline'> & { late: number }): string {
  const h = result.headline;
  if (!h) return m.sentence.noPace;
  const date = day(locale, h.date, 'medium');
  if (!result.key.name) return interpolate(m.sentence.noKey, { date });
  const late = result.late === 0 ? m.sentence.noneLate : pluralise(locale, m.phrases.commitmentsLate, result.late);
  const days = pluralise(locale, m.phrases.workingDays, Math.abs(h.workingDays));
  const template = h.workingDays > 0 ? m.sentence.later : h.workingDays < 0 ? m.sentence.earlier : m.sentence.same;
  return interpolate(template, { key: isolate(result.key.name), date, days, late });
}

/** A result's first sentence, from the result itself. */
export const resultSentence = (m: M, locale: Locale, result: WhatIfResult): string => firstSentence(m, locale, { key: result.key, headline: result.headline, late: result.commitments.late.length });

/** Each change in a line, naming the records it changes by their own names. */
export function changeLine(m: M, locale: Locale, change: WhatIfChange, plan: WhatIfPlan): string {
  const task = (id: string) => plan.schedule.tasks.find((t) => t.id === id)?.name;
  const named = (text: string | undefined) => (text ? isolate(text) : null);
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
      return e ? interpolate(s.dependency, { entry: isolate(e.title), date: d(change.on) }) : s.unknown;
    }
    case 'assumption': {
      const e = plan.assumptions.find((x) => x.id === change.entryId);
      const t = named(e?.taskId ? task(e.taskId) : undefined);
      return e && t ? interpolate(s.assumption, { entry: isolate(e.title), task: t, days: pluralise(locale, m.phrases.workingDays, change.days) }) : s.unknown;
    }
    case 'duty': {
      const duty = plan.clientDuties.find((x) => x.id === change.itemId);
      const t = named(task(change.taskId));
      return duty && t ? interpolate(s.duty, { duty: isolate(duty.label), task: t, date: d(change.on) }) : s.unknown;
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
      return line ? interpolate(s.cost, { amount: amount(locale, plan, change.amountMinor), line: isolate(line.name) }) : s.unknown;
    }
  }
}

/** What the server answered when applying or undoing was refused: each task, and who changed it. */
export interface Changed {
  taskId: string | null;
  name: string | null;
  by: string | null;
  link?: boolean;
  calendar?: boolean;
}

/** "Since this was worked out, Hana Aziz changed Build appointment booking. Work it out again before applying." */
export function refusal(m: M, locale: Locale, changed: readonly Changed[], plan: Pick<WhatIfPlan, 'schedule'>, kind: 'apply' | 'undo'): string {
  const a = m.apply;
  const words = kind === 'apply' ? { named: a.refused, unnamed: a.refusedNoName, calendar: a.refusedCalendar } : { named: a.undoRefused, unnamed: a.undoRefusedNoName, calendar: a.undoRefusedCalendar };
  const task = changed.find((c) => c.taskId && !c.calendar);
  if (!task) return words.calendar;
  const name = task.name ?? plan.schedule.tasks.find((t) => t.id === task.taskId)?.name ?? '';
  const by = changed.find((c) => c.by)?.by ?? null;
  const tasks = [...new Set(changed.filter((c) => c.taskId).map((c) => c.name ?? plan.schedule.tasks.find((t) => t.id === c.taskId)?.name ?? ''))].filter(Boolean).map(isolate);
  const list = tasks.length > 1 ? tasks.join(locale === 'ar' ? '، ' : ', ') : isolate(name);
  return by ? interpolate(words.named, { name: by, task: list }) : interpolate(words.unnamed, { task: list });
}

/** The comparison's sentence: which finishes first and which keeps the most commitments, in facts, never a pick (section 6.6). */
export function compareSentence(
  m: M,
  locale: Locale,
  key: string | null,
  facts: { first: { id: string; date: string } | null; keepsMost: { id: string; late: number } | null },
  names: ReadonlyMap<string, string>,
): string | null {
  if (!facts.first || !facts.keepsMost || !key) return null;
  const first = isolate(names.get(facts.first.id) ?? '');
  const date = day(locale, facts.first.date, 'medium');
  if (facts.first.id === facts.keepsMost.id) return interpolate(m.compare.sentenceSame, { first, key: isolate(key), date });
  return interpolate(m.compare.sentence, { first, key: isolate(key), date, keeps: isolate(names.get(facts.keepsMost.id) ?? '') });
}

/** A change request's words for a scenario that moves work after go-live: the change, and its effect worked out (section 6.7). */
export function changeRequestText(m: M, locale: Locale, name: string, changes: readonly WhatIfChange[], plan: WhatIfPlan, result: WhatIfResult, today: string): string {
  const lines = changes.map((c) => changeLine(m, locale, c, plan)).join(locale === 'ar' ? '؛ ' : '; ');
  return interpolate(m.own.changeText, { name, changes: lines, date: day(locale, today, 'medium'), result: resultSentence(m, locale, result) }).slice(0, 4000);
}
