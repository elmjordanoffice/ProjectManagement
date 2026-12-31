/**
 * What a slip does to the work behind it, and what brings it back, worked out here on What if's own copy of the plan
 * (docs/foresight.md section 6): every piece of work that waits on it in the Schedule, where each lands if the rest goes
 * to plan, and the work that would bring go-live forward most if it didn't wait. Nothing in the plan changes.
 */
import { workOutPlanAsIs, workOutScenario, type TryExactly, type WhatIfBaseline, type WhatIfPlan, type WhatIfResult } from '@almodeer/domain';
import type { PlanSnapshot } from '../../plan/data';
import type { Reached } from '../../drawings';

type Span = readonly [string, string];
/** The plan as it is, with what it was worked out from. */
export interface AsIs {
  plan: WhatIfPlan;
  of: WhatIfBaseline;
  /** Go-live, or the finish where nothing marks it, with its day in the contract. */
  key: WhatIfResult['key'];
}
export function asIsOf(plan: WhatIfPlan): AsIs {
  const of = workOutPlanAsIs(plan);
  return { plan, of, key: workOutScenario(plan, [], 'plan', of, { chances: false }).key };
}

export interface Behind extends Reached {
  /** Who has it, by their ids. */
  who: readonly string[];
  /** The contract gives it a date. */
  dated: boolean;
}

/** Work that is still to be done and has no work under it. */
const openLeaves = (plan: WhatIfPlan) => {
  const parents = new Set(plan.schedule.tasks.map((t) => t.parentId));
  return new Map(plan.schedule.tasks.filter((t) => !parents.has(t.id) && t.status !== 'done').map((t) => [t.id, t]));
};

/** Every piece of work the Schedule has waiting on this one, this one first and the rest as they land. */
export function behind({ plan, of }: AsIs, tasks: readonly PlanSnapshot['tasks'][number][], from: string): Behind[] {
  const open = openLeaves(plan);
  if (!open.has(from)) return [];
  const held = new Set([from]);
  for (const id of held) for (const l of plan.schedule.links) if (l.predecessorId === id && open.has(l.successorId)) held.add(l.successorId);
  const own = new Map(tasks.map((t) => [t.id, t]));
  const drives = new Set(of.critical);
  const rows = [...held].flatMap((id): Behind[] => {
    const at = of.dates.get(id);
    const t = own.get(id);
    // What was delivered waits for its party's answer, and what waits on it waits for that: it lands late no more.
    if (!at || !t || t.delivered) return [];
    const [first, second] = t.deadlines;
    // Without a date in the contract, the one agreed in the first plan: the day Commitments counts from as well.
    const agreed = !first && t.dueSource === 'baseline' ? t.due : null;
    return [
      {
        id,
        name: t.name,
        planned: t.duration ? [t.start, t.finish] : null,
        due: first ? { on: first.date, ...(second ? { or: second.date } : {}) } : agreed ? { on: agreed } : null,
        lands: [at.start, at.finish],
        drives: drives.has(id),
        who: t.assignees.map((a) => a.personId),
        dated: !!first,
      },
    ];
  });
  const place = new Map(plan.schedule.tasks.map((t, i) => [t.id, i]));
  return rows.sort((a, b) => Number(b.id === from) - Number(a.id === from) || a.lands[1].localeCompare(b.lands[1]) || a.lands[0].localeCompare(b.lands[0]) || place.get(a.id)! - place.get(b.id)!);
}

const later = (a: Reached, b: Reached | undefined) => (b && b.lands[1] >= a.lands[1] ? b : a);

/**
 * The few that tell the story, for a drawing that shows six: the slip, the first date it takes with it, the first two
 * pieces of work that wait and drive go-live (those a change would move before the rest), the next date once they are
 * done, and the last. The list has them all.
 */
export function storyOf(rows: readonly Behind[]): Behind[] {
  const [from, ...rest] = rows;
  if (!from) return [];
  const drives = rest.some((r) => r.drives) ? rest.filter((r) => r.drives) : rest;
  const dates = drives.filter((r) => r.dated);
  const work = drives.filter((r) => !r.dated).sort((a, b) => Number(!!b.tried) - Number(!!a.tried) || a.lands[0].localeCompare(b.lands[0])).slice(0, 2);
  const first = from.dated ? undefined : dates[0];
  const last = dates[dates.length - 1];
  const done = work.reduce<Reached | undefined>((so, r) => later(r, so), first ?? from)!.lands[1];
  const next = dates.find((r) => r !== first && r !== last && r.lands[1] > done);
  const kept = new Set([from, first, ...work, next, last]);
  return rows.filter((r) => kept.has(r));
}

/** On a phone, the dates of the contract alone; the work itself where nothing behind it has one. */
export const datesOf = (rows: readonly Behind[]): Behind[] => (rows.some((r) => r.dated) ? rows.filter((r) => r.dated) : [...rows]);

/** How many days late the work between the contract's dates lands, the least and the most. Null where there is none. */
export function betweenOf(rows: readonly Behind[]): { least: number; most: number } | null {
  const days = rows.flatMap((r) => {
    const from = r.dated ? undefined : (r.due?.on ?? r.planned?.[1]);
    return from ? [daysFrom(from, (r.tried ?? r.lands)[1])] : [];
  });
  return days.length ? { least: Math.min(...days), most: Math.max(...days) } : null;
}
const daysFrom = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

export interface Sooner {
  change: TryExactly;
  /** The work that starts without waiting. */
  starts: string;
  /** Go-live with it: if the rest goes to plan, and at the pace so far. */
  goLive: { plan: string; pace: string | null };
  lands: ReadonlyMap<string, Span>;
}

/** Work under way is half done when what follows it may start: how What if puts two pieces side by side. */
const HALF = 50;

/**
 * The work behind a slip that would bring go-live forward most if it started beside what comes before the slip, or beside
 * the slip itself, in place of after it. Null where none of it does.
 */
export function soonest(at: AsIs, from: string): Sooner | null {
  const { plan, of } = at;
  const open = openLeaves(plan);
  const slip = open.get(from);
  if (!slip) return null;
  const { links } = plan.schedule;
  const before = links.filter((l) => l.type === 'FS' && l.successorId === from).flatMap((l) => open.get(l.predecessorId) ?? []);
  const beside = [...before, slip].filter((t) => t.duration > 0);
  // What waits on it straight away, or through a date that only marks it.
  const marks = new Set([from]);
  const waits: (typeof links)[number][] = [];
  for (const id of marks)
    for (const l of links) {
      const next = open.get(l.successorId);
      if (l.predecessorId !== id || l.type !== 'FS' || !next) continue;
      if (next.duration > 0) waits.push(l);
      else marks.add(next.id);
    }
  let best: Sooner | null = null;
  for (const l of waits)
    for (const t of beside) {
      const change: TryExactly = { kind: 'overlap', linkId: l.id, fromTaskId: t.id, percent: HALF };
      const got = workOutScenario(plan, [change], 'plan', of, { chances: false });
      // Nothing brings a go-live forward that no work leads to.
      if (got.key.unlinked || got.skipped.length || got.key.dates.earliest >= (best?.goLive.plan ?? got.key.asIs.earliest)) continue;
      best = { change, starts: l.successorId, goLive: { plan: got.key.dates.earliest, pace: got.key.dates.likely }, lands: new Map(got.tasks.map((x) => [x.taskId, [x.start, x.finish]])) };
    }
  return best;
}

/** The rows with the change on them: `tried` where it moves one. */
export const triedOn = (rows: readonly Behind[], change: Sooner | null): Behind[] =>
  rows.map((r) => {
    const to = change?.lands.get(r.id);
    return to && (to[0] !== r.lands[0] || to[1] !== r.lands[1]) ? { ...r, tried: to } : r;
  });

/** The calendar a drawing of them stands on: whole months round every day it shows. */
export function monthsRound(rows: readonly Reached[], today: string): Span {
  const days = [today, ...rows.flatMap((r) => [...r.lands, ...(r.planned ?? []), ...(r.tried ?? []), ...(r.due ? [r.due.on] : [])])].sort();
  const last = new Date(`${days[days.length - 1]!.slice(0, 7)}-01T00:00:00Z`);
  last.setUTCMonth(last.getUTCMonth() + 1);
  last.setUTCDate(0);
  return [`${days[0]!.slice(0, 7)}-01`, last.toISOString().slice(0, 10)];
}
