/**
 * Composes the six ready-made reports from the project's data (docs/reports-and-sponsor.md sections
 * 12.2, 12.3 and 12.5): which blocks a report holds for its audience, what each block lists, and
 * every figure in it, each with the measure and the records it counted. Pure: `sources.ts` reads the
 * project, and this decides what a report says.
 *
 * Audience rules. A block a report's audience never gets is never composed. A block flagged for the
 * audience is left out unless a manager adds it, and is flagged at once; a register entry not marked
 * safe to share outside is left out of a client's or the team's report unless a manager adds it, and
 * is flagged the same way. The project manager approves a report holding flagged items only by
 * including them on purpose, which the approval fingerprint covers. No block draws a health ring.
 */
import { benefitRows } from '../benefits/report';
import {
  addCalendarDays,
  AGILE_REPORT_BLOCKS,
  BLOCK_RULES,
  inSprint,
  latestAnswers,
  likelyAfterDue,
  sprintCount,
  statesBefore,
  customBlockRule,
  finishOf,
  foldRating,
  milestoneDates,
  MEASURE_INFO,
  REPORT_KIND_INFO,
  riskNeedsAttention,
  type AgileFinishForecast,
  type BlockRule,
  type MilestoneDates,
  type ReportAudience,
  type ReportBlock,
  type ReportKind,
  type RiskRating,
  type StatusReason,
} from '@almodeer/domain';
import { isListBlock, keyPart, type ListBlock, type ContentBlock, type ContentBlockKey, type ContentRow, type CustomTable, type FigureSource, type FigureSpec, type FigureUnit, type FigureValue, type ReleasesBlock, type SprintsBlock, type StoredReasonWords, type VelocityBlock } from './content';
import type { CalendarDate, ReportSources } from './sources';
import { burndownOf, releaseCharts, velocityOf } from '../sprintRecords/charts';
import { burndownInput, burnupInput, velocityInput } from '../sprintRecords/chartInputs';

/** The content blocks a report kind offers; a saved custom report is added as a block of its own (`custom`). */
type OfferedKey = Exclude<ContentBlockKey, 'custom'>;

/** The content blocks each of the domain's blocks is composed as. */
const CONTENT_OF: Record<ReportBlock, OfferedKey[]> = {
  heading: ['heading'],
  summary: ['summary'],
  status_forecast: ['status'],
  milestones: ['milestones'],
  milestones_expected: ['milestones_expected'],
  work: ['work'],
  budget: ['budget'],
  risks_issues: ['risks', 'issues'],
  decisions: ['decisions'],
  change_requests: ['changes'],
  owe_need: ['we_owe', 'you_owe'],
  deliveries: ['deliveries'],
  payments: ['payments'],
  coming_up: ['coming_up'],
  pm_needs: ['needs_from_sponsor'],
  what_changed: ['changed_since'],
  handover: ['handover'],
  still_open: ['still_open'],
  lessons: ['lessons'],
  benefits: ['benefits'],
  sprints: ['sprints'],
  releases: ['releases'],
  velocity: ['velocity'],
};

/** The domain's block a content block belongs to, for its audience rule. */
const DOMAIN_OF: Record<OfferedKey, ReportBlock> = {
  heading: 'heading',
  summary: 'summary',
  status: 'status_forecast',
  milestones: 'milestones',
  milestones_expected: 'milestones_expected',
  milestone: 'milestones',
  work: 'work',
  budget: 'budget',
  risks: 'risks_issues',
  issues: 'risks_issues',
  decisions: 'decisions',
  changes: 'change_requests',
  we_owe: 'owe_need',
  you_owe: 'owe_need',
  deliveries: 'deliveries',
  payments: 'payments',
  final_payments: 'payments',
  coming_up: 'coming_up',
  needs_from_sponsor: 'pm_needs',
  changed_since: 'what_changed',
  follow_ups: 'still_open',
  handover: 'handover',
  still_open: 'still_open',
  lessons: 'lessons',
  benefits: 'benefits',
  sprints: 'sprints',
  releases: 'releases',
  velocity: 'velocity',
};

/**
 * How an audience gets a block: in by default, flagged (left out unless a manager adds it), or never.
 * Decisions for a client are those from minutes of meetings with that party, which arrive with step
 * 3e; until then every decision in a client's report is one a manager added, so the block is flagged.
 */
export function blockRule(key: OfferedKey, audience: ReportAudience): 'in' | 'flagged' | 'never' {
  const rule: BlockRule = BLOCK_RULES[DOMAIN_OF[key]][audience];
  if (rule === 'never') return 'never';
  if (rule === 'flagged' || rule === 'minutes_party') return 'flagged';
  return 'in';
}

/** How an audience gets a saved custom report as a block: the strictest rule of its measures' blocks (section 12.3). */
const tableRule = (t: Pick<CustomTable, 'measures'>, audience: ReportAudience) => customBlockRule(t.measures, audience);

/** How an audience gets a block as composed: a custom block by the saved reports it holds, any other by its key. */
export function contentRule(block: ContentBlock, audience: ReportAudience): 'in' | 'flagged' | 'never' {
  if (block.key !== 'custom') return blockRule(block.key, audience);
  const rules = block.tables.map((t) => tableRule(t, audience));
  return rules.includes('never') ? 'never' : rules.includes('flagged') ? 'flagged' : 'in';
}

/**
 * The blocks a report of a kind offers its audience, in order: those in by default, and those a
 * manager may add, which are flagged. The blocks of work in sprints only on a project with sprints.
 */
export function blocksOffered(kind: ReportKind, audience: ReportAudience, milestone: boolean, sprints = false): { key: OfferedKey; rule: 'in' | 'flagged' }[] {
  let keys: OfferedKey[];
  if (kind === 'milestone_closure') {
    keys = milestone
      ? ['heading', 'summary', 'milestone', 'deliveries', 'payments', 'follow_ups']
      : ['heading', 'summary', 'milestones', 'final_payments', 'handover', 'still_open', 'lessons', 'benefits', 'budget'];
  } else {
    keys = REPORT_KIND_INFO[kind].blocks.filter((b) => sprints || !(AGILE_REPORT_BLOCKS as readonly string[]).includes(b)).flatMap((b) => CONTENT_OF[b]);
  }
  if (!REPORT_KIND_INFO[kind].audiences.includes(audience)) return [];
  return keys.flatMap((key) => {
    // Open follow-ups name our own work, so they stay in the sponsor's milestone report.
    const rule = key === 'follow_ups' && audience !== 'sponsor' ? 'never' : blockRule(key, audience);
    return rule === 'never' ? [] : [{ key, rule }];
  });
}

/** Why an item is flagged for its audience (section 12.5): internal for a client, not for the whole team for the team. */
export function flagOf(audience: ReportAudience): 'internal' | 'not_whole_team' | null {
  return audience === 'client' ? 'internal' : audience === 'team' ? 'not_whole_team' : null;
}

export interface ComposeRequest {
  kind: ReportKind;
  audience: ReportAudience;
  period: { from: string; to: string };
  /** The day from which it says what changed: that on which its period begins, and for the sponsor's one page, which is of a day, the one after the last that was given. */
  since: string;
  /** The client party a client report is addressed to. */
  partyId: string | null;
  /** For a milestone report, the milestone; null for the closure report. */
  milestoneTaskId: string | null;
  /** The blocks the report holds: those in by default when composed first, and as the managers left them when composed again. */
  blocks: ContentBlockKey[];
  /** Register entries not marked safe to share outside that a manager added to a client's or the team's report. */
  addedEntries: string[];
  /** The saved custom reports a manager added, in order, held in the `custom` block. */
  custom: string[];
  /** The flagged parts of work in sprints a manager added to a client's report. */
  parts: ('burndown' | 'forecast')[];
}

export interface Composition {
  blocks: ContentBlock[];
  figures: FigureSpec[];
  /** The register entries the report holds. */
  entries: string[];
  /** The backlog items and the releases it holds, which the database checks on approval. */
  items: string[];
  releases: string[];
}

/**
 * Whether a block of work in sprints holds a part flagged for a client (docs/delivery-and-agile.md
 * section 17.5): a sprint's burndown, or the releases' likely dates and the chart's forecast.
 */
export function holdsFlaggedPart(block: ContentBlock, audience: ReportAudience): boolean {
  if (audience !== 'client') return false;
  return (block.key === 'sprints' && block.burndown !== undefined) || (block.key === 'releases' && block.forecast !== undefined);
}

/** The items a report holds that its audience gets only when the project manager includes them on purpose. */
export function flaggedItems(audience: ReportAudience, blocks: readonly ContentBlock[]): { blocks: ContentBlockKey[]; entries: string[] } {
  if (flagOf(audience) === null) return { blocks: [], entries: [] };
  const flaggedBlocks = blocks.filter((b) => contentRule(b, audience) === 'flagged' || holdsFlaggedPart(b, audience)).map((b) => b.key);
  const entries = blocks.flatMap((b) => (isListBlock(b) && (b.key === 'risks' || b.key === 'issues' || b.key === 'benefits') ? b.rows.filter((r) => r.internal).map((r) => r.id) : []));
  return { blocks: flaggedBlocks, entries };
}

/** The blocks a new report holds by default. */
export function defaultBlocks(kind: ReportKind, audience: ReportAudience, milestone: boolean, sprints = false): OfferedKey[] {
  return blocksOffered(kind, audience, milestone, sprints)
    .filter((b) => b.rule === 'in')
    .map((b) => b.key);
}

/** The earlier of two days. */
export const earlierOf = (a: string, b: string): string => (a < b ? a : b);

/**
 * The day on which a report's period begins by itself, when it ends on `to` (section 12.2): the day after the last one of its kind
 * that the same readers were given ends, so that nothing falls between two reports and nothing is told twice. `given`: that day, or
 * null until they were given one, when each kind has a beginning of its own. One made on the very day that the last one ends is of
 * that day alone. A milestone's report and the closure report hold all that is known of theirs, whenever it was, so they run from the project's start.
 */
export function beginsOn(kind: ReportKind, to: string, given: string | null, projectStart: string | null): string {
  const start = projectStart ? earlierOf(projectStart, to) : to;
  if (kind === 'milestone_closure') return start;
  if (given !== null) return earlierOf(addCalendarDays(given, 1), to);
  switch (kind) {
    case 'weekly_status':
      return addCalendarDays(to, -6);
    case 'monthly':
    case 'steering_pack':
      return `${to.slice(0, 8)}01`;
    case 'client_progress':
      return start;
    case 'sponsor_summary':
      return to;
  }
}

/** The length of a report's period in days, for what comes next: a week, a month, or the period itself. */
function nextWindow(kind: ReportKind, period: { from: string; to: string }): number {
  if (kind === 'weekly_status') return 7;
  if (kind === 'sponsor_summary' || kind === 'monthly' || kind === 'steering_pack') return 31;
  const days = Math.round((Date.parse(period.to) - Date.parse(period.from)) / 86_400_000) + 1;
  return Math.min(Math.max(days, 14), 31);
}

class Figures {
  readonly specs: FigureSpec[] = [];

  add(key: string, label: string, unit: FigureUnit, source: FigureSource, computed: FigureValue): string {
    if (!this.specs.some((f) => f.key === key)) this.specs.push({ key, label, unit, source, computed });
    return key;
  }
}

/**
 * A reason as the status block keeps it, for the words of its readers. The cost reasons keep their
 * amounts only when `amounts` says the report may hold them; a payment overdue keeps its day alone.
 * Budget figures never reach team members or observers (section 2): a report holding any amount is
 * never shared with them (`app.share_refusals`), and a report for anyone but the sponsor holds none here.
 */
function storedReason(r: StatusReason, amounts: boolean, off: ReportSources['off']): StoredReasonWords {
  switch (r.key) {
    case 'key_date_missed':
    case 'contract_date_missed':
      return { key: r.key, items: r.items.map((i) => ({ taskId: i.taskId, name: i.name, due: i.due, source: i.source, ...(i.other ? { other: i.other } : {}), ...(off.has(i.taskId) ? { off: off.get(i.taskId)! } : {}), owedToParty: i.owedToParty })) };
    case 'duty_missed':
      return { key: r.key, items: r.items.map((i) => ({ label: i.label, due: i.due, clause: i.clause })) };
    case 'payment_overdue':
      return { key: r.key, items: r.items.map((i) => ({ due: i.due })) };
    case 'spent_over_budget':
      return { key: r.key, amounts: amounts ? { spentMinor: String(r.spentMinor), plannedMinor: String(r.plannedMinor), currency: r.currency, digits: r.digits } : null };
    case 'likely_after_contract':
      return { key: r.key, firstOn: r.firstOn, likely: r.likely, contract: r.contract, ...(r.unlinked ? { unlinked: r.unlinked } : {}) };
    case 'cost_forecast_over':
      return {
        key: r.key,
        firstOn: r.firstOn,
        amounts: amounts && r.forecastMinor !== null ? { forecastMinor: String(r.forecastMinor), plannedMinor: String(r.plannedMinor), currency: r.currency, digits: r.digits } : null,
      };
    case 'owed_work_at_risk':
      return { key: r.key, firstOn: r.firstOn, count: r.count };
  }
}

const inPeriod = (on: string | null, period: { from: string; to: string }) => on !== null && on >= period.from && on <= period.to;
const byDate = <T>(of: (x: T) => string) => (a: T, b: T) => (of(a) < of(b) ? -1 : of(a) > of(b) ? 1 : 0);

type PlanTask = ReportSources['plan']['tasks'][number];

/** Whether something was done in a period. One with no recorded day is known to be only in a period that runs from the project's start. */
const doneIn = (s: ReportSources, on: string | null, period: { from: string; to: string }) => (on === null ? s.schedule.startsOn !== null && period.from <= s.schedule.startsOn : inPeriod(on, period));

/** The milestones of the Schedule that are not summaries, each with its dates and what they rest on (`milestoneDates`), as every page reads them, and the day its party accepted it. */
function milestonesOf(s: ReportSources): { task: PlanTask; dates: MilestoneDates; accepted: boolean; acceptedOn: string | null; at: string }[] {
  const contract = new Map(s.dates.map((d) => [d.taskId, d]));
  const answered = new Map(s.acceptances.map((a) => [a.taskId, a.acceptedOn ?? a.deemedOn]));
  const forecast = s.status?.forecast ?? null;
  return s.plan.tasks
    .filter((t) => t.milestone && !t.summary)
    .map((t) => {
      const d = contract.get(t.id);
      const dates = milestoneDates(
        {
          done: d?.met ?? t.status === 'done',
          doneOn: t.doneOn,
          deliveredOn: t.delivered?.on,
          deliveredTo: t.delivered?.to,
          due: d?.due ?? t.deadlines[0]?.date ?? null,
          source: d?.source ?? t.deadlines[0]?.source ?? null,
          other: d ? d.other : (t.deadlines[1] ?? null),
          moved: t.expected,
          unlinked: t.unlinked,
          release: t.atPace,
          finish: forecast && forecast.key?.taskId === t.id ? finishOf(forecast) : null,
        },
        s.today,
      );
      // Where it falls among the others: the day it was done, or delivered and waits, else its due date, else when it is expected.
      return { task: t, dates, accepted: d?.accepted ?? false, acceptedOn: answered.get(t.id) ?? null, at: (dates.done ? dates.doneOn : (dates.delivered?.on ?? dates.due)) ?? dates.restToPlan ?? dates.atPace ?? '' };
    });
}

/**
 * An open milestone's dates as figures: its due date and the second one while the contract gives two and,
 * for our own readers and the sponsor, when it is expected. A client reads the due date alone: a date the
 * Schedule only expects would read as an admission of delay (docs/reports-and-sponsor.md section 12.3).
 */
function openDates(m: ReturnType<typeof milestonesOf>[number], req: ComposeRequest, f: Figures): { figures: Record<string, string>; otherSource?: string | null } {
  const { task: t, dates: d } = m;
  const id = keyPart(t.id);
  const source: FigureSource = { measure: 'task', taskId: t.id };
  const figures: Record<string, string> = {};
  if (d.due) figures.due = f.add(`milestones.${id}.due`, `${t.name}: due`, 'date', source, d.due);
  if (d.other) figures.other = f.add(`milestones.${id}.other`, `${t.name}: second due date`, 'date', source, d.other.date);
  if (req.audience !== 'client') Object.assign(figures, expectedDates(m, f));
  return { figures, ...(d.other ? { otherSource: d.other.source } : {}) };
}

/** A milestone delivered and waiting for its party (E168): its day as a figure, and the tags that say whom it waits for. Nothing for any other. */
function deliveredFigure(block: string, t: Pick<PlanTask, 'id' | 'name' | 'delivered'>, f: Figures): { figures: Record<string, string>; tags: string[] } {
  if (!t.delivered) return { figures: {}, tags: [] };
  const { on, to } = t.delivered;
  return {
    figures: { delivered: f.add(`${block}.${keyPart(t.id)}.delivered_on`, `${t.name}: delivered`, 'date', { measure: 'task', taskId: t.id }, on) },
    tags: ['delivered', ...(to ? [`for_${to}`] : [])],
  };
}

/** That no work leads to a milestone of the contract yet, which is why no day follows its own (E185). A client reads the contract's day alone. */
const noWorkYet = (t: Pick<PlanTask, 'unlinked'>, req: ComposeRequest): string[] => (t.unlinked && req.audience !== 'client' ? ['unlinked'] : []);

/** When an open milestone is expected, as figures: if the rest goes to plan, and at the pace so far. */
function expectedDates({ task: t, dates: d }: ReturnType<typeof milestonesOf>[number], f: Figures): Record<string, string> {
  const id = keyPart(t.id);
  const figures: Record<string, string> = {};
  if (d.restToPlan) figures.expected = f.add(`milestones_expected.${id}.expected`, `${t.name}: earliest, if the rest goes to plan`, 'date', { measure: 'moved_schedule', taskId: t.id }, d.restToPlan);
  if (d.atPace) figures.atPace = f.add(`milestones_expected.${id}.at_pace`, `${t.name}: at the pace so far`, 'date', { measure: 'forecast', taskId: t.id }, d.atPace);
  return figures;
}

/**
 * What is said of work of ours whose day has passed, and which is neither done nor delivered. A client is told that it isn't done
 * yet, beside the day itself: never by how much it is late, and never when it is now expected, which the managers read beside the
 * draft (docs/reports-and-sponsor.md section 12.3).
 */
const pastItsDay = (req: ComposeRequest) => (req.audience === 'client' ? 'passed' : 'late');

/** How many open milestones a paper for a client or the sponsor gives, so that its dates reach go-live and beyond; the team reads the next few. */
const OPEN_MILESTONES = 12;

/** The milestones of a report: done in its period, then those still to come, for a client only those owed to its party. */
function milestoneList(s: ReportSources, req: ComposeRequest, f: Figures): Pick<ListBlock, 'rows' | 'more'> {
  const all = milestonesOf(s).filter((m) => req.audience !== 'client' || m.task.owedToPartyId === req.partyId);
  const deemed = new Set(s.acceptances.filter((a) => a.status === 'deemed').map((a) => a.taskId));
  // Accepted in this period, one delivered in an earlier one is told in this report: it was not done in that one.
  let done = all.filter((m) => m.dates.done && (doneIn(s, m.dates.doneOn, req.period) || inPeriod(m.acceptedOn, req.period)));
  // The sponsor's one page shows the last two done, whenever they were.
  if (req.kind === 'sponsor_summary') done = all.filter((m) => m.dates.done).sort(byDate((m) => m.at)).slice(-2);
  if (req.kind === 'milestone_closure') done = all.filter((m) => m.task.owedToPartyId !== null);
  // One with no day at all comes after those that have one.
  const toCome = req.kind === 'milestone_closure' ? [] : all.filter((m) => !m.dates.done).sort(byDate((m) => m.at || '9999-12-31'));
  const open = toCome.slice(0, req.audience === 'team' ? 2 : OPEN_MILESTONES);
  const last = open.map((m) => m.at).filter(Boolean).at(-1);
  const more = req.audience !== 'team' && last && toCome.length > open.length ? { more: { count: toCome.length - open.length, after: last } } : {};
  const rows = [...done.sort(byDate((m) => m.at)), ...open].map((m) => {
    const id = keyPart(m.task.id);
    const { figures, otherSource } = openDates(m, req, f);
    if (m.dates.doneOn) figures.done = f.add(`milestones.${id}.done_on`, `${m.task.name}: done`, 'date', { measure: 'task', taskId: m.task.id }, m.dates.doneOn);
    const delivered = deliveredFigure('milestones', m.task, f);
    Object.assign(figures, delivered.figures);
    const tags = [
      ...delivered.tags,
      m.dates.done ? 'done' : null,
      m.accepted ? (deemed.has(m.task.id) ? 'deemed' : 'accepted') : null,
      m.dates.late ? pastItsDay(req) : null,
      ...noWorkYet(m.task, req),
    ].filter((x): x is string => x !== null);
    return { id: m.task.id, name: m.task.name, figures, tags, source: m.dates.source, ...(otherSource !== undefined ? { otherSource } : {}) };
  });
  return { rows, ...more };
}

/** When the open milestones are expected, on the Schedule with unfinished work moved after today, and at the pace so far. */
function expectedRows(s: ReportSources, req: ComposeRequest, f: Figures): ContentRow[] {
  return milestonesOf(s)
    .filter((m) => !m.dates.done && (m.dates.restToPlan !== null || m.dates.atPace !== null))
    .sort(byDate((m) => m.dates.restToPlan ?? m.dates.atPace ?? ''))
    .slice(0, req.audience === 'team' ? 4 : OPEN_MILESTONES)
    .map((m) => {
      const { figures, otherSource } = openDates(m, req, f);
      // Flagged for a client: once a manager includes it on purpose, it says when each is expected.
      Object.assign(figures, expectedDates(m, f));
      return { id: m.task.id, name: m.task.name, figures, tags: m.dates.after ? ['expected_after'] : [], source: m.dates.source, ...(otherSource !== undefined ? { otherSource } : {}) };
    });
}

/**
 * The status block: the status, its day and the finish forecast as figures, and the reasons in the
 * sponsor's words. The cost reasons name their amounts only in a report for the sponsor composed by
 * someone who reads the budget (`app.budget_summary` gave them a row): the managers, or the sponsor's
 * own live view.
 */
function statusBlock(s: ReportSources, req: ComposeRequest, f: Figures): ContentBlock | null {
  const st = s.status;
  if (!st) return null;
  const amounts = req.audience === 'sponsor' && s.budget !== null;
  const fc = st.forecast;
  const statusSource: FigureSource = { measure: 'status', snapshotId: st.snapshotId };
  const forecastSource: FigureSource = { measure: 'forecast', taskId: fc.key?.taskId ?? null };
  const figures: Record<string, string> = {};
  // With no status yet the block says so, and why, in place of a word (`statusLines`).
  if (!st.noStatus) {
    figures.word = f.add('status.word', 'Status', 'status', statusSource, st.status);
    figures.since = f.add('status.since', 'Status since', 'date', statusSource, st.since);
  }
  if (fc.earliest) figures.earliest = f.add('forecast.earliest', 'Finish if the rest goes to plan', 'date', forecastSource, fc.earliest);
  if (fc.likely) figures.likely = f.add('forecast.likely', 'Likely finish', 'date', forecastSource, fc.likely);
  if (fc.contract) figures.contractDate = f.add('forecast.contract_date', 'Contract date', 'date', forecastSource, fc.contract.date);
  const early = fc.case === 'too_early' && 'agile' in fc ? (fc as AgileFinishForecast).agile : null;
  return {
    key: 'status',
    figures,
    snapshotId: st.snapshotId,
    updatedAt: st.updatedAt,
    ...(st.updatedOn ? { updatedOn: st.updatedOn } : {}),
    timeZone: s.project.timeZone,
    computedOn: s.today,
    money: { currency: s.project.currency, digits: s.project.digits },
    reasons: st.reasons.map((r) => storedReason(r, amounts, s.off)),
    ...(st.first.length && req.audience === 'sponsor' ? { first: st.first.map(({ on, status, reasons }) => ({ on, status, reasons: reasons.map((r) => storedReason(r, amounts, s.off)) })) } : {}),
    forecast: {
      case: fc.case,
      keyName: fc.key?.name ?? null,
      contractSource: fc.contract?.source ?? null,
      ...(fc.contract?.off ? { contractOff: fc.contract.off } : {}),
      pace: fc.pace,
      remaining: fc.remaining,
      needed: fc.needed,
      baselineSavedOn: fc.baselineSavedOn,
      against: fc.against,
      oneDate: fc.oneDate,
      ...(fc.case === 'finished' && fc.done ? { done: fc.done } : {}),
      ...(fc.delivered ? { delivered: fc.delivered } : {}),
      ...(fc.unlinked && req.audience !== 'client' ? { unlinked: { workEnds: fc.unlinked.workEnds } } : {}),
      ...(early ? { agile: { tooEarly: early.tooEarly, releases: early.releases.map((r) => ({ case: r.case, ...('flow' in r ? { flow: true } : {}) })) } } : {}),
    },
    // Whoever writes it is told that the people on this project read it: a client never does.
    note: req.audience === 'client' ? null : st.note,
  };
}

function budgetBlock(s: ReportSources, f: Figures): ContentBlock {
  const b = s.budget;
  if (!b || b.case === 'no_lines') return { key: 'budget', case: 'no_lines', currency: s.project.currency, digits: s.project.digits, figures: {} };
  const source: FigureSource = { measure: 'budget_summary' };
  const figures: Record<string, string> = {
    total: f.add('budget.total', 'Budget', 'minor', source, String(b.plannedMinor)),
    spent: f.add('budget.spent', 'Spent', 'minor', source, String(b.spentMinor)),
    workDone: f.add('budget.work_done', 'Work done', 'minor', source, String(b.earnedMinor)),
  };
  if (b.case !== 'no_costs') figures.asBudgeted = f.add('budget.as_budgeted', 'If the rest goes as budgeted', 'minor', source, String(b.asBudgetedMinor));
  if (b.atRateMinor !== null) figures.forecast = f.add('budget.forecast', 'If costs carry on', 'minor', source, String(b.atRateMinor));
  if (b.costsTo) figures.costsTo = f.add('budget.costs_to', 'Costs entered up to', 'date', source, b.costsTo);
  return { key: 'budget', case: b.case, currency: b.currency, digits: b.digits, figures };
}

/** Open risks or issues, those that need attention first, then the higher rated. A client's or the team's report holds the safe ones and those a manager added. */
function entryRows(s: ReportSources, req: ComposeRequest, kind: 'risk' | 'issue', f: Figures): ContentRow[] {
  const flag = flagOf(req.audience);
  const limit = req.kind === 'sponsor_summary' ? 3 : 5;
  const points = (r: RiskRating | null) => (r === null ? 0 : typeof r === 'number' ? r : r === 'high' ? 5 : r === 'medium' ? 3 : 1);
  // Those that need attention first, as the register says (section 11.1, block 4), then the higher rated.
  const score = (e: ReportSources['entries'][number]) => {
    const attention = riskNeedsAttention({ status: e.status, likelihood: e.likelihood, impact: e.impact, ownerOnProject: e.ownerName !== null, response: e.response, reviewOn: e.reviewOn }, s.today);
    return (attention ? 100 : 0) + points(e.likelihood) * points(e.impact);
  };
  const open = s.entries.filter((e) => e.kind === kind && e.status === 'open').sort((a, b) => score(b) - score(a) || (a.number ?? 0) - (b.number ?? 0));
  const chosen = flag ? open.filter((e) => e.safe).slice(0, limit) : open.slice(0, limit);
  for (const id of req.addedEntries) {
    const e = open.find((x) => x.id === id);
    if (e && !chosen.includes(e)) chosen.push(e);
  }
  return chosen.map((e) => {
    const figures: Record<string, string> = {};
    if (e.reviewOn) figures.review = f.add(`${kind}s.${keyPart(e.id)}.review_on`, `${e.title}: review by`, 'date', { measure: 'register_entry', entryId: e.id }, e.reviewOn);
    const tags = e.likelihood !== null && e.impact !== null ? [`likelihood_${foldRating(e.likelihood)}`, `impact_${foldRating(e.impact)}`] : [];
    return { id: e.id, name: e.title, figures, tags, source: e.number !== null ? String(e.number) : null, internal: !e.safe };
  });
}

/** A register's section when the project has confirmed no entry of its kind (`ListBlock.noneConfirmed`); a client's or the team's report leaves the section out and is told nothing of it. */
const unconfirmed = (req: ComposeRequest, any: boolean): { noneConfirmed?: true } => (any || flagOf(req.audience) !== null ? {} : { noneConfirmed: true });

/** Leaf tasks of the Schedule that are not milestones. */
const workTasks = (s: ReportSources) => s.plan.tasks.filter((t) => !t.summary && !t.milestone);

function workBlock(s: ReportSources, req: ComposeRequest, f: Figures): ContentBlock {
  const nextTo = addCalendarDays(req.period.to, nextWindow(req.kind, req.period));
  const doneAt = (t: PlanTask) => t.doneOn ?? '';
  const done = workTasks(s).filter((t) => t.status === 'done' && doneIn(s, t.doneOn, req.period)).sort(byDate(doneAt));
  const next = workTasks(s).filter((t) => t.status !== 'done' && t.due !== null && t.due > req.period.to && t.due <= nextTo).sort(byDate((t) => t.due!));
  return {
    key: 'work',
    done: done.slice(0, 10).map((t): ContentRow => {
      const on = t.doneOn;
      const source: FigureSource = { measure: 'task', taskId: t.id };
      return { id: t.id, name: t.name, figures: on ? { finish: f.add(`work.done.${keyPart(t.id)}`, `${t.name}: done`, 'date', source, on) } : ({} as Record<string, string>), tags: [] };
    }),
    next: next.slice(0, 10).map((t): ContentRow => {
      const id = keyPart(t.id);
      const figures: Record<string, string> = { due: f.add(`work.next.${id}`, `${t.name}: due`, 'date', { measure: 'task', taskId: t.id }, t.due) };
      // Expected only where that is another day than the one it is due.
      if (t.expected !== null && t.expected > t.due!) figures.expected = f.add(`work.next.${id}_expected`, `${t.name}: earliest, if the rest goes to plan`, 'date', { measure: 'moved_schedule', taskId: t.id }, t.expected);
      return { id: t.id, name: t.name, figures, tags: [], source: t.dueSource === 'deadline' ? (t.deadlines[0]?.source ?? null) : null };
    }),
    figures: {
      done: f.add('work.done_count', 'Work finished', 'count', { measure: 'tasks', taskIds: done.map((t) => t.id) }, done.length),
      next: f.add('work.next_count', 'Work due next', 'count', { measure: 'tasks', taskIds: next.map((t) => t.id) }, next.length),
    },
  };
}

function decisionRows(s: ReportSources, req: ComposeRequest, f: Figures): ContentRow[] {
  // The steering committee decides: its pack lists the decisions still open; other reports, those decided in their period.
  const chosen =
    req.kind === 'steering_pack'
      ? s.decisions.filter((d) => d.status === 'open' && d.kind !== 'request')
      : s.decisions.filter((d) => d.status === 'decided' && inPeriod(d.decidedOn, req.period) && d.kind !== 'request');
  // The soonest first; one without a day comes after them.
  const day = (d: (typeof chosen)[number]) => d.decidedOn ?? d.decideBy ?? '9999-12-31';
  const inOrder = [...chosen].sort((a, b) => (day(a) < day(b) ? -1 : day(a) > day(b) ? 1 : 0));
  return inOrder.slice(0, 8).map((d) => {
    const source: FigureSource = { measure: 'decision', decisionId: d.id };
    const figures: Record<string, string> = {};
    if (d.decidedOn) figures.decided = f.add(`decisions.${keyPart(d.id)}.decided_on`, `${d.question}: decided`, 'date', source, d.decidedOn);
    else if (d.decideBy) figures.decideBy = f.add(`decisions.${keyPart(d.id)}.decide_by`, `${d.question}: decide by`, 'date', source, d.decideBy);
    return { id: d.id, name: d.question, figures, tags: d.chosen ? [] : ['open'], source: d.chosen };
  });
}

function changeRows(s: ReportSources, req: ComposeRequest, f: Figures): ContentRow[] {
  const chosen = req.audience === 'client' ? s.changes.filter((c) => c.documentStatus === 'sent' && c.toPartyId === req.partyId) : s.changes;
  return chosen.slice(0, 10).map((c) => {
    const figures: Record<string, string> = {};
    if (c.sentOn) figures.sent = f.add(`changes.${keyPart(c.id)}.sent_on`, `Change request ${c.number}: sent`, 'date', { measure: 'change_request', changeRequestId: c.id }, c.sentOn);
    const state = c.outcome ?? (c.documentStatus === 'sent' ? 'sent' : c.documentStatus ? 'drafted' : 'assessing');
    return { id: c.id, name: c.request, figures, tags: [state], source: String(c.number) };
  });
}

/** The most a list of what one side owes holds. */
const OWED_AT_MOST = 10;

/**
 * What we owe the report's party (or any party outside the team), and what they owe us: open commitments
 * and contract dates in the next two periods, with where the list stops and how many open commitments it
 * leaves out (`upTo`), so nobody takes it for everything. "Due" is said to a client only of a date the
 * contract gives, as on their page: a date of ours is the one first agreed, and a day the plan alone gives
 * is no date for them.
 */
function owed(s: ReportSources, req: ComposeRequest, side: 'we' | 'they', f: Figures): Pick<ListBlock, 'rows' | 'upTo'> {
  const until = addCalendarDays(s.today, 2 * nextWindow(req.kind, req.period));
  const outside = new Set(s.parties.filter((p) => p.kind !== 'internal' && p.kind !== 'sponsor').map((p) => p.id));
  const counted = (party: string | null) => (req.partyId ? party === req.partyId : party !== null && outside.has(party));
  const open = workTasks(s)
    .concat(s.plan.tasks.filter((t) => t.milestone && !t.summary))
    .filter((t) => t.status !== 'done')
    .filter((t) => (side === 'we' ? counted(t.owedToPartyId) : (s.ownerParties.get(t.id) ?? []).some((p) => counted(p))));
  const dateFor = (t: PlanTask) => (req.audience === 'client' && t.dueSource === 'plan' ? null : t.due);
  const tasks = open.filter((t) => dateFor(t) !== null && t.due! <= until);
  const undated = open.filter((t) => dateFor(t) === null).length;
  const names = new Map(s.plan.tasks.map((t) => [t.id, t.name]));
  // A recurring duty is owed once at a time: each date gone by unmarked, and the next one.
  const next = new Set<string>();
  const inHand = reportInHand(s, req);
  const notBefore = (d: CalendarDate) => req.audience === 'client' && d.on >= (inHand.get(d.ruleId) ?? s.today);
  const dates = s.calendar
    // Of the reports a client gets, one that never came is still owed. The one they are reading isn't, and the next stands under Coming up.
    .filter((d) => d.kind === 'duty' && d.state !== 'marked' && !(d.progressReport && notBefore(d)) && d.on <= until && (side === 'we' ? d.owedBy === 'supplier' || d.owedBy === 'both' : d.owedBy === 'client' || d.owedBy === 'both'))
    .sort((a, b) => a.on.localeCompare(b.on))
    .filter((d) => d.on < s.today || (!next.has(d.ruleId) && next.add(d.ruleId)));
  const late = [side === 'they' ? 'late' : pastItsDay(req)];
  const rows: (ContentRow & { on: string; past: boolean; later?: boolean })[] = [
    ...tasks.map((t) => {
      const on = t.due!;
      const key = `${side === 'we' ? 'we_owe' : 'you_owe'}.${keyPart(t.id)}`;
      const source: FigureSource = { measure: 'task', taskId: t.id };
      const [first, other] = t.deadlines;
      const figures: Record<string, string> = { due: f.add(key, `${t.name}: due`, 'date', source, on) };
      if (other) figures.other = f.add(`${key}_other`, `${t.name}: second due date`, 'date', source, other.date);
      // A day of ours is never the contract's: to a client it is the one first agreed, to our own side the one planned.
      const agreed = t.dueSource === 'deadline' ? [] : [req.audience === 'client' ? 'agreed' : 'planned'];
      const delivered = deliveredFigure(side === 'we' ? 'we_owe' : 'you_owe', t, f);
      Object.assign(figures, delivered.figures);
      const row = { id: t.id, name: t.name, on, past: on < s.today && !t.delivered, figures, source: first?.source ?? null, ...(other ? { otherSource: other.source } : {}) };
      // What was delivered is owed until it is accepted, and is not late meanwhile.
      if (t.delivered || on >= s.today) return { ...row, tags: [...agreed, ...delivered.tags, ...noWorkYet(t, req)] };
      // Work of theirs that waits for earlier work is told as waiting, never as late. A client reads their own earlier pieces by name, and anything else as the project team's.
      if (side === 'they' && t.waiting) {
        if (req.audience === 'client' && !t.waitingOn.some((id) => (s.ownerParties.get(id) ?? []).some((p) => counted(p)))) return { ...row, later: true, tags: [...agreed, 'waits', 'after_ours'] };
        const theirs = t.waitingOn.filter((id) => req.audience !== 'client' || (s.ownerParties.get(id) ?? []).some((p) => counted(p)));
        return { ...row, tags: [...agreed, 'waits', ...(theirs.length < t.waitingOn.length ? ['waits_for_team'] : [])], waitsFor: theirs.map((id) => names.get(id) ?? '').filter((n) => n !== '') };
      }
      return { ...row, tags: [...agreed, ...late, ...noWorkYet(t, req)] };
    }),
    ...dates.map((d) => ({
      id: d.ruleId,
      name: d.label,
      on: d.on,
      past: d.on < s.today,
      figures: { due: f.add(`${side === 'we' ? 'we_owe' : 'you_owe'}.${keyPart(d.ruleId)}_${d.on.replace(/-/g, '')}`, `${d.label}: due`, 'date', { measure: 'contract_date', ruleId: d.ruleId, on: d.on }, d.on) },
      tags: d.on < s.today ? late : [],
      source: d.clause,
    })),
  ];
  // The milestones the report gives with their dates are no commitments beside them.
  const given = new Set(req.blocks.includes('milestones') ? milestoneList(s, req, new Figures()).rows.map((r) => r.id) : []);
  const apart = open.filter((t) => !given.has(t.id));
  const besides = { later: apart.filter((t) => dateFor(t) !== null && t.due! > until).length, undated: apart.filter((t) => dateFor(t) === null).length };
  // What isn't theirs to do yet comes last. Before it, past their date first, then by date.
  const listed = rows.sort((a, b) => Number(a.later ?? false) - Number(b.later ?? false) || Number(b.past) - Number(a.past) || byDate<{ on: string }>((x) => x.on)(a, b)).slice(0, OWED_AT_MOST);
  return {
    rows: listed.map(({ on: _on, past: _past, later: _later, ...row }) => row),
    upTo: { on: until, later: open.length - tasks.length - undated, undated, cut: rows.length - listed.length, ...(side === 'we' ? { besides } : {}) },
  };
}

function deliveryRows(s: ReportSources, req: ComposeRequest, f: Figures): ContentRow[] {
  const chosen = s.acceptances
    .filter((a) => (req.partyId ? a.partyId === req.partyId : true))
    .filter((a) => (req.milestoneTaskId ? a.taskId === req.milestoneTaskId : inPeriod(a.deliveredOn, req.period) || a.status === 'delivered' || inPeriod(a.acceptedOn ?? a.deemedOn, req.period)));
  return chosen.map((a) => {
    const source: FigureSource = { measure: 'acceptance', acceptanceId: a.id, taskId: a.taskId };
    const figures: Record<string, string> = { delivered: f.add(`deliveries.${keyPart(a.id)}.delivered_on`, `${a.taskName}: delivered`, 'date', source, a.deliveredOn) };
    const answered = a.acceptedOn ?? a.deemedOn;
    if (answered) figures.accepted = f.add(`deliveries.${keyPart(a.id)}.accepted_on`, `${a.taskName}: accepted`, 'date', source, answered);
    return { id: a.id, name: a.taskName, figures, tags: [a.status], source: null };
  });
}

function paymentRows(s: ReportSources, req: ComposeRequest, final: boolean, f: Figures): ContentRow[] {
  const chosen = s.payments
    .filter((p) => (req.partyId ? p.toPartyId === req.partyId : true))
    .filter((p) => (req.milestoneTaskId ? p.acceptanceTaskId === req.milestoneTaskId : final || p.status === 'sent'));
  return chosen.map((p) => {
    const source: FigureSource = { measure: 'payment_request', outgoingId: p.id };
    const id = keyPart(p.id);
    const block = final ? 'final_payments' : 'payments';
    const figures: Record<string, string> = { amount: f.add(`${block}.${id}.amount`, `${p.title}: amount`, 'minor', source, p.amountMinor) };
    if (p.sentOn) figures.sent = f.add(`${block}.${id}.sent_on`, `${p.title}: sent`, 'date', source, p.sentOn);
    if (p.dueOn) figures.due = f.add(`${block}.${id}.due_on`, `${p.title}: due`, 'date', source, p.dueOn);
    if (p.outcome === 'paid' && p.outcomeOn) figures.paid = f.add(`${block}.${id}.paid_on`, `${p.title}: paid`, 'date', source, p.outcomeOn);
    const tags = [p.outcome === 'paid' ? 'paid' : p.status === 'sent' && p.dueOn !== null && p.dueOn < s.today ? 'overdue' : p.status];
    return { id: p.id, name: p.title, figures, tags, source: null };
  });
}

/** A report given up to this many days before the day the contract sets for one is that one. */
const REPORT_AHEAD = 3;

/** The day the contract sets for the report a client is reading, by its rule: the last one that has come, or is about to, and that nobody marked as given. */
function reportInHand(s: ReportSources, req: ComposeRequest): ReadonlyMap<string, string> {
  const days = new Map<string, string>();
  if (req.audience !== 'client') return days;
  const last = addCalendarDays(s.today, REPORT_AHEAD);
  for (const d of s.calendar) if (d.progressReport && d.state !== 'marked' && d.on <= last && d.on > (days.get(d.ruleId) ?? '')) days.set(d.ruleId, d.on);
  return days;
}

/**
 * What comes next: milestones planned or due in the next period and not delivered yet, and the contract's dates in it, each duty
 * that repeats once, at its next day. For a client, theirs and ours owed to them, less what stands already under what each side
 * owes the other, and of the reports they get, when the next one comes.
 */
function comingUpRows(s: ReportSources, req: ComposeRequest, f: Figures): ContentRow[] {
  const until = addCalendarDays(s.today, nextWindow(req.kind, req.period));
  const owedAbove = req.audience === 'client' && (['we_owe', 'you_owe'] as const).every((key) => req.blocks.includes(key));
  // A milestone by its due date; past it, or with none, by the day it is expected, which a client's report leaves out.
  const milestones = milestonesOf(s)
    .filter((m) => !m.dates.done && !m.dates.delivered && (req.audience !== 'client' || (m.task.owedToPartyId === req.partyId && !owedAbove)))
    .map((m) => {
      const ahead = m.dates.due !== null && m.dates.due > s.today ? m.dates.due : null;
      return { m, ahead, on: ahead ?? (req.audience === 'client' ? null : (m.dates.restToPlan ?? m.dates.atPace)) };
    })
    .filter((x): x is typeof x & { on: string } => x.on !== null && x.on > s.today && x.on <= until);
  const next = new Set<string>();
  const inHand = reportInHand(s, req);
  const dates = s.calendar
    .filter((d) => {
      if (d.on <= s.today || d.state === 'marked') return false;
      if (req.audience !== 'client') return d.on <= until;
      // The next one after the report they are reading, however far off it is.
      if (d.progressReport) return d.on > (inHand.get(d.ruleId) ?? s.today);
      return d.on <= until && d.owedBy !== 'other' && !(owedAbove && d.kind === 'duty');
    })
    .sort((a, b) => a.on.localeCompare(b.on))
    .filter((d) => {
      const one = req.audience === 'client' && d.progressReport ? 'report' : d.ruleId;
      return !next.has(one) && next.add(one);
    });
  const rows = [
    ...milestones.map(({ m, ahead, on }): ContentRow & { on: string } => {
      const key = `coming_up.${keyPart(m.task.id)}`;
      const source: FigureSource = { measure: 'task', taskId: m.task.id };
      const figures: Record<string, string> = {};
      if (ahead) {
        figures.due = f.add(key, `${m.task.name}: due`, 'date', source, ahead);
        if (m.dates.other) figures.other = f.add(`${key}_other`, `${m.task.name}: second due date`, 'date', source, m.dates.other.date);
      } else if (m.dates.restToPlan) figures.expected = f.add(key, `${m.task.name}: earliest, if the rest goes to plan`, 'date', { measure: 'moved_schedule', taskId: m.task.id }, m.dates.restToPlan);
      else figures.atPace = f.add(key, `${m.task.name}: at the pace so far`, 'date', { measure: 'forecast', taskId: m.task.id }, on);
      return { id: m.task.id, name: m.task.name, on, figures, tags: ['milestone', ...noWorkYet(m.task, req)], source: m.dates.source, ...(ahead && m.dates.other ? { otherSource: m.dates.other.source } : {}) };
    }),
    ...dates.map((d) => ({
      id: d.ruleId,
      name: d.label,
      on: d.on,
      figures: { on: f.add(`coming_up.${keyPart(d.ruleId)}_${d.on.replace(/-/g, '')}`, `${d.label}: date`, 'date', { measure: 'contract_date', ruleId: d.ruleId, on: d.on }, d.on) },
      tags: [d.owedBy === 'client' ? 'client_owes' : 'we_owe', ...(req.audience === 'client' && d.progressReport ? ['next_report'] : [])],
      source: d.clause,
    })),
  ];
  return rows
    .sort(byDate((r) => r.on))
    .slice(0, 10)
    .map(({ on: _on, ...row }) => row);
}

function sponsorNeedRows(s: ReportSources, f: Figures): ContentRow[] {
  return s.decisions
    .filter((d) => d.addressedToSponsor && d.status === 'open')
    .sort(byDate((d) => d.decideBy ?? '9999-12-31'))
    .map((d): ContentRow => {
      const from: FigureSource = { measure: 'decision', decisionId: d.id };
      const figures: Record<string, string> = {};
      if (d.decideBy) figures.decideBy = f.add(`needs_from_sponsor.${keyPart(d.id)}`, `${d.question}: needed by`, 'date', from, d.decideBy);
      if (d.askedOn) figures.asked = f.add(`needs_from_sponsor.${keyPart(d.id)}_asked`, `${d.question}: asked`, 'date', from, d.askedOn);
      return { id: d.id, name: d.question, figures, tags: [d.asks ?? 'decide', ...(d.decideBy && d.decideBy < s.today ? ['overdue'] : [])], source: null };
    });
}

/** What changed since the last report: milestones done, decisions made and documents sent. What comes after the period's end is the next one's to say. */
function changedRows(s: ReportSources, req: ComposeRequest, f: Figures): ContentRow[] {
  const since = { from: req.since, to: req.period.to };
  const milestones = milestonesOf(s)
    .filter((m) => m.dates.done)
    .flatMap((m) => {
      // Done since then, or delivered before it and accepted since.
      const [on, tag] = inPeriod(m.dates.doneOn, since) ? [m.dates.doneOn, 'milestone_done'] : [m.acceptedOn, 'milestone_accepted'];
      return on !== null && inPeriod(on, since) ? [{ id: m.task.id, name: m.task.name, on, tags: [tag], fact: tag === 'milestone_done' ? 'done' : 'accepted', source: { measure: 'task', taskId: m.task.id } as FigureSource }] : [];
    });
  const decided = s.decisions
    .filter((d) => d.status === 'decided' && inPeriod(d.decidedOn, since) && d.kind !== 'request')
    .map((d) => ({ id: d.id, name: d.question, on: d.decidedOn!, tags: ['decided'], fact: 'decided', source: { measure: 'decision', decisionId: d.id } as FigureSource }));
  const sent = s.payments
    .filter((p) => p.status === 'sent' && inPeriod(p.sentOn, since))
    .map((p) => ({ id: p.id, name: p.title, on: p.sentOn!, tags: ['document_sent'], fact: 'sent', source: { measure: 'payment_request', outgoingId: p.id } as FigureSource }));
  return [...milestones, ...decided, ...sent]
    .sort(byDate((r) => r.on))
    .slice(0, 10)
    .map((r) => ({ id: r.id, name: r.name, figures: { on: f.add(`changed_since.${keyPart(r.id)}`, `${r.name}: ${r.fact}`, 'date', r.source, r.on) }, tags: r.tags, source: null }));
}

/** The milestone a milestone report is about: its baseline and contract dates, both while the contract gives two, and the day it was done or, for the sponsor, when it is expected. */
function milestoneRow(s: ReportSources, req: ComposeRequest, f: Figures): ContentRow[] {
  const t = s.plan.tasks.find((x) => x.id === req.milestoneTaskId);
  if (!t) return [];
  const m = milestonesOf(s).find((x) => x.task.id === t.id) ?? null;
  const source: FigureSource = { measure: 'task', taskId: t.id };
  const id = keyPart(t.id);
  const figures: Record<string, string> = {};
  if (t.baseline) figures.baseline = f.add(`milestone.${id}.baseline`, `${t.name}: baseline date`, 'date', source, t.baseline.finish);
  if (t.deadline) figures.contract = f.add(`milestone.${id}.contract`, `${t.name}: due`, 'date', source, m?.dates.due ?? t.deadline);
  if (t.deadline && m?.dates.other) figures.other = f.add(`milestone.${id}.other`, `${t.name}: second due date`, 'date', source, m.dates.other.date);
  const done = m?.dates.done ?? t.status === 'done';
  const doneOn = done ? (m?.dates.doneOn ?? t.doneOn) : null;
  if (doneOn) figures.done = f.add(`milestone.${id}.done_on`, `${t.name}: done`, 'date', source, doneOn);
  if (!done && m && req.audience !== 'client') Object.assign(figures, expectedDates(m, f));
  const delivered = deliveredFigure('milestone', t, f);
  Object.assign(figures, delivered.figures);
  const accepted = s.acceptances.find((a) => a.taskId === t.id);
  return [
    {
      id: t.id,
      name: t.name,
      figures,
      tags: [done ? 'done' : 'open', ...delivered.tags, ...noWorkYet(t, req), ...(accepted && accepted.status !== 'delivered' ? [accepted.status] : [])],
      source: m?.dates.source ?? t.deadlineSource,
      ...(m?.dates.other ? { otherSource: m.dates.other.source } : {}),
    },
  ];
}

/** The open work that follows the milestone: tasks that wait on it and are not done, with the day each is expected. Only our own side reads it. */
function followUpRows(s: ReportSources, req: ComposeRequest, f: Figures): ContentRow[] {
  const after = new Set(s.plan.links.filter((l) => l.predecessorId === req.milestoneTaskId).map((l) => l.successorId));
  return s.plan.tasks
    .filter((t) => after.has(t.id) && t.status !== 'done')
    .map((t) => {
      const figures: Record<string, string> = t.expected !== null ? { expected: f.add(`follow_ups.${keyPart(t.id)}`, `${t.name}: earliest, if the rest goes to plan`, 'date', { measure: 'moved_schedule', taskId: t.id }, t.expected) } : {};
      return { id: t.id, name: t.name, figures, tags: [], source: null };
    });
}

function stillOpenBlock(s: ReportSources, f: Figures): ContentBlock {
  const open = (kind: 'risk' | 'issue') => s.entries.filter((e) => e.kind === kind && e.status === 'open');
  const commitments = workTasks(s).filter((t) => t.status !== 'done' && t.assignees.length > 0);
  return {
    key: 'still_open',
    figures: {
      risks: f.add('still_open.risks', 'Open risks', 'count', { measure: 'register_count', kind: 'risk', entryIds: open('risk').map((e) => e.id) }, open('risk').length),
      issues: f.add('still_open.issues', 'Open issues', 'count', { measure: 'register_count', kind: 'issue', entryIds: open('issue').map((e) => e.id) }, open('issue').length),
      commitments: f.add('still_open.commitments', 'Open commitments', 'count', { measure: 'tasks', taskIds: commitments.map((t) => t.id) }, commitments.length),
    },
  };
}

function entryList(s: ReportSources, kind: 'lesson'): ContentRow[] {
  return s.entries.filter((e) => e.kind === kind).map((e) => ({ id: e.id, name: e.title, figures: {}, tags: [e.status], source: e.number !== null ? String(e.number) : null, ...(e.nextTime ? { nextTime: e.nextTime } : {}) }));
}

/**
 * A saved custom report as a block holds it (section 12.3): run for whoever composes the report, under
 * their access. Each value is a figure, with its catalogue measure, the saved report and the group it
 * counts as its source, so a hand edit, the approval's fingerprint and the sharing rules hold for it as
 * for any figure. A saved report the audience never gets, or one that no longer runs, is left out.
 */
function customTable(s: ReportSources, req: ComposeRequest, savedReportId: string, f: Figures): CustomTable[] {
  const saved = s.custom.get(savedReportId);
  if (!saved || tableRule(saved.run.query, req.audience) === 'never') return [];
  const { query, result } = saved.run;
  const id = keyPart(savedReportId);
  const figure = (measure: (typeof query.measures)[number], keys: string[], value: number | null, at: string, label: string) => {
    if (value === null) return null;
    const amount = MEASURE_INFO[measure].unit === 'amount';
    return f.add(`custom.${id}.${at}`, `${saved.name}, ${label}: ${measure}`, amount ? 'minor' : 'count', { measure, savedReportId, keys }, amount ? String(Math.round(value)) : Math.round(value * 10) / 10);
  };
  return [
    {
      savedReportId,
      name: saved.name,
      measures: [...query.measures],
      dimensions: [...query.dimensions],
      withheld: result.measures.map((m) => m.withheld),
      period: result.period,
      names: saved.run.names,
      money: { currency: saved.run.currency, digits: saved.run.digits },
      rows: result.rows.map((row, r) => ({
        keys: row.keys,
        figures: query.measures.map((measure, m) => figure(measure, row.keys, row.values[m] ?? null, `r${r}_m${m}`, row.keys.join(' · '))),
      })),
      totals: query.measures.map((measure, m) => figure(measure, [], result.totals[m] ?? null, `total_m${m}`, 'in all')),
    },
  ];
}

/** Work in sprints by the number of its items, as a client reads it: points are the team's own measure. */
const inItems = (a: NonNullable<ReportSources['agile']>): NonNullable<ReportSources['agile']> => ({ ...a, setup: { ...a.setup, estimates: 'items' } });

/** A figure of work in sprints: points with one decimal, or a count of items. */
const amountUnit = (unit: 'points' | 'items'): FigureUnit => (unit === 'points' ? 'points' : 'count');

/**
 * The sprints block (docs/delivery-and-agile.md section 17.5): the sprint closed in the period, or the
 * current one, with what was done of its scope, the items carried over, accepted and returned, and its
 * items for this audience; for a client, only those shared with their party, and the burndown only
 * once a manager adds it. Null when no sprint has started.
 */
function sprintsBlock(s: ReportSources, req: ComposeRequest, f: Figures): SprintsBlock | null {
  if (!s.agile) return null;
  const a = req.audience === 'client' ? inItems(s.agile) : s.agile;
  const closedInPeriod = a.sprints.filter((x) => x.state === 'closed' && inPeriod(x.closedOn, req.period)).sort(byDate((x) => x.closedOn!)).at(-1);
  const sprint = closedInPeriod ?? a.sprints.find((x) => x.state === 'active');
  if (!sprint || !sprint.startedAt) return null;
  const closed = sprint.state === 'closed' && sprint.closedAt !== null;
  const states = closed ? inSprint(statesBefore(a.rows, sprint.closedAt!), sprint.id) : a.items.filter((i) => i.sprintId === sprint.id).map((i) => ({ itemId: i.id, category: i.category, estimateTenths: i.estimateTenths }));
  const forAudience = (id: string) => req.audience !== 'client' || (req.partyId !== null && (a.sharedWith.get(id) ?? []).includes(req.partyId));
  const held = states.filter((x) => forAudience(x.itemId));
  const count = sprintCount(a.rows.filter((r) => forAudience(r.itemId)), sprint, a.setup.estimates)!;
  const { unit } = count;
  const done = held.filter((x) => x.category === 'done');
  const answers = latestAnswers(a.acceptances.filter((x) => done.some((d) => d.itemId === x.itemId)));
  // Carried over: for a closed sprint, what it moved on unfinished; for the current one, what came into it unfinished from an earlier sprint.
  const before = a.rows.filter((r) => Date.parse(r.at) < Date.parse(sprint.startedAt!));
  const carried = closed
    ? held.filter((x) => x.category !== 'done')
    : held.filter((x) => before.some((r) => r.itemId === x.itemId && r.sprintId !== null && r.sprintId !== sprint.id));
  const source: FigureSource = { measure: 'sprint', sprintId: sprint.id };
  const k = keyPart(sprint.id);
  const figures = {
    done: f.add(`sprints.${k}.done`, `Sprint ${sprint.number}: done`, amountUnit(unit), source, count.done),
    scope: f.add(`sprints.${k}.scope`, `Sprint ${sprint.number}: scope`, amountUnit(unit), source, count.total),
    ...(closed && count.added > 0 ? { added: f.add(`sprints.${k}.added`, `Sprint ${sprint.number}: added after the start`, amountUnit(unit), source, count.added) } : {}),
    carried: f.add(`sprints.${k}.carried`, `Sprint ${sprint.number}: carried over`, 'count', source, carried.length),
    accepted: f.add(`sprints.${k}.accepted`, `Sprint ${sprint.number}: accepted`, 'count', source, [...answers.values()].filter((x) => x.outcome === 'accepted').length),
    returned: f.add(`sprints.${k}.returned`, `Sprint ${sprint.number}: returned`, 'count', source, [...answers.values()].filter((x) => x.outcome === 'returned').length),
  };
  const itemOf = new Map(a.items.map((i) => [i.id, i]));
  const addedAfter = new Set(a.rows.filter((r) => r.sprintId === sprint.id && Date.parse(r.at) > Date.parse(sprint.startedAt!)).map((r) => r.itemId));
  const rows: ContentRow[] = held.map((x) => {
    const answer = answers.get(x.itemId);
    const tags = [
      x.category === 'done' ? 'done' : null,
      carried.some((c) => c.itemId === x.itemId) ? 'carried' : null,
      answer?.outcome ?? null,
      addedAfter.has(x.itemId) && !before.some((r) => r.itemId === x.itemId && r.sprintId === sprint.id) ? 'added' : null,
    ].filter((t): t is string => t !== null);
    return { id: x.itemId, name: itemOf.get(x.itemId)?.name ?? '', figures: {}, tags, source: x.estimateTenths === null || unit === 'items' ? null : String(x.estimateTenths / 10) };
  });
  const withBurndown = req.audience !== 'client' || req.parts.includes('burndown');
  const figuresOfBurndown = burndownOf(a, sprint);
  return {
    key: 'sprints',
    sprint: { id: sprint.id, number: sprint.number, name: sprint.name, goal: sprint.goal, startsOn: sprint.startsOn, endsOn: sprint.endsOn, state: closed ? 'closed' : 'active' },
    unit,
    figures,
    rows,
    ...(withBurndown ? { burndown: { figures: figuresOfBurndown, chart: burndownInput(figuresOfBurndown, a.today, a.calendar), today: a.today } } : {}),
  };
}

/**
 * The releases counted by their items, as a client reads them, each with the likely date that the project's own forecast gives:
 * nobody is told two dates for one release.
 */
function chartsInItems(a: NonNullable<ReportSources['agile']>): ReturnType<typeof releaseCharts> {
  const items = releaseCharts(inItems(a));
  return releaseCharts(a).map((own) => {
    const counted = items.find((c) => c.release.id === own.release.id)!;
    const { case: how, likely, sprintsNeeded } = own.forecast;
    return { ...counted, axis: own.axis, forecast: { ...counted.forecast, case: how, likely, sprintsNeeded } };
  });
}

/**
 * The releases block: each release not yet delivered, with its milestone and due date, done of scope,
 * its planned date, and its likely date with the progress chart; for a client, only the releases tied
 * to their party's milestones, and the likely dates and the forecast only once a manager adds them.
 */
function releasesBlock(s: ReportSources, req: ComposeRequest, f: Figures): ReleasesBlock | null {
  const a = s.agile;
  if (!a) return null;
  const charts = (req.audience === 'client' ? chartsInItems(a) : releaseCharts(a)).filter((c) => c.release.deliveredOn === null && (req.audience !== 'client' || (req.partyId !== null && c.release.milestone?.owedToPartyId === req.partyId)));
  const withForecast = req.audience !== 'client' || req.parts.includes('forecast');
  const rows = charts.map((c) => {
    const k = keyPart(c.release.id);
    const source: FigureSource = { measure: 'release', releaseId: c.release.id };
    const due = c.release.milestone?.due ?? null;
    const figures: Record<string, string> = {
      done: f.add(`releases.${k}.done`, `Release ${c.release.number}: done`, amountUnit(c.forecast.unit), source, c.forecast.done),
      scope: f.add(`releases.${k}.scope`, `Release ${c.release.number}: scope`, amountUnit(c.forecast.unit), source, c.forecast.scope),
    };
    if (c.release.plannedOn) figures.planned = f.add(`releases.${k}.planned`, `Release ${c.release.number}: planned date`, 'date', source, c.release.plannedOn);
    if (due) figures.due = f.add(`releases.${k}.due`, `Release ${c.release.number}: due date`, 'date', source, due);
    if (withForecast && c.forecast.likely) figures.likely = f.add(`releases.${k}.likely`, `Release ${c.release.number}: likely date`, 'date', { measure: 'release_forecast', releaseId: c.release.id }, c.forecast.likely);
    const tags = withForecast && likelyAfterDue(c.forecast, due) ? ['after_due'] : [];
    return { id: c.release.id, name: c.release.name, number: c.release.number, unit: c.forecast.unit, figures, tags, source: c.release.milestone?.source ?? null };
  });
  if (rows.length === 0) return null;
  return {
    key: 'releases',
    ...(a.cadence === 'flow' ? { flow: true } : {}),
    rows,
    ...(withForecast
      ? {
          forecast: charts.map((c) => ({
            releaseId: c.release.id,
            case: c.forecast.case,
            perSprint: c.forecast.perSprint,
            lastThree: c.forecast.lastThree,
            leftWithBefore: c.forecast.leftWithBefore,
            sprintsNeeded: c.forecast.sprintsNeeded,
            chart: burnupInput(c.forecast, c.progress, c.release.milestone?.due ?? null, c.axis),
          })),
        }
      : {}),
  };
}

/** Done per sprint, the last six closed sprints: the team's, never a person's. */
function velocityBlock(s: ReportSources, req: ComposeRequest, f: Figures): VelocityBlock | null {
  if (!s.agile) return null;
  const a = req.audience === 'client' ? inItems(s.agile) : s.agile;
  const v = velocityOf(a);
  const figures: Record<string, string> = {};
  if (v.average !== null) figures.average = f.add('velocity.average', 'Done per sprint: average of the last three', amountUnit(v.unit), { measure: 'velocity' }, v.average);
  return { key: 'velocity', unit: v.unit, closed: v.closed, sprints: v.sprints.map(({ number, startsOn, endsOn, planned, done }) => ({ number, startsOn, endsOn, planned, done })), average: v.average, chart: velocityInput(v), figures };
}

/** A contract date on a day off is given with the day its clause gives and the working day the work is due by. */
function withDaysOff(blocks: readonly ContentBlock[], s: ReportSources, figures: readonly FigureSpec[]): ContentBlock[] {
  const given = (r: ContentRow): ContentRow => {
    const f = figures.find((x) => x.key === (r.figures.due ?? r.figures.contract ?? r.figures.on));
    if (!f || r.figures.other) return r;
    const at = f.source;
    const off = at.measure === 'task' ? s.off.get(at.taskId) : at.measure === 'contract_date' ? s.calendar.find((d) => d.ruleId === at.ruleId && d.on === at.on)?.off : null;
    return off && (f.computed === off.by || f.computed === off.on) ? { ...r, off } : r;
  };
  return blocks.map((b): ContentBlock => (b.key === 'work' ? { ...b, next: b.next.map(given) } : isListBlock(b) ? { ...b, rows: b.rows.map(given) } : b));
}

/**
 * A report gives each date of an open milestone once: when it is due, with where that is written, under Milestones, and when
 * it is expected under the heading of its own, where the report has one. The status then names it without its date.
 */
function eachDateOnce(blocks: readonly ContentBlock[]): ContentBlock[] {
  const rowsWith = (key: 'milestones' | 'milestones_expected', figures: readonly string[]) =>
    new Set(blocks.flatMap((b) => (b.key === key ? b.rows.filter((r) => figures.some((x) => r.figures[x])).map((r) => r.id) : [])));
  const due = rowsWith('milestones', ['due']);
  const expected = rowsWith('milestones_expected', ['expected', 'atPace']);
  return blocks.map((b): ContentBlock => {
    if (b.key === 'status')
      return { ...b, reasons: b.reasons.map((r) => (r.key === 'key_date_missed' || r.key === 'contract_date_missed' ? { ...r, items: r.items.map((i) => (due.has(i.taskId) ? { ...i, dated: true as const } : i)) } : r)) };
    if (b.key === 'milestones')
      return { ...b, rows: b.rows.map((r) => (r.figures.due && expected.has(r.id) ? { ...r, figures: without(r.figures, ['expected', 'atPace']) } : r)) };
    if (b.key === 'milestones_expected')
      return { ...b, rows: b.rows.map(({ otherSource, ...r }) => (due.has(r.id) ? { ...r, figures: without(r.figures, ['due', 'other']), source: null } : { ...r, ...(otherSource !== undefined ? { otherSource } : {}) })) };
    return b;
  });
}

const without = (figures: Readonly<Record<string, string>>, keys: readonly string[]): Record<string, string> => Object.fromEntries(Object.entries(figures).filter(([key]) => !keys.includes(key)));

/** Composes a report's blocks and figures from the project's data. */
export function composeReport(s: ReportSources, req: ComposeRequest): Composition {
  const f = new Figures();
  const offered = new Set(blocksOffered(req.kind, req.audience, req.milestoneTaskId !== null, s.agile !== null).map((b) => b.key));
  const party = req.partyId ? (s.parties.find((p) => p.id === req.partyId)?.name ?? null) : null;
  const blocks: ContentBlock[] = [];
  for (const key of req.blocks) {
    if (key !== 'custom' && !offered.has(key)) continue;
    switch (key) {
      case 'heading':
        blocks.push({ key, project: s.project.name, code: s.project.code, organisation: s.project.organisation, party, preparedBy: s.preparedBy, ...(req.audience === 'sponsor' ? { sponsor: s.sponsor } : {}) });
        break;
      case 'summary':
        blocks.push({ key });
        break;
      case 'status': {
        const b = statusBlock(s, req, f);
        if (b) blocks.push(b);
        break;
      }
      case 'milestones':
        blocks.push({ key, ...milestoneList(s, req, f) });
        break;
      case 'milestones_expected':
        blocks.push({ key, rows: expectedRows(s, req, f) });
        break;
      case 'milestone':
        blocks.push({ key, rows: milestoneRow(s, req, f) });
        break;
      case 'work':
        blocks.push(workBlock(s, req, f));
        break;
      case 'budget':
        blocks.push(budgetBlock(s, f));
        break;
      case 'risks':
        blocks.push({ key, rows: entryRows(s, req, 'risk', f), ...unconfirmed(req, s.entries.some((e) => e.kind === 'risk')) });
        break;
      case 'issues':
        blocks.push({ key, rows: entryRows(s, req, 'issue', f), ...unconfirmed(req, s.entries.some((e) => e.kind === 'issue')) });
        break;
      case 'decisions':
        blocks.push({ key, rows: decisionRows(s, req, f) });
        break;
      case 'changes':
        blocks.push({ key, rows: changeRows(s, req, f) });
        break;
      case 'we_owe':
        blocks.push({ key, ...owed(s, req, 'we', f) });
        break;
      case 'you_owe':
        blocks.push({ key, ...owed(s, req, 'they', f) });
        break;
      case 'deliveries':
        blocks.push({ key, rows: deliveryRows(s, req, f) });
        break;
      case 'payments':
        blocks.push({ key, rows: paymentRows(s, req, false, f) });
        break;
      case 'final_payments':
        blocks.push({ key, rows: paymentRows(s, req, true, f) });
        break;
      case 'coming_up':
        blocks.push({ key, rows: comingUpRows(s, req, f) });
        break;
      case 'needs_from_sponsor':
        blocks.push({ key, rows: sponsorNeedRows(s, f) });
        break;
      case 'changed_since':
        blocks.push({ key, since: req.since, rows: changedRows(s, req, f) });
        break;
      case 'follow_ups':
        blocks.push({ key, rows: followUpRows(s, req, f) });
        break;
      case 'handover':
        blocks.push({ key, done: s.handover.done, note: s.handover.note });
        break;
      case 'still_open':
        blocks.push(stillOpenBlock(s, f));
        break;
      case 'lessons':
        blocks.push({ key, rows: entryList(s, 'lesson') });
        break;
      case 'benefits':
        // Each benefit's latest value and what its values show (docs/closure-and-portfolio.md section 5.10).
        blocks.push({
          key,
          rows: benefitRows(s.benefits, flagOf(req.audience) !== null, req.addedEntries, (k, label, unit, source, value) => f.add(k, label, unit, source, value)),
          ...unconfirmed(req, s.benefits.length > 0),
        });
        break;
      case 'custom': {
        const tables = req.custom.flatMap((id) => customTable(s, req, id, f));
        if (tables.length > 0) blocks.push({ key, tables });
        break;
      }
      case 'sprints': {
        const b = sprintsBlock(s, req, f);
        if (b) blocks.push(b);
        break;
      }
      case 'releases': {
        const b = releasesBlock(s, req, f);
        if (b) blocks.push(b);
        break;
      }
      case 'velocity': {
        const b = velocityBlock(s, req, f);
        if (b) blocks.push(b);
        break;
      }
    }
  }
  const entries = [...new Set(blocks.flatMap((b) => (isListBlock(b) && (b.key === 'risks' || b.key === 'issues' || b.key === 'lessons' || b.key === 'benefits') ? b.rows.map((r) => r.id) : [])))];
  const items = [...new Set(blocks.flatMap((b) => (b.key === 'sprints' ? b.rows.map((r) => r.id) : [])))];
  const releases = [...new Set(blocks.flatMap((b) => (b.key === 'releases' ? b.rows.map((r) => r.id) : [])))];
  return { blocks: withDaysOff(eachDateOnce(blocks), s, f.specs), figures: f.specs, entries, items, releases };
}
