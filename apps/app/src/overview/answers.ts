/**
 * The answers Today and the space homes open with, worked out from what the person already reads
 * (docs/redesign.md section 3; docs/spaces-and-registers.md sections 3.2, 4 and 12): the counts of
 * the work bar and their words, the milestones of the track and its title, who waits on the
 * person, the items the Today ring counts and how many of them are handled, and the next dated
 * thing. Kept apart from the screens so each rule can be checked on its own.
 */
import type { WorkCounts } from '@almodeer/charts';
import type { RiskReason } from '@almodeer/domain';
import { ar, en, formatDate, formatNumber, interpolate, pluralise, type Locale, type Messages } from '@almodeer/i18n';
import type { Commitment, CommitmentsData, PartyData } from '../commitments/data';
import { isolate, joinList } from '../plan/format';
import type { TrackMilestone } from '../visuals';

/** The reasons that make a stuck commitment late, in red; the others make it at risk, in amber. */
const LATE: readonly RiskReason[] = ['overdue', 'will_miss', 'lands_late'];
/** The reasons the plan dates on its own; the sponsor reads no owner's check-in, so only these count for them. */
const DATED: readonly RiskReason[] = ['overdue', 'lands_late', 'behind', 'held_up'];

const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
const long = (locale: Locale, iso: string) => formatDate(locale, `${iso}T00:00:00Z`, 'long');

/** Started: done, planned to start on or before today, or with progress above 0. */
export function hasStarted(c: Pick<Commitment, 'taskId' | 'kept' | 'percentComplete'>, starts: ReadonlyMap<string, string>, today: string): boolean {
  if (c.kept || c.percentComplete > 0) return true;
  const start = starts.get(c.taskId);
  return start !== undefined && start <= today;
}

/** A started commitment that is not done and at risk, late or at risk by its most serious reason. `dated`: for the sponsor. */
export function stuckAs(c: Pick<Commitment, 'kept' | 'reasons'>, dated = false): 'late' | 'atRisk' | null {
  if (c.kept) return null;
  const reasons = dated ? c.reasons.filter((r) => DATED.includes(r)) : c.reasons;
  if (reasons.length === 0) return null;
  return reasons.some((r) => LATE.includes(r)) ? 'late' : 'atRisk';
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
    if (!hasStarted(c, starts, today)) {
      counts.later += 1;
      const start = starts.get(c.taskId);
      if (start && (firstStart === null || start < firstStart)) firstStart = start;
      continue;
    }
    if (c.kept) {
      counts.done += 1;
      continue;
    }
    const as = stuckAs(c, dated);
    if (as) stuckIds.add(c.taskId);
    counts[as ?? 'moving'] += 1;
  }
  return { counts, started: counts.done + counts.moving + counts.late + counts.atRisk, stuck: counts.late + counts.atRisk, firstStart, stuckIds };
}

/** How many of the commitments that have started are stuck: the work bar's title, on Today and on Run's home. */
export function stuckSentence(m: Messages, locale: Locale, w: WorkState): string {
  const s = m.todayScreen;
  const n = (x: number) => formatNumber(locale, x);
  if (w.started === 0) return w.firstStart ? interpolate(s.nothingStarted, { date: long(locale, w.firstStart) }) : s.noCommitments;
  if (w.stuck === 0) return pluralise(locale, s.moving, w.started, { moving: n(w.counts.moving) });
  return pluralise(locale, s.stuck, w.started, { stuck: n(w.stuck) });
}

/** The Schedule's milestones for the track: planned date, deadline, done, late, and which carries the contract's date. */
export function trackMilestones(
  tasks: readonly { id: string; name: string; milestone: boolean; finish: string; deadline: string | null; status: string; deadlineMissed: boolean }[],
  keyTaskId: string | null,
  today: string,
): TrackMilestone[] {
  return tasks
    .filter((t) => t.milestone)
    .map((t) => {
      const done = t.status === 'done';
      return { id: t.id, name: t.name, date: t.finish, due: t.deadline, done, late: !done && (t.deadlineMissed || t.finish < today), key: t.id === keyTaskId };
    });
}

/** The track's title: how far the key date sits from its contract date, or the next milestone when no milestone carries it. */
export function trackTitle(m: Messages, locale: Locale, key: { name: string; deadline: string; planned: string } | null, milestones: readonly TrackMilestone[]): string {
  const s = m.todayScreen;
  if (milestones.length === 0) return s.trackEmpty;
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

/**
 * A team member's items on the Today ring: each of their own open commitments at risk, until they
 * record a check-in on it today or it is done (docs/spaces-and-registers.md section 4).
 */
export function teamItems(data: Pick<CommitmentsData, 'commitments' | 'myPersonId' | 'today'>): string[] {
  const me = data.myPersonId;
  if (!me) return [];
  return data.commitments
    .filter((c) => !c.kept && c.reasons.length > 0)
    .filter((c) => {
      const mine = c.owners.find((o) => o.personId === me);
      return mine !== undefined && mine.checkedOn !== data.today;
    })
    .map((c) => `commitment:${c.taskId}`);
}

/**
 * A client's or vendor's items: each delivery waiting for their answer, and each of their side's
 * commitments past its date until someone on their side records a check-in on it today.
 */
export function guestItems(party: Pick<PartyData, 'commitments' | 'today'>, deliveries: readonly { id: string }[]): string[] {
  const owed = party.commitments.filter((c) => c.relation === 'owes' && !c.kept && c.overdue && !c.owners.some((o) => o.checkedOn === party.today));
  return [...deliveries.map((d) => `delivery:${d.id}`), ...owed.map((c) => `commitment:${c.taskId}`)];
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

/** The Today sentence: how many things need the person, the same count as the ring's open items. */
export function todaySentence(m: Messages, locale: Locale, open: number): string {
  return open === 0 ? m.overview.nothingWhy : pluralise(locale, m.todayScreen.sentence, open);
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
  return pluralise(locale, s.planGuest, between.length, { open: formatNumber(locale, open.length), sides });
}

/** Plan's sentence for an observer, or someone without a project role: the contract's date and the team. */
export function teamPlanSentence(m: Messages, locale: Locale, finishesOn: string | null, people: number, parties: number): string {
  const s = m.spaceHomes;
  const words = { people: pluralise(locale, s.people, people), parties: pluralise(locale, s.parties, parties) };
  return finishesOn ? interpolate(s.planTeam, { ...words, finish: long(locale, finishesOn) }) : interpolate(s.planTeamNoDate, words);
}
