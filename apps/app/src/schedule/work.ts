/**
 * The Schedule's rows from the plan's snapshot: what each piece of work is to the drawing, how many a filter leaves,
 * and what a row says of itself. Apart from React, so that it can be tested. How a row stands is `rowState`'s to say.
 */
import { replaceEqualDeep } from '@tanstack/react-query';
import { calendarDaysBetween } from '@almodeer/domain';
import type { GanttReading, GanttWork, KeyMark } from '@almodeer/charts';
import type { SayPart, ScheduleWords } from '@almodeer/i18n';
import type { Calendar } from '@almodeer/schedule';
import type { Due } from '../kit/hand';
import type { PlanSnapshot, PlanTask } from '../plan/data';
import { dueFrom } from '../plan/due';
import { calendarOf } from '../plan/engine';
import { dayNumber } from '../plan/scale';
import { rowState, todayState } from '../plan/todayState';
import { keptBy, type PlanFilter } from '../plan/visibleRows';

/**
 * Its days if everything unfinished starts today: what is under way goes on from today, and what hasn't begun takes its
 * whole length, up to the day it is expected if the rest goes to plan. Null where that is where the plan has it, and once done.
 */
export function daysFromToday(task: Pick<PlanTask, 'status' | 'milestone' | 'start' | 'finish' | 'expected' | 'duration' | 'percentComplete' | 'summary'>, today: string, calendar: Pick<Calendar, 'addWorkdays'>): readonly [string, string] | null {
  const { expected } = task;
  if (task.status === 'done' || task.summary || expected === null) return null;
  if (expected === task.finish) return null;
  if (task.milestone) return [expected, expected];
  const start = task.percentComplete > 0 ? today : calendar.addWorkdays(expected, 1 - task.duration);
  return [start < today ? (today < expected ? today : expected) : start, expected];
}

/** The days it has by the plan, or if everything unfinished starts today. */
export const shownDays = (task: Parameters<typeof daysFromToday>[0], reading: GanttReading, today: string, calendar: Pick<Calendar, 'addWorkdays'>): readonly [start: string, finish: string] =>
  (reading === 'today' ? daysFromToday(task, today, calendar) : null) ?? [task.start, task.finish];

/** The day a piece of work ended, as far as the project holds it. */
export const endedOn = (task: Pick<PlanTask, 'status' | 'doneOn' | 'actualFinishOn'>): string | null => (task.status === 'done' ? (task.doneOn ?? task.actualFinishOn) : null);

/** The day a milestone was delivered, while it waits for its party (E168): the day it stands on, whatever the plan had. */
export const deliveredOn = (task: Pick<PlanTask, 'status'> & Partial<Pick<PlanTask, 'delivered'>>): string | null => (task.status === 'done' ? null : (task.delivered?.on ?? null));

/** A day a row owes to its baseline alone, where the plan now has it later. */
export const ownDue = (task: Pick<PlanTask, 'status' | 'summary' | 'due' | 'dueSource' | 'finish'>): string | null =>
  task.status !== 'done' && !task.summary && task.dueSource === 'baseline' && task.due !== null && task.due < task.finish ? task.due : null;

/** The day or days a row must be done by: the contract's, both of them while it holds two, or its own. */
export const owes = (task: Pick<PlanTask, 'status' | 'summary' | 'due' | 'dueSource' | 'finish' | 'deadlines'>): string[] => {
  if (task.status === 'done') return [];
  if (task.deadlines.length) return task.deadlines.map((d) => d.date);
  const own = ownDue(task);
  return own ? [own] : [];
};

/** The same as it is said: the contract's own day goes with it where that is a day off. */
export const dueOf = (task: Parameters<typeof owes>[0] & Pick<PlanTask, 'off'>): Due | null => dueFrom(owes(task), task.off);

export interface PhaseCount {
  done: number;
  all: number;
}

export interface ScheduleRow {
  task: PlanTask;
  work: GanttWork;
  /** Its days if everything unfinished starts today, where they differ. */
  now: readonly [string, string] | null;
  /** A phase's or an epic's pieces and how many are done, those without a row of their own among them; null on a piece of work. */
  phase: PhaseCount | null;
  /** It holds rows that can be folded away. */
  holds: boolean;
  folded: boolean;
  /** The pieces it still waits for, by name. */
  waits: string[];
  /** The party it was delivered to and waits for, by name, where that isn't the client. */
  party: string | null;
  owners: string[];
  /** Whose side each of them stands on, in the same order: the reader's own face is in ink. */
  sides: ('you' | 'us' | 'client' | 'vendor')[];
}

const n = dayNumber;

function workOf(task: PlanTask, now: readonly [string, string] | null, under: readonly PlanTask[], nowOf: (task: PlanTask) => readonly [string, string] | null): GanttWork {
  const kind = task.summary ? 'phase' : task.milestone ? 'milestone' : 'task';
  const done = task.status === 'done';
  const own = deliveredOn(task) ? null : ownDue(task);
  const moved = task.baseline && (task.baseline.start !== task.start || task.baseline.finish !== task.finish) ? task.baseline : null;
  const of = (days: (string | null)[]) => days.filter((d): d is string => d !== null).sort();
  if (task.summary && under.length) {
    const span = (from: (x: PlanTask) => string, to: (x: PlanTask) => string): [number, number] => [n(of(under.map(from))[0]!), n(of(under.map(to)).at(-1)!)];
    const began = of(under.map((x) => x.actualStartOn))[0] ?? null;
    const next = under.map((x) => [x, nowOf(x)] as const);
    return {
      kind,
      from: n(task.start),
      to: n(task.finish),
      began: done && began ? n(began) : null,
      ended: done && endedOn(task) ? n(endedOn(task)!) : null,
      done,
      share: task.percentComplete,
      now: next.some(([, days]) => days)
        ? span((x) => x.actualStartOn ?? next.find(([y]) => y === x)![1]?.[0] ?? x.start, (x) => endedOn(x) ?? next.find(([y]) => y === x)![1]?.[1] ?? x.finish)
        : null,
      dues: [],
      own: null,
      late: task.late,
      critical: false,
      baseline: null,
    };
  }
  return {
    kind,
    from: n(task.start),
    to: n(task.finish),
    began: task.actualStartOn ? n(task.actualStartOn) : null,
    ended: endedOn(task) ? n(endedOn(task)!) : null,
    done,
    delivered: deliveredOn(task) ? n(deliveredOn(task)!) : null,
    share: task.percentComplete,
    now: now ? [n(now[0]), n(now[1])] : null,
    // A date that the contract sets on a day off stands on that day, and not on the working day it has to be ready by.
    dues: task.off ? [n(task.off.on)] : task.deadlines.map((d) => n(d.date)),
    own: own ? n(own) : null,
    late: task.late,
    critical: task.critical,
    baseline: moved ? [n(moved.start), n(moved.finish)] : null,
  };
}

/** Every row of the plan as the drawing needs it, by its id. */
export function rowsOf(snapshot: Pick<PlanSnapshot, 'tasks' | 'people' | 'parties' | 'today' | 'myPersonId' | 'calendar'>): Map<string, Omit<ScheduleRow, 'folded'>> {
  const calendar = calendarOf(snapshot);
  const nowOf = (task: PlanTask) => daysFromToday(task, snapshot.today, calendar);
  const people = new Map(snapshot.people.map((p) => [p.id, p]));
  const byId = new Map(snapshot.tasks.map((x) => [x.id, x]));
  const pieces = new Map<string, PlanTask[]>();
  for (const x of snapshot.tasks) {
    if (x.summary) continue;
    for (let p = x.parentId; p; p = byId.get(p)?.parentId ?? null) pieces.set(p, [...(pieces.get(p) ?? []), x]);
  }
  return new Map(
    snapshot.tasks.map((task) => {
      const under = pieces.get(task.id) ?? [];
      const now = nowOf(task);
      const owners = task.assignees.flatMap((a) => people.get(a.personId) ?? []);
      return [
        task.id,
        {
          task,
          now,
          work: workOf(task, now, under, nowOf),
          phase: task.summary ? { done: under.filter((x) => x.status === 'done').length + (task.holds?.out.done ?? 0), all: under.length + (task.holds?.out.all ?? 0) } : null,
          holds: task.summary && under.length > 0,
          // Once it has started it no longer waits, whatever before it is unfinished.
          waits: task.waiting ? task.waitingOn.map((id) => byId.get(id)?.name).filter((name): name is string => !!name) : [],
          party: task.delivered?.to === 'party' ? (snapshot.parties.find((x) => x.id === task.owedToPartyId)?.name ?? null) : null,
          owners: owners.map((x) => x.name),
          sides: owners.map((x) => (x.id === snapshot.myPersonId ? 'you' : x.partyKind === 'client' || x.partyKind === 'vendor' ? x.partyKind : 'us')),
        },
      ];
    }),
  );
}

/** The rows after a change. One that says what it said before is the same row still, so that only those that changed are drawn again. */
export const keptRows = <Row extends object>(was: ReadonlyMap<string, Row>, now: ReadonlyMap<string, Row>): Map<string, Row> => new Map([...now].map(([id, row]) => [id, replaceEqualDeep(was.get(id), row) as Row]));

/** Rows the plan can't keep as they are written, each with why (`Issue`). */
export type Conflict = 'link' | 'cycle' | 'summaryLink' | 'summaryRule';
export interface ConflictOf {
  why: Conflict;
  /** The link to take off where that is the way out of it. */
  linkId: string | null;
}

export function conflictsOf(snapshot: Pick<PlanSnapshot, 'issues' | 'links' | 'tasks'>): Map<string, ConflictOf> {
  const out = new Map<string, ConflictOf>();
  const after = (linkId: string) => snapshot.links.find((l) => l.id === linkId)?.successorId;
  const put = (taskId: string | undefined, why: Conflict, linkId: string | null) => {
    if (taskId && !out.has(taskId)) out.set(taskId, { why, linkId });
  };
  // Work that was done before its links allowed is nothing to fix.
  const done = new Set(snapshot.tasks.filter((x) => !x.summary && x.status === 'done').map((x) => x.id));
  for (const issue of snapshot.issues) {
    if (issue.code === 'link_conflict') put(done.has(issue.taskId) ? undefined : issue.taskId, 'link', null);
    else if (issue.code === 'cycle') put(issue.linkIds[0] ? after(issue.linkIds[0]) : issue.taskIds[0], 'cycle', issue.linkIds[0] ?? null);
    else if (issue.code === 'summary_link') put(after(issue.linkId), 'summaryLink', issue.linkId);
    else if (issue.code === 'summary_constraint') put(issue.taskId, 'summaryRule', null);
  }
  return out;
}

/** How many rows each filter leaves: the number beside its word. While no work leads to go-live, none holds it, whatever the path to the end of the work is. */
export function countsOf(snapshot: Pick<PlanSnapshot, 'tasks' | 'myPersonId' | 'keyDate'>, conflicts: ReadonlySet<string>): Record<PlanFilter, number> {
  const all: PlanFilter[] = ['all', 'mine', 'late', 'behind', 'critical', 'dates', 'conflicts'];
  const open = (filter: PlanFilter, x: PlanTask) => (filter !== 'critical' || !snapshot.keyDate?.unlinked) && keptBy(filter, x, snapshot.myPersonId, conflicts);
  return Object.fromEntries(all.map((filter) => [filter, snapshot.tasks.filter((x) => open(filter, x)).length])) as Record<PlanFilter, number>;
}

/** Whether everything the plan has fallen behind on has simply not started, which is a plainer thing to say than "behind". */
export const onlyToStart = (snapshot: Pick<PlanSnapshot, 'tasks' | 'today'>): boolean =>
  snapshot.tasks.filter((x) => !x.summary && x.behind).every((x) => rowState(x, snapshot.today) === 'shouldHaveStarted' || (x.percentComplete === 0 && x.start < snapshot.today));

/** One of the things a row can say at its marks' end. `state` tells how it stands, so it is never left out for want of room. */
export interface Saying {
  parts: SayPart[];
  state: boolean;
}

const DOT: SayPart = { words: ' · ', tone: 'mute' };

const join = (...groups: (SayPart[] | null)[]): SayPart[] =>
  groups
    .filter((g): g is SayPart[] => !!g?.length)
    .flatMap((g, i) => (i ? [DOT, ...g] : g));

/** What the drawing's marks are explained by: only those the rows have, and four at most. */
export function keyOf(rows: readonly Pick<ScheduleRow, 'work'>[], reading: GanttReading, baseline: boolean): KeyMark[] {
  const works = rows.map(({ work }) => work).filter(({ kind }) => kind !== 'phase');
  const moved = works.filter((work) => work.now && !work.done && !work.delivered);
  const marks: [KeyMark, boolean][] = [
    ['contract', works.some((work) => work.dues.length > 0)],
    ...(reading === 'today'
      ? ([['left', moved.length > 0], ['lands', moved.some((work) => work.kind === 'milestone')]] as [KeyMark, boolean][])
      : ([['planned', works.length > 0], ['done', works.some((work) => work.done || work.share > 0)]] as [KeyMark, boolean][])),
    ['baseline', baseline && works.some((work) => work.baseline !== null)],
  ];
  return marks.filter(([, has]) => has).map(([mark]) => mark);
}

/** How a day stands to the date something is owed on, or to both the contract holds. Null where it isn't past it, and where nothing is owed. */
export function pastDates(on: string, [first, second]: readonly string[], w: Pick<ScheduleWords, 'past'>, milestone: boolean): string | null {
  if (first === undefined || on <= first) return null;
  return w.past(calendarDaysBetween(first, on), second === undefined ? undefined : calendarDaysBetween(second, on), milestone);
}

/** How far past its date a piece ends: from today where that is the reading, else as the plan has it. Null where it doesn't, and once done. */
export function endsLate({ task, now }: Pick<ScheduleRow, 'task' | 'now'>, reading: GanttReading, w: ScheduleWords): string | null {
  const ends = reading === 'today' && now ? now[1] : task.status === 'done' || task.late || task.delivered ? null : task.finish;
  const owed = owes(task);
  return ends === null ? null : pastDates(ends, owed.length || !task.late || !task.due ? owed : [task.due], w, task.milestone);
}

/** How late it is, and what keeps it when that is work before it. */
export function lateParts(row: Pick<ScheduleRow, 'task' | 'waits'>, today: string, w: ScheduleWords): SayPart[] {
  const [first, second] = row.task.deadlines;
  const by = calendarDaysBetween(row.task.due!, today);
  const words = first && second && second.date < today ? w.past(by, calendarDaysBetween(second.date, today), row.task.milestone) : w.late(by);
  return [{ words, tone: 'lateInk', weight: '600' }, ...(row.waits.length ? [{ words: `${w.comma}${w.because(row.waits)}`, tone: 'mute' as const }] : [])];
}

/** What the plan's own days ask of a piece of work that is neither late nor waiting, in the words every way to look at it says. */
export function askedOf(task: PlanTask, today: string, w: ScheduleWords): string | null {
  const how = rowState(task, today);
  if (how === 'shouldHaveStarted') return w.fill(w.shouldHave, { date: w.day(task.start) });
  if (how === 'pastPlannedDay') return w.fill(w.pastPlanned, { date: w.day(task.finish) });
  return how === 'startsToday' || how === 'dueToday' || how === 'behind' ? w[how] : null;
}

/**
 * What a row says at its marks' end, from the whole of it down to the least: how it stands, how much is done, and who has it.
 * One that waits says who before it says by name what for: who has to move is what a project manager looks for first.
 */
export function sayingsOf(row: ScheduleRow, reading: GanttReading, today: string, w: ScheduleWords, { names, detail }: { names: boolean; detail?: string | null }): Saying[] {
  const { task } = row;
  const ink = (words: string, weight: SayPart['weight'] = '500'): SayPart => ({ words, tone: 'ink', weight });
  const quiet = (words: string): SayPart => ({ words, tone: 'mute' });
  // A phase says nothing at its bracket's end but how it runs.
  if (task.summary) return detail ? [{ parts: [quiet(detail)], state: true }] : [];
  const due = dueOf(task);
  const andDue = due ? `${w.comma}${w.fill(w.due, { date: w.dueDays(due, true) })}` : '';
  /** With the contract's own day alone, where that is a day off and its working day leaves no room for who has it. */
  const shortly = (parts: SayPart[]): SayPart[] | null => (due?.off ? parts.map((part) => ({ ...part, words: part.words.replace(w.dueDays(due, true), w.dueDays(due)) })) : null);
  const next = reading === 'today' ? row.now : null;
  let state: SayPart[] | null = null;
  let brief: SayPart[] | null = null;
  /** What it waits for by number, where the name of it leaves no room for who has it. */
  let counted: SayPart[] | null = null;
  const past = endsLate(row, reading, w);
  const how = rowState(task, today);
  const asked = askedOf(task, today, w);
  const ends: SayPart[] | null = past === null ? null : [ink(w.day(next ? next[1] : task.finish), '600'), quiet(w.comma), { words: past, tone: 'lateInk', weight: '600' }];
  if (task.status === 'done') state = null;
  else if (task.delivered) {
    state = [ink(w.delivered(task.delivered, row.party))];
  } else if (ends) {
    const waits = !next && row.waits.length > 0 && task.start <= today;
    state = waits ? [...ends, quiet(`${w.comma}${w.because(row.waits)}`)] : !next && asked ? [...ends, DOT, ink(asked)] : ends;
    brief = ends;
    if (waits) counted = [...ends, quiet(`${w.comma}${w.because(row.waits, false, true)}`)];
  } else if (next && due) {
    state = [ink(w.day(next[1]), '600'), ink(andDue)];
    brief = [ink(w.day(next[1]))];
  } else if (task.late && !next) {
    state = lateParts(row, today, w);
    brief = [state[0]!];
    if (row.waits.length) counted = [state[0]!, quiet(`${w.comma}${w.because(row.waits, false, true)}`)];
  } else if (reading === 'plan' && how === 'waiting' && row.waits.length && task.start <= today) {
    state = [ink(`${w.because(row.waits, true)}${andDue}`)];
    brief = [ink(`${w.state.waiting}${andDue}`)];
    counted = [ink(`${w.because(row.waits, true, true)}${andDue}`)];
  } else if (reading === 'plan' && asked) {
    state = [ink(`${asked}${how === 'startsToday' || how === 'dueToday' ? '' : andDue}`)];
    if (how === 'shouldHaveStarted') brief = [ink(`${w.notStarted}${andDue}`)];
  } else if (due) {
    // A milestone that no work leads to is expected on no day, and stands in the plan on the day it was given: only the contract's date is said of it.
    // Where there is room for one of the two it is the day it is planned for: the contract's has its mark on the line already.
    state = task.unlinked ? [ink(w.fill(w.dueStart, { date: w.dueDays(due, true) })), DOT, quiet(w.unlinked)] : [ink(`${w.day(task.finish)}${andDue}`)];
    brief = [task.unlinked ? quiet(w.unlinked) : ink(w.day(task.finish))];
  }
  const share = task.status !== 'done' && task.percentComplete > 0 && reading === 'plan' && (task.late || how === 'behind') ? [quiet(w.share(task.percentComplete, true))] : null;
  // One that runs in sprints, before it holds anything, says that much wherever it stands.
  const runs = task.inSprints && !state && detail ? [quiet(detail)] : null;
  state ??= runs;
  const less = state && shortly(state);
  const more = detail && !runs ? [quiet(detail)] : null;
  const own = (short: boolean) => (names && row.owners.length ? [quiet(w.names(row.owners, short))] : null);
  // One that was delivered asks nothing more of anyone here, so whose it is gives way to whom it waits for.
  const given = task.delivered && state ? [state, [ink(`${w.deliveredOn(task.delivered.on)}${w.comma}${w.answerOf(task.delivered, row.party)}`)], [ink(w.deliveredOn(task.delivered.on))]] : null;
  const all: { parts: SayPart[]; state: boolean }[] = [
    { parts: join(state, share, more, own(false)), state: !!state },
    { parts: join(state, share, own(true)), state: !!state },
    { parts: join(state, own(true)), state: !!state },
    ...(less && own(true) ? [join(less, own(false)), join(less, own(true))].map((parts) => ({ parts, state: true })) : []),
    ...(counted && own(true) ? [join(counted, own(false)), join(counted, own(true)), join(brief, own(true))].map((parts) => ({ parts, state: true })) : []),
    { parts: join(state, share), state: !!state },
    { parts: state ?? [], state: true },
    { parts: less ?? [], state: true },
    { parts: join(brief, own(true)), state: !!brief },
    { parts: brief ?? [], state: true },
  ];
  const seen = new Set<string>();
  return (given ? [all[0]!, ...given.map((parts) => ({ parts, state: true }))] : all).filter(({ parts }) => {
    const text = parts.map((p) => p.words).join('');
    if (!text || seen.has(text)) return false;
    seen.add(text);
    return true;
  });
}

/** A phone's list by date: what is late first, then what should have started, what waits though its day has come, or what is under way, then the rest under the month it comes in. */
export interface DateSection {
  id: 'late' | 'toStart' | 'waiting' | 'progress' | 'done' | string;
  /** The first day of the month it is, for a month. */
  month: string | null;
  rows: { row: ScheduleRow; on: string; what: 'due' | 'planned' | 'starts' | 'ends' | 'delivered' }[];
}

export function byDate(rows: readonly ScheduleRow[], reading: GanttReading, today: string): DateSection[] {
  const pieces = rows.filter((row) => !row.phase);
  const daysNow = (row: ScheduleRow) => daysOf(row, reading);
  const open = pieces.filter(({ task }) => task.status !== 'done');
  const taken = new Set<ScheduleRow>();
  const take = (which: (row: ScheduleRow) => boolean) => {
    const got = open.filter((row) => !taken.has(row) && which(row));
    for (const row of got) taken.add(row);
    return got;
  };
  const plan = reading === 'plan';
  const given = take(({ task }) => !!task.delivered);
  const late = take(({ task }) => plan && task.late && task.due !== null).sort((a, b) => a.task.due!.localeCompare(b.task.due!));
  const toStart = take(({ task }) => plan && rowState(task, today) === 'shouldHaveStarted').sort((a, b) => a.task.start.localeCompare(b.task.start));
  const waiting = take((row) => plan && row.waits.length > 0 && row.task.start <= today).sort((a, b) => a.task.start.localeCompare(b.task.start));
  const progress = take(({ task }) => (task.percentComplete > 0 || task.status === 'in_progress') && !task.milestone);
  const next = (row: ScheduleRow) => (row.task.milestone ? daysNow(row)[1] : reading === 'today' && row.now ? row.now[0] : row.task.start);
  const rest = open.filter((row) => !taken.has(row)).sort((a, b) => next(a).localeCompare(next(b)) || a.task.row - b.task.row);
  const months = [...new Set(rest.map((row) => next(row).slice(0, 7)))];
  const done = pieces.filter(({ task }) => task.status === 'done').sort((a, b) => daysNow(a)[1].localeCompare(daysNow(b)[1]));
  const sections: DateSection[] = [
    { id: 'late', month: null, rows: late.map((row) => ({ row, on: row.task.due!, what: 'due' })) },
    { id: 'toStart', month: null, rows: toStart.map((row) => ({ row, on: row.task.start, what: 'planned' })) },
    { id: 'waiting', month: null, rows: [...given.map((row) => ({ row, on: row.task.delivered!.on, what: 'delivered' as const })), ...waiting.map((row) => ({ row, on: row.task.start, what: 'planned' as const }))] },
    { id: 'progress', month: null, rows: progress.map((row) => ({ row, on: daysNow(row)[1], what: 'ends' })) },
    ...months.map((m): DateSection => ({ id: m, month: `${m}-01`, rows: rest.filter((row) => next(row).startsWith(m)).map((row) => ({ row, on: next(row), what: 'starts' })) })),
    { id: 'done', month: null, rows: done.map((row) => ({ row, on: daysNow(row)[1], what: 'ends' })) },
  ];
  return sections.filter((section) => section.rows.length);
}

/** How a row stands, in one form for every table: its stone, the words, and under them what it waits for. */
export interface Standing {
  stone: 'done' | 'late' | 'risk' | 'open';
  words: string;
  tone: SayPart['tone'];
  why: string;
}

export function standingOf(row: Pick<ScheduleRow, 'task' | 'waits'> & Partial<Pick<ScheduleRow, 'party'>>, today: string, w: ScheduleWords): Standing {
  const { task } = row;
  const how = rowState(task, today);
  const why = row.waits.length ? w.because(row.waits) : '';
  if (task.delivered && how === 'delivered') return { stone: 'open', words: w.deliveredOn(task.delivered.on), tone: 'ink', why: w.answerOf(task.delivered, row.party) };
  if (how === 'done') return { stone: 'done', words: w.state.done, tone: 'mute', why: '' };
  if (task.late) {
    const [late] = lateParts({ task, waits: [] }, today, w);
    return { stone: 'late', words: late!.words, tone: 'lateInk', why };
  }
  if (task.unlinked) return { stone: 'open', words: w.unlinked, tone: 'ink', why: '' };
  const risk = (words: string): Standing => ({ stone: 'risk', words, tone: 'ink', why });
  const asked = askedOf(task, today, w);
  if (asked) return how === 'startsToday' || how === 'dueToday' ? { stone: 'open', words: asked, tone: 'ink', why } : risk(asked);
  if (task.percentComplete > 0 || task.status === 'in_progress') return { stone: 'open', words: w.state.progress, tone: 'mute', why: '' };
  // What it waits for is always said, and in ink once it should have begun.
  if (row.waits.length) return { stone: 'open', words: w.because(row.waits, true), tone: task.start <= today ? 'ink' : 'mute', why: '' };
  if (task.waiting) return { stone: 'open', words: w.state.waiting, tone: 'mute', why: '' };
  return task.ready ? { stone: 'open', words: w.state.can, tone: 'ink', why: '' } : { stone: 'open', words: w.state.planned, tone: 'mute', why: '' };
}

/** How a row of the Schedule stands: what its wash says of work that is on today is said in words too, in place of "In progress" or, in `also`, beside the rest. */
export function standingToday(row: ScheduleRow, today: string, w: ScheduleWords): Standing & { also: string | null } {
  const stands = standingOf(row, today, w);
  if (todayState(row.task, today) !== 'underway') return { ...stands, also: null };
  return stands.words === w.state.progress ? { ...stands, words: w.underway, also: null } : { ...stands, also: w.underway };
}

/** A row's days in the reading that is on: what happened where it has, else the plan's days or those from today. Work begun after the day it was to end by keeps the plan's start beside that day, for nothing runs backwards. */
export function daysOf(row: Pick<ScheduleRow, 'task' | 'now' | 'work'>, reading: GanttReading): readonly [start: string, finish: string] {
  const { task, now } = row;
  const next = reading === 'today' ? now : null;
  const given = deliveredOn(task);
  if (given) return [given, given];
  const [start, finish] = [next?.[0] ?? task.start, endedOn(task) ?? next?.[1] ?? task.finish];
  return [task.actualStartOn && task.actualStartOn <= finish ? task.actualStartOn : start, finish];
}

/** A row as it is heard: its name, each line that stands under it whole and in its order, and what only its drawing says. Nothing is said twice. */
export function heardRow(name: string, lines: readonly string[], told: string): string {
  // What holds a line together where it is drawn is no part of what it says.
  const [said, ...drawn] = [told, ...lines].map((words) => words.replaceAll('\u00A0', ' ')) as [string, ...string[]];
  const shown = drawn.filter((line) => !said.includes(line));
  return [name, ...shown, ...said.split('. ').filter((part) => !shown.some((line) => line.includes(part)))].join('. ');
}
