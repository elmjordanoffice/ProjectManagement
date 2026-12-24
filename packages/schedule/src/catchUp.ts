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
 * start today, so it runs longer. A task fixed by a hard constraint (must start or finish on, start
 * or finish no later than, finish no earlier than) is left as it is and listed, because moving it
 * would change what the constraint says. Tasks that wait for moved work move with it through their
 * links; they are not edited themselves.
 */
import type { Calendar } from './calendar';
import { schedule } from './engine';
import type { Constraint, ConstraintType, LinkInput, PlanTaskInput, ScheduleResult, ScheduledTask } from './types';

/** Where a task stands as recorded: done is 100%, not started is 0%. */
export type TaskStatus = 'not_started' | 'in_progress' | 'done';

/** A task of the plan with its recorded status, which says what it still waits for. */
export interface MoveTaskInput extends PlanTaskInput {
  status: TaskStatus;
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

export interface MoveResult {
  today: string;
  /** The day moved work starts: today, or the next working day when today is not one. */
  from: string;
  /** Unfinished tasks the plan has before today now: what the plan assumes catches up by itself. */
  plannedBeforeToday: number;
  /** The plan as it is, scheduled at today, or as it was given. */
  before: ScheduleResult;
  /** The plan with the unfinished work moved, scheduled at today. */
  after: ScheduleResult;
  /** The tasks with the move's edits applied, in the order given. */
  tasks: MoveTaskInput[];
  /** The tasks the move edits, in the order it edits them, with what they hold before and after. */
  edits: { taskId: string; how: 'starts' | 'resumes'; before: MoveFields; after: MoveFields }[];
  /** Every leaf task whose dates change, in WBS order: edited, or following what it waits for. */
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

/** What "Move unfinished work to after today" sets, without changing the plan it is given. */
export function moveUnfinishedWork(input: MoveInput): MoveResult {
  const { calendar, today } = input;
  const run = (tasks: readonly MoveTaskInput[]) => schedule({ projectStart: input.projectStart, calendar, statusDate: today, tasks, links: input.links });
  const before = input.before ?? run(input.tasks);
  const from = firstDayFrom(calendar, today);
  const status = new Map(input.tasks.map((t) => [t.id, t.status]));
  const order = new Map(before.tasks.map((t, i) => [t.id, i]));
  const waits = waitingOn(input.tasks, input.links, order);
  const rows = new Map(input.tasks.map((t) => [t.id, { ...t, constraint: { ...t.constraint } }]));
  const edited = new Map<string, 'starts' | 'resumes'>();
  const kept = new Map<string, ConstraintType>();
  const keep = new Set(input.keep ?? []);
  // Unfinished work the plan still has before `from`: not started but due to start, or under way but due to finish.
  const late = (t: ScheduledTask) =>
    !kept.has(t.id) && !keep.has(t.id) && !t.summary && status.get(t.id) !== 'done' && t.percentComplete < 100 && (t.percentComplete === 0 ? t.start < from : t.finish < from);

  const plannedBeforeToday = before.tasks.filter(late).length;
  let after = before;
  // Each round moves the late work that nothing else late holds back; what waits for it may then be
  // pushed past today by its links and need no edit of its own. Every round edits at least one task.
  for (let round = 0; round <= input.tasks.length; round++) {
    const due = after.tasks.filter(late);
    if (due.length === 0) break;
    const dueIds = new Set(due.map((t) => t.id));
    const first = due.filter((t) => !(waits.get(t.id) ?? []).some((id) => dueIds.has(id)));
    for (const t of first.length > 0 ? first : due) {
      const row = rows.get(t.id)!;
      if (t.percentComplete === 0) {
        if (row.mode === 'manual') row.start = from;
        else if (FIXED.has(row.constraint.type)) {
          kept.set(t.id, row.constraint.type);
          continue;
        } else {
          row.constraint = { type: 'SNET', date: from };
        }
      } else {
        // What is done stays where it was; what is left, in proportion, starts today.
        const doneDays = calendar.workdaysBetween(t.start, from);
        const left = Math.max(1, Math.ceil((t.duration * (100 - t.percentComplete)) / 100));
        row.duration = doneDays + left;
      }
      edited.set(t.id, t.percentComplete === 0 ? 'starts' : 'resumes');
    }
    after = run([...rows.values()]);
  }

  const was = new Map(before.tasks.map((t) => [t.id, t]));
  const original = new Map(input.tasks.map((t) => [t.id, t]));
  return {
    today,
    from,
    plannedBeforeToday,
    before,
    after,
    tasks: [...rows.values()],
    edits: [...edited].map(([taskId, how]) => ({ taskId, how, before: fieldsOf(original.get(taskId)!), after: fieldsOf(rows.get(taskId)!) })),
    moved: after.tasks
      .filter((t) => !t.summary)
      .map((t) => ({ t, b: was.get(t.id)! }))
      .filter(({ t, b }) => t.start !== b.start || t.finish !== b.finish)
      .map(({ t, b }) => ({ taskId: t.id, startBefore: b.start, startAfter: t.start, finishBefore: b.finish, finishAfter: t.finish, how: edited.get(t.id) ?? 'follows' })),
    kept: [...kept].map(([taskId, constraint]) => ({ taskId, constraint })),
  };
}
