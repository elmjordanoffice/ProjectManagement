/**
 * What one change does to every date, on both bases, in one answer (docs/ui/house-style.md sections 7
 * and 20): the contract's dates if the rest goes to plan and at the pace so far, how many it would miss
 * and how many commitments would land late on each, how many tasks get other dates, and what the change
 * is, in facts a short name is made of. The scenario itself is worked out by `workOutScenario`; this
 * reads its result, so a list, a comparison and the drawing say the same dates.
 */
import { createCalendar } from '@almodeer/schedule';
import { likelyOf, scenarioCalendar, type TwoDates, type WhatIfBase, type WhatIfChange, type WhatIfMilestone, type WhatIfPlan, type WhatIfResult } from './whatIf';

/** A count on each basis; at the pace so far it is null while there is no pace to count by. */
export interface TwoCounts {
  plan: number;
  pace: number | null;
}

/** A commitment on both bases, with the day it is due. */
export interface CommitmentDates {
  taskId: string;
  name: string;
  due: string;
  dates: TwoDates;
  asIs: TwoDates;
}

export interface ChangeDates {
  key: WhatIfResult['key'];
  /** Every date the contract sets that is still to come, in the order they are due. */
  milestones: WhatIfMilestone[];
  /** How many of them land after their date. */
  missed: TwoCounts;
  /** How many commitments land after the day they are due. */
  late: TwoCounts;
  /** The commitments that are late in the plan as it is and land on their day with the change, on each basis. */
  backOnDates: Record<WhatIfBase, CommitmentDates[]>;
  /** The tasks that get other dates, and the ones the change takes out of the way to go-live. */
  moved: { taskId: string; name: string }[];
  deferred: { taskId: string; name: string }[];
}

/** The commitments of a scenario on both bases, from its own calendar and the pace so far. */
export function commitmentDates(plan: WhatIfPlan, changes: readonly WhatIfChange[], result: WhatIfResult): CommitmentDates[] {
  const parents = new Set(plan.schedule.tasks.map((t) => t.parentId));
  const out = new Set(changes.flatMap((c) => (c.kind === 'defer' ? [c.taskId] : [])));
  const now = createCalendar(scenarioCalendar(plan, changes));
  const asIs = createCalendar(scenarioCalendar(plan, []));
  const byId = new Map(plan.schedule.tasks.map((t) => [t.id, t]));
  return result.tasks.flatMap((r): CommitmentDates[] => {
    const t = byId.get(r.taskId);
    // As `workOutScenario` counts them: someone's, unfinished, and not moved after go-live.
    if (!t || parents.has(t.id) || out.has(t.id) || t.status === 'done' || (plan.people[t.id]?.owners.length ?? 0) === 0) return [];
    return [
      {
        taskId: t.id,
        name: t.name,
        due: t.deadline ?? plan.schedule.baseline?.tasks[t.id]?.finish ?? r.asIsFinish,
        dates: { earliest: r.finish, likely: likelyOf(r.finish, plan.today, now, plan.pace) },
        asIs: { earliest: r.asIsFinish, likely: likelyOf(r.asIsFinish, plan.today, asIs, plan.pace) },
      },
    ];
  });
}

export function changeDates(plan: WhatIfPlan, changes: readonly WhatIfChange[], result: WhatIfResult): ChangeDates {
  const paced = result.key.dates.likely !== null;
  const done = new Set(plan.schedule.tasks.filter((t) => t.status === 'done').map((t) => t.id));
  const milestones = result.milestones.filter((m) => !done.has(m.taskId));
  const commitments = commitmentDates(plan, changes, result);
  const count = <T>(rows: readonly T[], due: (r: T) => string, dates: (r: T) => TwoDates): TwoCounts => ({
    plan: rows.filter((r) => dates(r).earliest > due(r)).length,
    pace: paced ? rows.filter((r) => (dates(r).likely ?? dates(r).earliest) > due(r)).length : null,
  });
  const back = (at: (d: TwoDates) => string | null) =>
    commitments.filter((c) => {
      const [was, now] = [at(c.asIs), at(c.dates)];
      return was !== null && now !== null && was > c.due && now <= c.due;
    });
  const names = new Map(plan.schedule.tasks.map((t) => [t.id, t.name]));
  const deferred = changes.flatMap((c) => (c.kind === 'defer' && names.has(c.taskId) ? [{ taskId: c.taskId, name: names.get(c.taskId)! }] : []));
  return {
    key: result.key,
    milestones,
    missed: count(milestones, (m) => m.deadline, (m) => m.dates),
    late: count(commitments, (c) => c.due, (c) => c.dates),
    backOnDates: { plan: back((d) => d.earliest), pace: back((d) => d.likely) },
    moved: result.tasks.filter((t) => t.start !== t.asIsStart || t.finish !== t.asIsFinish).map((t) => ({ taskId: t.taskId, name: t.name })),
    deferred,
  };
}

/**
 * What a change is, for a name of two or three words at the head of a comparison: its kind, and the
 * record or the days it is about. The words are packages/i18n's; a person's own name for a change they
 * kept stands in full beside it.
 */
export type ChangeFacts =
  | { kind: 'start' | 'defer'; name: string }
  | { kind: 'longer' | 'shorter'; name: string }
  | { kind: 'overlap'; name: string; from: string; percent: number }
  | { kind: 'arrivesLate' | 'arrivesEarly' | 'assumption' | 'duty'; name: string }
  | { kind: 'daysOff'; from: string; to: string }
  | { kind: 'weekdays'; days: number }
  | { kind: 'cost'; name: string };

/** The facts of a scenario's first change, which is what its short name says; `more` is how many others it holds. Null when the record has gone from the plan. */
export function changeFacts(plan: WhatIfPlan, changes: readonly WhatIfChange[]): { facts: ChangeFacts; more: number } | null {
  const c = changes[0];
  if (!c) return null;
  const task = (id: string) => plan.schedule.tasks.find((t) => t.id === id)?.name ?? null;
  const facts = ((): ChangeFacts | null => {
    switch (c.kind) {
      case 'duration': {
        const t = plan.schedule.tasks.find((x) => x.id === c.taskId);
        return t ? { kind: c.days < t.duration ? 'shorter' : 'longer', name: t.name } : null;
      }
      case 'start':
      case 'defer': {
        const name = task(c.taskId);
        return name === null ? null : { kind: c.kind, name };
      }
      case 'overlap': {
        const link = plan.schedule.links.find((l) => l.id === c.linkId);
        const [name, from] = [link ? task(link.successorId) : null, task(c.fromTaskId)];
        return name === null || from === null ? null : { kind: 'overlap', name, from, percent: c.percent };
      }
      case 'dependency': {
        const e = plan.dependencies.find((x) => x.id === c.entryId);
        return e ? { kind: c.on > (e.neededBy ?? plan.today) ? 'arrivesLate' : 'arrivesEarly', name: e.title } : null;
      }
      case 'assumption': {
        const name = plan.assumptions.find((e) => e.id === c.entryId)?.title;
        return name === undefined ? null : { kind: 'assumption', name };
      }
      case 'duty': {
        const name = plan.clientDuties.find((d) => d.id === c.itemId)?.label;
        return name === undefined ? null : { kind: 'duty', name };
      }
      case 'daysOff':
        return { kind: 'daysOff', from: c.from, to: c.to };
      case 'weekdays':
        return { kind: 'weekdays', days: c.workingWeekdays.length };
      case 'cost': {
        const name = plan.lines.find((l) => l.id === c.lineId)?.name;
        return name === undefined ? null : { kind: 'cost', name };
      }
    }
  })();
  return facts ? { facts, more: changes.length - 1 } : null;
}
