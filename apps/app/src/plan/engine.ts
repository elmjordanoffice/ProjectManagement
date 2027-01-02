/** The plan as the schedule's own engine takes it, so that a change can be tried in the app before it is saved. Apart from React, so that it can be tested. */
import { createCalendar, moveUnfinishedWork, schedule, type Calendar, type PlanTaskInput, type ScheduleResult } from '@almodeer/schedule';
import type { PlanSnapshot } from './data';

/** The working days of a project, as the plan or anything else that carries them says them. */
export type OfDays = { calendar: Pick<PlanSnapshot['calendar'], 'workingWeekdays' | 'holidays'> };

export function calendarOf(snapshot: OfDays): Calendar {
  return createCalendar({ workingWeekdays: snapshot.calendar.workingWeekdays, holidays: snapshot.calendar.holidays });
}

const workdayFrom = (calendar: Calendar, on: string) => (calendar.isWorkday(on) ? on : calendar.nextWorkday(on));

/** A change to try before saving it, to see where everything would land. */
export interface Preview {
  taskId: string;
  duration?: number;
  /** For an automatic task, the "start no earlier than" date a drag would set; for a manual task, its start. */
  start?: string;
  /** What an automatic task keeps to, where a change puts it back as it was. */
  constraint?: PlanTaskInput['constraint'];
  /** The day it ends, whatever its links and its own days would have it. */
  lands?: string;
}

/** The phases whose first sprint has started: they stay where their sprints are. */
const startedIn = ({ agile }: Pick<PlanSnapshot, 'agile'>) => (agile?.sprints ?? []).filter((s) => s.phaseId && (s.state === 'active' || s.state === 'closed')).map((s) => s.phaseId!);

/**
 * The engine's input for the plan as it stands, with one change applied. On a plan with sprints, rows
 * dated by their sprint stay out, as links never move them, and a phase that runs in sprints is the one
 * block of its planned sprints, kept at its first sprint's day once that has started (section 17.1).
 */
export function inputFor(snapshot: PlanSnapshot, calendar: Calendar, preview?: Preview) {
  const fixed = new Set(snapshot.tasks.filter((t) => t.sprintDated).map((t) => t.id));
  const started = new Set(startedIn(snapshot));
  const tasks: PlanTaskInput[] = snapshot.tasks
    .filter((t) => !fixed.has(t.id))
    .map((t) => {
      const changed = preview?.taskId === t.id ? preview : undefined;
      const manual = !changed?.lands && (t.mode === 'manual' || started.has(t.id));
      return {
        id: t.id,
        parentId: t.parentId,
        order: t.row,
        duration: t.summary && !t.inSprints ? 0 : (changed?.duration ?? t.duration),
        mode: manual ? 'manual' : 'auto',
        start: manual ? (changed?.start ?? (started.has(t.id) ? t.start : t.manualStart)) : null,
        constraint: changed?.lands ? { type: 'MFO', date: workdayFrom(calendar, changed.lands) } : (changed?.constraint ?? (changed?.start && !manual ? { type: 'SNET', date: changed.start } : t.constraint)),
        deadline: t.deadline,
        percentComplete: t.percentComplete,
      };
    });
  return {
    projectStart: snapshot.projectStart,
    calendar,
    statusDate: snapshot.today,
    tasks,
    links: snapshot.links
      .filter((l) => !fixed.has(l.predecessorId) && !fixed.has(l.successorId))
      .map((l) => ({ id: l.id, predecessorId: l.predecessorId, successorId: l.successorId, type: l.type, lag: { value: l.lag, unit: l.lagUnit } })),
  };
}

/** Where every task would be with the change; null when nothing is being tried. */
export function previewSchedule(snapshot: PlanSnapshot, calendar: Calendar, preview: Preview | null): ScheduleResult | null {
  if (!preview) return null;
  return schedule(inputFor(snapshot, calendar, preview));
}

const asItIs = new WeakMap<PlanSnapshot, ScheduleResult>();

/**
 * Where every task lands if the rest goes to plan, with one change applied: the plan with all that is unfinished moved to
 * after today, as the server works out what it calls `expected`. A plan is worked out once as it is, however many changes are tried on it.
 */
export function fromToday(snapshot: PlanSnapshot, calendar: Calendar, preview: Preview | null): ScheduleResult {
  const found = preview ? undefined : asItIs.get(snapshot);
  if (found) return found;
  const { projectStart, tasks, links } = inputFor(snapshot, calendar, preview ?? undefined);
  const recorded = new Map(snapshot.tasks.map(({ id, status, doneOn }) => [id, { status, doneOn }]));
  const { after } = moveUnfinishedWork({ projectStart, calendar, today: snapshot.today, keep: startedIn(snapshot), links, tasks: tasks.map((t) => ({ ...t, ...recorded.get(t.id)! })) });
  if (!preview) asItIs.set(snapshot, after);
  return after;
}
