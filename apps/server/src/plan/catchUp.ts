/**
 * "Move unfinished work to after today" (UX-40), as Microsoft Project's "reschedule uncompleted
 * work" does. The plan never does this by itself: late work keeps the dates it was planned for until
 * the project manager asks, sees the preview, and applies it as one change that can be undone.
 *
 * Work not yet started that the plan still has starting before today starts today instead: an
 * automatic task gets a "start no earlier than" today, a manual one today as its start. Work under
 * way that the plan has finishing before today keeps what is done where it was and has what is left
 * start today, so it runs longer. A task fixed by a hard constraint (must start or finish on, start
 * or finish no later than, finish no earlier than) is left as it is and listed, because moving it
 * would change what the constraint says. Tasks that wait for moved work move with it through their
 * links; they are not edited themselves.
 */
import type { Tx } from '@almodeer/db';
import type { Calendar, ConstraintType } from '@almodeer/schedule';
import { computePlan, readPlan, todayIn, type PlanData, type PlanTaskView, type TaskRow } from './snapshot';

/** The fields a move changes, as stored. */
export interface MoveFields {
  constraintType: ConstraintType;
  constraintDate: string | null;
  manualStart: string | null;
  duration: number;
}

export interface MoveUpdate {
  taskId: string;
  /** The version the move is made against. */
  version: number;
  before: MoveFields;
  after: MoveFields;
}

export interface MovePreview {
  today: string;
  /** The day moved work starts: today, or the next working day when today is not one. */
  from: string;
  /** Unfinished tasks the plan has before today now: what the forecast assumes catches up by itself. */
  plannedBeforeToday: number;
  /**
   * Every task whose dates change: work that starts on `from`, work under way whose remainder starts
   * then, and work that follows what it waits for.
   */
  moved: { taskId: string; name: string; startBefore: string; startAfter: string; finishBefore: string; finishAfter: string; how: 'starts' | 'resumes' | 'follows' }[];
  /** Unfinished work before today that the move leaves where it is, because a constraint fixes it. */
  kept: { taskId: string; name: string; constraint: ConstraintType }[];
  /** The tasks the move edits, with what they hold now and after. */
  updates: MoveUpdate[];
  keyDate: { name: string; deadline: string; before: string; after: string } | null;
  planEnd: { before: string; after: string };
  /** Deadlines missed once the work is moved; `newly` when only the move shows the miss. */
  missed: { taskId: string; name: string; deadline: string; finish: string; newly: boolean }[];
}

/** Constraints that fix a date; moving the task would break what they say. */
const FIXED: ReadonlySet<ConstraintType> = new Set(['MSO', 'MFO', 'SNLT', 'FNLT', 'FNET']);

/** The day moved work starts: today, or the next working day when today is not one. */
const firstDayFrom = (calendar: Calendar, today: string) => (calendar.isWorkday(today) ? today : calendar.nextWorkday(today));

/** Unfinished work the plan still has before `from`: not started but due to start, or under way but due to finish. */
const plannedBefore = (t: PlanTaskView, from: string) =>
  !t.summary && t.status !== 'done' && t.percentComplete < 100 && (t.percentComplete === 0 ? t.start < from : t.finish < from);

/**
 * How many unfinished tasks the plan still has before today, so its forecast assumes they catch up
 * (UX-77). 0 for anyone who does not see the plan: like the forecast itself, it is not theirs to see.
 */
export async function lateWorkIn(tx: Tx, projectId: string, userId: string, pinnedToday: string | undefined): Promise<number> {
  const data = await readPlan(tx, projectId, userId);
  if (!data) return 0;
  const { snapshot, calendar } = computePlan(data, todayIn(data.project.time_zone, pinnedToday));
  const from = firstDayFrom(calendar, snapshot.today);
  return snapshot.tasks.filter((t) => plannedBefore(t, from)).length;
}

const fieldsOf = (row: TaskRow): MoveFields => ({
  constraintType: row.constraint_type,
  constraintDate: row.constraint_date,
  manualStart: row.manual_start,
  duration: row.duration,
});

export function planMoveUnfinished(data: PlanData, today: string): MovePreview {
  const { snapshot: before, calendar } = computePlan(data, today);
  const from = firstDayFrom(calendar, today);
  const rows = new Map(data.tasks.map((t) => [t.id, { ...t }]));
  const edited = new Map<string, 'starts' | 'resumes'>();
  const kept = new Map<string, ConstraintType>();
  const late = (t: PlanTaskView) => !kept.has(t.id) && plannedBefore(t, from);

  const plannedBeforeToday = before.tasks.filter(late).length;
  let after = before;
  // Each round moves the late work that nothing else late holds back; what waits for it may then be
  // pushed past today by its links and need no edit of its own. Every round edits at least one task.
  for (let round = 0; round <= data.tasks.length; round++) {
    const due = after.tasks.filter(late);
    if (due.length === 0) break;
    const dueIds = new Set(due.map((t) => t.id));
    const first = due.filter((t) => !t.waitingOn.some((id) => dueIds.has(id)));
    for (const t of first.length > 0 ? first : due) {
      const row = rows.get(t.id)!;
      if (t.percentComplete === 0) {
        if (row.mode === 'manual') row.manual_start = from;
        else if (FIXED.has(row.constraint_type)) {
          kept.set(t.id, row.constraint_type);
          continue;
        } else {
          row.constraint_type = 'SNET';
          row.constraint_date = from;
        }
      } else {
        // What is done stays where it was; what is left, in proportion, starts today.
        const doneDays = calendar.workdaysBetween(t.start, from);
        const left = Math.max(1, Math.ceil((t.duration * (100 - t.percentComplete)) / 100));
        row.duration = doneDays + left;
      }
      edited.set(t.id, t.percentComplete === 0 ? 'starts' : 'resumes');
    }
    after = computePlan({ ...data, tasks: [...rows.values()] }, today).snapshot;
  }

  const was = new Map(before.tasks.map((t) => [t.id, t]));
  const original = new Map(data.tasks.map((t) => [t.id, t]));
  const moved: MovePreview['moved'] = after.tasks
    .filter((t) => !t.summary)
    .map((t) => ({ t, b: was.get(t.id)! }))
    .filter(({ t, b }) => t.start !== b.start || t.finish !== b.finish)
    .map(({ t, b }) => ({ taskId: t.id, name: t.name, startBefore: b.start, startAfter: t.start, finishBefore: b.finish, finishAfter: t.finish, how: edited.get(t.id) ?? 'follows' }));
  return {
    today,
    from,
    plannedBeforeToday,
    moved,
    kept: [...kept].map(([taskId, constraint]) => ({ taskId, name: original.get(taskId)!.name, constraint })),
    updates: [...edited.keys()].map((id) => ({ taskId: id, version: original.get(id)!.version, before: fieldsOf(original.get(id)!), after: fieldsOf(rows.get(id)!) })),
    keyDate:
      before.keyDate && after.keyDate
        ? { name: before.keyDate.name, deadline: before.keyDate.deadline, before: before.keyDate.planned, after: after.keyDate.planned }
        : null,
    planEnd: { before: before.planEnd.finish, after: after.planEnd.finish },
    missed: after.tasks
      .filter((t) => t.deadlineMissed && t.deadline)
      .map((t) => ({ taskId: t.id, name: t.name, deadline: t.deadline!, finish: t.finish, newly: !was.get(t.id)!.deadlineMissed })),
  };
}
