/**
 * The six ready-made reports (docs/reports-and-sponsor.md sections 12.2, 12.3 and 12.5): what each
 * holds, for whom, and which blocks, entries and figures each audience may carry. Code composes a
 * report from these blocks; a block an audience leaves out is not offered, and one flagged for it is
 * left out unless the project manager includes it on purpose, which the approval fingerprint covers.
 *
 * No block draws a health ring: the rings count data only the managers read, and every report's
 * audience is someone other than the managers (decision E30). Nothing ever carries anyone's
 * confidence by person, a people prompt or the private review: no block holds them.
 */
import type { Measure } from './reportCatalogue';

export const REPORT_KINDS = ['weekly_status', 'monthly', 'steering_pack', 'sponsor_summary', 'client_progress', 'milestone_closure'] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];

export const REPORT_AUDIENCES = ['client', 'sponsor', 'team'] as const;
export type ReportAudience = (typeof REPORT_AUDIENCES)[number];

/**
 * The blocks a report is composed from. The first fifteen are those of section 12.3; the closure
 * report adds its own, which only a sponsor audience reads; a project with sprints adds the last
 * three (docs/delivery-and-agile.md section 17.5), which a Step by step project's reports never hold.
 */
export const REPORT_BLOCKS = [
  'heading',
  'summary',
  'status_forecast',
  'milestones',
  'milestones_expected',
  'work',
  'budget',
  'risks_issues',
  'decisions',
  'change_requests',
  'owe_need',
  'deliveries',
  'payments',
  'coming_up',
  'pm_needs',
  'what_changed',
  'handover',
  'still_open',
  'lessons',
  'benefits',
  'sprints',
  'releases',
  'velocity',
] as const;
export type ReportBlock = (typeof REPORT_BLOCKS)[number];

/** The blocks of work in sprints, held only by the reports of a project with sprints. */
export const AGILE_REPORT_BLOCKS = ['sprints', 'releases', 'velocity'] as const satisfies readonly ReportBlock[];
export type AgileReportBlock = (typeof AGILE_REPORT_BLOCKS)[number];
const isAgileBlock = (block: ReportBlock): block is AgileReportBlock => (AGILE_REPORT_BLOCKS as readonly ReportBlock[]).includes(block);

/**
 * How an audience gets a block by default:
 * - yes: in by default;
 * - flagged: left out by default, and flagged if a manager adds it;
 * - safe_only: entries marked safe to share outside are in; others are flagged if added;
 * - own_party: only what concerns the audience's own party, in by default; nothing else is offered;
 * - minutes_party: decisions from minutes of meetings with that party are in; others are flagged;
 * - sent_to_party: change requests sent to that party are in; others are never offered;
 * - shared_items: backlog items shared with that party are in; others are never offered;
 * - party_releases: releases tied to that party's milestones are in; others are never offered;
 * - never: not offered for that audience, not even on purpose.
 */
export type BlockRule = 'yes' | 'flagged' | 'safe_only' | 'own_party' | 'minutes_party' | 'sent_to_party' | 'shared_items' | 'party_releases' | 'never';

/** What each audience gets by default (section 12.3). */
export const BLOCK_RULES: Readonly<Record<ReportBlock, Readonly<Record<ReportAudience, BlockRule>>>> = {
  heading: { client: 'yes', sponsor: 'yes', team: 'yes' },
  summary: { client: 'yes', sponsor: 'yes', team: 'yes' },
  status_forecast: { client: 'flagged', sponsor: 'yes', team: 'yes' },
  milestones: { client: 'yes', sponsor: 'yes', team: 'yes' },
  milestones_expected: { client: 'flagged', sponsor: 'yes', team: 'yes' },
  work: { client: 'flagged', sponsor: 'yes', team: 'yes' },
  budget: { client: 'flagged', sponsor: 'yes', team: 'never' },
  risks_issues: { client: 'safe_only', sponsor: 'yes', team: 'safe_only' },
  decisions: { client: 'minutes_party', sponsor: 'yes', team: 'flagged' },
  change_requests: { client: 'sent_to_party', sponsor: 'yes', team: 'never' },
  owe_need: { client: 'own_party', sponsor: 'yes', team: 'yes' },
  deliveries: { client: 'own_party', sponsor: 'yes', team: 'yes' },
  payments: { client: 'own_party', sponsor: 'yes', team: 'flagged' },
  coming_up: { client: 'own_party', sponsor: 'yes', team: 'yes' },
  pm_needs: { client: 'never', sponsor: 'yes', team: 'never' },
  what_changed: { client: 'never', sponsor: 'yes', team: 'yes' },
  handover: { client: 'never', sponsor: 'yes', team: 'never' },
  still_open: { client: 'never', sponsor: 'yes', team: 'never' },
  lessons: { client: 'never', sponsor: 'yes', team: 'never' },
  // Benefits are register entries: a client gets those marked safe to share outside (docs/closure-and-portfolio.md section 5.10).
  benefits: { client: 'safe_only', sponsor: 'yes', team: 'never' },
  sprints: { client: 'shared_items', sponsor: 'yes', team: 'yes' },
  releases: { client: 'party_releases', sponsor: 'yes', team: 'yes' },
  velocity: { client: 'flagged', sponsor: 'yes', team: 'yes' },
};

export interface ReportKindInfo {
  defaultAudience: ReportAudience;
  audiences: readonly ReportAudience[];
  /** The period it covers. */
  period: 'week' | 'month' | 'since_previous' | 'on_date' | 'milestone_or_project';
  /** The blocks it offers, in order; each audience gets those its rules allow. */
  blocks: readonly ReportBlock[];
}

/** The six reports (section 12.2). */
export const REPORT_KIND_INFO: Readonly<Record<ReportKind, ReportKindInfo>> = {
  weekly_status: {
    defaultAudience: 'team',
    audiences: ['team', 'sponsor'],
    period: 'week',
    blocks: ['heading', 'summary', 'status_forecast', 'milestones', 'milestones_expected', 'sprints', 'work', 'risks_issues', 'decisions', 'change_requests', 'pm_needs', 'coming_up'],
  },
  monthly: {
    defaultAudience: 'sponsor',
    audiences: ['sponsor', 'team'],
    period: 'month',
    blocks: ['heading', 'summary', 'status_forecast', 'milestones', 'milestones_expected', 'releases', 'velocity', 'budget', 'risks_issues', 'decisions', 'change_requests', 'payments', 'coming_up', 'what_changed'],
  },
  steering_pack: {
    defaultAudience: 'sponsor',
    audiences: ['sponsor', 'client'],
    period: 'since_previous',
    blocks: ['heading', 'summary', 'status_forecast', 'milestones', 'milestones_expected', 'releases', 'budget', 'risks_issues', 'decisions', 'change_requests', 'payments', 'coming_up'],
  },
  sponsor_summary: {
    defaultAudience: 'sponsor',
    audiences: ['sponsor'],
    period: 'on_date',
    blocks: ['heading', 'status_forecast', 'milestones', 'milestones_expected', 'budget', 'risks_issues', 'pm_needs', 'what_changed'],
  },
  client_progress: {
    defaultAudience: 'client',
    audiences: ['client'],
    period: 'since_previous',
    blocks: ['heading', 'summary', 'milestones', 'sprints', 'releases', 'owe_need', 'decisions', 'change_requests', 'risks_issues', 'deliveries', 'payments', 'coming_up'],
  },
  milestone_closure: {
    defaultAudience: 'sponsor',
    audiences: ['client', 'sponsor'],
    period: 'milestone_or_project',
    blocks: ['heading', 'summary', 'milestones', 'deliveries', 'payments', 'owe_need', 'handover', 'still_open', 'lessons', 'benefits', 'budget'],
  },
};

/**
 * A report's audience as it is created: a steering committee pack is written for the client when the
 * rule it was scheduled from names a client party as its audience party; a milestone report for a
 * milestone owed to a party is written for that party, as a client audience. Otherwise the default.
 */
export function reportAudience(kind: ReportKind, context: { ruleAudiencePartyIsClient?: boolean; milestoneOwedToParty?: boolean } = {}): ReportAudience {
  if (kind === 'steering_pack' && context.ruleAudiencePartyIsClient) return 'client';
  if (kind === 'milestone_closure' && context.milestoneOwedToParty) return 'client';
  return REPORT_KIND_INFO[kind].defaultAudience;
}

/**
 * The blocks a report of a kind offers its audience, each with how the audience gets it; blocks never
 * offered are left out, and so are the blocks of work in sprints unless the project works in sprints.
 */
export function offeredBlocks(kind: ReportKind, audience: ReportAudience, sprints = false): { block: ReportBlock; rule: Exclude<BlockRule, 'never'> }[] {
  if (!REPORT_KIND_INFO[kind].audiences.includes(audience)) return [];
  // So the weekly status holds what the project manager needs only for a sponsor audience, and no report holds the budget for the team.
  return REPORT_KIND_INFO[kind].blocks
    .filter((block) => sprints || !isAgileBlock(block))
    .map((block) => ({ block, rule: BLOCK_RULES[block][audience] }))
    .filter((b): b is { block: ReportBlock; rule: Exclude<BlockRule, 'never'> } => b.rule !== 'never');
}

/** An entry a block may hold: a register entry, a decision, a change request, a payment, a date, a backlog item, a release. */
export interface BlockEntry {
  /** A register entry marked safe to share outside. */
  safe?: boolean;
  /** The party it concerns: owed to, sent to, delivered to, or due from; for a release, the party its milestone is owed to. */
  partyId?: string | null;
  /** For a backlog item: the parties it is shared with. */
  sharedWith?: readonly string[];
  /** For a decision: the parties of the meetings whose minutes it came from. */
  fromMinutesWith?: readonly string[];
}

/** Whether an entry is in a block for an audience by default, flagged if added, or never offered. */
export function entryInclusion(block: ReportBlock, audience: ReportAudience, entry: BlockEntry, party: string | null): 'in' | 'flagged' | 'never' {
  const rule = BLOCK_RULES[block][audience];
  switch (rule) {
    case 'yes':
      return 'in';
    case 'flagged':
      return 'flagged';
    case 'never':
      return 'never';
    case 'safe_only':
      return entry.safe ? 'in' : 'flagged';
    case 'own_party':
      return party !== null && entry.partyId === party ? 'in' : 'never';
    case 'minutes_party':
      return party !== null && (entry.fromMinutesWith ?? []).includes(party) ? 'in' : 'flagged';
    case 'sent_to_party':
    case 'party_releases':
      return party !== null && entry.partyId === party ? 'in' : 'never';
    case 'shared_items':
      return party !== null && (entry.sharedWith ?? []).includes(party) ? 'in' : 'never';
  }
}

/**
 * The block whose audience rule each measure of the custom report catalogue follows when a saved
 * custom report is added to a report as a block (section 12.3). The confidence count is in no report:
 * it counts check-ins, which every report's audience reads only in part or not at all.
 */
export const MEASURE_BLOCK: Readonly<Record<Measure, ReportBlock | null>> = {
  tasks: 'work',
  tasks_overdue: 'work',
  tasks_late: 'work',
  working_days_late: 'work',
  work_done_days: 'work',
  commitments: 'work',
  commitments_overdue: 'work',
  commitments_at_risk: null,
  milestones_due: 'milestones',
  milestones_overdue: 'milestones',
  milestones_missed: 'milestones',
  risks_open: 'risks_issues',
  risks_attention: 'risks_issues',
  risks_past_review: 'risks_issues',
  issues_open: 'risks_issues',
  decisions: 'decisions',
  decisions_overdue: 'decisions',
  change_requests: 'change_requests',
  client_requests: 'change_requests',
  documents_sent: 'change_requests',
  deliveries: 'deliveries',
  amount_requested: 'payments',
  amount_paid: 'payments',
  amount_overdue: 'payments',
  budget: 'budget',
  spent: 'budget',
  work_done_value: 'budget',
  items_done: 'sprints',
  points_done: 'sprints',
};

/**
 * How an audience gets a saved custom report added as a block: the strictest rule of its measures'
 * blocks. A count cannot leave out the records its audience may not read, so a block offered for
 * entries marked safe to share outside, or for decisions from that party's minutes, is flagged; one
 * offered only for the audience's own party, or for what was sent to it, is never offered, because a
 * count is over every party.
 */
export function customBlockRule(measures: readonly Measure[], audience: ReportAudience): 'in' | 'flagged' | 'never' {
  const rules = measures.map((m): 'in' | 'flagged' | 'never' => {
    const block = MEASURE_BLOCK[m];
    if (block === null) return 'never';
    const rule = BLOCK_RULES[block][audience];
    if (rule === 'yes') return 'in';
    if (rule === 'flagged' || rule === 'safe_only' || rule === 'minutes_party') return 'flagged';
    return 'never';
  });
  return rules.includes('never') ? 'never' : rules.includes('flagged') ? 'flagged' : 'in';
}

/** Why a flagged item is flagged for its audience; the sponsor reads everything a report can hold. */
export function flagReason(audience: ReportAudience): 'internal' | 'not_whole_team' | null {
  return audience === 'client' ? 'internal' : audience === 'team' ? 'not_whole_team' : null;
}

/** The figures each block carries, as the template fields name them (section 12.6). */
export const BLOCK_FIGURES: Readonly<Partial<Record<ReportBlock, readonly string[]>>> = {
  status_forecast: ['status.word', 'status.since', 'status.sentence', 'status.updated', 'status.note', 'forecast.likely', 'forecast.earliest', 'forecast.contract_date', 'forecast.method'],
  budget: ['budget.total', 'budget.spent', 'budget.work_done', 'budget.forecast', 'budget.as_budgeted', 'budget.costs_to'],
  milestones: ['milestone.name', 'milestone.deliverables', 'milestone.baseline_date', 'milestone.contract_date', 'milestone.source', 'milestone.done_on', 'milestone.acceptance', 'milestone.payment'],
};

/**
 * The figures a report may carry for its audience: those of the blocks it offers by default, and of
 * flagged blocks the project manager included on purpose. Budget figures never reach the team, even
 * on purpose.
 */
export function allowedFigures(kind: ReportKind, audience: ReportAudience, includedOnPurpose: readonly ReportBlock[] = []): string[] {
  return offeredBlocks(kind, audience)
    .filter((b) => b.rule !== 'flagged' || includedOnPurpose.includes(b.block))
    .flatMap((b) => BLOCK_FIGURES[b.block] ?? []);
}

/** What a report holds, for the sharing ticks of "Mark as sent". */
export interface ReportHolds {
  /** Budget figures: any amount of money it holds, the budget's, a payment's, or one its status names. */
  budget: boolean;
  /** Register entries not marked safe to share outside. */
  internalEntries: boolean;
  decisions: boolean;
  payments: boolean;
  /** Change requests, which are the managers' (docs/architecture.md section 4.1). */
  changes: boolean;
  /** What the project manager needs from the sponsor. */
  pmNeeds: boolean;
}

export type ShareRefusal = 'budget' | 'internal_entries' | 'decisions' | 'payments' | 'changes' | 'pm_needs';

/**
 * What a report holds, from its blocks, whether any register entry in it is internal, whether its
 * status names an amount (the cost reasons in a report for the sponsor), and the measures of the
 * saved custom reports it holds as a block. The budget and payments blocks hold amounts of their own,
 * and a custom report holds what its measures count: amounts, register entries (a count takes in
 * those not marked safe to share outside), decisions or change requests.
 */
export function reportHolds(blocks: readonly ReportBlock[], held: { internalEntries: boolean; statusAmounts: boolean; customMeasures?: readonly Measure[] }): ReportHolds {
  const has = (b: ReportBlock) => blocks.includes(b);
  const custom = (held.customMeasures ?? []).map((m) => MEASURE_BLOCK[m]);
  const counts = (b: ReportBlock) => has(b) || custom.includes(b);
  return {
    budget: counts('budget') || counts('payments') || held.statusAmounts,
    internalEntries: held.internalEntries || custom.includes('risks_issues'),
    decisions: counts('decisions'),
    payments: counts('payments'),
    changes: counts('change_requests'),
    pmNeeds: has('pm_needs'),
  };
}

/**
 * Why a role cannot be ticked to read a sent report in the app (section 12.5), the first reason
 * first; empty when it can. The team is refused while the report holds budget figures (any amount),
 * register entries not marked safe to share outside, decisions, payments, change requests, or what
 * the project manager needs from the sponsor; observers while it holds budget figures, such entries,
 * change requests, or what the project manager needs. The sponsor reads everything a report can hold.
 * `app.mark_outgoing_sent` refuses the same ticks.
 */
export function shareRefusals(role: 'team' | 'observer' | 'sponsor', holds: ReportHolds): ShareRefusal[] {
  if (role === 'sponsor') return [];
  const out: ShareRefusal[] = [];
  if (holds.budget) out.push('budget');
  if (holds.internalEntries) out.push('internal_entries');
  if (role === 'team' && holds.decisions) out.push('decisions');
  if (role === 'team' && holds.payments) out.push('payments');
  if (holds.changes) out.push('changes');
  if (holds.pmNeeds) out.push('pm_needs');
  return out;
}
