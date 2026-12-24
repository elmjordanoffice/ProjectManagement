/**
 * How the log's full table reads the registers: which entries each kind and each filter leaves, what is counted, and
 * which columns have nothing in them. Which entries need attention is packages/domain's to say.
 */
import { calendarDaysBetween, RAID_KINDS, type RaidKind } from '@almodeer/domain';
import type { Entry } from '../data';
import { risksInOrder } from '../compute';
import { lacksWho, stoneOf, type Log } from './view';

export const TABLE_SHOWS = ['all', ...RAID_KINDS, 'confirm'] as const;
export type TableShow = (typeof TABLE_SHOWS)[number];

const FROM: Record<string, TableShow> = { risks: 'risk', issues: 'issue', assumptions: 'assumption', dependencies: 'dependency' };
/** What the address shows: its own kinds, or what the list beside an entry was showing. */
export const tableShowFrom = (show: string | undefined): TableShow => ((TABLE_SHOWS as readonly string[]).includes(show ?? '') ? (show as TableShow) : (FROM[show ?? ''] ?? 'all'));

export const FILTERS = ['past', 'owner', 'closed'] as const;
export type FilterId = (typeof FILTERS)[number];

/** The filters an address turns on, `by=past,owner`. */
export const filtersFrom = (by: string | undefined): ReadonlySet<FilterId> => new Set(FILTERS.filter((id) => by?.split(',').includes(id)));

const order = (a: Entry, b: Entry) => (a.number ?? 0) - (b.number ?? 0);

/** What a filter and what is looked for leave of the log. Closed entries stand in it only when they are asked for. */
export function kept(entries: readonly Entry[], on: ReadonlySet<FilterId>, find: string, wordsOf: (e: Entry) => readonly string[]): Entry[] {
  const looked = find.trim().toLocaleLowerCase();
  return entries.filter(
    (e) =>
      (e.open || on.has('closed')) &&
      (!on.has('past') || (e.open && e.pastItsDate)) &&
      (!on.has('owner') || lacksWho(e) !== null) &&
      (!looked || wordsOf(e).some((said) => said.toLocaleLowerCase().includes(looked))),
  );
}

export interface Table {
  counts: Record<TableShow, number>;
  groups: { id: 'confirm' | RaidKind; entries: Entry[] }[];
}

/** The rows by kind, with what waits to be confirmed before them. What nobody has confirmed isn't counted in the log. */
export function tableOf(show: TableShow, entries: readonly Entry[], drafts: readonly Entry[]): Table {
  const of = (kind: RaidKind) => entries.filter((e) => e.kind === kind).sort(order);
  const counts = { all: entries.length, confirm: drafts.length, ...Object.fromEntries(RAID_KINDS.map((k) => [k, of(k).length])) } as Table['counts'];
  const waiting = drafts.filter((e) => show === 'all' || show === 'confirm' || e.kind === show);
  const kinds = show === 'all' ? RAID_KINDS : show === 'confirm' ? [] : [show];
  return { counts, groups: [{ id: 'confirm' as const, entries: [...waiting] }, ...kinds.map((id) => ({ id, entries: of(id) }))].filter((g) => g.entries.length > 0) };
}

/** Late first, the longest wait before the rest; then what needs attention, what is open, what is closed. */
export function stateOrder(e: Entry, today: string): number {
  const rank = { late: 0, risk: 1, open: 2, forecast: 2, none: 2, done: 3 }[stoneOf(e)];
  return rank * 10_000 - (rank === 0 && e.dueOn ? calendarDaysBetween(e.dueOn, today) : 0);
}

/** Where a risk stands on the map: a place of five by five, on three levels only, or nowhere yet. */
export type Placed = { e: Entry; likelihood: number; impact: number };
export function onMap(log: Pick<Log, 'entries'>): { placed: Placed[]; three: Entry[]; unrated: Entry[] } {
  const out: ReturnType<typeof onMap> = { placed: [], three: [], unrated: [] };
  for (const e of risksInOrder(log.entries)) {
    if (!e.open) continue;
    const { likelihood, impact } = e.fields as { likelihood?: unknown; impact?: unknown };
    if (typeof likelihood === 'number' && typeof impact === 'number') out.placed.push({ e, likelihood, impact });
    else if (likelihood && impact) out.three.push(e);
    else out.unrated.push(e);
  }
  return out;
}
