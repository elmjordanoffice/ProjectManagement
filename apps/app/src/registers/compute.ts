/**
 * What the register pages work out from the rows the server returned (docs/spaces-and-registers.md
 * sections 6 and 12): the risks on the map, the RAID log's parts, the matrix's rows and their gaps,
 * where stakeholders sit, the communication plan's lanes and who it misses, and each deliverable's
 * steps toward acceptance. Code computes every count and date here from confirmed rows; nothing here
 * judges a person or ranks anyone.
 */
import { accountability, type Level, type RaidKind, type RegisterKind, type RiskRating } from '@almodeer/domain';
import type { Check, DeliverablesData, Entry, Item, Letter, Link, StakeholderRow } from './data';

const LEVEL_STEP: Record<Level, number> = { low: 1, medium: 2, high: 3 };
/** A three-level rating as the step of the five-point scale that folds back into it on the phone's map. */
const LEVEL_ON_FIVE: Record<Level, number> = { low: 1, medium: 3, high: 5 };

const rating = (e: Entry, key: 'likelihood' | 'impact') => ((e.fields as Record<string, unknown>)[key] ?? null) as RiskRating | null;
const text = (e: Entry, key: string) => {
  const v = (e.fields as Record<string, unknown>)[key];
  return typeof v === 'string' && v.trim() ? v : null;
};

/** A risk with no owner on the project or no response: the amber "Incomplete" on the map (section 14.4). */
export function riskIncomplete(e: Entry): boolean {
  return e.open && (!e.owner?.onProject || text(e, 'response') === null);
}

export interface MapInput {
  id: string;
  title: string;
  likelihood: number;
  impact: number;
  incomplete: boolean;
  overdue: boolean;
}

/**
 * The open risks on the map, as steps of the five-point scale: on a phone every rated risk folds into
 * the 3 by 3 bands, a three-level rating included; on the 5 by 5 map only the risks rated on five
 * points are placed, and those carried over on three levels wait beside it under "Rated on three
 * levels" until someone rates them on five (section 6.2).
 */
export function mapRisks(entries: readonly Entry[], grid: 3 | 5): { placed: MapInput[]; threeLevel: Entry[]; unrated: Entry[] } {
  const risks = entries.filter((e) => e.kind === 'risk' && e.open);
  const placed: MapInput[] = [];
  const threeLevel: Entry[] = [];
  const unrated: Entry[] = [];
  for (const e of risks) {
    const l = rating(e, 'likelihood');
    const i = rating(e, 'impact');
    if (l === null || i === null) {
      unrated.push(e);
      continue;
    }
    const base = { id: e.id, title: e.title, incomplete: riskIncomplete(e), overdue: e.pastItsDate };
    if (grid === 3) placed.push({ ...base, likelihood: typeof l === 'number' ? l : LEVEL_ON_FIVE[l], impact: typeof i === 'number' ? i : LEVEL_ON_FIVE[i] });
    else if (typeof l === 'number' && typeof i === 'number') placed.push({ ...base, likelihood: l, impact: i });
    else threeLevel.push(e);
  }
  return { placed, threeLevel, unrated };
}

/** How serious a risk reads on the map, highest first: needing attention, then the folded impact and likelihood, then its number. */
function seriousness(e: Entry): number[] {
  const l = rating(e, 'likelihood');
  const i = rating(e, 'impact');
  const step = (r: RiskRating | null) => (r === null ? 0 : typeof r === 'number' ? r : LEVEL_STEP[r] * 2 - 1);
  return [e.needsAttention ? 1 : 0, step(i), step(l), -(e.number ?? 0)];
}

/** The open risks, the ones that need attention first, as the plain list and the map's numbered risks order them. */
export function risksInOrder(entries: readonly Entry[]): Entry[] {
  return entries
    .filter((e) => e.kind === 'risk')
    .sort((a, b) => {
      if (a.open !== b.open) return a.open ? -1 : 1;
      const x = seriousness(a);
      const y = seriousness(b);
      for (let k = 0; k < x.length; k++) if (x[k] !== y[k]) return y[k]! - x[k]!;
      return 0;
    });
}

/**
 * An entry of the RAID log needs attention when it is past its date or has no owner on the project
 * (section 6.2), and a risk also by the one fixed rule. Open gap checks are the gap checks' own.
 */
export function entryNeedsAttention(e: Entry): boolean {
  if (!e.open) return false;
  if (e.pastItsDate || !e.owner?.onProject) return true;
  return e.needsAttention === true;
}

export interface RaidParts {
  kind: RaidKind;
  total: number;
  late: number;
  attention: number;
  rest: number;
}

/** Per kind of the RAID log, its open entries split into past their date, needing attention otherwise, and the rest. */
export function raidParts(entries: readonly Entry[], kinds: readonly RaidKind[]): RaidParts[] {
  return kinds.map((kind) => {
    const open = entries.filter((e) => e.kind === kind && e.open);
    const late = open.filter((e) => e.pastItsDate).length;
    const attention = open.filter((e) => !e.pastItsDate && entryNeedsAttention(e)).length;
    return { kind, total: open.length, late, attention, rest: open.length - late - attention };
  });
}

/** The RAID log's list: open entries, those needing attention first, then by the date that matters. */
export function raidInOrder(entries: readonly Entry[]): Entry[] {
  return entries
    .filter((e) => e.open)
    .sort((a, b) => Number(entryNeedsAttention(b)) - Number(entryNeedsAttention(a)) || (a.dueOn ?? '9999').localeCompare(b.dueOn ?? '9999') || (a.number ?? 0) - (b.number ?? 0));
}

export interface LogCounts {
  total: number;
  open: number;
  late: number;
}

export function logCounts(entries: readonly Entry[], kind: RegisterKind): LogCounts {
  const of = entries.filter((e) => e.kind === kind);
  const open = of.filter((e) => e.open);
  return { total: of.length, open: open.length, late: open.filter((e) => e.pastItsDate).length };
}

/** The links of one record, each with the other end's name. */
export function linksOf(links: readonly Link[], id: string, pick: (other: Link['to'], relation: string) => boolean = () => true): { relation: string; end: Link['to'] }[] {
  return links.flatMap((l) => {
    if (l.from.id === id && pick(l.to, l.relation)) return [{ relation: l.relation, end: l.to }];
    if (l.to.id === id && pick(l.from, l.relation)) return [{ relation: l.relation, end: l.from }];
    return [];
  });
}

// The responsibility matrix (section 6.1).

export interface MatrixRow {
  key: string;
  kind: 'deliverable' | 'task' | 'activity';
  subject: string;
  /** For a deliverable a manager may give a letter to: its confirmed fact; a task: its id. */
  factId: string | null;
  taskId: string | null;
  letters: Letter[];
  /** Nobody accountable, or more than one, counted over the people still on the project; null for a row that holds no letter yet besides a deliverable's. */
  gap: 'none' | 'several' | null;
}

/**
 * Every confirmed deliverable is a row, with letters or without; a task or an activity becomes a row
 * once it has a letter. The rows with a gap come first. `deliverables` is null for someone who reads
 * the matrix but not the contract's facts: their rows are the subjects that hold a letter.
 */
export function matrixRows(deliverables: DeliverablesData['deliverables'] | null, letters: readonly Letter[], onProject: ReadonlySet<string>): MatrixRow[] {
  const rows = new Map<string, MatrixRow>();
  for (const d of deliverables ?? []) rows.set(`deliverable:${d.key}`, { key: `deliverable:${d.key}`, kind: 'deliverable', subject: d.label, factId: d.factId, taskId: null, letters: [], gap: null });
  for (const l of letters) {
    const row = rows.get(l.subjectKey) ?? { key: l.subjectKey, kind: l.subjectKind, subject: l.subject, factId: null, taskId: l.taskId, letters: [], gap: null };
    row.letters.push(l);
    rows.set(l.subjectKey, row);
  }
  const out = [...rows.values()].map((r) => {
    const held = accountability(
      r.letters.map((l) => ({ letter: l.letter, personId: l.person.id })),
      onProject,
    );
    return { ...r, gap: held === 'one' ? null : held };
  });
  // The matrix checks wait for the matrix: with no letter at all, no row has a gap yet (section 7.1).
  const started = letters.length > 0;
  const kindOrder = { deliverable: 0, task: 1, activity: 2 };
  return out
    .map((r) => (started ? r : { ...r, gap: null }))
    .sort((a, b) => Number(b.gap !== null) - Number(a.gap !== null) || kindOrder[a.kind] - kindOrder[b.kind] || a.subject.localeCompare(b.subject));
}

/** The deliverable rows of the matrix that need one person accountable. */
export function matrixGaps(rows: readonly MatrixRow[]): number {
  return rows.filter((r) => r.kind === 'deliverable' && r.gap !== null).length;
}

// The stakeholder register (section 6.3).

export function stakeholderName(s: StakeholderRow): string {
  return s.person?.name ?? s.groupName ?? '';
}

/** Whether an assessment says someone is less engaged than the project needs (the managers' alone). */
export function lessEngaged(s: StakeholderRow): boolean {
  const a = s.assessment;
  if (!a || !a.engagementNow || !a.engagementWanted) return false;
  return LEVEL_STEP[a.engagementNow] < LEVEL_STEP[a.engagementWanted];
}

/** The quarters in the order of what they ask: the people to manage closely first, those to watch last. */
const QUARTER_ORDER = ['manage_closely', 'keep_satisfied', 'keep_informed', 'watch'] as const;

export function stakeholderGroups(rows: readonly StakeholderRow[], manages: boolean) {
  // Listed by need: Manage closely, then Keep satisfied, Keep informed and Watch, each in the register's order.
  const rank = (s: StakeholderRow) => QUARTER_ORDER.indexOf(s.quarter as (typeof QUARTER_ORDER)[number]);
  const placed = rows.filter((s) => s.quarter !== null).sort((a, b) => rank(a) - rank(b));
  const closely = placed.filter((s) => s.quarter === 'manage_closely');
  return {
    placed,
    closely,
    // Listed under the map until rated: our side's people, whose ratings only the managers set and read, and anyone not yet rated.
    notOnMap: rows.filter((s) => s.quarter === null),
    lessEngaged: manages ? closely.filter(lessEngaged).length : null,
  };
}

// The communication plan (section 6.8).

export function audienceOf(i: Item): string {
  return i.audiencePartyName ?? i.audienceGroup ?? '';
}

/** The parties on the project, other than our own, that no message's audience reaches. */
export function unreachedParties(items: readonly Item[], parties: readonly { id: string; name: string; ourSide: boolean }[]): string[] {
  const reached = new Set(items.map((i) => i.audiencePartyId).filter((x): x is string => !!x));
  return parties.filter((p) => !p.ourSide && !reached.has(p.id)).map((p) => p.name);
}

/** The messages with a next date, soonest first. */
export function datedMessages(items: readonly Item[], dates: Record<string, { nextOn: string | null }>): { item: Item; on: string }[] {
  return items
    .map((item) => ({ item, on: dates[item.id]?.nextOn ?? null }))
    .filter((x): x is { item: Item; on: string } => x.on !== null)
    .sort((a, b) => a.on.localeCompare(b.on));
}

/** The communication plan's lanes, one per audience in order of its first message, for the next eight weeks. */
export function messageLanes(dated: readonly { item: Item; on: string }[]): { key: string; marks: { id: string; on: string }[] }[] {
  const lanes: { key: string; marks: { id: string; on: string }[] }[] = [];
  for (const d of dated) {
    const key = audienceOf(d.item);
    const lane = lanes.find((l) => l.key === key) ?? (lanes.push({ key, marks: [] }), lanes[lanes.length - 1]!);
    lane.marks.push({ id: d.item.id, on: d.on });
  }
  return lanes;
}

// The quality and acceptance checklist (section 6.11).

export type StepKey = 'criteria' | 'checks' | 'delivered' | 'accepted';
export const STEPS: readonly StepKey[] = ['criteria', 'checks', 'delivered', 'accepted'];

export interface DeliverableSteps {
  key: string;
  label: string;
  factId: string;
  taskId: string | null;
  checks: Check[];
  passed: number;
  done: Record<StepKey, boolean>;
  deliverable: DeliverablesData['deliverables'][number];
}

/** Each confirmed deliverable's four steps: criteria set (a check exists), checks done, delivered, accepted (step 3a). */
export function deliverableSteps(deliverables: DeliverablesData['deliverables'], checks: readonly Check[]): DeliverableSteps[] {
  return deliverables.map((d) => {
    const own = checks.filter((c) => c.subjectKey === `deliverable:${d.key}`);
    const passed = own.filter((c) => c.status === 'passed').length;
    const settled = own.length > 0 && own.every((c) => c.status === 'passed' || c.status === 'not_applicable');
    return {
      key: d.key,
      label: d.label,
      factId: d.factId,
      taskId: d.taskId,
      checks: own,
      passed,
      done: { criteria: own.length > 0, checks: settled, delivered: d.deliveredOn !== null, accepted: d.acceptedOn !== null },
      deliverable: d,
    };
  });
}

/** The checks someone reads without step 3a's delivery and acceptance, grouped by what they check. */
export function checksBySubject(checks: readonly Check[]): { key: string; subject: string; checks: Check[] }[] {
  const groups: { key: string; subject: string; checks: Check[] }[] = [];
  for (const c of checks) {
    const g = groups.find((x) => x.key === c.subjectKey) ?? (groups.push({ key: c.subjectKey, subject: c.subject, checks: [] }), groups[groups.length - 1]!);
    g.checks.push(c);
  }
  return groups;
}
