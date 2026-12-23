/**
 * The named fields Almodeer fills in an organisation's report template (docs/reports-and-sponsor.md
 * section 12.6), by what each fills with, and which an audience may never carry (section 12.3). A
 * name ending in `.en` or `.ar` fills in that language only.
 */

/** Fields filled with a line of text. */
export const TEXT_FIELDS = [
  'org.name',
  'project.name',
  'project.code',
  'project.client',
  'project.manager',
  'project.sponsor',
  'report.title',
  'report.kind',
  'report.period',
  'report.date',
  'report.audience',
  'report.prepared_by',
  'report.approved_by',
  'report.approved_on',
  'status.word',
  'status.since',
  'status.sentence',
  'status.updated',
  'status.note',
  'forecast.likely',
  'forecast.earliest',
  'forecast.contract_date',
  'forecast.method',
  'budget.total',
  'budget.spent',
  'budget.work_done',
  'budget.forecast',
  'budget.as_budgeted',
  'budget.costs_to',
  'milestone.name',
  'milestone.deliverables',
  'milestone.baseline_date',
  'milestone.contract_date',
  'milestone.source',
  'milestone.done_on',
  'milestone.acceptance',
  'milestone.payment',
  'summary',
] as const;

/** Fields filled with a block of the report, as a list or a table; each must stand alone in its paragraph or text box. */
export const BLOCK_FIELDS = [
  'points',
  'milestones.done',
  'milestones.next',
  'milestones.expected',
  'work.done',
  'work.next',
  'risks.top',
  'issues.open',
  'decisions',
  'changes',
  'we_owe',
  'you_owe',
  'deliveries',
  'acceptances',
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

/** Fields filled with a picture; each must stand alone. */
export const PICTURE_FIELDS = ['org.logo', 'chart.forecast', 'chart.budget', 'chart.milestones', 'chart.risk_map', 'chart.lifecycle', 'chart.work', 'chart.burndown', 'chart.burnup', 'chart.velocity'] as const;

export type TextField = (typeof TEXT_FIELDS)[number];
export type BlockField = (typeof BLOCK_FIELDS)[number];
export type PictureField = (typeof PICTURE_FIELDS)[number];
export type ReportField = TextField | BlockField | PictureField;

export type FieldKind = 'text' | 'block' | 'picture';

const KINDS = new Map<string, FieldKind>([...TEXT_FIELDS.map((f) => [f, 'text'] as const), ...BLOCK_FIELDS.map((f) => [f, 'block'] as const), ...PICTURE_FIELDS.map((f) => [f, 'picture'] as const)]);

/** A field's name without its language, and the language it is limited to, if any. */
export function splitField(name: string): { base: string; language: 'en' | 'ar' | null } {
  const m = /^(.*)\.(en|ar)$/.exec(name);
  return m && KINDS.has(m[1]!) ? { base: m[1]!, language: m[2] as 'en' | 'ar' } : { base: name, language: null };
}

/** What a field fills with, or null when it is not a field Almodeer fills. */
export function fieldKind(name: string): FieldKind | null {
  return KINDS.get(splitField(name).base) ?? null;
}

export type ReportAudience = 'client' | 'sponsor' | 'team';

/**
 * What an audience never receives, even included on purpose (section 12.3, the "Never" cells): the
 * budget never reaches the team, nor change requests or what the project manager needs from the
 * sponsor; a client never receives what the project manager needs, nor what changed.
 */
const NEVER: Record<ReportAudience, readonly string[]> = {
  client: ['needs_from_sponsor', 'changed_since'],
  sponsor: [],
  team: ['budget.', 'chart.budget', 'changes', 'needs_from_sponsor'],
};

export function audienceMayCarry(audience: ReportAudience, field: string): boolean {
  const { base } = splitField(field);
  return !NEVER[audience].some((f) => (f.endsWith('.') ? base.startsWith(f) : base === f));
}
