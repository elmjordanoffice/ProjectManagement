/**
 * "Move unfinished work to after today" (UX-40), as Microsoft Project's "reschedule uncompleted
 * work" does. The plan never does this by itself: late work keeps the dates it was planned for until
 * the project manager asks, sees the preview, and applies it as one change that can be undone.
 *
 * The dates are moved by `moveUnfinishedWork` in packages/schedule, which the finish forecast and
 * the status rule also read (docs/reports-and-sponsor.md section 6.1). This file reads the plan,
 * hands it over in the engine's terms, and words the preview with the plan's names and stored fields.
 */
import type { Tx } from '@almodeer/db';
import { firstDayFrom, moveUnfinishedWork, sprintEngineInput, type ConstraintType, type MoveFields as EngineFields, type MoveInput, type MoveTaskInput } from '@almodeer/schedule';
import { calendarOf, computePlan, heldConstraint, readPlan, releaseHolds, sprintPartsOf, todayIn, type PlanData, type PlanTaskView, type TaskRow } from './snapshot';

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
  /**
   * Running sprints past their last day (docs/delivery-and-agile.md section 17.1): the move leaves
   * items in sprints where their sprint is, and a sprint's unfinished items move when it is closed.
   */
  closeFirst: { number: number; name: string | null }[];
}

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

/**
 * The plan's tasks and links in the engine's terms, as computePlan schedules them. On a plan whose work
 * runs in sprints, items in sprints stay where their sprint is and a phase whose first sprint has started
 * is kept: a sprint is a time box, and an item it does not finish moves at the sprint's close
 * (docs/delivery-and-agile.md section 17.1).
 */
export function moveInput(data: PlanData, today: string): MoveInput {
  const calendar = calendarOf(data.project);
  const sprinted = data.agile ? sprintPartsOf(data, data.agile) : null;
  const holds = releaseHolds(data);
  const tasks = data.tasks.map(
    (t): MoveTaskInput => ({
      id: t.id,
      parentId: t.parent_id,
      order: t.position,
      duration: t.duration,
      mode: t.mode,
      start: t.manual_start,
      // A release's milestone is held to the release's planned date, as computePlan holds it; what the move writes back is measured from the stored row.
      constraint: heldConstraint(t, holds),
      deadline: t.deadline,
      percentComplete: sprinted?.percentOf.get(t.id) ?? t.percent_complete,
      status: t.status,
    }),
  );
  const links = data.links.map((l) => ({ id: l.id, predecessorId: l.predecessor_id, successorId: l.successor_id, type: l.type, lag: { value: l.lag, unit: l.lag_unit } }));
  const base = { projectStart: data.project.starts_on ?? today, calendar, today };
  if (!sprinted) return { ...base, tasks, links };
  const prepared = sprintEngineInput(tasks, links, sprinted.parts, calendar);
  return { ...base, tasks: prepared.tasks, links: prepared.links, keep: prepared.started };
}

/** A stored row with the engine's fields of a move written back in its own columns. */
const withFields = (row: TaskRow, f: EngineFields): TaskRow => ({
  ...row,
  constraint_type: f.constraint.type,
  constraint_date: f.constraint.date,
  manual_start: f.start,
  duration: f.duration,
});

export function planMoveUnfinished(data: PlanData, today: string): MovePreview {
  const { snapshot: before } = computePlan(data, today);
  const move = moveUnfinishedWork(moveInput(data, today));
  const original = new Map(data.tasks.map((t) => [t.id, t]));
  const changed = new Map(move.edits.map((e) => [e.taskId, withFields(original.get(e.taskId)!, e.after)]));
  const after = computePlan({ ...data, tasks: data.tasks.map((t) => changed.get(t.id) ?? t) }, today).snapshot;
  const was = new Map(before.tasks.map((t) => [t.id, t]));
  const name = (id: string) => original.get(id)!.name;
  return {
    today,
    from: move.from,
    plannedBeforeToday: move.plannedBeforeToday,
    moved: move.moved.map((m) => ({ taskId: m.taskId, name: name(m.taskId), startBefore: m.startBefore, startAfter: m.startAfter, finishBefore: m.finishBefore, finishAfter: m.finishAfter, how: m.how })),
    kept: move.kept.map((k) => ({ taskId: k.taskId, name: name(k.taskId), constraint: k.constraint })),
    updates: move.edits.map((e) => ({ taskId: e.taskId, version: original.get(e.taskId)!.version, before: fieldsOf(original.get(e.taskId)!), after: fieldsOf(changed.get(e.taskId)!) })),
    keyDate:
      before.keyDate && after.keyDate
        ? { name: before.keyDate.name, deadline: before.keyDate.deadline, before: before.keyDate.planned, after: after.keyDate.planned }
        : null,
    planEnd: { before: before.planEnd.finish, after: after.planEnd.finish },
    missed: after.tasks
      .filter((t) => t.deadlineMissed && t.deadline)
      .map((t) => ({ taskId: t.id, name: t.name, deadline: t.deadline!, finish: t.finish, newly: !was.get(t.id)!.deadlineMissed })),
    closeFirst: (data.agile?.sprints ?? []).filter((x) => x.state === 'active' && x.endsOn < today).map((x) => ({ number: x.number, name: x.name })),
  };
}
