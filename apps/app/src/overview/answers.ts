/**
 * The answers Today and the space homes open with, worked out from what the person already reads
 * (docs/redesign.md section 3; docs/spaces-and-registers.md sections 3.2, 4 and 12): the counts of
 * the work bar and their words, the milestones of the track and its title, who waits on the
 * person, the items the Today ring counts and how many of them are handled, and the next dated
 * thing. Kept apart from the screens so each rule can be checked on its own.
 */
import type { WorkCounts, WorkPartKind } from '@almodeer/charts';
import type { RiskReason } from '@almodeer/domain';
import { ar, en, finishedSentence, formatDate, formatNumber, interpolate, pluralise, type Locale, type Messages } from '@almodeer/i18n';
import type { Commitment, CommitmentsData, PartyData } from '../commitments/data';
import type { DecisionRow } from '../commitments/decisions';
import { isolate, joinList } from '../plan/format';
import type { TrackMilestone } from '../visuals';

/** The reasons that make a stuck commitment late, in red; the others make it at risk, in amber. */
const LATE: readonly RiskReason[] = ['overdue', 'will_miss', 'lands_late'];
/**
 * The reasons the plan dates on its own; the sponsor reads no owner's check-in, so only these count
 * for them (docs/design-system.md section 14.5: overdue, lands late and behind).
 */
export const DATED: readonly RiskReason[] = ['overdue', 'lands_late', 'behind'];

const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
const long = (locale: Locale, iso: string) => formatDate(locale, `${iso}T00:00:00Z`, 'long');

/** Started: done, planned to start on or before today, or with progress above 0. */
export function hasStarted(c: Pick<Commitment, 'taskId' | 'kept' | 'percentComplete'>, starts: ReadonlyMap<string, string>, today: string): boolean {
  if (c.kept || c.percentComplete > 0) return true;
  const start = starts.get(c.taskId);
  return start !== undefined && start <= today;
}

/** The reasons that come from an owner's check-in, which never reach the sponsor (docs/spaces-and-registers.md section 16). */
const FROM_CHECK_IN: readonly RiskReason[] = ['will_miss', 'at_risk'];

/**
 * The reasons the sponsor may be shown: the dated ones, overdue, lands late and behind. A commitment
 * behind only because work it waits for is late is called held up instead of behind
 * (packages/domain), so held up counts as behind, but only when no owner's mark is among the
 * reasons: with one, held up may stand for that mark rather than for the dates, and is left out.
 */
export function datedReasons(reasons: readonly RiskReason[]): RiskReason[] {
  const marked = reasons.some((r) => FROM_CHECK_IN.includes(r));
  return reasons.filter((r) => DATED.includes(r) || (r === 'held_up' && !marked));
}

/** A started commitment that is not done and at risk, late or at risk by its most serious reason. `dated`: for the sponsor. */
export function stuckAs(c: Pick<Commitment, 'kept' | 'reasons'>, dated = false): 'late' | 'atRisk' | null {
  if (c.kept) return null;
  const reasons = dated ? datedReasons(c.reasons) : c.reasons;
  if (reasons.length === 0) return null;
  return reasons.some((r) => LATE.includes(r)) ? 'late' : 'atRisk';
}

/** Where a commitment sits on the work bar: one of its parts, or among those that start later. */
export type WorkPlace = WorkPartKind | 'later';

/** The one rule the work bar counts by, and its parts open by: not started, done, stuck as late or at risk, or moving. */
export function workPlace(c: Pick<Commitment, 'taskId' | 'kept' | 'percentComplete' | 'reasons'>, starts: ReadonlyMap<string, string>, today: string, dated = false): WorkPlace {
  if (!hasStarted(c, starts, today)) return 'later';
  if (c.kept) return 'done';
  return stuckAs(c, dated) ?? 'moving';
}

export interface WorkState {
  counts: Required<WorkCounts>;
  started: number;
  stuck: number;
  /** The first start among the commitments not started yet, for "the first starts on {date}". */
  firstStart: string | null;
  /** Which commitments are stuck, so a screen can say who waits on them. */
  stuckIds: Set<string>;
}

/** The work bar's counts: done, moving, then stuck as late and at risk, and how many start later. */
export function workState(commitments: readonly Commitment[], starts: ReadonlyMap<string, string>, today: string, dated = false): WorkState {
  const counts = { done: 0, moving: 0, late: 0, atRisk: 0, later: 0 };
  const stuckIds = new Set<string>();
  let firstStart: string | null = null;
  for (const c of commitments) {
    const place = workPlace(c, starts, today, dated);
    counts[place] += 1;
    if (place === 'late' || place === 'atRisk') stuckIds.add(c.taskId);
    const start = starts.get(c.taskId);
    if (place === 'later' && start && (firstStart === null || start < firstStart)) firstStart = start;
  }
  return { counts, started: counts.done + counts.moving + counts.late + counts.atRisk, stuck: counts.late + counts.atRisk, firstStart, stuckIds };
}

/** How many of the commitments that have started are stuck: the work bar's title on Today. */
export function stuckSentence(m: Messages, locale: Locale, w: WorkState): string {
  const s = m.todayScreen;
  const n = (x: number) => formatNumber(locale, x);
  if (w.started === 0) return w.firstStart ? interpolate(s.nothingStarted, { date: long(locale, w.firstStart) }) : s.noCommitments;
  // The verb agrees with the part counted: "1 of the 12 … is stuck", "8 of the 12 … are stuck".
  if (w.stuck === 0) return pluralise(locale, w.counts.moving === 1 ? s.movingOne : s.moving, w.started, { moving: n(w.counts.moving) });
  return pluralise(locale, w.stuck === 1 ? s.stuckOne : s.stuck, w.started, { stuck: n(w.stuck) });
}

/**
 * Run's sentence (docs/spaces-and-registers.md section 3.2): how many of the commitments that have
 * started are stuck, then how many people wait on the reader's own stuck commitments. With nobody
 * waiting the second clause is left out, so the sponsor, who owns nothing, and anyone else nobody
 * waits on read the stuck count alone.
 */
export function runSentence(m: Messages, locale: Locale, w: WorkState, waiting: number): string {
  const stuck = stuckSentence(m, locale, w);
  if (w.stuck === 0 || waiting === 0) return stuck;
  return pluralise(locale, m.spaceHomes.runWaiting, waiting, { sentence: stuck.replace(/[.。]$/, '') });
}

/**
 * The Schedule's milestones for the track: planned date, deadline, done, late, and which carries the
 * contract's date. The key date's milestone, once done, is drawn on the day it was done (its actual finish),
 * as every screen reads a finished project (E132); the others on the Schedule's planned dates, as the note says.
 */
export function trackMilestones(
  tasks: readonly { id: string; name: string; milestone: boolean; finish: string; deadline: string | null; status: string; deadlineMissed: boolean; actualFinishOn?: string | null }[],
  keyTaskId: string | null,
  today: string,
): TrackMilestone[] {
  return tasks
    .filter((t) => t.milestone)
    .map((t) => {
      const done = t.status === 'done';
      const key = t.id === keyTaskId;
      return { id: t.id, name: t.name, date: done && key ? (t.actualFinishOn ?? t.finish) : t.finish, due: t.deadline, done, late: !done && (t.deadlineMissed || t.finish < today), key };
    });
}

/**
 * The key date's milestone once done: the same sentence every screen gives a finished project, "Finished on
 * 3 November 2026, 34 days after its contract date, 30 September 2026." (packages/i18n `finishedSentence`).
 * Null while it is open; done with no actual finish recorded, it says so, never giving the planned day.
 */
function keyFinished(locale: Locale, key: { name: string; deadline: string; done?: boolean; doneOn?: string | null } | null): string | null {
  if (!key?.done) return null;
  const on = key.doneOn ?? null;
  return finishedSentence(locale, { case: 'finished', key: { name: key.name }, contract: { date: key.deadline, source: null }, done: { on, days: on ? daysBetween(key.deadline, on) : null } });
}

/** The track's title: how far the key date sits from its contract date, or the next milestone when no milestone carries it. */
export function trackTitle(m: Messages, locale: Locale, key: { name: string; deadline: string; planned: string; done?: boolean; doneOn?: string | null } | null, milestones: readonly TrackMilestone[]): string {
  const s = m.todayScreen;
  if (milestones.length === 0) return s.trackEmpty;
  const finished = keyFinished(locale, key);
  if (finished) return finished;
  if (key) {
    const ahead = daysBetween(key.planned, key.deadline);
    if (ahead > 0) return pluralise(locale, s.trackBefore, ahead, { key: key.name });
    if (ahead < 0) return pluralise(locale, s.trackAfter, -ahead, { key: key.name });
    return interpolate(s.trackOn, { key: key.name });
  }
  const next = milestones.filter((x) => !x.done).sort((a, b) => a.date.localeCompare(b.date))[0];
  if (next) return interpolate(s.trackNext, { name: next.name, date: long(locale, next.date) });
  return pluralise(locale, m.visuals.milestones.summary, milestones.length, { done: formatNumber(locale, milestones.length) });
}

/**
 * The Schedule's sentence, the title of its timeline (docs/spaces-and-registers.md section 6.9): the
 * day the key date is planned for and how far that sits from its contract date. With no key date it
 * is the timeline's own title, as on Plan's home.
 */
export function scheduleSentence(m: Messages, locale: Locale, key: { name: string; deadline: string; planned: string; done?: boolean; doneOn?: string | null } | null, milestones: readonly TrackMilestone[]): string {
  const s = m.todayScreen;
  if (!key || milestones.length === 0 || key.done) return trackTitle(m, locale, key, milestones);
  const ahead = daysBetween(key.planned, key.deadline);
  const params = { key: key.name, planned: long(locale, key.planned) };
  if (ahead > 0) return pluralise(locale, s.scheduleBefore, ahead, params);
  if (ahead < 0) return pluralise(locale, s.scheduleAfter, -ahead, params);
  return interpolate(s.scheduleOn, params);
}

/**
 * The muted note under the timeline: that it draws the Schedule's planned dates, and where the key
 * date lands with unfinished work moved after today; that second sentence is left out when moving
 * changes nothing, or for a reader the move is not worked out for.
 */
export function timelineNote(m: Messages, locale: Locale, moved: { name: string; planned: string; moved: string } | null, finished?: { name: string } | null): string {
  const s = m.todayScreen;
  if (finished) return `${s.timelineNote} ${interpolate(s.timelineDone, { key: finished.name })}`;
  if (!moved || moved.moved === moved.planned) return s.timelineNote;
  return `${s.timelineNote} ${interpolate(s.timelineMoved, { key: moved.name, moved: long(locale, moved.moved) })}`;
}

const CLAUSE = [en, ar].map((msgs) => new RegExp(`^${msgs.plans.labels.clause.replace('{ref}', '(.+)')}$`));

/** The clause number in a deadline's source, "Clause 4.4" giving "4.4", for the contract line's label; null for any other source. */
export function clauseOf(source: string | null | undefined): string | null {
  if (!source) return null;
  for (const pattern of CLAUSE) {
    const match = pattern.exec(source.trim());
    if (match) return match[1]!;
  }
  return null;
}

/** The people waiting on the reader's own stuck commitments, each once, with the stuck commitments they wait on. */
export function waitingOnMe(data: Pick<CommitmentsData, 'mine'>, stuckIds: ReadonlySet<string>): { personId: string; taskIds: string[] }[] {
  return (data.mine?.waitingOnMe ?? []).flatMap((w) => {
    const taskIds = w.taskIds.filter((id) => stuckIds.has(id));
    return taskIds.length > 0 ? [{ personId: w.personId, taskIds }] : [];
  });
}

/** Where one of Today's items opens: a page, a task's sheet, the people prompts, or a part of Today itself. */
export type TodayTarget = { href: string } | { task: string } | { people: true } | { seek: string };

/** One thing that needs the person today: the key the ring keeps for it, its words and where it opens, if anywhere. */
export interface TodayItem {
  key: string;
  label: string;
  detail?: string;
  target: TodayTarget | null;
}

/** Where the client's deliveries waiting for their answer sit on Today, so an item can bring them into view. */
export const WAITING_ID = 'waiting-for-your-answer';

/** The managers' items: each row of "Waiting for your decision", opening where its card opens. */
export function decisionItems(rows: readonly DecisionRow[]): TodayItem[] {
  return rows.map((r) => ({
    key: `row:${r.key}`,
    label: r.label,
    detail: r.hint,
    target: r.opens === 'people' ? { people: true } : r.task ? { task: r.task } : r.href ? { href: r.href as string } : null,
  }));
}

/**
 * A team member's items on the Today ring: each of their own open commitments at risk, until they
 * record a check-in on it today or it is done (docs/spaces-and-registers.md section 4).
 */
export function teamItems(m: Messages, data: Pick<CommitmentsData, 'commitments' | 'myPersonId' | 'today'>): TodayItem[] {
  const me = data.myPersonId;
  if (!me) return [];
  return data.commitments
    .filter((c) => !c.kept && c.reasons.length > 0)
    .filter((c) => {
      const mine = c.owners.find((o) => o.personId === me);
      return mine !== undefined && mine.checkedOn !== data.today;
    })
    .map((c) => ({ key: `commitment:${c.taskId}`, label: c.name, detail: m.riskReasons[c.reasons[0]!], target: { task: c.taskId } }));
}

/**
 * A client's or vendor's items: each delivery waiting for their answer, and each of their side's
 * commitments past its date until someone on their side records a check-in on it today.
 */
export function guestItems(m: Messages, party: Pick<PartyData, 'commitments' | 'today'>, deliveries: readonly { id: string; taskName: string }[]): TodayItem[] {
  const owed = party.commitments.filter((c) => c.relation === 'owes' && !c.kept && c.overdue && !c.owners.some((o) => o.checkedOn === party.today));
  return [
    ...deliveries.map((d) => ({ key: `delivery:${d.id}`, label: d.taskName, detail: m.acceptance.client.title, target: { seek: WAITING_ID } })),
    ...owed.map((c) => ({ key: `commitment:${c.taskId}`, label: c.name, detail: m.riskReasons.overdue, target: { href: '/run/commitments' } })),
  ];
}

/**
 * What needs the person today, by role (docs/spaces-and-registers.md section 4): the one list that
 * Today's sentence and ring count, the ring opens, and the Today badge in the navigation counts, so
 * the three never disagree. Null while a source loads, or for a role with nothing counted.
 */
export function todayItems(
  m: Messages,
  input: {
    role: string | null;
    /** The managers' rows, once every source of them has loaded. */
    decisions: readonly DecisionRow[] | null;
    commitments: Pick<CommitmentsData, 'commitments' | 'myPersonId' | 'today'> | null | undefined;
    party: Pick<PartyData, 'commitments' | 'today'> | null | undefined;
    /** The deliveries waiting for a client's answer; a vendor is asked none. */
    deliveries: readonly { id: string; taskName: string }[] | null | undefined;
  },
): TodayItem[] | null {
  const { role } = input;
  if (role === 'manager' || role === 'co_manager') return input.decisions ? decisionItems(input.decisions) : null;
  if (role === 'team') return input.commitments ? teamItems(m, input.commitments) : null;
  if (role === 'client_rep' || role === 'vendor_rep') {
    const deliveries = role === 'vendor_rep' ? [] : input.deliveries;
    return input.party && deliveries ? guestItems(m, input.party, deliveries) : null;
  }
  return null;
}

/** What the device keeps of the ring: the items it showed this person today. */
export interface KeptRing {
  day: string;
  keys: string[];
}

/**
 * The ring's count: the items open now, and the ones kept from earlier today that are not open any
 * more, which are handled. The kept list starts again on a new day.
 */
export function ringCount(kept: KeptRing | null, open: readonly string[], today: string): { handled: number; total: number; kept: KeptRing } {
  const before = kept?.day === today ? kept.keys : [];
  const now = new Set(open);
  const handled = before.filter((k) => !now.has(k)).length;
  return { handled, total: open.length + handled, kept: { day: today, keys: [...new Set([...before, ...open])] } };
}

/**
 * The Today sentence: how many things need the person, the same count as the ring's open items. With
 * none open but `setUp` things offered below it to set up (the next step's button, the rehearsal offer),
 * it counts those, so "Nothing needs you today." never sits above a button asking for something.
 */
export function todaySentence(m: Messages, locale: Locale, open: number, setUp = 0): string {
  if (open === 0) return setUp > 0 ? pluralise(locale, m.todayScreen.setUp, setUp) : m.overview.nothingWhy;
  return pluralise(locale, m.todayScreen.sentence, open);
}

/** A dated thing coming: a contract date or a meeting brief. */
export interface Dated {
  id: string;
  /** ISO date. */
  date: string;
  title: string;
}

/** What is dated from today on, soonest first. */
export function upcoming<T extends Dated>(items: readonly T[], today: string): T[] {
  return items.filter((i) => i.date >= today).sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}

/** The days from today, one per column of the time blocks. */
export function daysFrom(today: string, count: number): string[] {
  const start = Date.parse(`${today}T00:00:00Z`);
  return Array.from({ length: count }, (_, i) => new Date(start + i * 86_400_000).toISOString().slice(0, 10));
}

/** "Next: Integration complete, 30 April 2027." */
export function nextTitle(m: Messages, locale: Locale, next: Dated | undefined, today: string): string {
  const s = m.todayScreen;
  if (!next) return s.nextNothing;
  if (next.date === today) return interpolate(s.nextToday, { what: next.title });
  return interpolate(s.nextTitle, { what: next.title, date: long(locale, next.date) });
}

/** Plan's sentence for a client's or vendor's representative, who reads no Schedule: how many of the commitments between their side and ours are still open. */
export function guestPlanSentence(m: Messages, locale: Locale, party: Pick<PartyData, 'commitments' | 'partyName'>): string | null {
  const s = m.spaceHomes;
  const between = party.commitments.filter((c) => c.relation === 'owes' || c.relation === 'owed');
  const us = between.find((c) => c.relation === 'owed')?.owners[0]?.partyName;
  if (!party.partyName || !us) return null;
  const sides = joinList(locale, [isolate(locale, party.partyName), isolate(locale, us)]);
  const open = between.filter((c) => !c.kept);
  if (open.length === 0) return interpolate(s.planGuestDone, { sides });
  const count = pluralise(locale, open.length === 1 ? s.planGuestOne : s.planGuest, between.length, { open: formatNumber(locale, open.length), sides });
  // The open one due soonest; one with no date yet is never the next.
  const next = open.filter((c): c is typeof c & { due: string } => !!c.due).sort((a, b) => a.due.localeCompare(b.due) || a.name.localeCompare(b.name))[0];
  return next ? `${count} ${interpolate(s.planGuestNext, { name: next.name, date: long(locale, next.due) })}` : count;
}

/** Plan's sentence for an observer, or someone without a project role: the contract's date and the team. */
export function teamPlanSentence(m: Messages, locale: Locale, finishesOn: string | null, people: number, parties: number): string {
  const s = m.spaceHomes;
  const words = { parties: pluralise(locale, s.parties, parties) };
  return finishesOn ? pluralise(locale, s.planTeam, people, { ...words, finish: long(locale, finishesOn) }) : pluralise(locale, s.planTeamNoDate, people, words);
}

/**
 * Plan's sentence for those who read the Schedule (docs/spaces-and-registers.md section 3.2): how
 * many of the commitments owed to the client are still open, then the key date, due against planned.
 * How far apart the two dates are is the timeline's to say, so the sentence gives the dates and
 * stops. Null when there is neither a client nor a key date to speak of.
 */
export function ownedPlanSentence(
  m: Messages,
  locale: Locale,
  input: {
    client: { id: string; name: string } | null;
    commitments: readonly Pick<Commitment, 'owedToPartyId' | 'kept'>[];
    key: { name: string; deadline: string; planned: string } | null;
  },
): string | null {
  const s = m.spaceHomes;
  const { client, key } = input;
  const parts: string[] = [];
  let owed = 0;
  if (client) {
    const name = isolate(locale, client.name);
    const toClient = input.commitments.filter((c) => c.owedToPartyId === client.id);
    owed = toClient.length;
    const open = toClient.filter((c) => !c.kept).length;
    if (owed === 0) parts.push(interpolate(s.planNothingOwed, { client: name }));
    else if (open === 0) parts.push(interpolate(s.planOwedDone, { client: name }));
    else parts.push(pluralise(locale, open === 1 ? s.planOwedOne : s.planOwed, owed, { open: formatNumber(locale, open), client: name }));
  }
  if (key) {
    const words = { key: isolate(locale, key.name), due: long(locale, key.deadline), planned: long(locale, key.planned) };
    // With nothing owed to the client yet, the contract's date is said alone, as the pattern for that case has it.
    parts.push(interpolate(client && owed === 0 ? s.planKeyDue : s.planKey, words));
  }
  return parts.length > 0 ? parts.join(' ') : null;
}
