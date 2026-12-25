/**
 * A new scenario started with one change already set, from its address (docs/foresight.md section
 * 7.4: the rehearsal room's "Try it in What if…" opens a scenario with the matching change,
 * `tryHref` in packages/domain/src/rehearsal.ts): `/plan/what-if/new?name=…&change=<kind>&task=…&entry=…&on=…`,
 * with `base=pace` for "At the pace so far" and `rehearsal=<way or sign>` for the answer the scenario
 * is kept on once saved. The kinds are the rehearsal room's: `duration`, `start`, `dependency`,
 * `assumption`, `side_by_side`, `days_off`, `base`, and `overlap` with its `link`, `from` and `share` where the room has
 * drawn the change already. Each is read against the plan the page holds; what that plan doesn't have is looked for in it
 * once more before the page says so (`planHas`). A date that is not one, or no kind at all, opens the scenario with
 * the name alone, and nothing here ever fails. Days off need their dates: Almodeer knows no holiday
 * dates, so without them the manager types them (section 2). The scenario is not kept until the
 * manager saves it.
 */
import { WHAT_IF_LIMITS, WhatIfChange, type WhatIfBase, type WhatIfPlan } from '@almodeer/domain';

export interface PresetParams {
  name?: string | string[];
  change?: string | string[];
  task?: string | string[];
  entry?: string | string[];
  on?: string | string[];
  base?: string | string[];
  link?: string | string[];
  from?: string | string[];
  share?: string | string[];
  rehearsal?: string | string[];
}

/** What a new scenario starts with: its name, its one change, its base, and the rehearsal's way or sign it was tried from. */
export interface Preset {
  name: string;
  changes: WhatIfChange[];
  base: WhatIfBase;
  rehearsal: string | null;
}

const one = (v: string | string[] | undefined): string | null => {
  const s = Array.isArray(v) ? v[0] : v;
  return typeof s === 'string' && s.trim() ? s.trim() : null;
};

const isId = (s: string | null): s is string => !!s && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const isDay = (s: string | null): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s);

/** The plan has every record that the address names for its kind of change. A kind that names none misses nothing. */
export function planHas(params: PresetParams, plan: WhatIfPlan): boolean {
  const has = (of: readonly { id: string }[], asked: string | string[] | undefined) => of.some(({ id }) => id === one(asked));
  switch (one(params.change)) {
    case 'duration':
    case 'start':
    case 'side_by_side':
      return has(plan.schedule.tasks, params.task);
    case 'dependency':
      return has(plan.dependencies, params.entry);
    case 'assumption':
      return has(plan.assumptions, params.entry);
    case 'overlap':
      return has(plan.schedule.links, params.link) && has(plan.schedule.tasks, params.from);
    default:
      return true;
  }
}

/** The scenario's name and its one change, as the address sets them; an empty start when it sets nothing that reads. */
export function presetFrom(params: PresetParams, plan: WhatIfPlan): Preset {
  const name = (one(params.name) ?? '').slice(0, WHAT_IF_LIMITS.nameLength);
  const kind = one(params.change);
  const taskId = one(params.task);
  const entryId = one(params.entry);
  const on = one(params.on);
  const parents = new Set(plan.schedule.tasks.map((t) => t.parentId).filter(Boolean));
  const task = plan.schedule.tasks.find((t) => t.id === taskId && !parents.has(t.id));
  const change = ((): unknown => {
    switch (kind) {
      case 'duration':
        return task && task.duration > 0 ? { kind: 'duration', taskId: task.id, days: task.duration } : null;
      case 'start':
        return task ? { kind: 'start', taskId: task.id, on: isDay(on) ? on : plan.today } : null;
      case 'dependency': {
        const d = plan.dependencies.find((x) => x.id === entryId && x.taskId);
        return d ? { kind: 'dependency', entryId: d.id, on: isDay(on) ? on : (d.neededBy ?? plan.today) } : null;
      }
      case 'assumption': {
        const a = plan.assumptions.find((x) => x.id === entryId && x.taskId);
        return a ? { kind: 'assumption', entryId: a.id, days: 5 } : null;
      }
      case 'side_by_side': {
        // The task starts beside the work it now waits to finish: its first finish-to-start link, from that link's own predecessor.
        const link = task ? plan.schedule.links.find((l) => l.successorId === task.id && l.type === 'FS') : undefined;
        const from = link ? plan.schedule.tasks.find((t) => t.id === link.predecessorId) : undefined;
        return link && from && from.duration > 0 ? { kind: 'overlap', linkId: link.id, fromTaskId: from.id, percent: 50 } : null;
      }
      case 'overlap': {
        const link = plan.schedule.links.find((l) => l.id === one(params.link) && l.type === 'FS');
        const from = plan.schedule.tasks.find((t) => t.id === one(params.from) && !parents.has(t.id) && t.duration > 0);
        return link && from ? { kind: 'overlap', linkId: link.id, fromTaskId: from.id, percent: Number(one(params.share) ?? 50) } : null;
      }
      case 'days_off':
        return isDay(on) ? { kind: 'daysOff', from: on, to: on } : null;
      default:
        return null;
    }
  })();
  const parsed = change ? WhatIfChange.safeParse(change) : null;
  // "At the pace so far" when the address asks for it and the plan has a pace to work from.
  const base: WhatIfBase = kind === 'base' && one(params.base) === 'pace' && plan.pace ? 'pace' : 'plan';
  const rehearsal = one(params.rehearsal);
  return { name, changes: parsed?.success ? [parsed.data] : [], base, rehearsal: isId(rehearsal) ? rehearsal : null };
}
