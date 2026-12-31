/**
 * The rehearsal room's signs (docs/foresight.md section 7.2): fixed checks over the project's records,
 * each with its facts and sources and a fixed set of things to change. A sign holds only when its facts
 * do. Code finds them; Deputy only joins them into ways to fail (packages/ai/src/rehearsal.ts), and code
 * orders those ways by how close each is to happening, never by a chance (E98).
 *
 * Nothing here judges a person. `one_person_many_critical` names the person the plan already shows the
 * managers, and is about cover: "If {name} is away, {n} critical tasks wait."
 */
import { moveUnfinishedWork, type Calendar, type MoveResult } from '@almodeer/schedule';
import type { AgileEvidence } from './agile/likelySchedule';
import { calendarFor, leadingPlanOf, moveInputOf, unlinkedAmong, type FinishForecast, type ScheduleEvidence } from './forecast';
import { contractDatesOf } from './status';

export const SIGN_KEYS = [
  'party_task_on_critical_path',
  'no_room_before_date',
  'penalty_on_tight_date',
  'assumption_under_critical_task',
  'dependency_soon',
  'two_dates',
  'holidays_missing',
  'acceptance_without_silence_rule',
  'one_person_many_critical',
  'lesson_offered',
  'outside_view',
  'forecast_after_date',
] as const;
export type SignKey = (typeof SIGN_KEYS)[number];

/** The thresholds of section 7.2. */
export const SIGN_THRESHOLDS = {
  /** A task within this many working days of the critical path counts as on it, for a party's task. */
  nearCritical: 5,
  /** A contract date's milestone finishing fewer working days than this before it has no room. */
  room: 10,
  /** A dependency needed within this many working days, or past its date, is soon. */
  dependencySoon: 15,
  /** Unfinished critical tasks on one person from which their cover is a sign. */
  onePerson: 3,
} as const;

/** Where a sign's facts come from, as the page opens them. Never a quote. */
export interface SignSource {
  kind: 'task' | 'entry' | 'fact' | 'passage' | 'lesson' | 'forecast' | 'outside_view';
  id: string | null;
  /** How the source reads in a list: a task's name, "A3", "Clause 1.3". */
  label: string;
}

/**
 * A sign's facts: what its words say and the records it rests on. `taskIds` and `entryIds` are the
 * records a draft risk made from it is linked to. Every field a sign's words read is here.
 */
export interface SignFacts {
  taskIds?: string[];
  entryIds?: string[];
  task?: string;
  party?: string;
  /** A contract date, a needed-by or verify-by date, or the date a sign is about. */
  date?: string;
  source?: string;
  /** If the rest goes to plan. */
  finish?: string;
  workingDays?: number;
  side?: 'before' | 'on' | 'after';
  penalty?: string;
  title?: string;
  number?: string;
  altDate?: string;
  altSource?: string;
  keyDate?: string;
  days?: number;
  name?: string;
  count?: number;
  project?: string;
  finished?: number;
  after?: number;
  likely?: string;
  past?: boolean;
}

export interface RehearsalSign {
  key: SignKey;
  facts: SignFacts;
  sources: SignSource[];
}

/** A What if change a thing to change matches (section 6.2), with the record it points at. */
export type TryChange =
  | { kind: 'duration'; taskId: string }
  | { kind: 'start'; taskId: string }
  | { kind: 'dependency'; entryId: string; taskId: string | null; on: string | null }
  | { kind: 'assumption'; entryId: string; taskId: string }
  | { kind: 'side_by_side'; taskId: string }
  | { kind: 'days_off' }
  | { kind: 'base'; base: 'pace' };
export const TRY_KINDS = ['duration', 'start', 'dependency', 'assumption', 'side_by_side', 'days_off', 'base'] as const satisfies readonly TryChange['kind'][];
export type TryKind = (typeof TRY_KINDS)[number];

/** The same change once the plan has said which work to start, and beside what: the one the rehearsal room draws, exactly. */
export type TryExactly = { kind: 'overlap'; linkId: string; fromTaskId: string; percent: number };

/** The fixed things to change of each sign (section 7.2), by key; their words are in the app's messages. */
export const SIGN_OPTIONS: Readonly<Record<SignKey, readonly { key: string; tries?: TryKind }[]>> = {
  party_task_on_critical_path: [{ key: 'agree_dates_in_writing' }, { key: 'second_reviewer' }, { key: 'start_unblocked_work', tries: 'side_by_side' }],
  no_room_before_date: [{ key: 'side_by_side', tries: 'side_by_side' }, { key: 'move_by_change_request', tries: 'duration' }, { key: 'raise_with_sponsor' }],
  penalty_on_tight_date: [{ key: 'try_penalty_readings', tries: 'duration' }, { key: 'risk_with_response' }],
  assumption_under_critical_task: [{ key: 'verify_now' }, { key: 'plan_if_wrong', tries: 'assumption' }],
  dependency_soon: [{ key: 'ask_for_word' }, { key: 'hold_task', tries: 'dependency' }],
  two_dates: [{ key: 'ask_which_governs' }],
  holidays_missing: [{ key: 'enter_holidays' }, { key: 'try_holidays', tries: 'days_off' }],
  acceptance_without_silence_rule: [{ key: 'ask_silence_rule' }, { key: 'plan_chase' }],
  one_person_many_critical: [{ key: 'share_knowledge' }, { key: 'plan_cover' }, { key: 'try_side_by_side', tries: 'side_by_side' }],
  lesson_offered: [{ key: 'make_risk' }, { key: 'try_effect', tries: 'duration' }],
  outside_view: [{ key: 'hold_time_back' }],
  forecast_after_date: [{ key: 'try_options', tries: 'base' }, { key: 'prepare_sponsor' }],
};

/** The What if change a sign's fixed option matches, pointing at the sign's own records; null when it has none to point at. */
export function tryChangeFor(sign: RehearsalSign, kind: TryKind): TryChange | null {
  const task = sign.facts.taskIds?.[0] ?? null;
  const entry = sign.facts.entryIds?.[0] ?? null;
  switch (kind) {
    case 'duration':
    case 'start':
    case 'side_by_side':
      return task ? { kind, taskId: task } : null;
    case 'dependency':
      return sign.key === 'dependency_soon' && entry ? { kind, entryId: entry, taskId: task, on: sign.facts.date ?? null } : null;
    case 'assumption':
      return sign.key === 'assumption_under_critical_task' && entry && task ? { kind, entryId: entry, taskId: task } : null;
    case 'days_off':
      return sign.key === 'holidays_missing' ? { kind } : null;
    case 'base':
      return { kind, base: 'pace' };
  }
}

/** The first What if change a sign's fixed options match, for "Try it in What if…" on the sign. */
export function signTry(sign: RehearsalSign): TryChange | null {
  for (const o of SIGN_OPTIONS[sign.key]) {
    if (!o.tries) continue;
    const change = tryChangeFor(sign, o.tries);
    if (change) return change;
  }
  return null;
}

const WEEK_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  'أسبوع': 1, 'أسبوعين': 2, 'أسبوعان': 2, 'ثلاثة': 3, 'أربعة': 4, 'خمسة': 5, 'ستة': 6, 'سبعة': 7, 'ثمانية': 8, 'تسعة': 9, 'عشرة': 10,
};

/**
 * How many weeks a lesson's title says something took, in English or Arabic, in digits or in words up
 * to twelve: "Hosting approval took seven weeks, not ten working days." is 7. Null when it names none.
 */
export function lessonWeeks(title: string): number | null {
  const digits = (s: string) => Number(s.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))));
  const en = /\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+weeks?\b/i.exec(title);
  if (en) return /^\d+$/.test(en[1]!) ? digits(en[1]!) : WEEK_WORDS[en[1]!.toLowerCase()]!;
  if (/(^|\s)(أسبوعين|أسبوعان)(?=$|[\s،.])/.test(title)) return 2;
  const ar = /(^|\s)([0-9٠-٩]{1,2}|ثلاثة|أربعة|خمسة|ستة|سبعة|ثمانية|تسعة|عشرة)\s+(أسابيع|أسبوعًا)/.exec(title);
  if (ar) return /^[0-9٠-٩]+$/.test(ar[2]!) ? digits(ar[2]!) : WEEK_WORDS[ar[2]!]!;
  return null;
}

/**
 * The What if change a way's "Try it in What if…" opens (section 7.4). A dependency's sign
 * sets its arrival on the date it is needed by, which moves nothing; when the way also rests on another
 * project's lesson that says how many weeks the same wait took, the dependency arrives that many weeks
 * after it is needed, so the scenario shows what the way warns of. Anything else is the change as found.
 */
export function wayTry(change: TryChange | null, signs: readonly RehearsalSign[]): TryChange | null {
  if (!change || change.kind !== 'dependency' || !change.on) return change;
  const weeks = signs.filter((s) => s.key === 'lesson_offered').map((s) => lessonWeeks(s.facts.title ?? '')).find((w): w is number => w !== null);
  if (!weeks) return change;
  const on = new Date(`${change.on}T00:00:00Z`);
  on.setUTCDate(on.getUTCDate() + weeks * 7);
  return { ...change, on: on.toISOString().slice(0, 10) };
}

/**
 * The address "Try it in What if…" opens: What if's new scenario, Plan → What if…
 * (`/plan/what-if/new`, on the project the app is open on, as every Plan page), with its name, the
 * matching change of section 6.2 and the record it points at (`change`, `task`, `entry`, `on`, and
 * `base` for "At the pace so far"; `link`, `from` and `share` for one piece of work beside another), and the way or sign it was tried from (`rehearsal`), on whose
 * answer the scenario is kept once a manager saves it.
 */
export function tryHref(name: string, change: TryChange | TryExactly | null, item: string | null = null): string {
  // A scenario's name, as What if's are: the way's or sign's words without their full stop.
  const q = new URLSearchParams({ name: name.trim().replace(/\.$/, '').slice(0, 80) });
  if (change) {
    q.set('change', change.kind);
    if ('taskId' in change && change.taskId) q.set('task', change.taskId);
    if ('entryId' in change) q.set('entry', change.entryId);
    if (change.kind === 'dependency' && change.on) q.set('on', change.on);
    if (change.kind === 'base') q.set('base', change.base);
    if (change.kind === 'overlap') {
      q.set('link', change.linkId);
      q.set('from', change.fromTaskId);
      q.set('share', String(change.percent));
    }
  }
  if (item) q.set('rehearsal', item);
  return `/plan/what-if/new?${q.toString()}`;
}

// ---------------------------------------------------------------------------------------------
// Finding the signs
// ---------------------------------------------------------------------------------------------

/** What the signs read, as the server gathers it for a manager: the records they rest on, nothing about how people have done. */
export interface RehearsalInput {
  today: string;
  schedule: ScheduleEvidence;
  /** Its sprints, releases and backlog, for a project that has them (`StatusEvidence.agile`). */
  agile?: AgileEvidence;
  forecast: FinishForecast;
  /** Who each task is assigned to, and their side. */
  assignees: readonly { taskId: string; personId: string; name: string; partyName: string; ourSide: boolean }[];
  /** Confirmed delay penalties, with the clause they come from. */
  penalties: readonly { id: string; label: string }[];
  /** Open, confirmed assumptions, with the tasks they rest on. */
  assumptions: readonly { id: string; label: string; title: string; confirmBy: string | null; taskIds: readonly string[] }[];
  /** Open, confirmed dependencies, with the tasks that need them, and whether any update was recorded since they were raised. */
  dependencies: readonly { id: string; label: string; title: string; neededBy: string | null; updated: boolean; taskIds: readonly string[] }[];
  /** A confirmed fact or a passage that leaves public holidays out of working days. */
  holidaysRule: { kind: 'fact' | 'passage'; id: string; label: string } | null;
  /** The confirmed review periods for what is delivered to a party, and whether a confirmed rule says what silence means. */
  reviewPeriods: readonly { id: string; label: string; days: number | null }[];
  silenceRule: boolean;
  /** Lessons of other projects offered here and not answered "Not for this project". */
  lessons: readonly { id: string; title: string; project: string }[];
  /** The outside view (section 5.6), when it exists: finished projects of the same approach, and those after their first baseline. */
  outsideView: { finished: number; after: number } | null;
}

const isLeaf = (moved: MoveResult, id: string) => moved.after.tasks.some((t) => t.id === id && !t.summary);

/** The tier a sign's closeness is read from (E98): already past a date first, then on the critical path, then from another project, then the rest. */
export function signTier(sign: RehearsalSign): number {
  if (sign.facts.past || sign.facts.side === 'after') return 0;
  switch (sign.key) {
    case 'forecast_after_date':
      return 0;
    case 'party_task_on_critical_path':
    case 'no_room_before_date':
    case 'penalty_on_tight_date':
    case 'assumption_under_critical_task':
    case 'one_person_many_critical':
      return 1;
    case 'lesson_offered':
    case 'outside_view':
      return 2;
    default:
      return 3;
  }
}

/** The soonest date a sign speaks of, for ties. */
export function signDate(sign: RehearsalSign): string {
  const f = sign.facts;
  return [f.date, f.finish, f.altDate, f.keyDate, f.likely].filter((d): d is string => Boolean(d)).sort()[0] ?? '9999-12-31';
}

const bySoonest = (a: RehearsalSign, b: RehearsalSign) => signTier(a) - signTier(b) || signDate(a).localeCompare(signDate(b)) || SIGN_KEYS.indexOf(a.key) - SIGN_KEYS.indexOf(b.key);

/** Every sign that holds, the closest first. */
export function findSigns(input: RehearsalInput): RehearsalSign[] {
  const { schedule, today, forecast } = input;
  const calendar: Calendar = calendarFor(schedule);
  const signs: RehearsalSign[] = [];
  if (schedule.tasks.length === 0) return lessonsAndOutside(input).sort(bySoonest);
  const moved = moveUnfinishedWork(moveInputOf(schedule, today, calendar));
  const byId = new Map(schedule.tasks.map((t) => [t.id, t]));
  const after = new Map(moved.after.tasks.map((t) => [t.id, t]));
  const unfinished = (id: string) => (byId.get(id)?.percentComplete ?? 0) < 100;
  const critical = (id: string) => isLeaf(moved, id) && unfinished(id) && (after.get(id)?.totalSlack ?? Infinity) <= 0;
  const taskSource = (id: string): SignSource => ({ kind: 'task', id, label: byId.get(id)?.name ?? '' });

  // A task owned by another party on or near the critical path.
  const people = new Map<string, typeof input.assignees>();
  for (const a of input.assignees) people.set(a.taskId, [...(people.get(a.taskId) ?? []), a]);
  for (const t of moved.after.tasks) {
    if (t.summary || !unfinished(t.id) || t.duration === 0) continue;
    const owners = people.get(t.id) ?? [];
    if (owners.length === 0 || owners.some((o) => o.ourSide)) continue;
    if (t.totalSlack > SIGN_THRESHOLDS.nearCritical) continue;
    signs.push({
      key: 'party_task_on_critical_path',
      facts: { taskIds: [t.id], task: byId.get(t.id)!.name, party: owners[0]!.partyName, finish: t.finish, workingDays: Math.max(0, t.totalSlack) },
      sources: [taskSource(t.id)],
    });
  }

  // A contract date's milestone with no room before it, or after it. One that no work leads to stands on its date whatever the plan does, which says nothing of its room.
  const tight: string[] = [];
  const dated = schedule.tasks.flatMap((t) => {
    const [counted] = contractDatesOf({ ...t, summary: !isLeaf(moved, t.id) });
    return counted && unfinished(t.id) ? [{ t, counted }] : [];
  });
  const unlinked = unlinkedAmong(dated.map(({ t }) => t.id), schedule, leadingPlanOf(schedule, input.agile));
  for (const { t, counted } of dated) {
    if (unlinked.has(t.id)) continue;
    const finish = after.get(t.id)!.finish;
    const room = calendar.workdaysBetween(finish, counted.date);
    if (finish <= counted.date && room >= SIGN_THRESHOLDS.room) continue;
    tight.push(t.id);
    const side = finish > counted.date ? 'after' : finish === counted.date ? 'on' : 'before';
    signs.push({
      key: 'no_room_before_date',
      facts: { taskIds: [t.id], task: t.name, date: counted.date, source: counted.source ?? undefined, finish, side, workingDays: Math.abs(room), past: counted.date < today },
      sources: [taskSource(t.id)],
    });
  }

  // A confirmed delay penalty on a tight milestone: the key date's, which the delay penalty is read against.
  const key = forecast.key?.taskId ?? null;
  if (key && tight.includes(key)) {
    for (const p of input.penalties) {
      signs.push({
        key: 'penalty_on_tight_date',
        facts: { taskIds: [key], task: byId.get(key)!.name, date: byId.get(key)!.deadline ?? undefined, penalty: p.label, finish: after.get(key)!.finish },
        sources: [taskSource(key), { kind: 'fact', id: p.id, label: p.label }],
      });
    }
  }

  // An open assumption resting on a critical task.
  for (const a of input.assumptions) {
    const on = a.taskIds.find(critical);
    if (!on) continue;
    signs.push({
      key: 'assumption_under_critical_task',
      facts: { entryIds: [a.id], taskIds: [on], title: a.title, number: a.label, task: byId.get(on)!.name, date: a.confirmBy ?? undefined, past: a.confirmBy !== null && a.confirmBy < today },
      sources: [{ kind: 'entry', id: a.id, label: a.label }, taskSource(on)],
    });
  }

  // An open dependency needed soon, or past its date, with nothing recorded since it was raised.
  for (const d of input.dependencies) {
    if (!d.neededBy || d.updated) continue;
    const left = calendar.workdaysBetween(today, d.neededBy);
    if (left > SIGN_THRESHOLDS.dependencySoon) continue;
    signs.push({
      key: 'dependency_soon',
      facts: { entryIds: [d.id], taskIds: d.taskIds.filter((id) => byId.has(id)).slice(0, 3), title: d.title, number: d.label, date: d.neededBy, workingDays: Math.abs(left), past: d.neededBy < today },
      sources: [{ kind: 'entry', id: d.id, label: d.label }, ...d.taskIds.filter((id) => byId.has(id)).slice(0, 3).map(taskSource)],
    });
  }

  // A milestone the contract gives two dates for, still open with the client.
  for (const t of schedule.tasks) {
    if (!t.altDeadline || !t.deadline || t.altDeadline === t.deadline || !unfinished(t.id)) continue;
    signs.push({
      key: 'two_dates',
      facts: { taskIds: [t.id], task: t.name, date: t.deadline, source: t.deadlineSource ?? undefined, altDate: t.altDeadline, altSource: t.altDeadlineSource ?? undefined },
      sources: [taskSource(t.id)],
    });
  }

  // Working days leave out public holidays, and the calendar has none between today and the key date.
  const keyDate = forecast.earliest ?? schedule.finishesOn;
  if (input.holidaysRule && keyDate && !calendar.holidays.some((h) => h >= today && h <= keyDate)) {
    signs.push({ key: 'holidays_missing', facts: { source: input.holidaysRule.label, keyDate }, sources: [input.holidaysRule] });
  }

  // A review period for what is owed to a party, and no confirmed rule for what silence means.
  const owed = schedule.tasks.filter((t) => t.owedToParty && unfinished(t.id));
  if (!input.silenceRule && owed.length > 0) {
    for (const r of input.reviewPeriods) {
      signs.push({ key: 'acceptance_without_silence_rule', facts: { source: r.label, days: r.days ?? undefined, taskIds: owed.slice(0, 1).map((t) => t.id) }, sources: [{ kind: 'fact', id: r.id, label: r.label }] });
    }
  }

  // Three or more unfinished critical tasks on one person: about cover, never about how they have done.
  // A milestone is a moment, not work that waits for someone, so it is not counted.
  const onPerson = new Map<string, { name: string; tasks: string[] }>();
  for (const a of input.assignees) {
    if (!critical(a.taskId) || byId.get(a.taskId)?.duration === 0) continue;
    const entry = onPerson.get(a.personId) ?? { name: a.name, tasks: [] };
    if (!entry.tasks.includes(a.taskId)) entry.tasks.push(a.taskId);
    onPerson.set(a.personId, entry);
  }
  for (const [, p] of [...onPerson].sort(([a], [b]) => a.localeCompare(b))) {
    if (p.tasks.length < SIGN_THRESHOLDS.onePerson) continue;
    const ordered = moved.after.tasks.filter((t) => p.tasks.includes(t.id)).map((t) => t.id);
    signs.push({ key: 'one_person_many_critical', facts: { name: p.name, count: ordered.length, taskIds: ordered }, sources: ordered.slice(0, 6).map(taskSource) });
  }

  signs.push(...lessonsAndOutside(input));

  // Step 3c's likely date after the contract date.
  if (forecast.case === 'range' && forecast.likely && forecast.contract && forecast.likely > forecast.contract.date) {
    signs.push({
      key: 'forecast_after_date',
      facts: { taskIds: key ? [key] : [], task: forecast.key?.name, likely: forecast.likely, date: forecast.contract.date, source: forecast.contract.source ?? undefined },
      sources: [{ kind: 'forecast', id: null, label: forecast.key?.name ?? '' }],
    });
  }
  return signs.sort(bySoonest);
}

function lessonsAndOutside(input: RehearsalInput): RehearsalSign[] {
  const out: RehearsalSign[] = input.lessons.map((l) => ({ key: 'lesson_offered', facts: { title: l.title, project: l.project }, sources: [{ kind: 'lesson', id: l.id, label: l.project }] }));
  const v = input.outsideView;
  if (v && v.finished > 0 && v.after * 2 > v.finished) out.push({ key: 'outside_view', facts: { finished: v.finished, after: v.after }, sources: [{ kind: 'outside_view', id: null, label: '' }] });
  return out;
}

// ---------------------------------------------------------------------------------------------
// Ordering the ways (E98)
// ---------------------------------------------------------------------------------------------

/** Code's order of ways, by the closest of the signs each rests on; Deputy's own order is ignored. */
export function orderWays<W extends { signs: readonly string[] }>(ways: readonly W[], signs: ReadonlyMap<string, RehearsalSign>): W[] {
  const closeness = (w: W) => {
    const own = w.signs.map((r) => signs.get(r)).filter((s): s is RehearsalSign => Boolean(s));
    return { tier: Math.min(...own.map(signTier)), date: own.map(signDate).sort()[0] ?? '9999-12-31' };
  };
  return ways
    .map((w, i) => ({ w, i, c: closeness(w) }))
    .sort((a, b) => a.c.tier - b.c.tier || a.c.date.localeCompare(b.c.date) || a.i - b.i)
    .map((x) => x.w);
}
