/**
 * The one filter of the tasks as a list and on the board, and of the Commitments list (UX-45): who, which party,
 * which phase, what status, when it is due, what can start, and four switches (late, critical, waiting, late or at risk)
 * that combine, so "Tariq's late work in Build" is three choices rather than a search. What is
 * chosen lives in the page's address, so a filtered list can be reloaded, shared or reached with
 * Back, and is kept apart from the router here so it can be tested on its own.
 */
import { WORK_PARTS, type WorkPartKind } from '@almodeer/charts';
import { isLateOrAtRisk } from '@almodeer/domain';
import { isolateName, type Locale, type Messages } from '@almodeer/i18n';
import type { Commitment } from '../commitments/data';
import { workPlace, type WorkPlace } from '../overview/answers';
import type { PlanSnapshot, PlanTask } from '../plan/data';
import { dayNumber } from '../plan/scale';
import { canStart, shouldHaveStarted } from './board';

export const SWITCHES = ['late', 'critical', 'waiting', 'risk'] as const;
export type Switch = (typeof SWITCHES)[number];

export const DUE_WINDOWS = ['overdue', 'thisWeek', 'twoWeeks'] as const;
export type DueWindow = (typeof DUE_WINDOWS)[number];

export const STATUSES = ['not_started', 'in_progress', 'done'] as const;
export type Status = (typeof STATUSES)[number];

export const GROUPINGS = ['person', 'phase'] as const;
/** How the Board is split into rows besides its status columns. */
export type Grouping = (typeof GROUPINGS)[number];

export const STARTS = ['should', 'can'] as const;
/** Work nothing keeps from starting: it should have started, or it can. */
export type Start = (typeof STARTS)[number];

/** In the Person choice: work with nobody assigned to it. */
export const NOBODY = 'none';

export interface Filters {
  /** Person ids, or NOBODY; work matches any one of them. */
  people: string[];
  party: string | null;
  /** A top-level phase's task id. */
  phase: string | null;
  status: Status | null;
  due: DueWindow | null;
  /** Every switch that is on must hold. */
  switches: Switch[];
  /**
   * The parts of the work bar the list was opened from: a commitment matches when the work bar counts
   * it in one of them, by the bar's own rule, so the list holds exactly what the parts count.
   */
  work: WorkPartKind[];
  /** The Board's rows; no other page has them. */
  group: Grouping | null;
  /** What nothing keeps from starting: one of the words over Tasks. */
  start?: Start | null;
}

/** What the filter offers, in the plan's own order: people are never ranked. */
export interface FilterChoices {
  people: { id: string; name: string }[];
  parties: { id: string; name: string }[];
  phases: { id: string; name: string }[];
  myPersonId: string | null;
}

export function filterChoices(snapshot: Pick<PlanSnapshot, 'people' | 'parties' | 'tasks' | 'myPersonId'>): FilterChoices {
  return {
    people: snapshot.people.map((p) => ({ id: p.id, name: p.name })),
    parties: snapshot.parties.map((p) => ({ id: p.id, name: p.name })),
    phases: snapshot.tasks.filter((x) => x.parentId === null && x.summary).map((x) => ({ id: x.id, name: x.name })),
    myPersonId: snapshot.myPersonId,
  };
}

export const NO_FILTERS: Filters = { people: [], party: null, phase: null, status: null, due: null, switches: [], work: [], group: null, start: null };

/** The address's parameters for a filter. `?filter=risk` opens what is late or at risk, the one set the badges count. */
export const FILTER_KEYS = ['people', 'party', 'phase', 'status', 'due', 'filter', 'work', 'group', 'start'] as const;
export type FilterKey = (typeof FILTER_KEYS)[number];
type Params = Partial<Record<string, string | string[] | undefined>>;

const one = (value: string | string[] | undefined): string | undefined => (Array.isArray(value) ? value[0] : value) || undefined;
const list = (value: string | string[] | undefined): string[] => (one(value) ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const pick = <T extends string>(allowed: readonly T[], value: string | undefined): T | null => allowed.find((a) => a === value) ?? null;

/** The filter in an address, or null when the address names none, so the page can fall back to the last one used. */
export function filtersFrom(params: Params): Filters | null {
  if (!FILTER_KEYS.some((k) => one(params[k]) !== undefined)) return null;
  return {
    people: [...new Set(list(params.people))],
    party: one(params.party) ?? null,
    phase: one(params.phase) ?? null,
    status: pick(STATUSES, one(params.status)),
    due: pick(DUE_WINDOWS, one(params.due)),
    switches: SWITCHES.filter((s) => list(params.filter).includes(s)),
    work: WORK_PARTS.filter((k) => list(params.work).includes(k)),
    group: pick(GROUPINGS, one(params.group)),
    start: pick(STARTS, one(params.start)),
  };
}

/** Every filter parameter, those not chosen as undefined so the address loses them. */
export function paramsOf(f: Filters): Record<FilterKey, string | undefined> {
  return {
    people: f.people.length > 0 ? f.people.join(',') : undefined,
    party: f.party ?? undefined,
    phase: f.phase ?? undefined,
    status: f.status ?? undefined,
    due: f.due ?? undefined,
    filter: f.switches.length > 0 ? SWITCHES.filter((s) => f.switches.includes(s)).join(',') : undefined,
    work: f.work.length > 0 ? WORK_PARTS.filter((k) => f.work.includes(k)).join(',') : undefined,
    group: f.group ?? undefined,
    start: f.start ?? undefined,
  };
}

/** How many choices narrow the list; the Board's rows narrow nothing. */
export function activeCount(f: Filters): number {
  return f.people.length + Number(!!f.party) + Number(!!f.phase) + Number(!!f.status) + Number(!!f.due) + f.switches.length + Number(f.work.length > 0) + Number(!!f.start);
}

/** What narrows a list, in the words it was chosen by: "late or at risk", "Yousef Karim". */
export function filterNames(f: Filters, choices: FilterChoices, { m, locale }: { m: Messages; locale: Locale }): string[] {
  const w = m.find.filters;
  const low = (words: string) => (locale === 'en' ? words.charAt(0).toLowerCase() + words.slice(1) : words);
  const named = (of: readonly { id: string; name: string }[], id: string | null) => of.filter((x) => x.id === id).map((x) => isolateName(locale, x.name));
  return [
    ...f.switches.map((k) => low(m.tasks.filters[k])),
    ...f.work.map((k) => low(w.parts[k])),
    ...(f.due ? [low(w.windows[f.due])] : []),
    ...f.people.flatMap((id) => (id === NOBODY ? [low(m.tasks.filters.unassigned)] : named(choices.people, id))),
    ...named(choices.parties, f.party),
    ...named(choices.phases, f.phase),
  ];
}

export function sameFilters(a: Filters, b: Filters): boolean {
  const left = paramsOf(a);
  const right = paramsOf(b);
  return FILTER_KEYS.every((k) => k === 'people' ? [...a.people].sort().join(',') === [...b.people].sort().join(',') : left[k] === right[k]);
}

/** A stored filter read back, or null when it is not one: anything kept on the device may be from an older version. */
export function filtersParse(text: string | null): Filters | null {
  if (!text) return null;
  try {
    const value = JSON.parse(text) as Record<string, unknown>;
    if (!value || typeof value !== 'object') return null;
    const strings = (v: unknown) => (Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string') : []);
    const text1 = (v: unknown) => (typeof v === 'string' && v ? v : null);
    return {
      people: strings(value.people),
      party: text1(value.party),
      phase: text1(value.phase),
      status: pick(STATUSES, text1(value.status) ?? undefined),
      due: pick(DUE_WINDOWS, text1(value.due) ?? undefined),
      switches: SWITCHES.filter((s) => strings(value.switches).includes(s)),
      work: WORK_PARTS.filter((k) => strings(value.work).includes(k)),
      group: pick(GROUPINGS, text1(value.group) ?? undefined),
      start: pick(STARTS, text1(value.start) ?? undefined),
    };
  } catch {
    return null;
  }
}

/** What one task or commitment is, in the terms the filter compares. */
export interface Filterable {
  /** Person ids of who does it or owes it. */
  people: string[];
  /** Nobody who is on the project has it: it is nobody's, or whoever had it has left. What they finished stays theirs. */
  nobody: boolean;
  /** Their parties, and the party it is owed to. */
  parties: string[];
  phase: string | null;
  status: Status;
  /** The date it is due: the agreed date, or else the plan's. */
  due: string;
  /** Delivered and waiting for its party (E168): no longer due, whatever day it was. */
  delivered?: boolean;
  late: boolean;
  critical: boolean;
  waiting: boolean;
  risk: boolean;
  /** Where the work bar counts it; a task that is not a commitment is on no part of the bar. */
  work: WorkPlace | null;
  /** Nothing keeps it from starting, and whether its day to start has gone by. */
  start?: Start | null;
}

/**
 * Whether a due date falls in a window. Overdue is past and not done; this week runs from today to
 * the end of the working week (as My tasks groups it); the next two weeks are today and the 13 days
 * after it. Work that is done is never due.
 */
export function inWindow(window: DueWindow, due: string, done: boolean, today: string, weekStart: number): boolean {
  if (done) return false;
  const d = dayNumber(due);
  const now = dayNumber(today);
  if (window === 'overdue') return d < now;
  if (d < now) return false;
  if (window === 'twoWeeks') return d < now + 14;
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  return d < now + ((weekStart - weekday + 7) % 7 || 7);
}

/** Whether something passes every choice in the filter. */
export function keeps(item: Filterable, f: Filters, today: string, weekStart: number): boolean {
  if (f.people.length > 0 && !f.people.some((p) => (p === NOBODY ? item.nobody : item.people.includes(p)))) return false;
  if (f.party && !item.parties.includes(f.party)) return false;
  if (f.phase && item.phase !== f.phase) return false;
  if (f.status && item.status !== f.status) return false;
  if (f.due && !inWindow(f.due, item.due, item.status === 'done' || !!item.delivered, today, weekStart)) return false;
  if (f.work.length > 0 && !(item.work && item.work !== 'later' && f.work.includes(item.work))) return false;
  if (f.start && item.start !== f.start) return false;
  return f.switches.every((s) => item[s]);
}

/**
 * Reads tasks and commitments in the filter's terms, from the plan. `atRisk` holds the tasks that
 * are commitments late or at risk, so that switch means the same on All tasks as on Commitments. With `bar`, a
 * commitment's place on the work bar is read as the bar reads it (workPlace), from the commitments'
 * today and, for the sponsor, the dated reasons only. While no work leads to go-live, none holds it.
 */
export function filterFacts(snapshot: Pick<PlanSnapshot, 'tasks' | 'people'> & Partial<Pick<PlanSnapshot, 'today' | 'keyDate'>>, atRisk: ReadonlySet<string>, bar?: { today: string; dated: boolean }) {
  const byId = new Map(snapshot.tasks.map((x) => [x.id, x]));
  const { today, keyDate } = snapshot;
  const partyOf = new Map(snapshot.people.map((p) => [p.id, p.partyId]));
  const gone = new Set(snapshot.people.filter((p) => !p.onProject).map((p) => p.id));
  const nobodyHas = (people: readonly string[], done: boolean) => !people.length || (!done && people.every((id) => gone.has(id)));
  const phaseOf = (id: string): string | null => {
    let top: string | null = null;
    for (let p = byId.get(byId.get(id)?.parentId ?? ''); p; p = p.parentId ? byId.get(p.parentId) : undefined) top = p.id;
    return top;
  };
  const partiesOf = (people: string[], owedTo: string | null) => [...new Set([...people.map((id) => partyOf.get(id)), owedTo].filter((p): p is string => !!p))];
  return {
    task(x: PlanTask): Filterable {
      const people = x.assignees.map((a) => a.personId);
      return {
        people,
        nobody: nobodyHas(people, x.status === 'done'),
        parties: partiesOf(people, x.owedToPartyId),
        phase: phaseOf(x.id),
        status: x.status,
        due: x.due ?? x.finish,
        delivered: !!x.delivered,
        late: x.late,
        critical: x.critical && x.status !== 'done' && !keyDate?.unlinked,
        waiting: x.waiting,
        risk: atRisk.has(x.id),
        work: null,
        start: !today ? null : shouldHaveStarted(x, today) ? 'should' : canStart(x, today) ? 'can' : null,
      };
    },
    commitment(c: Commitment): Filterable {
      const x = byId.get(c.taskId);
      const people = c.owners.map((o) => o.personId);
      return {
        people,
        nobody: nobodyHas(people, c.kept),
        parties: partiesOf(people, c.owedToPartyId),
        phase: phaseOf(c.taskId),
        status: x?.status ?? (c.kept ? 'done' : 'not_started'),
        due: c.due,
        delivered: !!c.delivered,
        late: c.overdue,
        critical: !!x?.critical && !c.kept && !keyDate?.unlinked,
        waiting: c.waitsToStart,
        risk: isLateOrAtRisk(c),
        work: bar ? workPlace(c, bar.today, bar.dated) : null,
      };
    },
  };
}
