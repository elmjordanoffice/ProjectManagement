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
import type { DayOff, TodayMoveUnfinished } from '@almodeer/domain';
import { firstDayFrom, type ConstraintType, type MoveFields as EngineFields } from '@almodeer/schedule';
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
   * Whether the managers are asked for the move on Today: some of that work has other days by it. A milestone that was done on
   * another day than planned changes what follows it, which the Schedule shows; of that alone nobody is asked anything.
   */
  offered: boolean;
  /**
   * Every task whose dates change: work that starts on `from`, work under way whose remainder starts
   * then, and work that follows what it waits for.
   */
  moved: { taskId: string; name: string; startBefore: string; startAfter: string; finishBefore: string; finishAfter: string; how: 'starts' | 'resumes' | 'follows' }[];
  /** Unfinished work before today that the move leaves where it is, because a constraint fixes it. */
  kept: { taskId: string; name: string; constraint: ConstraintType }[];
  /** The tasks the move edits, with what they hold now and after. */
  updates: MoveUpdate[];
  /** What it does to the contract's finish. Null too once that is finished, or delivered and waiting for its party, since no move changes it then, and while no work leads to it, since a move then says nothing of it. */
  keyDate: { name: string; deadline: string; before: string; after: string } | null;
  /** No work leads to the contract's finish yet: that is said in the place of what the move does to it, and never that it stays where it is. */
  unlinked?: true;
  planEnd: { before: string; after: string };
  /** Deadlines missed once the work is moved; `newly` when only the move shows the miss. */
  missed: { taskId: string; name: string; deadline: string; /** The contract's own day, where that is a day off. */ off: DayOff | null; finish: string; newly: boolean }[];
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

/** A stored row with the engine's fields of a move written back in its own columns. */
const withFields = (row: TaskRow, f: EngineFields): TaskRow => ({
  ...row,
  constraint_type: f.constraint.type,
  constraint_date: f.constraint.date,
  manual_start: f.start,
  duration: f.duration,
});

export function planMoveUnfinished(data: PlanData, today: string): MovePreview {
  const { snapshot: before, move } = computePlan(data, today);
  const original = new Map(data.tasks.map((t) => [t.id, t]));
  const changed = new Map(move.edits.map((e) => [e.taskId, withFields(original.get(e.taskId)!, e.after)]));
  const after = computePlan({ ...data, tasks: data.tasks.map((t) => changed.get(t.id) ?? t) }, today).snapshot;
  const was = new Map(before.tasks.map((t) => [t.id, t]));
  const name = (id: string) => original.get(id)!.name;
  return {
    today,
    from: move.from,
    plannedBeforeToday: move.plannedBeforeToday,
    offered: move.moved.some((m) => move.behind.has(m.taskId)),
    moved: move.moved.map((m) => ({ taskId: m.taskId, name: name(m.taskId), startBefore: m.startBefore, startAfter: m.startAfter, finishBefore: m.finishBefore, finishAfter: m.finishAfter, how: m.how })),
    kept: move.kept.map((k) => ({ taskId: k.taskId, name: name(k.taskId), constraint: k.constraint })),
    updates: move.edits.map((e) => ({ taskId: e.taskId, version: original.get(e.taskId)!.version, before: fieldsOf(original.get(e.taskId)!), after: fieldsOf(changed.get(e.taskId)!) })),
    keyDate:
      before.keyDate && after.keyDate && was.get(before.keyDate.taskId)?.status !== 'done' && !before.keyDate.delivered && !before.keyDate.unlinked
        ? { name: before.keyDate.name, deadline: before.keyDate.deadline, before: before.keyDate.planned, after: after.keyDate.planned }
        : null,
    ...(before.keyDate?.unlinked ? { unlinked: true } : {}),
    planEnd: { before: before.planEnd.finish, after: after.planEnd.finish },
    missed: after.tasks
      .filter((t) => t.deadlineMissed && t.deadlines.length > 0)
      .map((t) => ({ taskId: t.id, name: t.name, deadline: t.deadlines[0]!.date, off: t.off, finish: t.finish, newly: !was.get(t.id)!.deadlineMissed })),
    closeFirst: (data.agile?.sprints ?? []).filter((x) => x.state === 'active' && x.endsOn < today).map((x) => ({ number: x.number, name: x.name })),
  };
}

/** What the managers are asked for of it, and null where there is nothing to ask. */
export const offerOf = ({ offered, plannedBeforeToday, keyDate, closeFirst }: MovePreview): TodayMoveUnfinished | null => (offered ? { plannedBeforeToday, keyDate, closeFirst } : null);
