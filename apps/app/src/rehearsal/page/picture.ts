/** What an open way to fail is drawn as, by what its signs are about. A sign with nothing to measure has no drawing. */
import { isDelivered, type WhatIfPlan } from '@almodeer/domain';
import type { PlanSnapshot } from '../../plan/data';
import { comesLater, type ComesLater } from '../../whatIf/comesLater';
import type { Sign } from '../data';
import type { Item } from './items';
import { behind, soonest, triedOn, type AsIs, type Behind, type Sooner } from './reach';

/** A date the contract gives, and where it lands: if the rest goes to plan, and at the pace so far. */
export interface Lands {
  what: string;
  due: string;
  source: string | null;
  plan: string;
  pace: string | null;
  goLive: boolean;
}

export type Picture =
  | { kind: 'wait'; of: ComesLater; lesson: { id: string; project: string } | null }
  | { kind: 'far'; rows: Lands[]; of: 'dates' | 'holidays' | 'pace' }
  | { kind: 'reach'; rows: Behind[]; sooner: Sooner | null };

const has = (signs: readonly Sign[], key: string) => signs.find((s) => s.key === key);
const lessonOf = (signs: readonly Sign[]) => {
  const source = has(signs, 'lesson_offered')?.sources.find((s) => s.kind === 'lesson');
  return source?.id ? { id: source.id, project: source.label } : null;
};
/** Signs about one piece of work, whose slip is worth following. */
const FOLLOWED = ['party_task_on_critical_path', 'no_room_before_date', 'penalty_on_tight_date', 'assumption_under_critical_task'];

/** Go-live, or the finish, against its day in the contract; nothing once it was delivered, since it lands no later. */
function goLiveOf({ key, plan }: AsIs, pace: boolean): Lands | null {
  if (!key.contract || !key.name || plan.schedule.tasks.some((t) => t.id === key.taskId && isDelivered(t))) return null;
  return { what: key.name, due: key.contract, source: key.source, plan: key.dates.earliest, pace: pace ? key.dates.likely : null, goLive: true };
}

const waited = (plan: WhatIfPlan, item: Item, sign: Sign) => {
  const entry = sign.facts.entryIds?.[0];
  const late = item.tries?.kind === 'dependency' && item.tries.on && item.tries.on > (sign.facts.date ?? '') ? item.tries.on : null;
  return entry ? comesLater(plan, entry, late) : null;
};

/** The change that a drawing can bend to: running work beside what it waits for. */
export const bends = (item: Pick<Item, 'changes'>) => item.changes.find((c) => c.tries?.kind === 'side_by_side') ?? null;

export function pictureOf(item: Item, at: AsIs, tasks: readonly PlanSnapshot['tasks'][number][]): Picture | null {
  const { signs } = item;
  const needed = has(signs, 'dependency_soon');
  const wait = needed && waited(at.plan, item, needed);
  if (wait) return { kind: 'wait', of: wait, lesson: lessonOf(signs) };
  const two = has(signs, 'two_dates');
  const lands = two?.facts.taskIds?.[0] ? at.of.dates.get(two.facts.taskIds[0])?.finish : undefined;
  if (two && lands && two.facts.date && two.facts.altDate) {
    const { task = '', date, source = null, altDate, altSource = null } = two.facts;
    const rows = [{ due: date, source }, { due: altDate, source: altSource }].sort((a, b) => a.due.localeCompare(b.due));
    return { kind: 'far', of: 'dates', rows: rows.map((r) => ({ ...r, what: task, plan: lands, pace: null, goLive: false })) };
  }
  const about = signs.filter((s) => FOLLOWED.includes(s.key) && s.facts.taskIds?.[0]);
  const from = about.map((s) => behind(at, tasks, s.facts.taskIds![0]!)).sort((a, b) => b.length - a.length)[0];
  if (from && from.length > 1) {
    const change = bends(item)?.tries;
    const sooner = change?.kind === 'side_by_side' ? soonest(at, change.taskId) : null;
    return { kind: 'reach', rows: triedOn(from, sooner), sooner };
  }
  const pace = has(signs, 'forecast_after_date');
  if (pace || has(signs, 'holidays_missing')) {
    const row = goLiveOf(at, !!pace);
    return row ? { kind: 'far', of: pace ? 'pace' : 'holidays', rows: [row] } : null;
  }
  return null;
}

