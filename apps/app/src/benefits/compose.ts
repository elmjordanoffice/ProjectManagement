/**
 * Benefits and one benefit as their pages draw them (docs/ui/pages/roles.md sections 13 and 14), put together from the
 * server's own answers: how each stands, what comes next, and where each of one benefit's values came from.
 */
import { trackShare, type StoneState } from '@almodeer/charts';
import { benefitTimeline, dueSince, measureBegun, stillToGo, VALUES_NEEDED, withOff, type BenefitStateKey, type BenefitTimeline, type DayOff, type MeasureField } from '@almodeer/domain';
import type { BenefitStanding, LiveBy } from '@almodeer/i18n';
import type { BenefitHistory, BenefitItem, ImportRow } from './data';
import { nextUp } from './recording';

const CLOSED: ReadonlySet<BenefitStateKey> = new Set(['realised', 'not_realised', 'stopped']);
/** Someone has given it a verdict that ends its measuring. */
export const closed = ({ state }: Pick<BenefitItem, 'state'>) => CLOSED.has(state);

/** It has a figure to reach, and which way is better. */
export const aimed = ({ measure }: Pick<BenefitItem, 'measure'>) => measure.better !== undefined && measure.targetValue !== undefined;

const STONES: Record<BenefitStateKey, StoneState> = { realised: 'done', met: 'done', short: 'risk', missed: 'late', awaited: 'risk', not_realised: 'open', too_early: 'none', no_value: 'none', not_started: 'none', stopped: 'none' };
export const stoneOf = (b: Pick<BenefitItem, 'state' | 'measure'>): StoneState => (b.state === 'short' && !aimed(b) ? 'none' : STONES[b.state]);

/** The day its target was met, which a verdict keeps. */
export const metOn = ({ reading }: Pick<BenefitItem, 'reading'>): string | null => (reading.key === 'met' ? reading.on : null);

/**
 * The day go-live is to come, while it is: the contract's, as the frame round the page says it, or, where the contract gives none,
 * the day it lands if the rest of the plan goes as planned.
 */
export function liveByOf(contract: string | null, plan: string | null, today: string, /** The contract's own day, where that is a day off. */ off?: DayOff): LiveBy | null {
  const by: LiveBy | null = contract ? { on: contract, from: 'contract', ...withOff({ off }) } : plan ? { on: plan, from: 'plan' } : null;
  return by && by.on >= today ? by : null;
}

/** Where one benefit stands, for its page's large thing. */
export function standingOf(b: Pick<BenefitItem, 'state' | 'reading' | 'measure' | 'measureReady' | 'latest' | 'targetDate' | 'verdict' | 'start'>, /** The day go-live is due or planned, while that is to come. */ liveBy: LiveBy | null = null): BenefitStanding {
  const still = b.latest ? stillToGo(b.latest.value, b.measure) : null;
  switch (b.state) {
    case 'realised':
    case 'stopped':
      return { is: b.state, on: b.verdict!.on };
    case 'not_realised':
      return { is: 'notRealised', still };
    case 'met':
      return { is: 'met', on: metOn(b)! };
    case 'missed':
      return { is: 'missed', still, by: b.targetDate! };
    case 'awaited':
      return { is: 'awaited', still, for: b.latest!.for };
    case 'short':
      return still === null ? { is: 'noTarget' } : { is: 'short', still, by: b.targetDate };
    case 'too_early':
      return { is: 'early', more: Math.max(1, VALUES_NEEDED - (b.reading.key === 'too_early' ? b.reading.count : 0)) as 1 | 2 | 3 };
    case 'no_value':
      return { is: 'empty' };
    case 'not_started': {
      const { start } = b;
      // Before go-live that is what its measuring waits for, set or not.
      if (start?.kind === 'go_live' && !start.on && !start.undated) return { is: 'live', by: liveBy };
      if (!b.measureReady || !start) return { is: measureBegun(b.measure) ? 'often' : 'unset' };
      if (start.kind === 'date') return { is: 'starts', on: start.date };
      return { is: start.undated ? 'undated' : 'after' };
    }
  }
}

/** How many benefits stand where, with those that no large thing may say more of than is known. */
export function standingCounts(benefits: readonly Pick<BenefitItem, 'state' | 'measure' | 'measureReady' | 'start'>[]): { counts: Partial<Record<BenefitStateKey, number>>; untold: { noTarget: number; notByLive: number } } {
  const counts: Partial<Record<BenefitStateKey, number>> = {};
  for (const { state } of benefits) counts[state] = (counts[state] ?? 0) + 1;
  return {
    counts,
    untold: {
      noTarget: benefits.filter((b) => b.state === 'short' && !aimed(b)).length,
      notByLive: benefits.filter(({ state, start }) => state === 'not_started' && start !== null && (start.kind !== 'go_live' || !!start.undated)).length,
    },
  };
}

/** How much of the way to its target a benefit has come; null where a figure for it is missing. */
export function shareOf({ baseline, latest, measure }: Pick<BenefitItem, 'baseline' | 'latest' | 'measure'>): number | null {
  if (!baseline || !latest || measure.targetValue === undefined) return null;
  return trackShare({ before: Number(baseline.value), now: Number(latest.value), target: measure.targetValue, ...(measure.better ? { better: measure.better } : {}) });
}

export type NextUp =
  /** Periods that have ended without a value; `for` is the oldest. */
  | { is: 'due'; on: string; for: string; count: number; benefit: BenefitItem }
  /** The running period's values, of every benefit measured by it. */
  | { is: 'soon'; on: string; for: string; every: 'month' | 'quarter'; benefits: BenefitItem[] }
  | { is: 'target' | 'starts'; on: string; benefit: BenefitItem };

/** What comes next: the values that wait first, then by day. */
export function composeNext(benefits: readonly BenefitItem[], today: string): NextUp[] {
  const open = benefits.filter((b) => !closed(b));
  const due = open.flatMap((benefit): NextUp[] => (benefit.due.length ? [{ is: 'due', on: dueSince(benefit.due[0]!), for: benefit.due[0]!, count: benefit.due.length, benefit }] : []));
  const soon = new Map<string, Extract<NextUp, { is: 'soon' }>>();
  for (const benefit of open) {
    const up = nextUp(benefit, today);
    const { every } = benefit.measure;
    if (!up || (every !== 'month' && every !== 'quarter')) continue;
    const key = `${every}:${up.for}`;
    const row = soon.get(key) ?? { is: 'soon', on: up.from, for: up.for, every, benefits: [] };
    row.benefits.push(benefit);
    soon.set(key, row);
  }
  const days = open.flatMap((benefit): NextUp[] => [
    ...(benefit.targetDate !== null && benefit.targetDate >= today && benefit.state !== 'met' ? [{ is: 'target' as const, on: benefit.targetDate, benefit }] : []),
    ...(benefit.start?.kind === 'date' && benefit.start.date > today ? [{ is: 'starts' as const, on: benefit.start.date, benefit }] : []),
  ]);
  const byDay = (a: NextUp, b: NextUp) => a.on.localeCompare(b.on);
  return [...due.sort(byDay), ...[...soon.values(), ...days].sort(byDay)];
}

/** What needs the reader first: benefits nobody has confirmed, then a value that waits for them, then what a benefit still lacks, then how those are measured that nobody has said it of. */
export type LeadIs = { is: 'drafts' } | { is: 'due'; next: Extract<NextUp, { is: 'due' }> } | { is: 'gap'; key: string } | { is: /** Only how often is missing. */ 'often' | 'unset'; first: BenefitItem; count: number } | { is: 'begin' } | null;

export function leadOf(of: { benefits: readonly BenefitItem[]; drafts: number; gaps: readonly { key: string }[]; changes: boolean; today: string }): LeadIs {
  if (of.drafts) return { is: 'drafts' };
  const next = composeNext(of.benefits, of.today).find((one) => one.is === 'due' && one.benefit.canRecord);
  if (next?.is === 'due') return { is: 'due', next };
  if (of.gaps[0]) return { is: 'gap', key: of.gaps[0].key };
  const unset = of.changes ? of.benefits.filter((b) => !b.measureReady && !closed(b)) : [];
  // What is asked of the first is counted for those it is asked of too: nothing set yet, or only how often missing.
  if (unset[0]) {
    const begun = measureBegun(unset[0].measure);
    return { is: begun ? 'often' : 'unset', first: unset[0], count: unset.filter(({ measure }) => measureBegun(measure) === begun).length };
  }
  return of.changes && !of.benefits.length ? { is: 'begin' } : null;
}

/** One benefit's drawing: its places, with the day of its target's figure left out where it has none. */
export const timelineOf = (b: BenefitItem, today: string): BenefitTimeline =>
  benefitTimeline({ every: b.measure.every, baseline: b.baseline, measured: b.measured, startedOn: b.startedOn, liveOn: b.start?.kind === 'go_live' ? (b.start.on ?? null) : null, targetDate: b.measure.targetValue === undefined ? null : b.targetDate, closed: closed(b) }, today);

type ValueRow = Extract<BenefitHistory, { type: 'value' }>;
export type VerdictRow = Extract<BenefitHistory, { type: 'verdict' }>;

/** What happened to a period's value: it was recorded, corrected or withdrawn, by whom and when. */
export type Happened =
  | { is: 'recorded'; on: string; by: string | null; imported: boolean; from: string | null; note: string | null }
  | { is: 'corrected'; on: string; by: string | null; was: string | null; reason: string | null; from: string | null; note: string | null }
  | { is: 'withdrawn'; on: string; by: string | null; value: string };

export interface PeriodStory {
  id: string;
  kind: 'value' | 'starting';
  for: string;
  /** Its value now; null where it was withdrawn and nothing took its place. */
  value: string | null;
  /** The latest first. */
  happened: Happened[];
}

const sourceOf = ({ fromWords, document, source, fileName }: ValueRow) => fromWords ?? document ?? (source === 'import' ? fileName : null);

/** Each period with everything that happened to its value, the latest period first and the value from before last. */
export function composeStory(history: readonly BenefitHistory[]): PeriodStory[] {
  const periods = new Map<string, ValueRow[]>();
  for (const row of history) {
    if (row.type !== 'value') continue;
    const key = row.kind === 'starting' ? 'starting' : row.for;
    periods.set(key, [...(periods.get(key) ?? []), row]);
  }
  const story = [...periods.values()].map((rows): PeriodStory => {
    const latest = [...rows].sort((a, b) => b.at.localeCompare(a.at));
    const now = latest.find(({ withdrawn, replaced }) => !withdrawn && !replaced) ?? null;
    const happened = latest.flatMap((row): Happened[] => {
      const { on, by, withdrawn, value } = row;
      return [
        ...(withdrawn ? [{ is: 'withdrawn' as const, on: withdrawn.on, by: withdrawn.by, value }] : []),
        row.replaces
          ? { is: 'corrected', on, by, was: row.replaces.value, reason: row.reason, from: sourceOf(row), note: row.note }
          : { is: 'recorded', on, by, imported: row.source === 'import', from: sourceOf(row), note: row.note },
      ];
    });
    return { id: (now ?? latest[0]!).id, kind: latest[0]!.kind, for: (now ?? latest[0]!).for, value: now?.value ?? null, happened };
  });
  return story.sort((a, b) => Number(a.kind === 'starting') - Number(b.kind === 'starting') || b.for.localeCompare(a.for));
}

/** The verdicts given, the latest first. */
export const verdictsOf = (history: readonly BenefitHistory[]): VerdictRow[] => history.filter((row): row is VerdictRow => row.type === 'verdict');

type Taken = 'keep' | 'correct' | 'same';
/** A row of the file that nothing is read from, and why. */
export type LeftOut = ImportRow & { outcome: Exclude<ImportRow['outcome'], Taken> };
const TAKEN: readonly ImportRow['outcome'][] = ['keep', 'correct', 'same'] satisfies Taken[];

/** A values file's rows by what becomes of them. */
export function composeImport(rows: readonly ImportRow[]): { adds: ImportRow[]; changes: ImportRow[]; same: number; out: LeftOut[] } {
  return {
    adds: rows.filter(({ outcome }) => outcome === 'keep'),
    changes: rows.filter(({ outcome }) => outcome === 'correct'),
    same: rows.filter(({ outcome }) => outcome === 'same').length,
    out: rows.filter((row): row is LeftOut => !TAKEN.includes(row.outcome)),
  };
}

type SetBy = { field: MeasureField; on: string; by: string | null };

/** Who set how a benefit is measured: what most of it was set by, said once, and what was set at another time or by someone else. */
export function settingsOf(set: readonly SetBy[]): { usual: SetBy | null; apart: SetBy[] } {
  const like = (one: SetBy) => set.filter(({ on, by }) => on === one.on && by === one.by);
  const usual = set.reduce<SetBy | null>((most, one) => (most && like(most).length >= like(one).length ? most : one), null);
  return { usual, apart: usual ? set.filter((one) => !like(usual).includes(one)) : [] };
}
