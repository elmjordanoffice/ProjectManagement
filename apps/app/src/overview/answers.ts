/**
 * The answers Today and the space homes open with, worked out from what the person already reads
 * (docs/redesign.md section 3; docs/spaces-and-registers.md sections 3.2, 4 and 12): the counts of
 * the work bar and their words, the milestones of the track and its title, who waits on the
 * person, the items the Today ring counts and how many of them are handled, and the next dated
 * thing. Kept apart from the screens so each rule can be checked on its own.
 */
import type { WorkCounts, WorkPartKind } from '@almodeer/charts';
import { asksItsOwner, calendarDaysBetween, countsInRing, deliveredOf, placeOf, type Delivered, type DeliveredTo, type Finish, type Place } from '@almodeer/domain';
import { ar, contractDateText, deliveredText, dueDayText, en, expectedText, finishSentence, formatDate, formatNumber, interpolate, pluralise, type Locale, type Messages } from '@almodeer/i18n';
import { briefTitle } from '../commitments/briefWords';
import type { BriefListItem, Commitment, CommitmentsData, PartyData } from '../commitments/data';
import type { DecisionRow } from '../commitments/decisions';
import { owedTo, type OwedTask } from '../commitments/owed';
import type { CalendarRowView, DatesView } from '../living/data';
import { rowTitle } from '../living/words';
import type { DecisionItem } from '../money/data';
import type { PlanSnapshot, PlanTask } from '../plan/data';
import { datesOf, expectedTrack, finishTone } from '../plan/finishDates';
import { day, isolate, joinList } from '../plan/format';
import type { TrackMilestone } from '../visuals';

const long = (locale: Locale, iso: string) => formatDate(locale, `${iso}T00:00:00Z`, 'long');

/** Where a commitment sits on the work bar: one of its parts, or among those that start later. */
export type WorkPlace = WorkPartKind | 'later';

/** The bar's part for each place the one rule gives (`placeOf`, packages/domain/src/trouble.ts). */
const PART: Record<Place, WorkPlace> = { done: 'done', late: 'late', at_risk: 'atRisk', on_track: 'onTrack', later: 'later' };

/** The rule the work bar counts by, and its parts open by. `dated`: for the sponsor, by the dated reasons alone. */
export const workPlace = (c: Pick<Commitment, 'kept' | 'overdue' | 'percentComplete' | 'reasons' | 'start'>, today: string, dated = false): WorkPlace => PART[placeOf(c, today, dated)];

export interface WorkState {
  counts: Required<WorkCounts>;
  started: number;
  /** Late and at risk together. */
  trouble: number;
  /** Those of them at risk that have not begun and are planned to start later. */
  ahead: number;
  /** The first start among the commitments not started yet, for "the first starts on {date}". */
  firstStart: string | null;
  /** Which commitments are late or at risk, so a screen can say who waits on them. */
  troubleIds: Set<string>;
}

/** The work bar's counts: done, on track, late, at risk, and how many start later. */
export function workState(commitments: readonly Commitment[], today: string, dated = false): WorkState {
  const counts = { done: 0, onTrack: 0, late: 0, atRisk: 0, later: 0 };
  const troubleIds = new Set<string>();
  let ahead = 0;
  let firstStart: string | null = null;
  for (const c of commitments) {
    const place = workPlace(c, today, dated);
    counts[place] += 1;
    if (place === 'late' || place === 'atRisk') troubleIds.add(c.taskId);
    if (place === 'atRisk' && c.percentComplete === 0 && c.start > today) ahead += 1;
    if (place === 'later' && (firstStart === null || c.start < firstStart)) firstStart = c.start;
  }
  return { counts, started: counts.done + counts.onTrack + counts.late + counts.atRisk, trouble: counts.late + counts.atRisk, ahead, firstStart, troubleIds };
}

/**
 * The work bar's title: how many of the commitments planned to have started by now are late and how many at
 * risk, or that they are on track, or that all are done. One at risk that is planned to start later is said
 * on its own, since it is not among them.
 */
export function workSentence(m: Messages, locale: Locale, w: WorkState): string {
  const s = m.todayScreen;
  const { done, onTrack, late, later } = w.counts;
  const atRisk = w.counts.atRisk - w.ahead;
  const begun = done + onTrack + late + atRisk;
  const said = (): string => {
    if (begun === 0) return w.firstStart ? interpolate(s.nothingStarted, { date: long(locale, w.firstStart) }) : s.noCommitments;
    if (done === begun) return pluralise(locale, later + w.ahead > 0 ? s.work.startedDone : s.work.allDone, done);
    if (begun === 1) return s.work.one[late ? 'late' : atRisk ? 'atRisk' : 'onTrack'];
    const lateText = pluralise(locale, s.work.late, late);
    let parts = pluralise(locale, s.work.onTrack, onTrack);
    if (late && atRisk) parts = pluralise(locale, s.work.lateAndRisk, atRisk, { late: lateText });
    else if (late) parts = lateText;
    else if (atRisk) parts = pluralise(locale, s.work.atRisk, atRisk);
    return pluralise(locale, s.work.of, begun, { parts });
  };
  return w.ahead > 0 ? `${said()} ${pluralise(locale, s.work.ahead, w.ahead)}` : said();
}

/**
 * Run's sentence (docs/spaces-and-registers.md section 3.2): the work bar's title, then how many people
 * wait on the reader's own late or at-risk commitments. With nobody waiting the second clause is left out,
 * so the sponsor, who owns nothing, and anyone else nobody waits on read the first part alone.
 */
export function runSentence(m: Messages, locale: Locale, w: WorkState, waiting: number): string {
  const work = workSentence(m, locale, w);
  if (waiting === 0) return work;
  return pluralise(locale, m.spaceHomes.runWaiting, waiting, { sentence: work.replace(/[.。]$/, '') });
}

/**
 * The Schedule's milestones as the team's track draws them, the same as the sponsor's (`milestoneDates`,
 * docs/architecture.md section 3.19): a done one on the day it was done, an open one on the day it is
 * expected with what that rests on, its due date, and the second date while the contract gives two.
 */
export function trackMilestones(plan: Pick<PlanSnapshot, 'today' | 'keyDate'> & { tasks: readonly PlanTask[] }, finish: Finish | null): TrackMilestone[] {
  return expectedTrack(plan.tasks.filter((t) => t.milestone).map((t) => ({ id: t.id, name: t.name, key: t.id === plan.keyDate?.taskId, ...datesOf(t, plan, finish) })));
}

/**
 * The track's title: when the project finishes, each date with what it rests on and its distance from the
 * contract date, or for a finished one the day it finished (`finishSentence`). When no milestone carries the
 * contract's date, or its finish is not at hand, the next milestone and when it is expected.
 */
export function trackTitle(m: Messages, locale: Locale, finish: Finish | null, milestones: readonly TrackMilestone[]): string {
  const s = m.todayScreen;
  if (milestones.length === 0) return s.trackEmpty;
  if (finish?.key) return finishSentence(locale, finish);
  const next = milestones.filter((x): x is TrackMilestone & { date: string } => !x.done && !x.delivered && x.date !== null).sort((a, b) => a.date.localeCompare(b.date))[0];
  const expected = next ? expectedText(locale, { restToPlan: next.restToPlan ?? null, atPace: next.atPace ?? null }) : null;
  if (next && expected) return interpolate(s.trackNext, { name: next.name, expected });
  return pluralise(locale, m.visuals.milestones.summary, milestones.length, { done: formatNumber(locale, milestones.filter((x) => x.done).length) });
}

/**
 * What Today's project card says about the contract date: when the project finished and how far from that date,
 * the days to it or past it, or neither. A reader with no forecast (a client, a vendor, the organisation's
 * leaders) has `keyDate` instead, whether the date's milestone is done; with that unknown to them, no days past
 * are counted, since the project may have finished. Nor are they while that milestone is delivered and waits for
 * its party (E168): how late it was stopped that day.
 */
export function cardFinish(
  finish: Finish | null,
  keyDate: { done: boolean; doneOn: string | null; deliveredOn?: string; deliveredTo?: DeliveredTo } | null,
  contractOn: string | null,
  today: string,
): { says: 'finished'; on: string | null; days: number | null } | { says: 'delivered'; delivered: Delivered } | { says: 'days' } | { says: 'nothing' } {
  if (finish?.finished) return { says: 'finished', ...finish.finished };
  if (!finish && keyDate?.done) return { says: 'finished', on: keyDate.doneOn, days: keyDate.doneOn && contractOn ? calendarDaysBetween(contractOn, keyDate.doneOn) : null };
  if (finish?.delivered) return { says: 'delivered', delivered: finish.delivered };
  if (!finish && keyDate?.deliveredOn) return { says: 'delivered', delivered: deliveredOf({ status: 'not_started', deliveredOn: keyDate.deliveredOn, deliveredTo: keyDate.deliveredTo, dates: contractOn ? [contractOn] : [] })! };
  return !finish && !keyDate && contractOn !== null && contractOn < today ? { says: 'nothing' } : { says: 'days' };
}

/**
 * The status strip's first fact: the contract's date and when the project is expected to finish, each date
 * with what it rests on, coloured by the dates it names (`finishTone`); for a finished one the day it was
 * done. The contract's date alone where no milestone carries it, or its finish is not at hand.
 */
export function keyDateFact(m: Messages, locale: Locale, finish: Finish | null, finishesOn: string | null): { label: string; tone?: ReturnType<typeof finishTone> } | null {
  const o = m.overview;
  if (!finish?.key || !finish.contract) return finishesOn ? { label: interpolate(o.stripContract, { date: day(locale, finishesOn) }) } : null;
  const words = { name: finish.key.name, due: day(locale, finish.contract.date) };
  const tone = finishTone(finish);
  if (finish.finished) return { label: finish.finished.on ? interpolate(o.stripKeyDone, { ...words, done: day(locale, finish.finished.on) }) : interpolate(o.stripKeyDoneNoDay, words), tone };
  if (finish.delivered) return { label: interpolate(m.visuals.withWord, { text: interpolate(m.plan.keyDue, { name: words.name, date: words.due }), word: deliveredText(locale, finish.delivered, { length: 'medium' }) }), tone };
  const expected = expectedText(locale, { restToPlan: finish.restToPlan?.on ?? null, atPace: finish.oneDate ? null : (finish.atPace?.on ?? null) }, 'medium');
  return { label: expected ? interpolate(o.stripKey, { ...words, expected }) : interpolate(m.plan.keyDue, { name: words.name, date: words.due }), tone };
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

/** Where one of Today's items opens: a page, a task's sheet, the people prompts, or a part of Today itself. */
export type TodayTarget = { href: string } | { task: string } | { seek: string };

/** One thing that needs the person today: the key the ring keeps for it, its words and where it opens, if anywhere. */
export interface TodayItem {
  key: string;
  label: string;
  detail?: string;
  target: TodayTarget | null;
}

/** Where the client's deliveries waiting for their answer sit on Today, so an item can bring them into view. */
export const WAITING_ID = 'waiting-for-your-answer';

/** The managers' items: each row of "Waiting for your decision" that counts (`countsInRing`), opening where its card opens. */
export function decisionItems(rows: readonly DecisionRow[]): TodayItem[] {
  return rows
    .filter((r) => countsInRing(r.kind))
    .map((r) => ({
      key: `row:${r.key}`,
      label: r.label,
      detail: r.hint,
      target: r.task ? { task: r.task } : r.href ? { href: r.href as string } : null,
    }));
}

/**
 * A team member's items on the Today ring: each of their own open commitments late or at risk that can
 * start, until they record a check-in on it today or it is done (docs/spaces-and-registers.md section 4).
 */
export function teamItems(m: Messages, data: Pick<CommitmentsData, 'commitments' | 'myPersonId' | 'today'>): TodayItem[] {
  const me = data.myPersonId;
  if (!me) return [];
  return data.commitments
    .filter(asksItsOwner)
    .filter((c) => {
      const mine = c.owners.find((o) => o.personId === me);
      return mine !== undefined && mine.checkedOn !== data.today;
    })
    .map((c) => ({ key: `commitment:${c.taskId}`, label: c.name, detail: m.riskReasons[c.reasons[0]!], target: { task: c.taskId } }));
}

/**
 * A client's or vendor's items: each delivery waiting for their answer, and each of their side's
 * late commitments until someone on their side records a check-in on it today. One that waits for earlier
 * work is not late to them (`partyWaitOf`), so nothing is asked of them.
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
 * none open but `setUp` things offered below it to set up (the setup step, the contract to read, the
 * rehearsal offer), it counts those, so "Nothing needs you today." never sits above a button asking for
 * something. "Nothing is late" is said only when `late`, the project's own count, was read and is 0; with
 * something late, or the count unread (null), a manager reads that nothing waits for their decision. A
 * client or vendor has nothing to set up and reads that nothing waits for them.
 */
export function todaySentence(m: Messages, locale: Locale, open: number, rest: { role: 'manages' | 'team' | 'guest' | 'other'; setUp?: number; late: number | null }): string {
  if (open > 0) return pluralise(locale, m.todayScreen.sentence, open);
  if (rest.role === 'guest') return m.todayScreen.guestNothing;
  const setUp = rest.setUp ?? 0;
  if (rest.late === 0) return setUp > 0 ? pluralise(locale, m.todayScreen.setUp, setUp) : m.overview.nothingWhy;
  if (setUp > 0) return pluralise(locale, m.todayScreen.setUpNoDecision, setUp);
  return rest.role === 'manages' ? m.todayScreen.noDecision : m.overview.nothingWhy;
}

/** A dated thing coming: a contract date, a meeting, or a decision to make, to be answered by the sponsor, or to look back on. */
export interface Dated {
  id: string;
  /** ISO date. */
  date: string;
  title: string;
  /** What its day is; a meeting's when left out. */
  kind?: 'due' | 'decide' | 'sponsor' | 'lookBack';
  /** The contract's second date, while it gives two. */
  other?: string | null;
}

/** What the card reads; a list not read yet, or that did not load, is undefined and never taken for empty. */
export interface ComingSources {
  dates: Pick<DatesView, 'groups'> | undefined;
  briefs: readonly BriefListItem[] | undefined;
  decisions: readonly Pick<DecisionItem, 'id' | 'question' | 'status' | 'askedOfSponsor' | 'decideBy' | 'lookBackOn' | 'outcome'>[] | undefined;
}

/** A contract date of the calendar as the card says it: what it is of, and the second date while the contract gives two. */
function dueItem(m: Messages, row: CalendarRowView, id: string): Dated | null {
  const o = row.occurrence;
  if (!o?.on) return null;
  return { id, date: o.on, title: rowTitle(m, row), kind: 'due', other: o.candidates?.find((c) => c.date !== o.on)?.date ?? null };
}

/** The contract's dates not yet met, the meetings with a brief, and the decisions with a day to them. */
export function comingItems(m: Messages, locale: Locale, { dates, briefs, decisions }: ComingSources): Dated[] {
  const rows = dates ? [...dates.groups.coming_up, ...dates.groups.later, ...dates.groups.when_it_happens] : [];
  return [
    ...rows.flatMap((row, i) => (row.occurrence?.mark ? [] : (dueItem(m, row, `date:${i}:${row.occurrence?.on}`) ?? []))),
    ...(briefs ?? []).flatMap((b): Dated[] => (b.past ? [] : [{ id: `brief:${b.id}`, date: b.meetsOn, title: briefTitle(locale, m, b) }])),
    ...(decisions ?? []).flatMap((d): Dated[] => {
      const title = d.question.trim().replace(/[.。]$/, '');
      if (d.status === 'open') return d.decideBy ? [{ id: `decision:${d.id}`, date: d.decideBy, title, kind: d.askedOfSponsor ? 'sponsor' : 'decide' }] : [];
      return d.lookBackOn && d.outcome === null ? [{ id: `decision:${d.id}`, date: d.lookBackOn, title, kind: 'lookBack' }] : [];
    }),
  ];
}

/** What the coming week holds none of, once all three lists were read; null while any was not. */
export const noneThisWeek = (m: Messages, { dates, briefs, decisions }: ComingSources): string | null => (dates && briefs && decisions ? m.todayScreen.nextNoneThisWeek : null);

/** The contract dates gone by and not marked, apart from what is coming: the one there is by its name, or how many. */
export function passedLine(m: Messages, locale: Locale, rows: readonly CalendarRowView[]): string | null {
  const only = rows.length === 1 ? dueItem(m, rows[0]!, 'passed') : null;
  if (rows.length === 0) return null;
  const what = only ? interpolate(m.todayScreen.nextPassedOne, { what: isolate(locale, only.title), date: dueWords(locale, only) }) : pluralise(locale, m.todayScreen.nextPassedMany, rows.length);
  return interpolate(m.todayScreen.nextPassed, { heading: m.dates.passed, what });
}

const dueWords = (locale: Locale, d: Dated): string => contractDateText(locale, { due: d.date, other: d.other ? { date: d.other } : null });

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
  const what = isolate(locale, next.title);
  const kind = next.kind ?? 'meeting';
  if (next.date === today) return interpolate(s.nextToday[kind], { what });
  return interpolate(s.nextTitle[kind], { what, date: kind === 'due' ? dueWords(locale, next) : long(locale, next.date) });
}

/** Plan's sentence for a client's or vendor's representative, who reads no Schedule: how many of the commitments between their side and ours are still open. */
export function guestPlanSentence(m: Messages, locale: Locale, party: Pick<PartyData, 'commitments' | 'partyName' | 'today'>): string | null {
  const s = m.spaceHomes;
  const between = party.commitments.filter((c) => c.relation === 'owes' || c.relation === 'owed');
  const us = between.find((c) => c.relation === 'owed')?.owners[0]?.partyName;
  if (!party.partyName || !us) return null;
  const sides = joinList(locale, [isolate(locale, party.partyName), isolate(locale, us)]);
  const open = between.filter((c) => !c.kept);
  if (open.length === 0) return interpolate(s.planGuestDone, { sides });
  const count = pluralise(locale, open.length === 1 ? s.planGuestOne : s.planGuest, between.length, { open: formatNumber(locale, open.length), sides });
  const dated = open.filter((c): c is typeof c & { due: string } => !!c.due).sort((a, b) => a.due.localeCompare(b.due) || a.name.localeCompare(b.name));
  const date = (c: (typeof dated)[number]) => dueDayText(locale, c.due, c.otherDue);
  // First what has passed its date and is not done; their own work that waits for ours is not among it (`overdue`).
  const passed = dated.filter((c) => c.overdue);
  const first = passed[0];
  const late = first
    ? pluralise(locale, s.planGuestPassed, passed.length, { name: first.name, when: interpolate(first.agreed ? s.planGuestWasAgreed : s.planGuestWasDue, { date: date(first) }) })
    : null;
  // Then the open one due soonest from today on; one whose date has passed, or with no date yet, is never the next.
  const next = dated.find((c) => c.due >= party.today && !c.delivered);
  return [count, late, next ? interpolate(next.agreed ? s.planGuestNextAgreed : s.planGuestNext, { name: next.name, date: date(next) }) : null].filter((x) => x !== null).join(' ');
}

/** Plan's sentence for an observer, or someone without a project role: the contract's date and the team. */
export function teamPlanSentence(m: Messages, locale: Locale, finishesOn: string | null, people: number, parties: number): string {
  const s = m.spaceHomes;
  const words = { parties: pluralise(locale, s.parties, parties) };
  return finishesOn ? pluralise(locale, s.planTeam, people, { ...words, finish: long(locale, finishesOn) }) : pluralise(locale, s.planTeamNoDate, people, words);
}

/**
 * Plan's sentence for those who read the Schedule (docs/spaces-and-registers.md section 3.2): how
 * many of the plan's tasks owed to the client are still open, and how many of those no one owns yet, then the day the contract sets for the key
 * date. When it is expected, or that it is done, is the timeline's to say under it. Null when there is
 * neither a client nor a key date to speak of.
 */
export function ownedPlanSentence(
  m: Messages,
  locale: Locale,
  input: {
    client: { id: string; name: string } | null;
    tasks: readonly OwedTask[];
    finish: Pick<Finish, 'key' | 'contract' | 'finished'> | null;
  },
): string | null {
  const s = m.spaceHomes;
  const { client, finish } = input;
  const parts: string[] = [];
  if (client) {
    const name = isolate(locale, client.name);
    const { all, open, unowned } = owedTo(input.tasks, client.id);
    if (all.length === 0) parts.push(interpolate(s.planNothingOwed, { client: name }));
    else if (open.length === 0) parts.push(interpolate(s.planOwedDone, { client: name }));
    else if (unowned.length === all.length) parts.push(pluralise(locale, s.planOwedNoOwner, all.length, { client: name }));
    else {
      parts.push(pluralise(locale, open.length === 1 ? s.planOwedOne : s.planOwed, all.length, { open: formatNumber(locale, open.length), client: name }));
      if (unowned.length > 0) parts.push(pluralise(locale, unowned.length === open.length ? s.planNoneOwned : s.planSomeUnowned, unowned.length));
    }
  }
  if (finish?.key && finish.contract && !finish.finished) parts.push(interpolate(s.planKeyDue, { key: isolate(locale, finish.key.name), due: long(locale, finish.contract.date) }));
  return parts.length > 0 ? parts.join(' ') : null;
}
