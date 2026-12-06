import type { Calendar } from './calendar';

export type LinkType = 'FS' | 'SS' | 'FF' | 'SF';

/** Working days, or a percent of the predecessor's duration rounded to whole days. Negative is a lead. */
export interface Lag {
  value: number;
  unit: 'd' | '%';
}

export type ConstraintType = 'ASAP' | 'ALAP' | 'SNET' | 'SNLT' | 'FNET' | 'FNLT' | 'MSO' | 'MFO';

export interface Constraint {
  type: ConstraintType;
  /** Required for every type except ASAP and ALAP. */
  date: string | null;
}

export interface PlanTaskInput {
  id: string;
  parentId: string | null;
  /** Position among siblings. */
  order: number;
  /** Working days, a whole number ≥ 0; 0 makes a milestone. Ignored for summary tasks. */
  duration: number;
  /** Manual: the person's dates stand and links never move the task. */
  mode: 'auto' | 'manual';
  /** The start of a manual task. Ignored for auto tasks. */
  start?: string | null;
  constraint: Constraint;
  /** A soft target: never moves the task, limits its late finish and flags a miss. */
  deadline?: string | null;
  /** 0 to 100. Ignored for summary tasks, which roll it up. */
  percentComplete: number;
}

export interface LinkInput {
  id: string;
  predecessorId: string;
  successorId: string;
  type: LinkType;
  lag: Lag;
}

export interface ScheduleInput {
  projectStart: string;
  calendar: Calendar;
  tasks: readonly PlanTaskInput[];
  links: readonly LinkInput[];
  /** The date progress is judged at, read as the start of that day. Defaults to the project start. */
  statusDate?: string;
}

export type Progress = 'not_started' | 'on_track' | 'behind' | 'late' | 'done';

export interface ScheduledTask {
  id: string;
  summary: boolean;
  milestone: boolean;
  wbs: string;
  level: number;
  start: string;
  finish: string;
  /** Working days; for a summary, the working days its children span. */
  duration: number;
  earlyStart: string;
  earlyFinish: string;
  lateStart: string;
  lateFinish: string;
  /**
   * Working days the task can slip from where it sits without moving the project finish or
   * breaking a constraint; negative when it already does.
   */
  totalSlack: number;
  /** Working days the task can slip without moving any successor or the project finish. */
  freeSlack: number;
  critical: boolean;
  percentComplete: number;
  deadlineMissed: boolean;
  progress: Progress;
}

/** Something the person should see. The schedule is still computed around it. */
export type Issue =
  /** A link names a task that does not exist; the link is ignored. */
  | { code: 'unknown_task'; linkId: string; taskId: string }
  /** A second link between the same two tasks; it is ignored. */
  | { code: 'duplicate_link'; linkId: string }
  /** A link to or from a summary task; it is ignored. */
  | { code: 'summary_link'; linkId: string }
  /** Tasks that depend on each other in a loop; `linkIds` are the links ignored to break it. */
  | { code: 'cycle'; taskIds: string[]; linkIds: string[] }
  /** A constraint on a summary task; it is ignored. */
  | { code: 'summary_constraint'; taskId: string }
  /** A constraint or manual date holds the task earlier than this link allows. */
  | { code: 'link_conflict'; taskId: string; linkId: string };

export interface ScheduleResult {
  /** The first working day on or after the requested project start. */
  projectStart: string;
  projectFinish: string;
  /** In WBS order. */
  tasks: ScheduledTask[];
  /** Critical leaf tasks by start (the early start, unless an ALAP task slid), then WBS order. */
  criticalPath: string[];
  issues: Issue[];
}
