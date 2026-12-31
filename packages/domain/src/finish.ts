/**
 * When something finishes, always with what the date rests on (docs/architecture.md section 3.19).
 *
 * A project's finish has three dates and no other: the contract's; `restToPlan`, if the rest goes to plan
 * (unfinished work moved to after today, then the plan as linked); and `atPace`, at the pace so far. All
 * are taken from the one finish forecast that `status.read` returns. The plan's own untouched date is not
 * among them: with work late, it is not when anything will happen. The words are in
 * packages/i18n/src/finishWords.ts.
 */
import type { DayOff } from './dayOff';
import type { FinishForecast } from './forecast';
import { deliveredOf, type Delivered, type DeliveredTo } from './trouble';
import { calendarDaysBetween } from './workCalendar';

/**
 * Why a date is missing:
 * - no_baseline, too_early, too_slow: the pace cannot be measured, or gives no date (`FinishForecast.case`);
 * - no_schedule: there is no plan to read a date from;
 * - unlinked: no work leads to go-live yet, so the plan says nothing of when it will be (`isUnlinked`);
 * - held_before_today: the plan fixes the finish on a day that has passed, so it says nothing of when.
 */
export type NoDateReason = 'no_baseline' | 'too_early' | 'too_slow' | 'no_schedule' | 'unlinked' | 'held_before_today';

/** A finish date, and how many calendar days it falls after the contract date: negative before it, null with no contract date. */
export interface FinishDate {
  on: string;
  days: number | null;
}

/** A project's finish, or its key date's: all that a page, a drawing or a file may say of it. */
export interface Finish {
  today: string;
  /** The milestone that carries the contract's finish date; null when none does. */
  key: { taskId: string; name: string } | null;
  contract: { date: string; source: string | null; off?: DayOff } | null;
  /**
   * Once it is done: the day, which is the day it was delivered where a delivery is recorded and stands (E164),
   * and its calendar days from the contract date, and then nothing below. The day is null when none is recorded.
   * `accepted`: the later day the client accepted it, for those who read acceptances; it is never counted.
   */
  finished: NonNullable<FinishForecast['done']> | null;
  /**
   * Delivered, and waiting for its party (E168): said in place of the dates below, which are then when it is
   * accepted at best and not when it lands. Left out for anything else.
   */
  delivered?: Delivered;
  /** If the rest goes to plan. */
  restToPlan: FinishDate | null;
  /** At the pace so far. */
  atPace: FinishDate | null;
  /** The two dates are the same day, so one is said. */
  oneDate: boolean;
  /** Why `atPace` is missing, or both are; null when nothing is. */
  noDate: NoDateReason | null;
  /** There only while `noDate` is `unlinked`: what the plan knows instead, the day the open work ends. No page gives it as this finish. */
  unlinked?: NonNullable<FinishForecast['unlinked']>;
}

/** The project's finish from its forecast, the one source of every go-live date. */
export function finishOf(f: Pick<FinishForecast, 'case' | 'today' | 'key' | 'contract' | 'earliest' | 'likely' | 'done' | 'delivered' | 'unlinked'>): Finish {
  const base: Finish = { today: f.today, key: f.key, contract: f.contract, finished: null, ...(f.delivered ? { delivered: f.delivered } : {}), restToPlan: null, atPace: null, oneDate: false, noDate: null };
  if (f.case === 'finished') return { ...base, finished: f.done ?? { on: null, days: null } };
  if (f.case === 'unlinked') return { ...base, noDate: 'unlinked', ...(f.unlinked ? { unlinked: f.unlinked } : {}) };
  if (f.earliest !== null && f.earliest < f.today) return { ...base, noDate: 'held_before_today' };
  const dated = (on: string | null): FinishDate | null => (on === null ? null : { on, days: f.contract ? calendarDaysBetween(f.contract.date, on) : null });
  const restToPlan = dated(f.earliest);
  if (f.case !== 'range') return { ...base, restToPlan, noDate: f.case };
  return { ...base, restToPlan, atPace: dated(f.likely), oneDate: f.likely !== null && f.likely === f.earliest };
}

/** The two days go-live lands on, as every drawing of it takes them. `unlinked`: no work leads to it yet, which is why neither is there. */
export interface GoLiveLands {
  plan: string | null;
  pace: string | null;
  unlinked?: true;
}

export const goLiveLands = (finish: Pick<Finish, 'restToPlan' | 'atPace' | 'noDate'>): GoLiveLands => ({
  plan: finish.restToPlan?.on ?? null,
  pace: finish.atPace?.on ?? null,
  ...(finish.noDate === 'unlinked' ? { unlinked: true as const } : {}),
});

/** What is known of a milestone, from which its dates are taken. */
export interface MilestoneFacts {
  done: boolean;
  /** The day it was done, as `doneDays` gives it on the server; null when none is recorded. */
  doneOn: string | null;
  due: string | null;
  source: string | null;
  /** The second date the contract gives for it, while the two are not settled. */
  other: { date: string; source: string | null } | null;
  /** Its finish with unfinished work moved to after today. */
  moved: string | null;
  /** The contract dates it and no work leads to it yet (`unlinkedAmong` in forecast.ts): where it stands in the plan is then no day of its own. */
  unlinked?: boolean;
  /** The likely date of the release it delivers, at the pace so far. */
  release: string | null;
  /** For the key date's milestone, the project's own finish. */
  finish: Finish | null;
  /** The day of its delivery that stands, where one is recorded (`isDelivered` in trouble.ts). */
  deliveredOn?: string | null;
  /** Whom that delivery waits for. */
  deliveredTo?: DeliveredTo;
}

/** A milestone's dates, as every track, row and report reads them. */
export interface MilestoneDates {
  done: boolean;
  doneOn: string | null;
  due: string | null;
  source: string | null;
  other: { date: string; source: string | null } | null;
  /** When it is expected if the rest goes to plan. */
  restToPlan: string | null;
  /** When it is expected at the pace so far: a release's forecast, or the key date's when it is another day than `restToPlan`. */
  atPace: string | null;
  /** Delivered, and waiting for its party: neither late nor expected after its date, and no day is given for it to land. */
  delivered?: Delivered;
  /** No work leads to it yet, so it is expected on no day, and nothing says that it is on time. */
  unlinked?: true;
  /** Not done and past its due date (`isLate`). */
  late: boolean;
  /** Not late yet, and expected after its due date. */
  after: boolean;
}

/** A milestone's dates on a day. No date that has passed is given as when it is expected. */
export function milestoneDates(m: MilestoneFacts, today: string): MilestoneDates {
  const { done, due, source, other } = m;
  const base = { done, doneOn: done ? m.doneOn : null, due, source, other };
  if (done) return { ...base, restToPlan: null, atPace: null, late: false, after: false };
  const delivered = deliveredOf({ status: 'not_started', deliveredOn: m.deliveredOn, deliveredTo: m.deliveredTo, dates: [due, other?.date ?? null].filter((d): d is string => d !== null).sort() });
  if (delivered) return { ...base, delivered, restToPlan: null, atPace: null, late: false, after: false };
  const late = due !== null && due < today;
  if (m.unlinked) return { ...base, unlinked: true, restToPlan: null, atPace: null, late, after: false };
  const ahead = (on: string | null) => (on !== null && on >= today ? on : null);
  const { restToPlan, atPace } = m.finish
    ? { restToPlan: m.finish.restToPlan?.on ?? null, atPace: m.finish.oneDate ? null : (m.finish.atPace?.on ?? null) }
    : ahead(m.release)
      ? { restToPlan: null, atPace: ahead(m.release) }
      : { restToPlan: ahead(m.moved), atPace: null };
  const expected = restToPlan ?? atPace;
  return { ...base, restToPlan, atPace, late, after: !late && due !== null && expected !== null && expected > due };
}
