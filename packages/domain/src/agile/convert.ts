/**
 * Converting a project from one way of working to another (docs/delivery-and-agile.md section 15;
 * decision E59). Converting is a change of view and kind, never a copy: nothing is deleted. This module
 * works out, from the plan's rows with their dates on the Schedule, what the project manager's preview
 * shows, row by row and grouped by phase, and the few decisions only code over the Schedule and the
 * calendar can make, which `app.convert_approach` applies: which rows run in sprints, the sprints laid
 * out and the sprint each new backlog item takes. The database makes the same changes from the same
 * rules, and records how many rows changed, which equals `rowsChanged` here.
 *
 * Sprints laid out by a conversion sit on one grid of the project's sprint length, anchored at the
 * first week of the earliest work converted, so they never overlap one another; a sprint of the grid
 * that would overlap a sprint already on the project is left out. A row's sprint is the one its
 * planned start falls in, or the first after it; a row already done takes the first; a row whose sprint
 * has already ended takes the first that has not.
 */
import { laySprints, weekStartOnOrAfter, type Calendar, type SprintState } from '@almodeer/schedule';
import type { ApproachChoice } from './approach';
import { weekStartOnOrBefore } from './flow';
import type { ColumnCategory, ItemKind } from './model';

/** The conversions offered from each way of working (section 15, with continuous flow from and to Step by step). */
export const CONVERSIONS: Readonly<Record<ApproachChoice, readonly ApproachChoice[]>> = {
  step_by_step: ['mixed', 'sprints', 'flow'],
  mixed: ['sprints', 'step_by_step'],
  sprints: ['flow', 'step_by_step'],
  flow: ['sprints', 'step_by_step'],
};

/** A row of the plan as converting reads it, with its dates on the Schedule (null for a row not on it). */
export interface ConvertRow {
  id: string;
  parentId: string | null;
  position: number;
  name: string;
  kind: ItemKind;
  duration: number;
  originalDuration: number | null;
  inSprints: boolean;
  sprintId: string | null;
  /** Its place in the backlog; null for a row that is not a backlog item. */
  rank: string | null;
  status: ColumnCategory;
  mode: 'auto' | 'manual';
  start: string | null;
  finish: string | null;
}

export interface ConvertSprint {
  id: string;
  number: number;
  startsOn: string;
  endsOn: string;
  state: SprintState;
  phaseId: string | null;
}

export interface ConvertInput {
  from: ApproachChoice;
  to: ApproachChoice;
  rows: readonly ConvertRow[];
  sprints: readonly ConvertSprint[];
  /** The sprint length sprints are laid out at. */
  sprintWeeks: number;
  calendar: Calendar;
  today: string;
  /** Converting to Mixed: the top-level rows chosen to run in sprints. */
  phases?: readonly string[];
  /** Converting to Step by step: the milestones the conversion into the current way moved out of their phases, with those phases. */
  movedOut?: readonly { id: string; parentId: string }[];
}

/** What happens to one row. */
export type RowChange =
  /** Becomes a backlog item of kind task, keeping its duration as its original duration, in a sprint when one is laid out. */
  | { change: 'item'; id: string; name: string; sprint: string | null }
  /** A step-by-step phase becomes an epic holding its rows. */
  | { change: 'epic'; id: string; name: string }
  /** A top-level row runs in sprints, as a block of the sprints laid across it. */
  | { change: 'phase_in_sprints'; id: string; name: string; sprints: number }
  /** A milestone held in a phase moves out, to follow its phase or epic. */
  | { change: 'milestone_out'; id: string; name: string }
  /** A milestone the conversion in moved out goes back under its phase. */
  | { change: 'milestone_back'; id: string; name: string }
  /** A backlog item becomes a task: of its original duration or its sprint's working days, starting no earlier than its sprint, or waiting under "Not yet scheduled". */
  | { change: 'task'; id: string; name: string; duration: number; startsNoEarlier: string | null; unscheduled: boolean }
  /** An epic, or a phase that ran in sprints, becomes a phase. */
  | { change: 'phase'; id: string; name: string; duration: number | null }
  /** An item leaves the sprint that ends, and stays on the board. */
  | { change: 'leaves_sprint'; id: string; name: string }
  /** An item in progress goes into the new first sprint. */
  | { change: 'to_sprint'; id: string; name: string; sprint: string };

/** A sprint the conversion lays out, by its key. */
export interface LaidSprint {
  key: string;
  phaseId: string | null;
  startsOn: string;
  endsOn: string;
}

export interface ConversionPlan {
  from: ApproachChoice;
  to: ApproachChoice;
  /** The rows that change, grouped by the phase they sit in, in the outline's order; a group named null holds the rows at the top. */
  groups: { phaseId: string | null; name: string | null; changes: RowChange[] }[];
  sprintsAdded: LaidSprint[];
  /** The active sprint closed and the planned ones ended. */
  sprintsEnded: { id: string; number: number; becomes: 'closed' | 'cancelled' }[];
  /** Milestones at the top that stay where they are. */
  milestonesStay: number;
  /** A phase "Not yet scheduled" is added for items never in a sprint. */
  unscheduled: boolean;
  /** Converting from continuous flow to sprints: the backlog items not in progress, which stay in the backlog as they are. */
  stayInBacklog: number;
  /** How many rows change or are added: the count the conversion records. */
  rowsChanged: number;
  /** What `app.convert_approach` takes, beside the words. */
  decisions: { phases?: string[]; sprintWeeks?: number; sprints: LaidSprint[]; placement: Record<string, string> };
}

/** Why a conversion cannot be made as asked. */
export class ConversionRefused extends Error {
  constructor(readonly reason: 'notOffered' | 'noPhase' | 'notAPhase') {
    super(reason);
  }
}

const isMilestone = (r: ConvertRow) => r.kind === 'task' && r.duration === 0;

/** The top-level rows that may run in sprints when converting to Mixed: rows at the top that are not milestones, phases or tasks alike. */
export function mixedCandidates(rows: readonly ConvertRow[]): ConvertRow[] {
  return rows.filter((r) => r.parentId === null && !isMilestone(r) && r.kind === 'task' && !r.inSprints).sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
}

/** The working days of a sprint on the project's calendar. */
export const sprintWorkdays = (s: { startsOn: string; endsOn: string }, calendar: Calendar): number => Math.max(1, calendar.workdaysBetween(s.startsOn, s.endsOn) + 1);

/** Sprints laid on one grid from the first week of `from`, as many as reach `to`, and `extra` more after. */
function grid(from: string, to: string, extra: number, weeks: number, calendar: Calendar): { startsOn: string; endsOn: string }[] {
  const anchor = weekStartOnOrBefore(from, calendar);
  const out: { startsOn: string; endsOn: string }[] = [];
  let past = 0;
  for (let n = 1; n <= 520 && past <= extra; n++) {
    const last = laySprints(anchor, n, weeks, calendar).at(-1);
    if (!last || out.at(-1)?.startsOn === last.startsOn) continue;
    out.push(last);
    if (last.endsOn >= to) past += 1;
  }
  return out;
}

const overlaps = (a: { startsOn: string; endsOn: string }, b: { startsOn: string; endsOn: string }) => a.startsOn <= b.endsOn && b.startsOn <= a.endsOn;

/** Works out a conversion: the preview's rows and the decisions the database applies. */
export function planConversion(input: ConvertInput): ConversionPlan {
  const { from, to, rows, calendar, today } = input;
  if (!CONVERSIONS[from].includes(to)) throw new ConversionRefused('notOffered');
  const byId = new Map(rows.map((r) => [r.id, r]));
  const children = new Map<string, ConvertRow[]>();
  for (const r of rows) if (r.parentId) children.set(r.parentId, [...(children.get(r.parentId) ?? []), r]);
  for (const list of children.values()) list.sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
  const kids = (id: string) => children.get(id) ?? [];
  const top = rows.filter((r) => r.parentId === null).sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
  const topOf = (id: string): ConvertRow => {
    let at = byId.get(id)!;
    while (at.parentId && byId.has(at.parentId)) at = byId.get(at.parentId)!;
    return at;
  };
  const existing = input.sprints.filter((s) => s.state !== 'cancelled');
  const changes: (RowChange & { groupId: string | null })[] = [];
  const sprintsAdded: LaidSprint[] = [];
  const sprintsEnded: ConversionPlan['sprintsEnded'] = [];
  const placement: Record<string, string> = {};
  let unscheduled = false;
  const decisions: ConversionPlan['decisions'] = { sprints: sprintsAdded, placement };

  /**
   * Lays the grid's sprints over each group of rows in turn and places each row. A sprint of the grid
   * that overlaps one already on the project is left out; a phase's sprints are its own, and rows in no
   * phase share theirs. A group whose sprints are all taken takes the next free one.
   */
  const layAndPlace = (groups: { phaseId: string | null; rows: ConvertRow[]; from: string; to: string }[]) => {
    if (groups.length === 0) return;
    const ordered = [...groups].sort((a, b) => a.from.localeCompare(b.from));
    const all = grid(ordered[0]!.from, ordered.map((g) => g.to).sort().at(-1)!, ordered.length, input.sprintWeeks, calendar);
    const laidAt = new Map<string, LaidSprint>();
    for (const g of ordered) {
      const usable = (s: { startsOn: string; endsOn: string }) => {
        if (existing.some((e) => overlaps(e, s))) return false;
        const taken = laidAt.get(s.startsOn);
        return !taken || (g.phaseId === null && taken.phaseId === null);
      };
      let own = all.filter((s) => s.endsOn >= g.from && s.startsOn <= g.to && usable(s));
      if (own.length === 0) own = all.filter((s) => s.startsOn > g.to && usable(s)).slice(0, 1);
      const laid = own.map((s) => {
        const known = laidAt.get(s.startsOn);
        if (known) return known;
        const sprint: LaidSprint = { key: `s${sprintsAdded.length + 1}`, phaseId: g.phaseId, startsOn: s.startsOn, endsOn: s.endsOn };
        sprintsAdded.push(sprint);
        laidAt.set(s.startsOn, sprint);
        return sprint;
      });
      if (laid.length === 0) continue;
      const open = laid.filter((s) => s.endsOn >= today);
      for (const r of g.rows) {
        let sprint: LaidSprint;
        if (r.status === 'done' || !r.start) sprint = laid[0]!;
        else sprint = laid.find((s) => s.endsOn >= r.start!) ?? laid.at(-1)!;
        if (r.status !== 'done' && sprint.endsOn < today) sprint = open[0] ?? laid.at(-1)!;
        placement[r.id] = sprint.key;
      }
    }
    sprintsAdded.sort((a, b) => a.startsOn.localeCompare(b.startsOn));
  };
  const spanOf = (list: readonly ConvertRow[], fallback: ConvertRow) => {
    const starts = list.map((r) => r.start).filter((d): d is string => d !== null).sort();
    const finishes = list.map((r) => r.finish).filter((d): d is string => d !== null).sort();
    return { from: starts[0] ?? fallback.start ?? today, to: finishes.at(-1) ?? fallback.finish ?? fallback.start ?? today };
  };

  if (from === 'step_by_step' && to === 'mixed') {
    const chosen = [...new Set(input.phases ?? [])];
    if (chosen.length === 0) throw new ConversionRefused('noPhase');
    const candidates = new Set(mixedCandidates(rows).map((r) => r.id));
    if (chosen.some((id) => !candidates.has(id))) throw new ConversionRefused('notAPhase');
    const phases = chosen.map((id) => byId.get(id)!).sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
    const groups = phases.map((p) => {
      const items = kids(p.id).filter((c) => c.duration > 0);
      return { phaseId: p.id, rows: items, ...spanOf([p, ...items], p) };
    });
    layAndPlace(groups);
    for (const p of phases) {
      const count = sprintsAdded.filter((s) => s.phaseId === p.id).length;
      changes.push({ change: 'phase_in_sprints', id: p.id, name: p.name, sprints: count, groupId: p.id });
      for (const c of kids(p.id)) {
        if (c.duration === 0) changes.push({ change: 'milestone_out', id: c.id, name: c.name, groupId: p.id });
        else changes.push({ change: 'item', id: c.id, name: c.name, sprint: placement[c.id] ?? null, groupId: p.id });
      }
    }
    decisions.phases = phases.map((p) => p.id);
    decisions.sprintWeeks = input.sprintWeeks;
  } else if ((from === 'step_by_step' || from === 'mixed') && (to === 'sprints' || to === 'flow')) {
    const groups: { phaseId: string | null; rows: ConvertRow[]; from: string; to: string }[] = [];
    for (const r of top) {
      if (r.inSprints || r.duration === 0 || r.kind !== 'task') continue;
      const held = kids(r.id);
      if (held.length > 0) {
        changes.push({ change: 'epic', id: r.id, name: r.name, groupId: r.id });
        const items = held.filter((c) => c.duration > 0 && c.kind === 'task' && !c.inSprints && c.rank === null);
        for (const c of held) if (c.duration === 0) changes.push({ change: 'milestone_out', id: c.id, name: c.name, groupId: r.id });
        for (const c of items) changes.push({ change: 'item', id: c.id, name: c.name, sprint: null, groupId: r.id });
        if (items.length > 0) groups.push({ phaseId: null, rows: items, ...spanOf(items, r) });
      } else if (r.rank === null) {
        changes.push({ change: 'item', id: r.id, name: r.name, sprint: null, groupId: null });
        groups.push({ phaseId: null, rows: [r], ...spanOf([r], r) });
      }
    }
    if (to === 'sprints') {
      layAndPlace(groups);
      for (const c of changes) if (c.change === 'item') c.sprint = placement[c.id] ?? null;
      if (from === 'step_by_step') decisions.sprintWeeks = input.sprintWeeks;
    }
  } else if (to === 'step_by_step') {
    const active = existing.find((s) => s.state === 'active');
    if (active) sprintsEnded.push({ id: active.id, number: active.number, becomes: 'closed' });
    for (const s of existing.filter((x) => x.state === 'planned')) sprintsEnded.push({ id: s.id, number: s.number, becomes: 'cancelled' });
    const sprintOf = new Map(input.sprints.map((s) => [s.id, s]));
    const ordered = [...rows].sort((a, b) => topOf(a.id).position - topOf(b.id).position || a.position - b.position || a.id.localeCompare(b.id));
    for (const r of ordered) {
      if (r.kind === 'epic') changes.push({ change: 'phase', id: r.id, name: r.name, duration: null, groupId: r.id });
      else if (r.inSprints) changes.push({ change: 'phase', id: r.id, name: r.name, duration: r.originalDuration ?? r.duration, groupId: r.id });
    }
    for (const r of [...rows].filter((x) => x.rank !== null).sort((a, b) => (a.rank! < b.rank! ? -1 : a.rank! > b.rank! ? 1 : a.id.localeCompare(b.id)))) {
      const sprint = r.sprintId ? sprintOf.get(r.sprintId) ?? null : null;
      const waits = !sprint && r.originalDuration === null;
      if (waits) unscheduled = true;
      changes.push({
        change: 'task',
        id: r.id,
        name: r.name,
        duration: r.originalDuration ?? (sprint ? sprintWorkdays(sprint, calendar) : 1),
        startsNoEarlier: sprint && r.mode === 'auto' ? sprint.startsOn : null,
        unscheduled: waits,
        groupId: waits ? null : r.parentId ? topOf(r.id).id : null,
      });
    }
    for (const m of input.movedOut ?? []) {
      const row = byId.get(m.id);
      const parent = byId.get(m.parentId);
      if (row && parent && row.parentId === null && isMilestone(row) && parent.duration > 0) changes.push({ change: 'milestone_back', id: row.id, name: row.name, groupId: parent.id });
    }
  } else if (from === 'sprints' && to === 'flow') {
    const active = existing.find((s) => s.state === 'active');
    const planned = existing.filter((s) => s.state === 'planned');
    if (active) sprintsEnded.push({ id: active.id, number: active.number, becomes: 'closed' });
    for (const s of planned) sprintsEnded.push({ id: s.id, number: s.number, becomes: 'cancelled' });
    const ending = new Set(planned.map((s) => s.id));
    for (const r of rows) {
      if (r.rank === null || !r.sprintId) continue;
      if ((active && r.sprintId === active.id && r.status !== 'done') || ending.has(r.sprintId)) {
        changes.push({ change: 'leaves_sprint', id: r.id, name: r.name, groupId: r.parentId ? topOf(r.id).id : null });
      }
    }
  } else if (from === 'flow' && to === 'sprints') {
    // A sprint from today, never one laid out in days already past, or the first after the sprints already
    // on the project. A sprint ended before it started takes no days (decision E50).
    let laid = laySprints(today, 1, input.sprintWeeks, calendar)[0]!;
    for (let guard = 0; guard < 520 && existing.some((e) => overlaps(e, laid)); guard++) {
      const after = existing.filter((e) => overlaps(e, laid)).map((e) => e.endsOn).sort().at(-1)!;
      laid = laySprints(weekStartOnOrAfter(calendar.nextWorkday(after), calendar), 1, input.sprintWeeks, calendar)[0]!;
    }
    sprintsAdded.push({ key: 's1', phaseId: null, startsOn: laid.startsOn, endsOn: laid.endsOn });
    for (const r of rows) if (r.rank !== null && r.status === 'in_progress') changes.push({ change: 'to_sprint', id: r.id, name: r.name, sprint: 's1', groupId: r.parentId ? topOf(r.id).id : null });
  }

  const groupOrder = new Map(top.map((r, i) => [r.id, i]));
  const groupIds = [...new Set(changes.map((c) => c.groupId))].sort((a, b) => (a === null ? -1 : b === null ? 1 : (groupOrder.get(a) ?? 0) - (groupOrder.get(b) ?? 0)));
  const groups = groupIds.map((groupId) => ({
    phaseId: groupId,
    name: groupId ? byId.get(groupId)?.name ?? null : null,
    changes: changes.filter((c) => c.groupId === groupId).map(({ groupId: _g, ...c }) => c as RowChange),
  }));
  const moved = new Set(changes.filter((c) => c.change === 'milestone_out' || c.change === 'milestone_back').map((c) => c.id));
  return {
    from,
    to,
    groups,
    sprintsAdded,
    sprintsEnded,
    milestonesStay: top.filter((r) => isMilestone(r) && !moved.has(r.id)).length,
    unscheduled,
    stayInBacklog: from === 'flow' && to === 'sprints' ? rows.filter((r) => r.rank !== null && r.status !== 'in_progress').length : 0,
    rowsChanged: new Set(changes.map((c) => c.id)).size + (unscheduled ? 1 : 0),
    decisions,
  };
}
