/**
 * What a report's document holds (docs/architecture.md sections 3.9 and 3.9.1): `outgoing.content`
 * of kind `report`, so the approval fingerprint (the SHA-256 of the content) covers everything that
 * is approved: every block with what it shows, every figure as shown with its edited mark, the
 * register entries it holds, what the project manager included on purpose, and the words.
 *
 * The database reads `kind`, `blocks[].key`, `figures[key].value` and `.edited`, `entries` and
 * `includedOnPurpose`; the rest is what code composed. Blocks hold the project's own names and the
 * keys of their figures, never a figure's value: values are read from `figures`, so a hand edit
 * shows wherever the figure is used. Nothing composed is worded: `layout.ts` words it in a language,
 * and `frozen.ts` writes those words into the stored content in each of the report's languages, in
 * the shape its files and live link page read (`FrozenReportContent`, packages/domain).
 */
import { z } from 'zod';
import { ReportContentLogo, type Burndown, type CountUnit, type DayOff, type Delivered, type Dimension, type Measure, type ProjectStatus, type ReportAudience, type ReportContentPart, type ReportKind, type ReportPapers, type ReportWords } from '@almodeer/domain';
import type { AgileForWords } from '@almodeer/i18n';
import type { BurndownInput, BurnupInput, VelocityInput } from '@almodeer/charts';

/** The block keys of `app.report_block_keys()` this code composes. */
export const CONTENT_BLOCKS = [
  'heading',
  'summary',
  'status',
  'milestones',
  'milestones_expected',
  'milestone',
  'work',
  'budget',
  'risks',
  'issues',
  'decisions',
  'changes',
  'we_owe',
  'you_owe',
  'deliveries',
  'payments',
  'final_payments',
  'coming_up',
  'needs_from_sponsor',
  'changed_since',
  'follow_ups',
  'handover',
  'still_open',
  'lessons',
  'benefits',
  'custom',
  'sprints',
  'releases',
  'velocity',
] as const;
export type ContentBlockKey = (typeof CONTENT_BLOCKS)[number];

/** A count of points, with one decimal at most (docs/delivery-and-agile.md section 6.1). */
export const FIGURE_UNITS = ['date', 'minor', 'count', 'status', 'text', 'points'] as const;
export type FigureUnit = (typeof FIGURE_UNITS)[number];
export type FigureValue = string | number | null;

/**
 * Where a figure came from: the measure and the records it counted (`report_figure.source`). A
 * figure opens its source where the reader may see it: a milestone its task, the status its reasons,
 * the budget the budget summary.
 */
export type FigureSource =
  | { measure: 'task'; taskId: string }
  | { measure: 'moved_schedule'; taskId: string }
  | { measure: 'status'; snapshotId: string | null }
  | { measure: 'forecast'; taskId: string | null }
  | { measure: 'budget_summary' }
  | { measure: 'register_entry'; entryId: string }
  | { measure: 'decision'; decisionId: string }
  | { measure: 'change_request'; changeRequestId: string }
  | { measure: 'acceptance'; acceptanceId: string; taskId: string }
  | { measure: 'payment_request'; outgoingId: string }
  | { measure: 'contract_date'; ruleId: string; on: string }
  | { measure: 'tasks'; taskIds: string[] }
  | { measure: 'register_count'; kind: string; entryIds: string[] }
  /** A value of a saved custom report: its catalogue measure, the report, and the group it counts (its keys; none for its total). */
  | { measure: Measure; savedReportId: string; keys: string[] }
  /** Work in sprints: a sprint's counts, a release's, a release's forecast, and done per sprint. */
  | { measure: 'sprint'; sprintId: string }
  | { measure: 'release'; releaseId: string }
  | { measure: 'release_forecast'; releaseId: string }
  | { measure: 'velocity' };

/** Whether a figure is a value of a saved custom report added as a block. */
export const fromCustomReport = (source: FigureSource): source is Extract<FigureSource, { savedReportId: string }> => 'savedReportId' in source;

/**
 * Whether a figure is the status's own: the status, its "since" day and the finish forecast's dates.
 * There is one status for everyone (docs/reports-and-sponsor.md sections 2 and 9), so no one edits
 * these by hand; "Compose again" is the only way they change. `report_figure_computed_only` in the
 * database refuses a hand edit of them too.
 */
export const computedOnly = (source: Pick<FigureSource, 'measure'>) => source.measure === 'status' || source.measure === 'forecast' || source.measure === 'release_forecast';

/** A figure as code composed it: the row `report_figure` keeps. */
export interface FigureSpec {
  key: string;
  /** In English, for the row; the app and the files label a figure by its role in their own language. The same fact has the same label wherever a report gives it (`sameFact`). */
  label: string;
  unit: FigureUnit;
  source: FigureSource;
  computed: FigureValue;
}

/** The record a figure is about: a task for its own figures and for its acceptance's, and any other source as it stands. */
const recordOf = (source: FigureSource) => ('taskId' in source && source.taskId !== null ? source.taskId : JSON.stringify(source));

/** Whether two figures of a report give the same fact, the day a milestone was done in Milestones and in what changed since: one changed by hand changes the other too. */
export const sameFact = (a: Omit<FigureSpec, 'key'>, b: Omit<FigureSpec, 'key'>) =>
  a.label === b.label && a.unit === b.unit && JSON.stringify(a.computed) === JSON.stringify(b.computed) && recordOf(a.source) === recordOf(b.source);

/** One record a block lists: its id, its name as the project holds it, the keys of its figures by role, and what code knows of it. */
export interface ContentRow {
  id: string;
  name: string;
  figures: Record<string, string>;
  /** Words code chose for it: `done`, `late`, `passed` (work of ours past its day, in a client's report), `delivered` with `for_client` or `for_party` (delivered on `figures.delivered`, and whom it waits for), `expected_after`, `accepted`, `deemed`, `waits_for_team`, `after_ours` (it isn't theirs to do until ours is done), `next_report`, `agreed` (its date is the one first agreed, not the contract's) and the like. */
  tags: string[];
  /** A clause, a number or a rating, as the record holds it. */
  source?: string | null;
  /** Where the contract gives the second date of a milestone it dates twice (`figures.other`), while the two are not settled. */
  otherSource?: string | null;
  /** The contract's own day, where that is a day off and the due date is the working day before it. */
  off?: DayOff;
  /** What a lesson says to do next time. */
  nextTime?: string | null;
  /** Work of the report's party that waits for earlier work: the earlier pieces that are also theirs, by name. */
  waitsFor?: string[];
  /** A register entry not marked safe to share outside: flagged for a client or the team unless included on purpose. */
  internal?: boolean;
}

/**
 * A status reason as the status block keeps it, for its readers' words (docs/reports-and-sponsor.md
 * section 9.2). The amounts of the two cost reasons are kept only in a report for the sponsor composed
 * by a reader of the budget, as decimal strings; every other report keeps those reasons without them,
 * as team members and observers read them. A payment overdue keeps its day only: its title and amount
 * are in the managers' words alone, and no report is in those.
 */
export type StoredReasonWords =
  | { key: 'key_date_missed' | 'contract_date_missed'; items: { taskId: string; name: string; due: string; source: string | null; other?: { date: string; source: string | null }; /** The contract's own day, a day off, that `due` is the working day before. */ off?: DayOff; owedToParty: boolean; /** Its date stands with its source under Milestones, so the reason names it alone. */ dated?: true }[] }
  | { key: 'duty_missed'; items: { label: string; due: string; clause: string | null }[] }
  | { key: 'payment_overdue'; items: { due: string }[] }
  | { key: 'spent_over_budget'; amounts: { spentMinor: string; plannedMinor: string; currency: string; digits: number } | null }
  | { key: 'likely_after_contract'; firstOn: string; likely: string | null; contract: string; /** Counting from before, while no work leads to go-live: it was late, and has no likely finish now. */ unlinked?: true }
  | { key: 'cost_forecast_over'; firstOn: string; amounts: { forecastMinor: string; plannedMinor: string; currency: string; digits: number } | null }
  | { key: 'owed_work_at_risk'; firstOn: string; count: number };

/**
 * A saved custom report as a report holds it (section 12.3), run for whoever composed the report,
 * under their access: what it counts and by what, the period, the names of the records it groups by,
 * and for each group and for the totals a figure key per measure (null for a measure the composer
 * may not read).
 */
export interface CustomTable {
  savedReportId: string;
  name: string;
  measures: Measure[];
  dimensions: Dimension[];
  withheld: boolean[];
  period: { from: string; to: string } | null;
  names: Record<string, string>;
  money: { currency: string; digits: number };
  rows: { keys: string[]; figures: (string | null)[] }[];
  totals: (string | null)[];
}

/** The blocks that list records, one row each. */
export const LIST_BLOCKS = [
  'milestones',
  'milestones_expected',
  'milestone',
  'risks',
  'issues',
  'decisions',
  'changes',
  'we_owe',
  'you_owe',
  'deliveries',
  'payments',
  'final_payments',
  'coming_up',
  'needs_from_sponsor',
  'follow_ups',
  'lessons',
  'benefits',
] as const satisfies readonly ContentBlockKey[];
export type ListKey = (typeof LIST_BLOCKS)[number];
export interface ListBlock {
  key: ListKey;
  rows: ContentRow[];
  /**
   * Risks, issues or benefits, when the project had confirmed none on the day it was composed: nobody had
   * looked, so the section says that rather than that there is nothing to report.
   */
  noneConfirmed?: true;
  /**
   * What each side owes the other: the day the list goes up to, and how many open commitments of that side it
   * leaves out, because they are due later, have no date, or come after the most a list holds. `besides`: the first two
   * without the milestones that the report gives with their dates, for a paper that holds them all on one line of dates.
   */
  upTo?: { on: string; later: number; undated: number; cut: number; besides?: { later: number; undated: number } };
  /** Milestones: how many open ones it leaves out, and the last day it gives. */
  more?: { count: number; after: string };
}
export const isListBlock = (b: ContentBlock): b is ListBlock => (LIST_BLOCKS as readonly string[]).includes(b.key);

/** The parts whose rows give a date with the clause that sets it. */
const DATED_BY_CLAUSE: readonly ContentBlockKey[] = ['milestones', 'milestones_expected', 'milestone', 'work', 'we_owe', 'you_owe', 'coming_up', 'releases'];

/**
 * The figures of a report that are the contract's own dates. Nobody changes one by hand: the report would name the clause beside
 * a day the clause doesn't give, and give two days for one date. It is put right in the contract, and the report composed again.
 */
export function contractDates(blocks: readonly ContentBlock[]): Set<string> {
  const keys = new Set<string>();
  for (const block of blocks) {
    const rows = !DATED_BY_CLAUSE.includes(block.key) ? [] : block.key === 'work' ? block.next : 'rows' in block ? block.rows : [];
    for (const { figures: f, source, otherSource } of rows) {
      if (source) for (const key of [f.due, f.contract, f.on]) if (key) keys.add(key);
      if (otherSource && f.other) keys.add(f.other);
    }
  }
  return keys;
}

export type ContentBlock =
  | { key: 'heading'; project: string; code: string; organisation: string; party: string | null; preparedBy: string; /** The sponsor by name, on a paper for the sponsor. */ sponsor?: string | null }
  | { key: 'summary' }
  | {
      key: 'status';
      /**
       * Figure keys: status.word, status.since, forecast.likely, forecast.earliest, forecast.contract_date. No status.word and
       * no status.since while the project has no status yet (packages/domain `NoStatusReason`).
       */
      figures: Record<string, string>;
      snapshotId: string | null;
      /** When the status last changed; null while the status pipeline has recorded none and code computed it here. */
      updatedAt: string | null;
      /** The project's day of that; a report composed before it was kept named the day it was composed. */
      updatedOn?: string;
      timeZone: string;
      /** The day the forecast was worked out, the today line of its visual. */
      computedOn: string;
      /** The project's currency, for the amounts some reasons name. */
      money: { currency: string; digits: number };
      reasons: StoredReasonWords[];
      /** Only in the sponsor's report, while what builds up keeps the first status back: what that is, by the day it counts from, and the status that day brings. */
      first?: { on: string; status: ProjectStatus; reasons: StoredReasonWords[] }[];
      forecast: {
        case: 'range' | 'no_baseline' | 'too_early' | 'too_slow' | 'no_schedule' | 'unlinked' | 'finished';
        keyName: string | null;
        contractSource: string | null;
        /** The contract's own day, where that is a day off and the contract date's figure the working day before it. */
        contractOff?: DayOff;
        pace: { doneDays: number; plannedDays: number; value: number } | null;
        remaining: number | null;
        needed: number | null;
        baselineSavedOn: string | null;
        /** `days` in calendar days, on every report composed since they were counted. */
        against: { side: 'before' | 'on' | 'after'; days?: number | null; workingDays: number | null } | null;
        oneDate: boolean;
        /** Only once the key date's milestone is done: the day it was done and the calendar days from the contract date. */
        done?: { on: string | null; days: number | null };
        /** Only while that milestone is delivered and waits for its party: the day, how many calendar days after its date, and whom it waits for. */
        delivered?: Delivered;
        /** Only while no work leads to go-live: the day the open work ends. A client's report never says it. */
        unlinked?: { workEnds: string | null };
        /** Only on work in sprints or in a flow that is too early to forecast: what can't be measured yet. */
        agile?: AgileForWords;
      };
      note: { body: string; by: string; on: string } | null;
    }
  | { key: 'budget'; case: 'no_lines' | 'no_costs' | 'too_early' | 'forecast'; currency: string; digits: number; figures: Record<string, string> }
  | { key: 'work'; done: ContentRow[]; next: ContentRow[]; figures: Record<string, string> }
  | { key: 'still_open'; figures: Record<string, string> }
  | { key: 'handover'; done: boolean; note: string | null }
  | { key: 'changed_since'; since: string | null; rows: ContentRow[] }
  | { key: 'custom'; tables: CustomTable[] }
  | SprintsBlock
  | ReleasesBlock
  | VelocityBlock
  | ListBlock;

/**
 * The sprint ended in the period, or the current one (docs/delivery-and-agile.md section 17.5): its
 * goal, what was done of its scope, the items carried over, accepted and returned, and the items for
 * this audience (for a client, those shared with their party only). The burndown is the team's own:
 * a client's report holds it only once a manager adds it, and the project manager includes it on
 * purpose (`burndown`, which the database checks on approval).
 */
export interface SprintsBlock {
  key: 'sprints';
  sprint: { id: string; number: number; name: string | null; goal: string | null; startsOn: string; endsOn: string; state: 'active' | 'closed' };
  unit: CountUnit;
  /** Figure keys: done, scope, carried, accepted, returned; and added, of a sprint that closed with something that came in after its start. */
  figures: Record<string, string>;
  /** The sprint's items for this audience, with their tags: done, carried, accepted, returned, added. */
  rows: ContentRow[];
  burndown?: { figures: Burndown; chart: BurndownInput; today: string };
}

/**
 * Each release not yet delivered: its milestone and due date, done of scope, its planned date, and
 * its likely date with the progress chart. For a client, only the releases tied to their party's
 * milestones, and the likely date and the chart's forecast only once added and included on purpose
 * (`forecast`, which the database checks on approval).
 */
export interface ReleasesBlock {
  key: 'releases';
  /** In continuous flow, which has no sprints: the chart's periods are weeks, named by the day each ends. */
  flow?: boolean;
  rows: (ContentRow & { number: number; unit: CountUnit })[];
  forecast?: { releaseId: string; case: 'forecast' | 'too_early' | 'nothing_done' | 'delivered'; perSprint: number | null; lastThree: number[]; leftWithBefore: number; sprintsNeeded: number | null; chart: BurnupInput }[];
}

/** Done per sprint, the last six closed sprints, the team's and never a person's. */
export interface VelocityBlock {
  key: 'velocity';
  unit: CountUnit;
  closed: number;
  sprints: { number: number; startsOn: string; endsOn: string; planned: number | null; done: number }[];
  average: number | null;
  chart: VelocityInput;
  /** Figure key of the average, when three sprints have closed. */
  figures: Record<string, string>;
}

/**
 * A figure as the report holds it: the value shown and whether it was edited by hand (the two the
 * database checks against the figure's row), its unit, where it came from, the value Almodeer
 * computed, and who edited it.
 */
export interface ContentFigure {
  value: FigureValue;
  edited: boolean;
  unit: FigureUnit;
  /** Where it came from (`report_figure.source`), which the app opens. */
  from: FigureSource;
  computedValue: FigureValue;
  editedBy: string | null;
}

/** A figure's words in each of the report's languages, as the stored content keeps them: its label, its value as shown, the value computed when edited by hand, and its source. */
export interface FigureWords {
  label: ReportWords;
  shown: ReportWords;
  computed: ReportWords | null;
  source: ReportWords | null;
}

/** One part of the words, as shown: Deputy's, edited by a manager, or added by one. */
export interface Word {
  text: string;
  /** The lines it cites, E1…; none for words a manager wrote. */
  refs: string[];
  origin: 'deputy' | 'edited' | 'added';
  /** The manager who edited or added it. */
  by: string | null;
}

export interface Words {
  summary: Word | null;
  points: Word[];
  slides: (Word & { slide: string })[];
  /** How many parts of Deputy's answer were kept and dropped, for "Kept 3, dropped 1". */
  kept: number;
  dropped: number;
  /** The answer came from a hand-written test fixture, never a model: labelled so wherever it shows. */
  handWritten: boolean;
  /** A fingerprint of the lines Deputy was given: once they change, the words offer "Draft again". */
  linesKey: string | null;
}

export interface ReportContent {
  kind: 'report';
  reportKind: ReportKind;
  audience: ReportAudience;
  language: 'en' | 'ar' | 'both';
  /** From the day after the last one that its readers were given, to the day its facts are of and never past its own (section 12.2). */
  period: { from: string; to: string };
  /** Somebody chose the day on which its period begins, so it stays there when the draft is brought up to date. */
  startChosen?: boolean;
  /** The day from which the sponsor's one page says what changed; any other report says it from the day on which its period begins. */
  since?: string;
  /** The report's date: the rule's date that scheduled it, or the day it was composed. */
  date: string;
  /** The project's day its figures were last composed on: the day its words and its drawings speak from, whenever it is read. Absent on a report from before it was kept (`composedDay`). */
  composedOn?: string;
  /** The milestone a milestone report is about; null for the closure report and every other kind. */
  milestoneTaskId: string | null;
  blocks: ContentBlock[];
  figures: Record<string, ContentFigure>;
  entries: string[];
  includedOnPurpose: string[];
  /** Blocks a manager removed, kept in the history copy as "Removed by {name}". */
  removed: { key: ContentBlockKey; by: string }[];
  words: { en?: Words; ar?: Words };
  /** The organisation's logo file, written when the project manager approves the report. */
  logo?: ReportContentLogo | null;
  /** The backlog items and the releases the report holds (docs/delivery-and-agile.md section 17.5), which the database checks on approval. */
  items?: string[];
  releases?: string[];
  /** The flagged parts of work in sprints a manager added to a client's report: the burndown, the releases' likely dates and forecast. */
  parts?: ('burndown' | 'forecast')[];
}

/**
 * The content as stored: what code composed, with the words it shows in each of the report's
 * languages, so the fingerprint covers them and its files and live link page need nothing else.
 */
export interface StoredContent extends Omit<ReportContent, 'blocks' | 'figures'> {
  title: ReportWords;
  blocks: (ContentBlock & { heading?: ReportWords; parts: ReportContentPart[] })[];
  figures: Record<string, ContentFigure & FigureWords>;
  /** The status's sentences an organisation template fills besides the figures, in each language. */
  fields: Record<string, ReportWords>;
  /** The report as it is set on its sheet, in each of its languages. */
  paper: ReportPapers;
}

const figureValue = z.union([z.string(), z.number(), z.null()]);
const word = z.object({ text: z.string().min(1).max(2000), refs: z.array(z.string()).max(20), origin: z.enum(['deputy', 'edited', 'added']), by: z.string().nullable() });
const words = z.object({
  summary: word.nullable(),
  points: z.array(word).max(8),
  slides: z.array(word.extend({ slide: z.string() })).max(20),
  kept: z.number().int().min(0),
  dropped: z.number().int().min(0),
  handWritten: z.boolean(),
  linesKey: z.string().nullable(),
});

/** The content as stored, read back as code composed it; the words beside it are written afresh with every change. */
export const ReportContentSchema = z.object({
  kind: z.literal('report'),
  reportKind: z.enum(['weekly_status', 'monthly', 'steering_pack', 'sponsor_summary', 'client_progress', 'milestone_closure']),
  audience: z.enum(['client', 'sponsor', 'team']),
  language: z.enum(['en', 'ar', 'both']),
  period: z.object({ from: z.string(), to: z.string() }),
  startChosen: z.boolean().optional(),
  since: z.string().optional(),
  date: z.string(),
  composedOn: z.string().optional(),
  milestoneTaskId: z.string().nullable(),
  blocks: z.array(z.looseObject({ key: z.enum(CONTENT_BLOCKS) })),
  figures: z.record(
    z.string(),
    z.object({ value: figureValue, edited: z.boolean(), unit: z.enum(FIGURE_UNITS), from: z.looseObject({ measure: z.string() }), computedValue: figureValue, editedBy: z.string().nullable() }),
  ),
  entries: z.array(z.string()),
  includedOnPurpose: z.array(z.string()),
  removed: z.array(z.object({ key: z.enum(CONTENT_BLOCKS), by: z.string() })),
  words: z.object({ en: words.optional(), ar: words.optional() }),
  logo: ReportContentLogo.nullable().optional(),
  items: z.array(z.string()).optional(),
  releases: z.array(z.string()).optional(),
  parts: z.array(z.enum(['burndown', 'forecast'])).optional(),
});

/** The content as code composed it, without the words stored beside it, which are written afresh from it. */
export function parseContent(raw: unknown): ReportContent {
  const parsed = ReportContentSchema.parse(raw);
  const blocks = parsed.blocks.map(({ heading: _heading, parts: _parts, ...block }) => block);
  return { ...parsed, blocks } as unknown as ReportContent;
}

/** The day a report's words and drawings speak from: the day it was composed; for one from before that was kept, its status's day, else the end of its period. */
export function composedDay(content: Pick<ReportContent, 'composedOn' | 'blocks' | 'period'>): string {
  const status = content.blocks.find((b): b is Extract<ContentBlock, { key: 'status' }> => b.key === 'status');
  return content.composedOn ?? status?.computedOn ?? content.period.to;
}

/** The languages a report is written in, one run each. */
export const languagesOf = (language: ReportContent['language']): ('en' | 'ar')[] => (language === 'both' ? ['en', 'ar'] : [language]);

/** A record's id as a part of a figure's key: figure keys hold lowercase letters, digits and underscores. */
export const keyPart = (id: string) => id.toLowerCase().replace(/[^a-z0-9]/g, '_');
