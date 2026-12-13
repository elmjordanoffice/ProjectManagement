/**
 * Report blocks of work in sprints (docs/delivery-and-agile.md section 17.5): the six reports of step
 * 3c gain three blocks on a project with sprints; a Step by step project's reports do not change.
 *
 * - `sprints`: the sprint ended in the period, or the current one: its goal, done of its scope, items
 *   carried over, accepted and returned, and the burndown.
 * - `releases`: each release not yet delivered: its milestone and due date, done of scope, planned and
 *   likely dates, and the release progress chart.
 * - `velocity`: done per sprint, the last six.
 *
 * For a client, a block holds only what concerns their party: items shared with them, releases tied
 * to their milestones. A forecast beside a contract date reads as an admission or a promise, so a
 * release's likely date, the chart's forecast, the burndown and the velocity are flagged, and left out
 * unless the project manager includes them on purpose. `app.approve_outgoing` refuses a client report
 * holding an item not shared with that party (`notForAudience`) or a flagged part not included on
 * purpose (`flaggedNotIncluded`); this module says the same, so the server and the database agree.
 */
import type { ReportAudience, ReportKind } from '../reports';

export const AGILE_REPORT_BLOCKS = ['sprints', 'releases', 'velocity'] as const;
export type AgileReportBlock = (typeof AGILE_REPORT_BLOCKS)[number];

/**
 * How an audience gets an agile block:
 * - yes: in by default;
 * - flagged: left out by default, and flagged if a manager adds it;
 * - shared_items: for a client, the items shared with their party only;
 * - party_releases: for a client, the releases tied to their party's milestones only.
 */
export type AgileBlockRule = 'yes' | 'flagged' | 'shared_items' | 'party_releases';

export const AGILE_BLOCK_RULES: Readonly<Record<AgileReportBlock, Readonly<Record<ReportAudience, AgileBlockRule>>>> = {
  sprints: { client: 'shared_items', sponsor: 'yes', team: 'yes' },
  releases: { client: 'party_releases', sponsor: 'yes', team: 'yes' },
  velocity: { client: 'flagged', sponsor: 'yes', team: 'yes' },
};

/** The parts of a block flagged for a client: the burndown in `sprints`; the likely date and the chart's forecast in `releases`; the whole of `velocity`. */
export const AGILE_FLAGGED_PARTS = ['burndown', 'likely_date', 'forecast', 'velocity'] as const;
export type AgileFlaggedPart = (typeof AGILE_FLAGGED_PARTS)[number];

const FLAGGED_FOR_CLIENT: Readonly<Record<AgileReportBlock, readonly AgileFlaggedPart[]>> = {
  sprints: ['burndown'],
  releases: ['likely_date', 'forecast'],
  velocity: ['velocity'],
};

/** The parts of a block an audience gets only when included on purpose. */
export function agileFlaggedParts(block: AgileReportBlock, audience: ReportAudience): readonly AgileFlaggedPart[] {
  return audience === 'client' ? FLAGGED_FOR_CLIENT[block] : [];
}

/** The reports that hold each block by default. */
export const AGILE_BLOCKS_HELD_IN: Readonly<Record<AgileReportBlock, readonly ReportKind[]>> = {
  sprints: ['weekly_status', 'client_progress'],
  releases: ['monthly', 'steering_pack', 'client_progress'],
  velocity: ['monthly'],
};

/** The agile blocks a report of a kind holds for its audience on a project with sprints, each with how the audience gets it. */
export function offeredAgileBlocks(kind: ReportKind, audience: ReportAudience): { block: AgileReportBlock; rule: AgileBlockRule }[] {
  return AGILE_REPORT_BLOCKS.filter((b) => AGILE_BLOCKS_HELD_IN[b].includes(kind)).map((block) => ({ block, rule: AGILE_BLOCK_RULES[block][audience] }));
}

/** The template fields of the agile blocks, each with its block (`docs/reports-and-sponsor.md` section 12.6). */
export const AGILE_TEMPLATE_FIELDS: Readonly<Record<string, AgileReportBlock>> = {
  sprints: 'sprints',
  releases: 'releases',
  'chart.burndown': 'sprints',
  'chart.burnup': 'releases',
  'chart.velocity': 'velocity',
};

/** An entry of an agile block: an item with the parties it is shared with, or a release with the party its milestone is owed to. */
export type AgileBlockEntry = { kind: 'item'; sharedWith: readonly string[] } | { kind: 'release'; owedTo: string | null };

/** Whether an entry is in a block for an audience, or never offered for it. */
export function agileEntryInclusion(block: AgileReportBlock, audience: ReportAudience, entry: AgileBlockEntry, party: string | null): 'in' | 'flagged' | 'never' {
  const rule = AGILE_BLOCK_RULES[block][audience];
  if (rule === 'yes') return 'in';
  if (rule === 'flagged') return 'flagged';
  if (party === null) return 'never';
  if (rule === 'shared_items') return entry.kind === 'item' && entry.sharedWith.includes(party) ? 'in' : 'never';
  return entry.kind === 'release' && entry.owedTo === party ? 'in' : 'never';
}

/** What a report holds of an agile block, for approval. */
export interface AgileBlockContent {
  block: AgileReportBlock;
  entries: readonly AgileBlockEntry[];
  /** The flagged parts it holds. */
  parts: readonly AgileFlaggedPart[];
}

export type AgileApprovalRefusal = 'notForAudience' | 'flaggedNotIncluded';

/**
 * Why approving a report is refused for its audience, as `app.approve_outgoing` refuses it: an entry
 * not for the audience's party, or a flagged part not included on purpose. Empty when it may be approved.
 */
export function agileApprovalRefusals(content: readonly AgileBlockContent[], audience: ReportAudience, party: string | null, includedOnPurpose: readonly AgileFlaggedPart[]): AgileApprovalRefusal[] {
  const out = new Set<AgileApprovalRefusal>();
  for (const c of content) {
    if (c.entries.some((e) => agileEntryInclusion(c.block, audience, e, party) === 'never')) out.add('notForAudience');
    const flagged = agileFlaggedParts(c.block, audience);
    if (c.parts.some((p) => flagged.includes(p) && !includedOnPurpose.includes(p))) out.add('flaggedNotIncluded');
  }
  return [...out];
}
