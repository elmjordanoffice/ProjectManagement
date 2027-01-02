/**
 * "Move unfinished work to after today" (UX-40), as Microsoft Project's "reschedule uncompleted
 * work" does, worked out in memory over the engine's own types. The plan never does this by itself:
 * the server previews it for the project manager, who applies it as one change that can be undone,
 * and the finish forecast and the status rule read the Schedule it gives without changing the plan
 * (docs/reports-and-sponsor.md section 6.1).
 *
 * Work not yet started that the plan still has starting before today starts today instead: an
 * automatic task gets a "start no earlier than" today, a manual one today as its start. Work under
 * way that the plan has finishing before today keeps what is done where it was and has what is left
 * start today, so it runs longer; what is left keeps its length wherever a link puts it (`resume`).
 * Done work stays where the plan has it. A done milestone stands on the day it was done, where that is
 * known, and what follows it counts from there; where it isn't, it stays where the plan has it too. A
 * task fixed by a hard constraint (must start or finish on, start or finish no later than, finish no
 * earlier than) is left as it is and listed, because moving it would change what the constraint says.
 * Tasks that wait for moved work move with it through their links; they are not edited themselves.
 */
import type { Calendar } from './calendar';
import { scheduleWithBoundaries, type Boundaries } from './engine';
import type { Constraint, ConstraintType, LinkInput, PlanTaskInput, ScheduleResult, ScheduledTask } from './types';

/** Where a task stands as recorded: done is 100%, not started is 0%. */
export type TaskStatus = 'not_started' | 'in_progress' | 'done';

/** A task of the plan with its recorded status, which says what it still waits for. */
export interface MoveTaskInput extends PlanTaskInput {
  status: TaskStatus;
  /** The day a done milestone was done; left out or null where nobody recorded it. */
  doneOn?: string | null;
}

export interface MoveInput {
  projectStart: string;
  calendar: Calendar;
  tasks: readonly MoveTaskInput[];
  links: readonly LinkInput[];
  /** The project's today; progress is judged at its start. */
  today: string;
  /** The same tasks and links already scheduled from the same start, on this day or another: their dates do not hang on the day, only their progress does. */
  before?: ScheduleResult;
  /**
   * Tasks the move leaves where they are, whatever their progress: a phase that runs in sprints, once
   * its first sprint has started, is a time box the team fills, not unfinished work to move
   * (docs/delivery-and-agile.md section 17.3). They still drive what follows them through their links.
   */
  keep?: readonly string[];
}

/** The fields a move changes, in the engine's terms. */
export interface MoveFields {
  constraint: Constraint;
  /** A manual task's start. */
  start: string | null;
  duration: number;
}

export type MoveHow = 'starts' | 'resumes' | 'follows';

/** What an edit does: starts late work, resumes what is left of work under way, or holds done work where it is. */
export type EditHow = 'starts' | 'resumes' | 'stays';

export interface MoveResult {
  today: string;
  /** The day moved work starts: today, or the next working day when today is not one. */
  from: string;
  /** The unfinished tasks the plan has before today now, and how many: what the plan assumes catches up by itself. */
  behind: ReadonlySet<string>;
  plannedBeforeToday: number;
  /** The plan as it is, scheduled at today, or as it was given. */
  before: ScheduleResult;
  /** The plan with the unfinished work moved, scheduled at today. */
  after: ScheduleResult;
  /** The tasks with the move's edits applied, in the order given. */
  tasks: MoveTaskInput[];
  /** The tasks the move edits, in the order it edits them, with what they hold before and after. */
  edits: { taskId: string; how: EditHow; before: MoveFields; after: MoveFields }[];
  /** Every unfinished leaf task whose dates change, in WBS order: edited, or following what it waits for. */
  moved: { taskId: string; startBefore: string; startAfter: string; finishBefore: string; finishAfter: string; how: MoveHow }[];
  /** Unfinished work before today that the move leaves where it is, because a constraint fixes it. */
  kept: { taskId: string; constraint: ConstraintType }[];
}

/** Constraints that fix a date; moving the task would break what they say. */
const FIXED: ReadonlySet<ConstraintType> = new Set(['MSO', 'MFO', 'SNLT', 'FNLT', 'FNET']);

/** The day moved work starts: today, or the next working day when today is not one. */
export function firstDayFrom(calendar: Calendar, today: string): string {
  return calendar.isWorkday(today) ? today : calendar.nextWorkday(today);
}

/**
 * The unfinished tasks each task still waits for, in the plan's order: finish-to-start waits for the
 * work before to be done, start-to-start for it to start. Finish-to-finish and start-to-finish limit
 * the end, not the start, so they never hold a task back. Links to or from a summary hold nothing.
 */
export function waitingOn(tasks: readonly MoveTaskInput[], links: readonly LinkInput[], order: ReadonlyMap<string, number>): Map<string, string[]> {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const parents = new Set(tasks.map((t) => t.parentId).filter((p): p is string => p !== null));
  const into = new Map<string, LinkInput[]>();
  for (const l of links) {
    if (parents.has(l.predecessorId)) continue;
    const before = into.get(l.successorId);
    if (before) before.push(l);
    else into.set(l.successorId, [l]);
  }
  const out = new Map<string, string[]>();
  for (const t of tasks) {
    if (parents.has(t.id)) {
      out.set(t.id, []);
      continue;
    }
    const waits = (into.get(t.id) ?? [])
      .filter((l) => {
        const before = byId.get(l.predecessorId);
        if (!before) return false;
        if (l.type === 'FS') return before.status !== 'done';
        if (l.type === 'SS') return before.status === 'not_started';
        return false;
      })
      .map((l) => l.predecessorId)
      .sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
    out.set(t.id, waits);
  }
  return out;
}

const fieldsOf = (t: PlanTaskInput): MoveFields => ({ constraint: { ...t.constraint }, start: t.start ?? null, duration: t.duration });

/**
 * Where work under way goes on. What is done stays where the plan has it, and what is left, in proportion, starts on `now` or
 * where a link puts it later, with the length that was left: never the days that are done a second time. The engine keeps a task
 * in one piece, so it can't show a gap between the two. The finish is the right one, and the length runs back from it to the
 * planned start where the task's own days and the days it stood still up to today reach that far; where a link holds it for
 * longer than that, it shows as starting later.
 *
 * `begun` and `ended` are where the plan has it, `at` is where the last run put it, all in working-day boundaries.
 */
function resume(own: MoveTaskInput, begun: number, ended: number, at: Boundaries, now: number, calendar: Calendar): Pick<MoveTaskInput, 'duration' | 'constraint'> {
  const left = Math.max(1, Math.ceil((own.duration * (100 - own.percentComplete)) / 100));
  const late = ended <= now;
  const { type, date } = own.constraint;
  // The days it may show at most: its own, and those it stood still up to today.
  const most = late ? now - begun + left : own.duration;
  if (own.mode === 'manual' || type === 'MSO') return { duration: most, constraint: own.constraint };
  const from = type === 'SNET' ? Math.max(at.linkedStart, calendar.index(date!)) : type === 'SNLT' ? Math.min(at.linkedStart, calendar.index(date!)) : at.linkedStart;
  const until = at.linkedFinish ?? -Infinity;
  const start = Math.max(begun, from);
  const finish = Math.max(until, late ? -Infinity : ended, Math.max(start, now) + left);
  const duration = Math.min(finish - start, most);
  // A longer task that has to finish with another, on a day or as late as it can would start before it did, so its start is held.
  if (type !== 'ALAP' && type !== 'FNET' && Math.max(from, until - duration) >= begun) return { duration, constraint: own.constraint };
  // Except where it must start or finish by a day, which holding its start would take away: it runs from where it starts then.
  if (type === 'SNLT' || type === 'FNLT') return { duration: finish - from, constraint: own.constraint };
  return { duration, constraint: { type: 'SNET', date: calendar.dateAt(begun) } };
}

/** What "Move unfinished work to after today" sets, without changing the plan it is given. */
export function moveUnfinishedWork(input: MoveInput): MoveResult {
  const { calendar, today } = input;
  const run = (tasks: readonly MoveTaskInput[]) => scheduleWithBoundaries({ projectStart: input.projectStart, calendar, statusDate: today, tasks, links: input.links });
  const before = input.before ?? run(input.tasks).result;
  const from = firstDayFrom(calendar, today);
  const now = calendar.index(from);
  const original = new Map(input.tasks.map((t) => [t.id, t]));
  const was = new Map(before.tasks.map((t) => [t.id, t]));
  const order = new Map(before.tasks.map((t, i) => [t.id, i]));
  const waits = waitingOn(input.tasks, input.links, order);
  const rows = new Map(input.tasks.map((t) => [t.id, { ...t, constraint: { ...t.constraint } }]));
  const edited = new Map<string, EditHow>();
  const kept = new Map<string, ConstraintType>();
  const keep = new Set(input.keep ?? []);
  const underWay = (t: ScheduledTask) => t.percentComplete > 0 && t.percentComplete < 100 && !t.milestone;
  // Unfinished work the plan still has before `from`: not started but due to start, or under way but due to finish.
  const late = (t: ScheduledTask) =>
    !kept.has(t.id) && !keep.has(t.id) && !t.summary && original.get(t.id)!.status !== 'done' && t.percentComplete < 100 && (underWay(t) ? t.finish < from : t.start < from);
  const behind = new Set(before.tasks.filter(late).map((t) => t.id));

  // What a finish date holds can't go on past it.
  for (const t of before.tasks) {
    const { type, date } = original.get(t.id)!.constraint;
    if (underWay(t) && late(t) && original.get(t.id)!.mode === 'auto' && (type === 'MFO' || (type === 'FNLT' && date! < from))) kept.set(t.id, type);
  }

  /** Runs the plan until the work that has begun sits where its links and its own progress put it: each run settles at least what waits for nothing unsettled. */
  const settled = (): ScheduleResult => {
    let ran = run([...rows.values()]);
    for (let pass = 0; pass <= input.tasks.length; pass++) {
      const stands = new Map(ran.result.tasks.map((t) => [t.id, t.finish]));
      let changed = false;
      for (const plan of before.tasks) {
        const own = original.get(plan.id)!;
        const row = rows.get(plan.id)!;
        if (plan.summary || (plan.milestone && plan.percentComplete < 100) || plan.percentComplete === 0 || kept.has(plan.id) || keep.has(plan.id)) continue;
        const at = ran.boundaries.get(plan.id)!;
        const begun = calendar.index(plan.start);
        const ended = calendar.index(plan.finish) + 1;
        let next: Pick<MoveTaskInput, 'duration' | 'constraint'> = own;
        if (plan.percentComplete < 100) {
          if (edited.has(plan.id) || (begun < now && (ended <= now || at.earlyStart > begun))) next = resume(own, begun, ended, at, now, calendar);
        } else if (own.mode === 'auto' && !FIXED.has(own.constraint.type)) {
          // A milestone has no days to keep, so it is held on the one it was done; its boundary may be either side of a night, so the days are compared.
          const on = !plan.milestone ? plan.start : own.doneOn ? (calendar.isWorkday(own.doneOn) ? own.doneOn : calendar.previousWorkday(own.doneOn)) : plan.finish;
          if (edited.has(plan.id) || (plan.milestone ? stands.get(plan.id) !== on : at.earlyStart > begun)) next = { duration: own.duration, constraint: { type: 'MSO', date: on } };
        }
        if (row.duration === next.duration && row.constraint.type === next.constraint.type && row.constraint.date === next.constraint.date) continue;
        Object.assign(row, { duration: next.duration, constraint: { ...next.constraint } });
        edited.set(plan.id, plan.percentComplete < 100 ? 'resumes' : 'stays');
        changed = true;
      }
      if (!changed) break;
      ran = run([...rows.values()]);
    }
    return ran.result;
  };

  let after = settled();
  // Each round starts the late work that nothing else late holds back; what waits for it may then be pushed past today by its
  // links and need no edit of its own. Every round edits at least one task.
  for (let round = 0; round <= input.tasks.length; round++) {
    const due = after.tasks.filter((t) => !underWay(t) && late(t));
    if (due.length === 0) break;
    const dueIds = new Set(due.map((t) => t.id));
    const first = due.filter((t) => !(waits.get(t.id) ?? []).some((id) => dueIds.has(id)));
    for (const t of first.length > 0 ? first : due) {
      const row = rows.get(t.id)!;
      if (row.mode === 'manual') row.start = from;
      else if (FIXED.has(row.constraint.type)) {
        kept.set(t.id, row.constraint.type);
        continue;
      } else row.constraint = { type: 'SNET', date: from };
      edited.set(t.id, 'starts');
    }
    after = settled();
  }

  const same = (a: MoveFields, b: MoveFields) => a.duration === b.duration && a.start === b.start && a.constraint.type === b.constraint.type && a.constraint.date === b.constraint.date;
  return {
    today,
    from,
    behind,
    plannedBeforeToday: behind.size,
    before,
    after,
    tasks: [...rows.values()],
    edits: [...edited].map(([taskId, how]) => ({ taskId, how, before: fieldsOf(original.get(taskId)!), after: fieldsOf(rows.get(taskId)!) })).filter((e) => !same(e.before, e.after)),
    moved: after.tasks
      .filter((t) => !t.summary && t.percentComplete < 100)
      .map((t) => ({ t, b: was.get(t.id)! }))
      .filter(({ t, b }) => t.start !== b.start || t.finish !== b.finish)
      .map(({ t, b }) => {
        const how = edited.get(t.id);
        return { taskId: t.id, startBefore: b.start, startAfter: t.start, finishBefore: b.finish, finishAfter: t.finish, how: how === 'starts' || how === 'resumes' ? how : 'follows' };
      }),
    kept: [...kept].map(([taskId, constraint]) => ({ taskId, constraint })),
  };
}
