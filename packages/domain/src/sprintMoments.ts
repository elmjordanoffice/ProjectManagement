/**
 * The Scrum moments of the rhythm (docs/delivery-and-agile.md section 11). The rhythm engine is not
 * built, so a sprint's moments are computed here from the sprint's own rows, each in the shape the
 * engine's occurrences will have: a date, a reminder window, a readiness check, a warning with
 * options, a prepared next step and a closing record. When the engine is built it reads these
 * occurrences instead of computing them again; nothing in the sprint's data changes.
 *
 * Every moment has a stable key, its sprint or release and its kind, for a meeting (step 3d) to point at.
 */
import { firstItemsUpTo, type SprintRow } from './agile/sprints';
import { addWorkingDays, type WorkCalendar } from './workCalendar';
import type { CountUnit } from './agile/model';

export const SPRINT_MOMENT_KINDS = ['planning', 'standup', 'review', 'retrospective', 'close', 'release'] as const;
export type SprintMomentKind = (typeof SPRINT_MOMENT_KINDS)[number];

/**
 * How many working days before its date each moment's reminder starts. The stand-up, the review, the retrospective and the
 * close remind on the day: none of them can be recorded before it, and nobody is asked for what can't be done yet.
 */
export const MOMENT_REMIND_DAYS: Readonly<Record<SprintMomentKind, number>> = { planning: 2, standup: 0, review: 0, retrospective: 0, close: 0, release: 5 };
/** How many working days before a sprint's last day what is left of it is said, while it can still be moved or finished. */
const LEFT_WARNS_DAYS = 1;

/**
 * - upcoming: its reminder has not started;
 * - window: its reminder has started and its date has not passed;
 * - passed: its date passed and it is not closed;
 * - closed: its closing record exists.
 */
export type MomentState = 'upcoming' | 'window' | 'passed' | 'closed';

/** A warning with what can be done about it (section 11.1's table). */
export type MomentWarning =
  | { key: 'planning_unestimated'; number: number; on: string; unestimated: number; options: ['estimate', 'plan_without'] }
  | { key: 'review_left'; number: number; on: string; left: number; unit: CountUnit; options: ['move_now', 'at_close'] }
  | { key: 'release_left'; release: string; on: string; left: number; unit: CountUnit; options: ['deliver_sheet'] };

/** What is prepared for the moment, ready when it is opened. */
export type MomentPrepared = 'planning_page' | 'standup_cards' | 'review_record' | 'retrospective' | 'close_sheet' | 'delivery_sheet';

/** What closes the moment. */
export type MomentClosedBy = 'sprint_started' | 'answers' | 'review_recorded' | 'retrospective_recorded' | 'sprint_closed' | 'release_delivered';

const PREPARED: Readonly<Record<SprintMomentKind, MomentPrepared>> = {
  planning: 'planning_page',
  standup: 'standup_cards',
  review: 'review_record',
  retrospective: 'retrospective',
  close: 'close_sheet',
  release: 'delivery_sheet',
};
const CLOSED_BY: Readonly<Record<SprintMomentKind, MomentClosedBy>> = {
  planning: 'sprint_started',
  standup: 'answers',
  review: 'review_recorded',
  retrospective: 'retrospective_recorded',
  close: 'sprint_closed',
  release: 'release_delivered',
};

export interface SprintMoment {
  /** Stable: "sprint:{id}:{kind}", "sprint:{id}:standup:{day}" or "release:{id}". */
  key: string;
  kind: SprintMomentKind;
  sprintId: string | null;
  /** The sprint's number, or the release's. */
  number: number;
  releaseId: string | null;
  on: string;
  remindFrom: string;
  state: MomentState;
  /** On a sprint's planning: its plan is `made` once it has its goal and its work, and it is then `to_start` from its first day, once no other runs. */
  plan: 'wanted' | 'made' | 'to_start' | null;
  /** The readiness check, where the moment has one: ready, or why not. */
  ready: { ready: boolean; unestimated: number } | null;
  warning: MomentWarning | null;
  prepared: MomentPrepared;
  closedBy: MomentClosedBy;
  closed: boolean;
}

export interface MomentsInput {
  today: string;
  calendar: WorkCalendar;
  /** The project's sprints, each with whether its review and retrospective are recorded, and whether it is planned: its goal is written and there is work in it. */
  sprints: readonly (Pick<SprintRow, 'id' | 'number' | 'startsOn' | 'endsOn' | 'state'> & { reviewRecorded: boolean; retrospectiveRecorded: boolean; planned: boolean })[];
  /** The backlog's items not done and not in a sprint, in order, with their estimates, for planning's readiness. */
  backlog: readonly { estimateTenths: number | null }[];
  /** The last three closed sprints' average in whole tenths; null before three have closed. */
  averageTenths: number | null;
  /** What is left in the active sprint, in the unit it is counted in. */
  activeLeft: { left: number; unit: CountUnit } | null;
  /** The stand-up today: how many are asked and how many have answered. Counts only. */
  standup: { asked: number; answered: number } | null;
  /** Releases not delivered, with their planned date and what of them is not done. */
  releases: readonly { id: string; number: number; name: string; plannedOn: string | null; left: number; unit: CountUnit; deliveredOn: string | null }[];
}

function stateOf(on: string, remindFrom: string, closed: boolean, today: string): MomentState {
  if (closed) return 'closed';
  if (on < today) return 'passed';
  return remindFrom <= today ? 'window' : 'upcoming';
}

/** The moments of the current and next sprints and of the releases not delivered, earliest first. */
export function sprintMoments(input: MomentsInput): SprintMoment[] {
  const { today, calendar } = input;
  const before = (on: string, days: number) => (days === 0 ? on : addWorkingDays(calendar.isWorkday(on) ? on : calendar.previousWorkday(on), -days, calendar));
  const remind = (on: string, kind: SprintMomentKind) => before(on, MOMENT_REMIND_DAYS[kind]);
  const out: SprintMoment[] = [];
  const moment = (kind: SprintMomentKind, s: { id: string; number: number } | null, release: { id: string; number: number } | null, on: string, closed: boolean, extra: Partial<SprintMoment> = {}, key?: string) => {
    const remindFrom = remind(on, kind);
    out.push({
      key: key ?? (release ? `release:${release.id}` : `sprint:${s!.id}:${kind}`),
      kind,
      sprintId: s?.id ?? null,
      number: (s ?? release)!.number,
      releaseId: release?.id ?? null,
      on,
      remindFrom,
      state: stateOf(on, remindFrom, closed, today),
      plan: null,
      ready: null,
      warning: null,
      prepared: PREPARED[kind],
      closedBy: CLOSED_BY[kind],
      closed,
      ...extra,
    });
  };

  const active = input.sprints.find((s) => s.state === 'active') ?? null;
  const next = [...input.sprints].sort((a, b) => a.startsOn.localeCompare(b.startsOn)).find((s) => s.state === 'planned' && (!active || s.startsOn > active.endsOn)) ?? null;

  if (next) {
    const first = input.averageTenths === null ? null : firstItemsUpTo(input.backlog, input.averageTenths);
    const ready = first ? { ready: first.filled && first.unestimated === 0, unestimated: first.unestimated } : null;
    const inWindow = remind(next.startsOn, 'planning') <= today;
    const warning: MomentWarning | null = first && first.unestimated > 0 && inWindow ? { key: 'planning_unestimated', number: next.number, on: next.startsOn, unestimated: first.unestimated, options: ['estimate', 'plan_without'] } : null;
    moment('planning', next, null, next.startsOn, false, { plan: !next.planned ? 'wanted' : !active && next.startsOn <= today ? 'to_start' : 'made', ready, warning });
  }

  if (active) {
    if (today >= active.startsOn && today <= active.endsOn && calendar.isWorkday(today)) {
      const s = input.standup;
      moment('standup', active, null, today, s !== null && s.asked > 0 && s.answered >= s.asked, {}, `sprint:${active.id}:standup:${today}`);
    }
    const left = input.activeLeft;
    const reviewWarning: MomentWarning | null = left && left.left > 0 && before(active.endsOn, LEFT_WARNS_DAYS) <= today && today <= active.endsOn ? { key: 'review_left', number: active.number, on: active.endsOn, left: left.left, unit: left.unit, options: ['move_now', 'at_close'] } : null;
    moment('review', active, null, active.endsOn, active.reviewRecorded, { warning: reviewWarning });
    moment('retrospective', active, null, active.endsOn, active.retrospectiveRecorded);
    moment('close', active, null, active.endsOn, false);
  }

  // The latest closed sprint keeps its review and retrospective moments until they are recorded.
  const lastClosed = [...input.sprints].filter((s) => s.state === 'closed').sort((a, b) => a.endsOn.localeCompare(b.endsOn)).at(-1);
  if (lastClosed && !(lastClosed.reviewRecorded && lastClosed.retrospectiveRecorded)) {
    if (!lastClosed.reviewRecorded) moment('review', lastClosed, null, lastClosed.endsOn, false);
    if (!lastClosed.retrospectiveRecorded) moment('retrospective', lastClosed, null, lastClosed.endsOn, false);
  }

  for (const r of input.releases) {
    if (!r.plannedOn) continue;
    const delivered = r.deliveredOn !== null;
    const inWindow = remind(r.plannedOn, 'release') <= today;
    const warning: MomentWarning | null = !delivered && r.left > 0 && inWindow ? { key: 'release_left', release: r.name, on: r.plannedOn, left: r.left, unit: r.unit, options: ['deliver_sheet'] } : null;
    moment('release', null, r, r.plannedOn, delivered, { ready: { ready: r.left === 0, unestimated: 0 }, warning });
  }
  return out.sort((a, b) => a.on.localeCompare(b.on) || SPRINT_MOMENT_KINDS.indexOf(a.kind) - SPRINT_MOMENT_KINDS.indexOf(b.kind));
}

/** What isn't done, in the unit it is counted in. */
export interface Undone {
  amount: number;
  unit: CountUnit;
}

/** Today's cards of the sprint (section 11.2), by who reads them; each counts as one item in the Today ring while it applies. */
export type SprintCard =
  | { kind: 'standup' }
  | { kind: 'standup_summary'; asked: number; answered: number; stuck: number }
  /** `unestimated`: how many of the backlog's first items have no estimate, where any has none. */
  | { kind: 'plan_sprint'; number: number; on: string; unestimated?: number }
  /** A planned sprint whose first day has come. */
  | { kind: 'start_sprint'; number: number; on: string }
  /** `undone`: what is left of the sprint, where anything is. */
  | { kind: 'review_and_retrospective'; number: number; on: string; undone?: Undone }
  | { kind: 'close_sprint'; number: number }
  | { kind: 'items_to_accept'; count: number };

/**
 * The cards one person sees: their stand-up while it waits for their answer; the summary for the
 * team lead; planning, the review and retrospective and the close for the team lead and the
 * managers, from each moment's reminder and with its warning; and the items waiting for the product owner.
 */
export function sprintCards(
  moments: readonly SprintMoment[],
  who: { runsSprints: boolean; teamLead: boolean; productOwner: boolean; hasItemInSprint: boolean; answeredToday: boolean },
  counts: { asked: number; answered: number; stuck: number; waitingForAcceptance: number },
): SprintCard[] {
  const out: SprintCard[] = [];
  const open = (kind: SprintMomentKind) => moments.filter((m) => m.kind === kind && !m.closed && m.state !== 'upcoming');
  const standup = open('standup')[0] ?? moments.find((m) => m.kind === 'standup');
  if (standup && who.hasItemInSprint && !who.answeredToday) out.push({ kind: 'standup' });
  if (standup && who.teamLead) out.push({ kind: 'standup_summary', asked: counts.asked, answered: counts.answered, stuck: counts.stuck });
  if (who.runsSprints) {
    for (const m of open('planning')) {
      if (m.plan === 'to_start') out.push({ kind: 'start_sprint', number: m.number, on: m.on });
      if (m.plan === 'wanted') out.push({ kind: 'plan_sprint', number: m.number, on: m.on, ...(m.warning?.key === 'planning_unestimated' ? { unestimated: m.warning.unestimated } : {}) });
    }
    const review = open('review').find((m) => m.state === 'window');
    if (review) out.push({ kind: 'review_and_retrospective', number: review.number, on: review.on, ...(review.warning?.key === 'review_left' ? { undone: { amount: review.warning.left, unit: review.warning.unit } } : {}) });
    for (const m of open('close')) out.push({ kind: 'close_sprint', number: m.number });
  }
  if (who.productOwner && counts.waitingForAcceptance > 0) out.push({ kind: 'items_to_accept', count: counts.waitingForAcceptance });
  return out;
}

/** A day of the sprints or of a release, as "Coming up" has it. */
export type SprintDay =
  /** `undone`, here and of a release: what is left of it once its day is near, where anything is. */
  | { kind: 'sprint'; on: string; moment: 'review' | 'start'; number: number; undone?: Undone }
  /** `milestoneId`: the milestone it delivers, where it delivers one. */
  | { kind: 'release'; on: string; number: number; name: string; milestoneId: string | null; undone?: Undone };

/**
 * "Coming up", for the managers and the team: a sprint's review, the next sprint's start, and each release's planned date, from
 * today on and until it is done. Their reminder has no part in it: a day is said before anybody has to act on it.
 */
export function comingUpMoments(moments: readonly SprintMoment[]): SprintMoment[] {
  return moments.filter((m) => (m.kind === 'review' || m.kind === 'planning' || m.kind === 'release') && (m.state === 'upcoming' || m.state === 'window'));
}
