/**
 * A change of What if…, apart from the page (docs/ui/pages/workbench.md section 7): which records each kind can be
 * about, a new one filled in from the plan so it can be worked out at once, and what its sentence and its name say.
 */
import type { WhatIfChange, WhatIfChangeKind, WhatIfNames, WhatIfPlan } from '@almodeer/domain';
import { calendarDaysBetween, WHAT_IF_LIMITS } from '@almodeer/domain';
import { changeShortName, formatMoneyMinor, type WhatIfPageWords } from '@almodeer/i18n';
import type { Locale } from '@almodeer/i18n';
import { createCalendar, type Calendar } from '@almodeer/schedule';

export type PlanTask = WhatIfPlan['schedule']['tasks'][number];

/** The parts of a sentence. Each can be pressed but `late`, which only says how far from its day a dependency would come. */
export type Part = 'task' | 'from' | 'share' | 'days' | 'on' | 'late' | 'entry' | 'duty' | 'offFrom' | 'offTo' | 'week' | 'line' | 'amount';

export const GROUPS: readonly { id: 'work' | 'waits' | 'money'; kinds: readonly WhatIfChangeKind[] }[] = [
  { id: 'work', kinds: ['overlap', 'duration', 'start', 'defer', 'daysOff', 'weekdays'] },
  { id: 'waits', kinds: ['dependency', 'duty', 'assumption'] },
  { id: 'money', kinds: ['cost'] },
];

export const calendarOf = (plan: Pick<WhatIfPlan, 'schedule'>): Calendar => createCalendar({ workingWeekdays: plan.schedule.calendar.workingWeekdays, holidays: plan.schedule.calendar.holidays });

export function leaves(plan: Pick<WhatIfPlan, 'schedule'>): PlanTask[] {
  const parents = new Set(plan.schedule.tasks.map((t) => t.parentId).filter(Boolean));
  return plan.schedule.tasks.filter((t) => !parents.has(t.id));
}

/** The tasks whose own days a change can move: an item in a sprint takes its sprint's days, and a phase in sprints lasts until its releases, so neither is offered. */
export function dated(plan: Pick<WhatIfPlan, 'schedule' | 'agile'>): PlanTask[] {
  const inSprints = new Set([...(plan.agile?.items ?? []), ...(plan.agile?.phases ?? [])].map((x) => x.id));
  return leaves(plan).filter((t) => !inSprints.has(t.id) && t.status !== 'done');
}

/** The link's predecessor and the work it waits on, nearest first: the tasks a side-by-side start can follow. */
export function upstream(plan: Pick<WhatIfPlan, 'schedule'>, from: string | null): PlanTask[] {
  if (!from) return [];
  const out: string[] = [];
  const queue = [from];
  while (queue.length > 0 && out.length < 12) {
    const id = queue.shift()!;
    if (out.includes(id)) continue;
    out.push(id);
    for (const l of plan.schedule.links) if (l.successorId === id) queue.push(l.predecessorId);
  }
  return out.map((id) => plan.schedule.tasks.find((t) => t.id === id)!).filter((t) => t && t.duration > 0);
}

/** The links two tasks can be run side by side over: the second waits for the first to finish, and is still to come. */
export function pairs(plan: Pick<WhatIfPlan, 'schedule'>): { linkId: string; task: PlanTask; waits: PlanTask; from: PlanTask }[] {
  const byId = new Map(plan.schedule.tasks.map((t) => [t.id, t]));
  return plan.schedule.links.flatMap((l) => {
    const [task, waits] = [byId.get(l.successorId), byId.get(l.predecessorId)];
    const from = l.type === 'FS' && task && waits && task.status !== 'done' ? upstream(plan, l.predecessorId).find((t) => t.status !== 'done') : undefined;
    return from ? [{ linkId: l.id, task: task!, waits: waits!, from }] : [];
  });
}

/** The longest run of work from each task to the plan's end, in working days, itself with it: the longest is what holds the end. */
function runs({ schedule }: Pick<WhatIfPlan, 'schedule'>): (id: string) => number {
  const lengths = new Map(schedule.tasks.map((t) => [t.id, t.duration]));
  const known = new Map<string, number>();
  const from = (id: string): number => {
    const was = known.get(id);
    if (was !== undefined) return was;
    known.set(id, 0);
    const length = (lengths.get(id) ?? 0) + Math.max(0, ...schedule.links.filter((l) => l.predecessorId === id).map((l) => from(l.successorId)));
    known.set(id, length);
    return length;
  };
  return from;
}

/**
 * The two to run side by side first: work under way, the one with most left to do, and what waits behind it for the
 * longest run of work to come. What comes straight after it, such as its review, seldom can start on a half of it.
 */
function firstPair(plan: WhatIfPlan): { linkId: string; from: PlanTask } | null {
  const run = runs(plan);
  const left = (t: PlanTask) => t.duration * (100 - t.percentComplete);
  const byId = new Map(plan.schedule.tasks.map((t) => [t.id, t]));
  const behind = plan.schedule.links.flatMap((l) => {
    const [task, waits] = [byId.get(l.successorId), byId.get(l.predecessorId)];
    if (l.type !== 'FS' || !task || !waits || task.status === 'done' || !task.duration || waits.percentComplete > 0) return [];
    const from = upstream(plan, l.predecessorId).filter((t) => t.status !== 'done' && t.percentComplete > 0).sort((a, b) => left(b) - left(a))[0];
    return from ? [{ linkId: l.id, from, run: run(l.successorId) }] : [];
  });
  return behind.sort((a, b) => b.run - a.run)[0] ?? pairs(plan)[0] ?? null;
}

/** A round figure near a fiftieth of an amount. */
export function roundStep(most: number): number {
  const rough = Math.max(1, most / 50);
  const tens = 10 ** Math.floor(Math.log10(rough));
  return ([1, 2, 5, 10].find((n) => n * tens >= rough) ?? 10) * tens;
}

/** How far more money can be drawn beside a line of the budget, in minor units. */
export const costRoom = (plannedMinor: string): number => Math.max(Number(plannedMinor) * 0.6, 100_000);

/** A new change of a kind, filled in from the plan so it can be worked out at once; null when the plan holds nothing it could change. */
export function newChange(kind: WhatIfChangeKind, plan: WhatIfPlan): WhatIfChange | null {
  const work = dated(plan).find((t) => t.duration > 0);
  const { today } = plan;
  switch (kind) {
    case 'duration':
      return work ? { kind, taskId: work.id, days: work.duration + 5 } : null;
    case 'start': {
      const cal = calendarOf(plan);
      return work ? { kind, taskId: work.id, on: cal.addWorkdays(today, 5) } : null;
    }
    case 'dependency': {
      const entry = plan.dependencies.find((x) => x.taskId);
      return entry ? { kind, entryId: entry.id, on: later(entry.neededBy, today, 14) } : null;
    }
    case 'assumption': {
      const entry = plan.assumptions.find((x) => x.taskId);
      return entry ? { kind, entryId: entry.id, days: 5 } : null;
    }
    case 'duty': {
      const duty = plan.clientDuties[0];
      return duty && work ? { kind, itemId: duty.id, taskId: work.id, on: later(null, today, 14) } : null;
    }
    case 'overlap': {
      const pair = firstPair(plan);
      return pair ? { kind, linkId: pair.linkId, fromTaskId: pair.from.id, percent: Math.max(50, pair.from.percentComplete) } : null;
    }
    case 'daysOff': {
      const cal = calendarOf(plan);
      const from = cal.addWorkdays(today, 10);
      return { kind, from, to: cal.addWorkdays(from, 4) };
    }
    case 'weekdays':
      return { kind, workingWeekdays: [...plan.schedule.calendar.workingWeekdays] };
    case 'defer': {
      const last = leaves(plan).findLast((t) => t.status !== 'done' && t.duration > 0);
      return last ? { kind, taskId: last.id } : null;
    }
    case 'cost': {
      const line = plan.lines[0];
      return line ? { kind, lineId: line.id, amountMinor: String(5 * roundStep(costRoom(line.plannedMinor))) } : null;
    }
  }
}

/** So many days after the day it is needed, or after today where that has passed or there is none. */
export function later(neededBy: string | null, today: string, days: number): string {
  const from = neededBy && neededBy > today ? neededBy : today;
  return new Date(Date.parse(`${from}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/** Why a kind can't be tried on this plan. */
export const missingFor = (kind: WhatIfChangeKind, w: WhatIfPageWords): string => (kind in w.trying.missing ? w.trying.missing[kind as keyof typeof w.trying.missing] : w.trying.missing.other);

export interface Said {
  words: string;
  /** The name a person or the contract gave it. */
  record?: boolean;
}

type Named = WhatIfNames & Pick<WhatIfPlan, 'money'>;

/** An amount of the project's money, or the bare figure while no currency is confirmed. */
export const amountOf = (locale: Locale, plan: Pick<WhatIfPlan, 'money'>, minor: string): string => (plan.money ? formatMoneyMinor(locale, minor, plan.money.digits, plan.money.currency) : minor);

/** A record's own words inside a sentence, which has the only full stop. An abbreviation keeps its own. */
const inside = (title: string): string => title.replace(/(\p{L}{4})\.\s*$/u, '$1');

/** What each part of a change's sentence says; null when the record it is about has gone from the plan. */
export function partsOf(locale: Locale, w: WhatIfPageWords, change: WhatIfChange, plan: Named): Partial<Record<Part, Said>> | null {
  const task = (id: string): Said | null => {
    const found = plan.schedule.tasks.find((t) => t.id === id);
    return found ? { words: found.name, record: true } : null;
  };
  const day = (on: string): Said => ({ words: w.long(on) });
  const days = (n: number): Said => ({ words: w.count(w.workdays, n) });
  const whole = <K extends Part>(parts: Record<K, Said | null | undefined>): Record<K, Said> | null => (Object.values(parts).every(Boolean) ? (parts as Record<K, Said>) : null);
  switch (change.kind) {
    case 'overlap': {
      const link = plan.schedule.links.find((l) => l.id === change.linkId);
      return whole({ task: link && task(link.successorId), from: task(change.fromTaskId), share: { words: w.percent(change.percent) } });
    }
    case 'duration':
      return whole({ task: task(change.taskId), days: days(change.days) });
    case 'start':
      return whole({ task: task(change.taskId), on: day(change.on) });
    case 'defer':
      return whole({ task: task(change.taskId) });
    case 'daysOff':
      return { offFrom: day(change.from), offTo: day(change.to) };
    case 'weekdays':
      return { week: { words: w.count(w.weekLength, change.workingWeekdays.length) } };
    case 'dependency': {
      const entry = plan.dependencies.find((x) => x.id === change.entryId);
      const parts = whole({ entry: entry && { words: inside(entry.title), record: true }, on: day(change.on) });
      // What was moved keeps only the names it was worked out with.
      const needed = entry && 'neededBy' in entry ? (entry as WhatIfPlan['dependencies'][number]).neededBy : null;
      const late = needed ? calendarDaysBetween(needed, change.on) : 0;
      return parts && late > 0 ? { ...parts, late: { words: `${w.comma}${w.count(w.behind, late)}` } } : parts;
    }
    case 'assumption': {
      const entry = plan.assumptions.find((x) => x.id === change.entryId);
      return whole({ entry: entry && { words: inside(entry.title), record: true }, task: entry?.taskId ? task(entry.taskId) : null, days: days(change.days) });
    }
    case 'duty': {
      const duty = plan.clientDuties.find((x) => x.id === change.itemId);
      return whole({ duty: duty && { words: inside(duty.label), record: true }, task: task(change.taskId), on: day(change.on) });
    }
    case 'cost': {
      const line = plan.lines.find((l) => l.id === change.lineId);
      return whole({ line: line && { words: line.name, record: true }, amount: { words: amountOf(locale, plan, change.amountMinor) } });
    }
  }
}

/** A change in one line, with its records' names in it. */
export function lineOf(locale: Locale, w: WhatIfPageWords, change: WhatIfChange, plan: Named): string {
  const parts = partsOf(locale, w, change, plan);
  return parts ? w.plain(change.kind, Object.fromEntries(Object.entries(parts).map(([part, said]) => [part, said.words]))) : w.says.gone;
}

/** Marks that keep words together or apart on a page, and have no place in a name that is kept. */
const MARKS = /[\u2060\u2066-\u2069\u200e\u200f]/g;

/** What an option is called until a person names it: its first change in its own words, or in two or three where those are too many. */
export function nameOf(locale: Locale, w: WhatIfPageWords, changes: readonly WhatIfChange[], plan: Named): string {
  const [first] = changes;
  if (!first) return w.name;
  const whole = lineOf(locale, w, first, plan).replace(MARKS, '').replace(/\u00a0/g, ' ');
  if (whole.length <= WHAT_IF_LIMITS.nameLength) return whole;
  const parts = partsOf(locale, w, first, plan);
  const thing = parts?.task ?? parts?.entry ?? parts?.duty ?? parts?.line;
  const kind = changeShortName(locale, briefly(first));
  const short = thing ? `${kind}: ${thing.words}` : kind;
  return short.length <= WHAT_IF_LIMITS.nameLength ? short : `${short.slice(0, WHAT_IF_LIMITS.nameLength - 1).replace(/\s+\S*$/, '')}…`;
}

const briefly = (change: WhatIfChange): Parameters<typeof changeShortName>[1] => {
  switch (change.kind) {
    case 'duration':
      return { kind: 'longer' };
    case 'dependency':
      return { kind: 'arrivesLate' };
    case 'daysOff':
      return { kind: 'daysOff', from: change.from };
    case 'weekdays':
      return { kind: 'weekdays', days: change.workingWeekdays.length };
    default:
      return { kind: change.kind };
  }
};

/** A number as it was typed, in either script's digits. */
export const western = (text: string): string => text.replace(/[٠-٩۰-۹]/g, (d) => String((d.charCodeAt(0) & 0xf) % 10));
