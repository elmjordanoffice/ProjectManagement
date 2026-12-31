/** What a change's drawing, its handle and the line under it say (docs/ui/pages/workbench.md section 7), apart from React. */
import { calendarDaysBetween, type WhatIfChange, type WhatIfPlan, type WhatIfResult } from '@almodeer/domain';
import type { Locale, WhatIfPageWords } from '@almodeer/i18n';
import { clauseLabel } from '@almodeer/i18n';
import { isoOfDay } from '@almodeer/charts';
import { amountOf, calendarOf } from './changes';
import { reaches, type Hold } from './hold';

interface About {
  w: WhatIfPageWords;
  locale: Locale;
  plan: WhatIfPlan;
  result: Pick<WhatIfResult, 'tasks'>;
}

const rowOf = (result: Pick<WhatIfResult, 'tasks'>, taskId: string | null | undefined) => result.tasks.find((t) => t.taskId === taskId);

/** The day the second task starts, for a share of the first. */
export function startsOn({ plan, result }: Pick<About, 'plan' | 'result'>, change: Extract<WhatIfChange, { kind: 'overlap' }>, share: number): string | null {
  const from = plan.schedule.tasks.find((t) => t.id === change.fromTaskId);
  const row = rowOf(result, change.fromTaskId);
  return from && row ? reaches({ today: plan.today, start: row.start, finish: row.finish }, from.percentComplete, share, calendarOf(plan)) : null;
}

/** The line under the drawing: what the change means on this plan. `behind`: the hand has gone on from what the result was worked out for. */
export function meansOf(about: About, change: WhatIfChange, behind = false): string | null {
  const { w, locale, plan, result } = about;
  const say = w.means;
  switch (change.kind) {
    case 'overlap': {
      const done = plan.schedule.tasks.find((t) => t.id === change.fromTaskId)?.percentComplete ?? 0;
      const on = startsOn(about, change, change.percent);
      const finish = rowOf(result, change.fromTaskId)?.finish;
      if (!on || !finish) return null;
      if (change.percent <= done) return w.fill(say.today, { done: w.percent(done) });
      if (change.percent >= 100) return w.fill(say.whole, { date: w.long(finish) });
      return w.fill(done > 0 ? say.begun : say.notBegun, { done: w.percent(done), share: w.percent(change.percent), date: w.long(on) });
    }
    case 'duration': {
      const planned = plan.schedule.tasks.find((t) => t.id === change.taskId)?.duration;
      return planned === undefined ? null : planned === change.days ? say.asPlanned : w.fill(say.planned, { days: w.count(w.workdays, planned) });
    }
    case 'start': {
      const row = rowOf(result, change.taskId);
      return row ? w.fill(say.plannedStart, { date: w.long(row.asIsStart) }) : null;
    }
    case 'dependency': {
      const needed = plan.dependencies.find((x) => x.id === change.entryId)?.neededBy;
      if (!needed) return say.noNeed;
      // How late it comes is said in the question itself.
      return change.on > needed ? null : w.fill(say.inTime, { date: w.long(needed) });
    }
    case 'duty': {
      const clause = plan.clientDuties.find((x) => x.id === change.itemId)?.clause;
      return clause ? w.fill(say.clause, { clause: clauseLabel(locale, clause) }) : null;
    }
    case 'assumption': {
      const row = rowOf(result, plan.assumptions.find((x) => x.id === change.entryId)?.taskId);
      const later = row ? calendarDaysBetween(row.asIsFinish, behind ? calendarOf(plan).addWorkdays(row.asIsFinish, change.days) : row.finish) : 0;
      return later > 0 ? w.fill(say.slips, { days: w.count(w.days, later) }) : null;
    }
    case 'daysOff': {
      const cal = calendarOf(plan);
      let taken = 0;
      for (let on = change.from; on <= change.to; on = new Date(Date.parse(`${on}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)) if (cal.isWorkday(on)) taken += 1;
      return taken ? w.count(say.off, taken) : say.offNone;
    }
    case 'weekdays':
      return w.fill(say.week, { days: w.count(w.weekLength, plan.schedule.calendar.workingWeekdays.length) });
    case 'defer':
      return say.scope;
    case 'cost':
      return say.budget;
  }
}

/** What a handle sets, as its name. */
export function handleOf({ w, plan }: Pick<About, 'w' | 'plan'>, change: WhatIfChange, id: Hold['id']): string {
  const h = w.hold;
  const name = (taskId: string | null | undefined) => plan.schedule.tasks.find((t) => t.id === taskId)?.name ?? '';
  if (id === 'offFrom') return h.offFrom;
  if (id === 'offTo') return h.offTo;
  switch (change.kind) {
    case 'overlap':
      return w.named(h.overlap, name(change.fromTaskId));
    case 'duration':
      return w.named(h.duration, name(change.taskId));
    case 'start':
      return w.named(h.start, name(change.taskId));
    case 'assumption':
      return w.named(h.assumption, name(plan.assumptions.find((x) => x.id === change.entryId)?.taskId));
    case 'cost':
      return h.amount;
    default:
      return h.arrives;
  }
}

/** Where a handle stands: in full for who hears it, and in two lines between a phone's two buttons. While its end is `behind` the hand it is left unsaid. */
export function standsAt(about: About, change: WhatIfChange, id: Hold['id'], value: number, behind = false): { heard: string; title: string; note: string | null } {
  const { w, locale, plan, result } = about;
  if (id === 'share' && change.kind === 'overlap') {
    const on = startsOn(about, change, value) ?? plan.today;
    const now = on === plan.today;
    const done = plan.schedule.tasks.find((t) => t.id === change.fromTaskId)?.percentComplete ?? 0;
    const share = w.percent(value);
    return { heard: w.fill(now ? w.hold.startsToday : w.hold.startsOn, { share, date: w.long(on) }), title: now ? w.hold.today : w.fill(w.hold.on, { date: w.long(on) }), note: w.fill(value <= done ? w.hold.doneNow : w.hold.once, { share }) };
  }
  if (id === 'amount') {
    const words = amountOf(locale, plan, String(Math.round(value)));
    return { heard: words, title: words, note: null };
  }
  if (id === 'days') {
    const words = w.count(w.workdays, value);
    const taskId = change.kind === 'duration' && !behind ? change.taskId : undefined;
    const finish = rowOf(result, taskId)?.finish;
    return { heard: finish ? w.fill(w.hold.ends, { days: words, date: w.long(finish) }) : words, title: words, note: meansOf(about, change, behind) };
  }
  const day = w.long(isoOfDay(value));
  return { heard: day, title: day, note: id === 'offFrom' ? w.hold.offFrom : id === 'offTo' ? w.hold.offTo : meansOf(about, change) };
}
