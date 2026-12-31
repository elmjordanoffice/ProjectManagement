/**
 * The seven health rings (docs/reports-and-sponsor.md section 5; decision E30): one ring per
 * performance domain, one segment per check. A check is fine, needs attention, is late or over, or
 * has no data. A ring shows which checks pass, never a score, and its reasons are listed in words.
 *
 * The rings explain; the status rule decides: no ring feeds the status. Some checks count data only
 * the managers read (stakeholder engagement, workload, owners' check-ins on critical-path work), so
 * the rings are computed on read for the project manager and the co-manager only, and appear in no
 * report, export or sponsor's home. Even so, the resources ring counts people over capacity without
 * naming them, and the stakeholders ring counts engagement gaps only.
 */
import type { BudgetForecast } from './budgetForecast';
import { lowerConfidence, type Confidence, type RiskReason } from './commitments';
import type { ChangeStatus } from './decisions';
import { withOff, type DayOff } from './dayOff';
import type { FinishForecast } from './forecast';
import { lacks, type QualityStatus } from './registers';
import type { ContractDate } from './status';

/** The domains, in the fixed order of docs/pmi-alignment.md section 2.1. */
export const RING_DOMAINS = ['governance', 'scope', 'schedule', 'finance', 'stakeholders', 'resources', 'risk'] as const;
export type RingDomain = (typeof RING_DOMAINS)[number];

/** Each ring's checks, in the order of section 5.2. */
export const RING_CHECKS = {
  governance: ['decisions_late', 'changes_unsent'],
  scope: ['no_criteria', 'checks_not_passed', 'requests_late'],
  schedule: ['dates_missed', 'dates_expected_missed', 'dates_unlinked', 'critical_at_risk', 'finish_after_contract', 'dependencies_late', 'duties_late'],
  finance: ['lines_over', 'forecast_over', 'acceptances_unbilled', 'payments_overdue'],
  stakeholders: ['reports_late', 'owed_to_client_at_risk', 'parties_unreached', 'engagement_gaps', 'parties_quiet'],
  resources: ['over_capacity', 'unassigned', 'accountability'],
  risk: ['risks_incomplete', 'risks_past_review', 'assumptions_unverified', 'issues'],
} as const satisfies Record<RingDomain, readonly string[]>;

/**
 * The five checks a project with sprints adds, each after its domain's own (docs/delivery-and-agile.md
 * section 17.4); a Step by step project's rings hold `RING_CHECKS` only.
 */
export const AGILE_RING_CHECKS = {
  schedule: ['releases_after_due'],
  scope: ['items_unanswered', 'items_without_criteria'],
  resources: ['columns_over_limit'],
  governance: ['sprints_unrecorded'],
} as const satisfies Partial<Record<RingDomain, readonly string[]>>;

/** Every check a ring can hold: step 3c's and those of work in sprints. */
export type RingCheckKey = (typeof RING_CHECKS)[RingDomain][number] | (typeof AGILE_RING_CHECKS)[keyof typeof AGILE_RING_CHECKS][number];

/**
 * - fine: drawn in ink;
 * - attention: amber;
 * - late: late or over, red;
 * - no_data: a dashed outline.
 */
export type CheckState = 'fine' | 'attention' | 'late' | 'no_data';

/** Something a check counts, which its reason names and opens. */
export interface RingItem {
  /** What it opens. */
  kind:
    | 'task'
    | 'decision'
    | 'request'
    | 'deliverable'
    | 'quality_check'
    | 'entry'
    | 'line'
    | 'acceptance'
    | 'payment'
    | 'report'
    | 'party'
    | 'duty'
    | 'row'
    | 'forecast'
    | 'budget'
    | 'release'
    | 'item'
    | 'column'
    | 'sprint';
  id: string;
  name: string;
  /** The date that matters: due, decide by, assess by, needed by, review by, verify by. */
  date?: string | null;
  /** Where the contract sets the date. */
  source?: string | null;
  /** For a contract date: the day off it falls on, `date` (or a release's `due`) being the working day before it, or for a duty that day itself. */
  off?: DayOff;
  /** For a contract date: the second date the contract gives for it, until the two are settled. */
  other?: { date: string; source: string | null } | null;
  /** For a contract date: when it is expected if the rest goes to plan, unfinished work moved to after today. */
  expected?: string | null;
  /** For critical-path work and what is owed to the client: past its due date (`isLate`), and so counted late and never at risk. */
  late?: true;
  /** For critical-path work at risk: each owner whose latest answer is at risk or will miss, with that answer and its day. */
  owners?: { name: string; confidence: Confidence; on: string }[];
  /** For a decision addressed to the sponsor: who it waits for and since when it was asked. */
  waitingFor?: { name: string; since: string } | null;
  /** For a commitment owed to the client: why it is late or at risk. */
  reasons?: RiskReason[];
  /** For a responsibility row: no one accountable, or two. */
  gap?: 'none' | 'two';
  /** For an issue: what is missing. */
  issue?: 'no_owner' | 'past_review';
  /** For a risk: what it lacks; for a closed sprint, which record it lacks. */
  lacks?: ('owner' | 'response' | 'review_date' | 'review' | 'retrospective')[];
  amountMinor?: bigint;
  /** For a release: its likely date (null when the last three sprints finished nothing) and its milestone's due date. */
  likely?: string | null;
  due?: string | null;
  /** For a board column: how many items it holds, and its limit. */
  count?: number;
  limit?: number;
  /** For a sprint: its number. */
  number?: number;
}

export interface RingCheck {
  key: RingCheckKey;
  state: CheckState;
  /** How many things it counts: items, or for a count-only check (people over capacity, engagement gaps), the count. */
  count: number;
  items: RingItem[];
}

/** What would feed a ring with no data at all, said to the managers as an action. */
export type RingFeed = 'decision_log' | 'quality_checklist' | 'contract_dates' | 'budget' | 'communication' | 'responsibilities' | 'risk_register';

export const RING_FEEDS: Readonly<Record<RingDomain, RingFeed>> = {
  governance: 'decision_log',
  scope: 'quality_checklist',
  schedule: 'contract_dates',
  finance: 'budget',
  stakeholders: 'communication',
  resources: 'responsibilities',
  risk: 'risk_register',
};

export interface Ring {
  domain: RingDomain;
  checks: RingCheck[];
  /** Checks that need attention, or are late or over. */
  attention: number;
  noData: number;
  /** Every check has no data: drawn as an outline, with what would feed it. */
  tooLittleData: boolean;
  feed: RingFeed;
}

/** The records the rings read. Each list holds confirmed rows only; null where the register or rule holds nothing confirmed yet. */
export interface RingRecords {
  today: string;
  /** Every decision in the log, with the sponsor's name when it is addressed to them. */
  decisions: readonly { id: string; question: string; status: 'open' | 'decided'; decideBy: string | null; raisedOn: string; addressedTo: string | null }[];
  /** Client requests, with where each stands and the day its assessment is due under the contract's rule, if any. */
  requests: readonly { id: string; title: string; status: ChangeStatus; assessBy: string | null }[];
  /** Confirmed deliverables and how many acceptance criteria each has; null when none is confirmed. */
  deliverables: readonly { id: string; name: string; criteria: number }[] | null;
  /** Confirmed quality checks. */
  qualityChecks: readonly { id: string; name: string; status: QualityStatus }[];
  /** The dates the contract sets (status.ts `contractDates`). */
  contractDates: readonly ContractDate[];
  /** The critical path of the Schedule with unfinished work moved after today, as task ids. */
  criticalPath: readonly string[];
  /** Commitments: each owner's latest answer, whether the task is done, whether it is late (`isLate`), and when it is due, with the contract's second date while neither is settled, or its own day where that is a day off. */
  commitments: readonly { taskId: string; name: string; done: boolean; late: boolean; due: string; otherDue: string | null; off?: DayOff; owners: { name: string; confidence: Confidence | null; on: string | null }[] }[];
  forecast: FinishForecast;
  /** Confirmed dependencies; null when none is confirmed. */
  dependencies: readonly { id: string; title: string; open: boolean; neededBy: string | null }[] | null;
  /** Our duties not under "Earlier" and not marked done; null when no contract rule is confirmed. */
  duties: readonly { id: string; label: string; on: string; clause: string | null; off?: DayOff }[] | null;
  lines: readonly { id: string; name: string; plannedMinor: bigint; spentMinor: bigint }[];
  budget: BudgetForecast | null;
  /** Milestones accepted, or counted as accepted, and whether their payment request is sent. */
  acceptances: readonly { id: string; name: string; acceptedOn: string; paymentRequestSent: boolean }[];
  /** Payment requests sent. */
  payments: readonly { id: string; label: string; amountMinor: bigint; dueOn: string; paid: boolean }[];
  /** Report rules: how many are confirmed, and the reports due and not sent. */
  reports: { rules: number; late: readonly { id: string; name: string; due: string; off?: DayOff }[] };
  /** Commitments owed to the client: whether each is late, why it is late or at risk, and when it is due, as the commitments have it. */
  owedToClient: readonly { taskId: string; name: string; late: boolean; due: string; otherDue: string | null; off?: DayOff; reasons: readonly RiskReason[] }[];
  /** Communication items confirmed, and the parties none of them reaches. */
  communication: { items: number; unreached: readonly { id: string; name: string }[] };
  /**
   * Parties gone quiet (docs/foresight.md section 8.5): the parties outside our organisation with a
   * Not heard yet line, owing work soon with nothing recorded from them, each with the date of the last
   * word. Null while no work is given to a party outside our organisation; left out where it is not read.
   */
  partiesQuiet?: readonly { id: string; name: string; since: string | null }[] | null;
  /** People to manage closely: how many have engagement set, and how many are less engaged than wanted. Counts only. */
  engagement: { set: number; gaps: number };
  /** People over capacity this week or next, counted; null when no one is assigned. */
  overCapacity: number | null;
  /** Unfinished tasks that are not summaries: how many, and those with no one assigned. */
  tasks: { count: number; unassigned: readonly { id: string; name: string }[] };
  /** Responsibility matrix rows confirmed, and the deliverables with no one or two people accountable. */
  accountability: { rows: number; gaps: readonly { id: string; name: string; gap: 'none' | 'two' }[] };
  /** Confirmed risks, assumptions and issues; null when none of that kind is confirmed. */
  risks: readonly { id: string; title: string; open: boolean; needsAttention: boolean; ownerOnProject: boolean; hasResponse: boolean; reviewOn: string | null }[] | null;
  assumptions: readonly { id: string; title: string; open: boolean; verifyBy: string | null }[] | null;
  issues: readonly { id: string; title: string; open: boolean; ownerOnProject: boolean; reviewOn: string | null }[] | null;
}

const LOW: readonly Confidence[] = ['at_risk', 'will_miss'];

/** A check: no data, or from what it counts, amber or red when anything is counted. */
function check(key: RingCheckKey, items: RingItem[] | null, when: 'attention' | 'late'): RingCheck {
  if (items === null) return { key, state: 'no_data', count: 0, items: [] };
  return { key, state: items.length > 0 ? when : 'fine', count: items.length, items };
}

/** The same for work that is late or at risk: red when any is late, else amber. The late work comes first, and its words count the two apart. */
function troubleCheck(key: RingCheckKey, items: RingItem[] | null): RingCheck {
  const sorted = items && [...items.filter((i) => i.late).sort(byDate), ...items.filter((i) => !i.late)];
  return check(key, sorted, sorted?.some((i) => i.late) ? 'late' : 'attention');
}

function countCheck(key: RingCheckKey, count: number | null, when: 'attention' | 'late'): RingCheck {
  if (count === null) return { key, state: 'no_data', count: 0, items: [] };
  return { key, state: count > 0 ? when : 'fine', count, items: [] };
}

/** Work past its due date, with that date. */
const pastDue = ({ due, otherDue, off }: { due: string; otherDue: string | null; off?: DayOff }) => ({ late: true as const, date: due, ...withOff({ off }), other: otherDue ? { date: otherDue, source: null } : null });

const byDate = (a: RingItem, b: RingItem) => (a.date ?? '').localeCompare(b.date ?? '') || a.name.localeCompare(b.name);

export function governanceChecks(r: RingRecords): RingCheck[] {
  const late = r.decisions
    .filter((d) => d.status === 'open' && d.decideBy !== null && d.decideBy < r.today)
    .map((d): RingItem => ({ kind: 'decision', id: d.id, name: d.question, date: d.decideBy, waitingFor: d.addressedTo ? { name: d.addressedTo, since: d.raisedOn } : null }))
    .sort(byDate);
  const unsent = r.requests.filter((q) => q.status === 'drafted').map((q): RingItem => ({ kind: 'request', id: q.id, name: q.title }));
  return [check('decisions_late', r.decisions.length === 0 ? null : late, 'late'), check('changes_unsent', r.requests.length === 0 ? null : unsent, 'attention')];
}

export function scopeChecks(r: RingRecords): RingCheck[] {
  const noCriteria = r.deliverables && r.deliverables.filter((d) => d.criteria === 0).map((d): RingItem => ({ kind: 'deliverable', id: d.id, name: d.name }));
  const notPassed = r.qualityChecks.filter((q) => q.status === 'not_checked' || q.status === 'failed').map((q): RingItem => ({ kind: 'quality_check', id: q.id, name: q.name }));
  const lateRequests = r.requests
    .filter((q) => q.status === 'assessing' && q.assessBy !== null && q.assessBy < r.today)
    .map((q): RingItem => ({ kind: 'request', id: q.id, name: q.title, date: q.assessBy }))
    .sort(byDate);
  return [
    check('no_criteria', r.deliverables && r.deliverables.length > 0 ? noCriteria : null, 'attention'),
    check('checks_not_passed', r.qualityChecks.length === 0 ? null : notPassed, 'attention'),
    check('requests_late', r.requests.length === 0 ? null : lateRequests, 'late'),
  ];
}

export function scheduleChecks(r: RingRecords): RingCheck[] {
  const dated = r.contractDates.length > 0;
  const dateItem = (d: ContractDate): RingItem => ({ kind: 'task', id: d.taskId, name: d.name, date: d.due, source: d.source, ...withOff(d), other: d.other, expected: d.expected });
  const open = r.contractDates.filter((d) => !d.met && !d.delivered);
  const missed = open.filter((d) => d.due < r.today).map(dateItem).sort(byDate);
  const ahead = open.filter((d) => d.due >= r.today);
  const expected = ahead.filter((d) => d.expected !== null && d.expected > d.due).map(dateItem).sort(byDate);
  // A date the plan says nothing of, since no work leads to its milestone, isn't one that is kept.
  const unlinked = ahead.filter((d) => d.expected === null).map(dateItem).sort(byDate);
  const untold = !expected.length && unlinked.length > 0;
  // While no work leads to go-live its milestone can be all there is on the path, and says nothing of the work.
  const critical = new Set(r.forecast.case === 'unlinked' ? r.criticalPath.filter((id) => id !== r.forecast.key?.taskId) : r.criticalPath);
  const onPath = r.commitments.filter((c) => critical.has(c.taskId) && !c.done);
  const lowest = (owners: (typeof onPath)[number]['owners']) => owners.reduce<Confidence | null>((low, o) => lowerConfidence(low, o.confidence), null);
  const says = (c: (typeof onPath)[number]) => {
    const low = lowest(c.owners);
    return low !== null && LOW.includes(low);
  };
  const inTrouble = onPath
    .filter((c) => c.late || says(c))
    .map((c): RingItem => ({
      kind: 'task',
      id: c.taskId,
      name: c.name,
      ...(c.late ? pastDue(c) : {}),
      owners: c.owners.filter((o) => o.confidence !== null && LOW.includes(o.confidence) && o.on !== null).map((o) => ({ name: o.name, confidence: o.confidence!, on: o.on! })),
    }));
  const anyCheckin = onPath.some((c) => c.owners.some((o) => o.confidence !== null));
  const f = r.forecast;
  const measured = f.contract !== null && !f.delivered && (f.case === 'range' || f.case === 'too_slow');
  // The finish forecast's card: what it measures, the contract date, and the likely date (none at a pace below 0.2).
  const after: RingItem[] = f.against?.side === 'after' ? [{ kind: 'forecast', id: f.key?.taskId ?? 'finish', name: f.key?.name ?? '', date: f.contract!.date, source: f.contract!.source, ...withOff(f.contract!), expected: f.likely }] : [];
  const lateDependencies = r.dependencies && r.dependencies.filter((d) => d.open && d.neededBy !== null && d.neededBy < r.today).map((d): RingItem => ({ kind: 'entry', id: d.id, name: d.title, date: d.neededBy })).sort(byDate);
  const lateDuties = r.duties && r.duties.filter((d) => d.on < r.today).map((d): RingItem => ({ kind: 'duty', id: d.id, name: d.label, date: d.on, source: d.clause, ...withOff(d) })).sort(byDate);
  return [
    check('dates_missed', dated ? missed : null, 'late'),
    check('dates_expected_missed', dated && !untold ? expected : null, 'attention'),
    check('dates_unlinked', dated ? unlinked : null, 'attention'),
    troubleCheck('critical_at_risk', anyCheckin || inTrouble.length > 0 ? inTrouble : null),
    check('finish_after_contract', measured ? after : null, 'late'),
    check('dependencies_late', r.dependencies && r.dependencies.length > 0 ? lateDependencies : null, 'late'),
    check('duties_late', lateDuties, 'late'),
  ];
}

export function financeChecks(r: RingRecords): RingCheck[] {
  const over = r.lines.filter((l) => l.spentMinor > l.plannedMinor).map((l): RingItem => ({ kind: 'line', id: l.id, name: l.name, amountMinor: l.spentMinor - l.plannedMinor }));
  const b = r.budget;
  // The budget card: by how much the forecast at the rate so far passes the budget.
  const forecast: RingItem[] | null = b && b.case === 'forecast' ? (b.forecastOver ? [{ kind: 'budget', id: 'budget', name: '', amountMinor: b.overMinor! }] : []) : null;
  const unbilled = r.acceptances.filter((a) => !a.paymentRequestSent).map((a): RingItem => ({ kind: 'acceptance', id: a.id, name: a.name, date: a.acceptedOn })).sort(byDate);
  const overdue = r.payments.filter((p) => !p.paid && p.dueOn < r.today).map((p): RingItem => ({ kind: 'payment', id: p.id, name: p.label, date: p.dueOn, amountMinor: p.amountMinor })).sort(byDate);
  return [
    check('lines_over', r.lines.length === 0 ? null : over, 'attention'),
    check('forecast_over', forecast, 'late'),
    check('acceptances_unbilled', r.acceptances.length === 0 ? null : unbilled, 'attention'),
    check('payments_overdue', r.payments.length === 0 ? null : overdue, 'late'),
  ];
}

export function stakeholderChecks(r: RingRecords): RingCheck[] {
  const late = r.reports.late.map((x): RingItem => ({ kind: 'report', id: x.id, name: x.name, date: x.due, ...withOff(x) })).sort(byDate);
  const owed = r.owedToClient.filter((c) => c.reasons.length > 0).map((c): RingItem => ({ kind: 'task', id: c.taskId, name: c.name, ...(c.late ? pastDue(c) : {}), reasons: [...c.reasons] }));
  const unreached = r.communication.unreached.map((p): RingItem => ({ kind: 'party', id: p.id, name: p.name }));
  return [
    check('reports_late', r.reports.rules === 0 ? null : late, 'late'),
    troubleCheck('owed_to_client_at_risk', r.owedToClient.length === 0 ? null : owed),
    check('parties_unreached', r.communication.items === 0 ? null : unreached, 'attention'),
    countCheck('engagement_gaps', r.engagement.set === 0 ? null : r.engagement.gaps, 'attention'),
    check('parties_quiet', r.partiesQuiet ? r.partiesQuiet.map((p): RingItem => ({ kind: 'party', id: p.id, name: p.name, date: p.since })) : null, 'attention'),
  ];
}

export function resourceChecks(r: RingRecords): RingCheck[] {
  const unassigned = r.tasks.unassigned.map((t): RingItem => ({ kind: 'task', id: t.id, name: t.name }));
  const gaps = r.accountability.gaps.map((g): RingItem => ({ kind: 'row', id: g.id, name: g.name, gap: g.gap }));
  return [
    // A full week is no date missed: it needs attention, and what it makes late is counted where it is late.
    countCheck('over_capacity', r.overCapacity, 'attention'),
    check('unassigned', r.tasks.count === 0 ? null : unassigned, 'attention'),
    check('accountability', r.accountability.rows === 0 ? null : gaps, 'attention'),
  ];
}

export function riskChecks(r: RingRecords): RingCheck[] {
  const risks = r.risks && r.risks.length > 0 ? r.risks.filter((x) => x.open) : null;
  const incomplete =
    risks &&
    risks
      .map((x): RingItem => {
        const short = lacks({ kind: 'risk', open: true, hasOwner: x.ownerOnProject, hasResponse: x.hasResponse, reviewOn: x.reviewOn });
        return { kind: 'entry', id: x.id, name: x.title, lacks: short.filter((l) => l !== 'verifier') };
      })
      .filter((i) => i.lacks!.length > 0);
  const pastReview = risks && risks.filter((x) => x.reviewOn !== null && x.reviewOn < r.today).map((x): RingItem => ({ kind: 'entry', id: x.id, name: x.title, date: x.reviewOn })).sort(byDate);
  const assumptions =
    r.assumptions && r.assumptions.length > 0
      ? r.assumptions.filter((a) => a.open && (a.verifyBy === null || a.verifyBy < r.today)).map((a): RingItem => ({ kind: 'entry', id: a.id, name: a.title, date: a.verifyBy }))
      : null;
  const issues = r.issues && r.issues.length > 0 ? r.issues.filter((i) => i.open) : null;
  const issueItems =
    issues &&
    issues
      .filter((i) => !i.ownerOnProject || (i.reviewOn !== null && i.reviewOn < r.today))
      .map((i): RingItem => ({ kind: 'entry', id: i.id, name: i.title, date: i.reviewOn, issue: i.reviewOn !== null && i.reviewOn < r.today ? 'past_review' : 'no_owner' }));
  const issueCheck = check('issues', issueItems, issueItems?.some((i) => i.issue === 'past_review') ? 'late' : 'attention');
  return [check('risks_incomplete', incomplete, 'attention'), check('risks_past_review', pastReview, 'late'), check('assumptions_unverified', assumptions, assumptions?.some((a) => a.date !== null) ? 'late' : 'attention'), issueCheck];
}

const CHECKS_OF: Record<RingDomain, (r: RingRecords) => RingCheck[]> = {
  governance: governanceChecks,
  scope: scopeChecks,
  schedule: scheduleChecks,
  finance: financeChecks,
  stakeholders: stakeholderChecks,
  resources: resourceChecks,
  risk: riskChecks,
};

/** The seven rings, in their fixed order, each with its checks and its too-little-data state. */
export function healthRings(records: RingRecords): Ring[] {
  return RING_DOMAINS.map((domain) => {
    const checks = CHECKS_OF[domain](records);
    const noData = checks.filter((c) => c.state === 'no_data').length;
    return {
      domain,
      checks,
      attention: checks.filter((c) => c.state === 'attention' || c.state === 'late').length,
      noData,
      tooLittleData: noData === checks.length,
      feed: RING_FEEDS[domain],
    };
  });
}

/** The weeks the resources ring looks over: this one and the next. */
export const LOAD_WEEKS = 2;

/** Whether somebody has more work than days in the weeks the ring looks over, from their weeks in order. */
export const overCapacity = (weeks: readonly { assignedDays: number; capacityDays: number }[]): boolean => weeks.slice(0, LOAD_WEEKS).some((week) => week.assignedDays > week.capacityDays);
