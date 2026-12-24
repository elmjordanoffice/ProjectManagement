/**
 * The plan set (Phase 1b, docs/plan-set.md): the charter, the scope statement, the schedule, the
 * stakeholder register, the responsibility matrix, the risk register and the communication plan.
 *
 * A plan is a fixed list of sections. Each section is text, a list, a table or a matrix, and every
 * entry in it says where it came from: the confirmed facts of the contract, the Project plan, the
 * team list, Deputy (with its reason), or the project manager. The definitions here are used by
 * the database's checks, the AI layer's output schemas, the screens and the exports.
 */
import { z } from 'zod';
import { isIsoDate } from './contract';

export const PLAN_KINDS = ['charter', 'scope', 'schedule', 'stakeholders', 'responsibilities', 'risks', 'communication'] as const;
export type PlanKind = (typeof PLAN_KINDS)[number];

export const LEVELS = ['high', 'medium', 'low'] as const;
export type Level = (typeof LEVELS)[number];

/** Responsible, accountable, consulted, informed. */
export const RACI = ['R', 'A', 'C', 'I'] as const;
export type RaciLetter = (typeof RACI)[number];

/** Where an entry came from. A manager's edit makes any entry the manager's. */
export const ENTRY_ORIGINS = ['contract', 'plan', 'team', 'deputy', 'manager'] as const;
export type EntryOrigin = (typeof ENTRY_ORIGINS)[number];

/** What an entry can point to: a confirmed fact, the manager's answer to a question, or an issue found in the documents. */
export const REF_KINDS = ['fact', 'answer', 'finding'] as const;
export type RefKind = (typeof REF_KINDS)[number];

/** Why an entry is marked for the manager to check. */
export const ENTRY_CHECKS = ['number_not_in_sources'] as const;
export type EntryCheck = (typeof ENTRY_CHECKS)[number];

export const COLUMN_TYPES = ['text', 'longText', 'when', 'date', 'level'] as const;
export type ColumnType = (typeof COLUMN_TYPES)[number];

/** Who fills a section when the plan is drafted. */
export type FilledBy = 'facts' | 'plan' | 'team' | 'deputy' | 'team+deputy';

export interface ColumnDef {
  key: string;
  type: ColumnType;
}

export type SectionDef = (
  | { key: string; block: 'text'; filledBy: FilledBy }
  | { key: string; block: 'list'; filledBy: FilledBy }
  | { key: string; block: 'table'; filledBy: FilledBy; columns: readonly ColumnDef[] }
  | { key: string; block: 'matrix'; filledBy: FilledBy }
) & {
  /** A section a plan holds only on a project whose work runs in sprints (docs/delivery-and-agile.md section 17.8). */
  sprints?: true;
};

const col = (key: string, type: ColumnType = 'text'): ColumnDef => ({ key, type });

/**
 * The sections of each plan, in order. The words for every key (headings, the one line that says
 * why the section matters, column names) live in @almodeer/i18n, written in our own words.
 */
export const PLAN_SECTIONS = {
  charter: [
    { key: 'purpose', block: 'text', filledBy: 'deputy' },
    { key: 'objectives', block: 'list', filledBy: 'deputy' },
    { key: 'scope', block: 'text', filledBy: 'deputy' },
    { key: 'deliverables', block: 'table', filledBy: 'facts', columns: [col('deliverable'), col('due', 'when')] },
    { key: 'milestones', block: 'table', filledBy: 'facts', columns: [col('milestone'), col('date', 'when')] },
    { key: 'payments', block: 'table', filledBy: 'facts', columns: [col('trigger', 'longText'), col('share')] },
    { key: 'people', block: 'table', filledBy: 'team', columns: [col('name'), col('organisation'), col('role')] },
    { key: 'success', block: 'list', filledBy: 'deputy' },
    { key: 'assumptions', block: 'list', filledBy: 'deputy' },
    { key: 'constraints', block: 'list', filledBy: 'deputy' },
    { key: 'risks', block: 'list', filledBy: 'deputy' },
    { key: 'authority', block: 'text', filledBy: 'deputy' },
  ],
  scope: [
    { key: 'summary', block: 'text', filledBy: 'deputy' },
    { key: 'included', block: 'list', filledBy: 'facts' },
    { key: 'excluded', block: 'list', filledBy: 'facts' },
    { key: 'deliverables', block: 'table', filledBy: 'facts', columns: [col('deliverable'), col('acceptance', 'longText'), col('due', 'when')] },
    { key: 'acceptance', block: 'text', filledBy: 'deputy' },
    { key: 'assumptions', block: 'list', filledBy: 'deputy' },
    { key: 'constraints', block: 'list', filledBy: 'deputy' },
    { key: 'changes', block: 'text', filledBy: 'deputy' },
  ],
  schedule: [
    { key: 'approach', block: 'text', filledBy: 'deputy' },
    { key: 'milestones', block: 'table', filledBy: 'plan', columns: [col('milestone'), col('contract', 'when'), col('planned', 'date')] },
    // "Releases and sprints": each release, the milestone it delivers with its due date, its planned date, its sprints and its scope.
    {
      key: 'releases',
      block: 'table',
      filledBy: 'plan',
      columns: [col('release'), col('milestone'), col('due', 'when'), col('planned', 'date'), col('sprints'), col('scope')],
      sprints: true,
    },
    { key: 'buffer', block: 'text', filledBy: 'deputy' },
    { key: 'dependencies', block: 'list', filledBy: 'deputy' },
  ],
  stakeholders: [
    {
      key: 'register',
      block: 'table',
      filledBy: 'team+deputy',
      columns: [col('name'), col('organisation'), col('role'), col('needs', 'longText'), col('influence', 'level'), col('engagement', 'longText')],
    },
  ],
  responsibilities: [{ key: 'matrix', block: 'matrix', filledBy: 'team+deputy' }],
  risks: [
    {
      key: 'register',
      block: 'table',
      filledBy: 'deputy',
      columns: [col('risk', 'longText'), col('likelihood', 'level'), col('impact', 'level'), col('owner'), col('response', 'longText'), col('trigger', 'longText')],
    },
  ],
  communication: [
    {
      key: 'plan',
      block: 'table',
      filledBy: 'deputy',
      columns: [col('what'), col('audience'), col('purpose', 'longText'), col('frequency'), col('channel'), col('owner')],
    },
  ],
} as const satisfies Record<PlanKind, readonly SectionDef[]>;

export function sectionsOf(kind: PlanKind): readonly SectionDef[] {
  return PLAN_SECTIONS[kind];
}

export function sectionDef(kind: PlanKind, key: string): SectionDef | undefined {
  return sectionsOf(kind).find((s) => s.key === key);
}

/** The sections a plan's content holds: every section of its kind, and those of work in sprints only where it has them. */
export function sectionsIn(kind: PlanKind, content: PlanContent): readonly SectionDef[] {
  return sectionsOf(kind).filter((s) => !s.sprints || s.key in content.sections);
}

export const LIMITS = { text: 4000, item: 600, cell: 200, longCell: 1000, why: 600, entries: 60, refs: 12, columns: 24 } as const;

export const PlanRef = z.object({
  kind: z.enum(REF_KINDS),
  id: z.uuid(),
  /** How the source reads in a list, such as "Clause 4.3" or "Annex B, clause 2". Stored so every reader of the plan sees it. */
  label: z.string().min(1).max(120),
});
export type PlanRef = z.infer<typeof PlanRef>;

const entryBase = {
  origin: z.enum(ENTRY_ORIGINS),
  refs: z.array(PlanRef).max(LIMITS.refs),
  /** Deputy's reason for a suggestion, in at most two sentences. */
  why: z.string().max(LIMITS.why).nullable(),
  check: z.enum(ENTRY_CHECKS).nullable(),
};
const entryId = z.string().min(1).max(64);

export const TextSection = z.object({ block: z.literal('text'), text: z.string().max(LIMITS.text), ...entryBase });
export const ListItem = z.object({ id: entryId, text: z.string().min(1).max(LIMITS.item), ...entryBase });
export const ListSection = z.object({ block: z.literal('list'), items: z.array(ListItem).max(LIMITS.entries) });
export const MatrixColumn = z.object({ id: entryId, name: z.string().min(1).max(LIMITS.cell), personId: z.uuid().nullable() });
export const MatrixRow = z.object({
  id: entryId,
  activity: z.string().min(1).max(LIMITS.cell),
  cells: z.record(z.string(), z.enum(RACI)),
  ...entryBase,
});
export const MatrixSection = z.object({
  block: z.literal('matrix'),
  columns: z.array(MatrixColumn).max(LIMITS.columns),
  rows: z.array(MatrixRow).max(LIMITS.entries),
});

export type TextSection = z.infer<typeof TextSection>;
export type ListItem = z.infer<typeof ListItem>;
export type ListSection = z.infer<typeof ListSection>;
export type MatrixColumn = z.infer<typeof MatrixColumn>;
export type MatrixRow = z.infer<typeof MatrixRow>;
export type MatrixSection = z.infer<typeof MatrixSection>;

function cellSchema(type: ColumnType) {
  switch (type) {
    case 'longText':
      return z.string().max(LIMITS.longCell);
    case 'date':
      return z.string().refine((v) => v === '' || isIsoDate(v), 'date');
    case 'level':
      return z.union([z.literal(''), z.enum(LEVELS)]);
    case 'when':
    case 'text':
      return z.string().max(LIMITS.cell);
  }
}

export function tableRowSchema(columns: readonly ColumnDef[]) {
  const cells = Object.fromEntries(columns.map((c) => [c.key, cellSchema(c.type)]));
  return z.object({ id: entryId, cells: z.object(cells).strict(), ...entryBase });
}

export interface TableRow {
  id: string;
  cells: Record<string, string>;
  origin: EntryOrigin;
  refs: PlanRef[];
  why: string | null;
  check: EntryCheck | null;
}
export interface TableSection {
  block: 'table';
  rows: TableRow[];
}

export type SectionValue = TextSection | ListSection | TableSection | MatrixSection;

function sectionSchema(def: SectionDef): z.ZodType<SectionValue> {
  switch (def.block) {
    case 'text':
      return TextSection;
    case 'list':
      return ListSection;
    case 'matrix':
      return MatrixSection;
    case 'table':
      return z.object({ block: z.literal('table'), rows: z.array(tableRowSchema(def.columns)).max(LIMITS.entries) }) as unknown as z.ZodType<SectionValue>;
  }
}

export interface PlanContent {
  /** The language the plan was drafted in. Exports set each paragraph's direction from its own text. */
  language: 'en' | 'ar';
  sections: Record<string, SectionValue>;
}

/** The schema a plan's content must meet, built from its section definitions. */
export function planContentSchema(kind: PlanKind): z.ZodType<PlanContent> {
  const sections = Object.fromEntries(sectionsOf(kind).map((s) => [s.key, s.sprints ? sectionSchema(s).optional() : sectionSchema(s)]));
  return z.object({ language: z.enum(['en', 'ar']), sections: z.object(sections).strict() }) as unknown as z.ZodType<PlanContent>;
}

export function parsePlanContent(kind: PlanKind, content: unknown): PlanContent {
  const parsed = planContentSchema(kind).parse(content);
  checkMatrix(parsed);
  return parsed;
}

/** A matrix's cells must name its own columns. */
function checkMatrix(content: PlanContent): void {
  for (const value of Object.values(content.sections)) {
    if (value.block !== 'matrix') continue;
    const ids = new Set(value.columns.map((c) => c.id));
    for (const row of value.rows) for (const key of Object.keys(row.cells)) if (!ids.has(key)) throw new Error('matrix.unknown_column');
  }
}

export function emptySection(def: SectionDef): SectionValue {
  switch (def.block) {
    case 'text':
      return { block: 'text', text: '', origin: 'manager', refs: [], why: null, check: null };
    case 'list':
      return { block: 'list', items: [] };
    case 'table':
      return { block: 'table', rows: [] };
    case 'matrix':
      return { block: 'matrix', columns: [], rows: [] };
  }
}

/** An empty plan of a kind; on a project whose work runs in sprints, with the sections of work in sprints too. */
export function emptyPlan(kind: PlanKind, language: 'en' | 'ar', sprints = false): PlanContent {
  return { language, sections: Object.fromEntries(sectionsOf(kind).filter((s) => sprints || !s.sprints).map((s) => [s.key, emptySection(s)])) };
}

export function sectionIsEmpty(value: SectionValue): boolean {
  switch (value.block) {
    case 'text':
      return value.text.trim() === '';
    case 'list':
      return value.items.length === 0;
    case 'table':
      return value.rows.length === 0;
    case 'matrix':
      return value.rows.length === 0;
  }
}

/** True when a table row's planned date falls after its contract date (both calendar dates). */
export function milestoneLate(row: TableRow): boolean {
  const contract = row.cells.contract ?? '';
  const planned = row.cells.planned ?? '';
  return isIsoDate(contract) && isIsoDate(planned) && planned > contract;
}

/** True when a release row's planned date falls after its milestone's due date (both calendar dates). */
export function releaseLate(row: TableRow): boolean {
  const due = row.cells.due ?? '';
  const planned = row.cells.planned ?? '';
  return isIsoDate(due) && isIsoDate(planned) && planned > due;
}

/**
 * What readiness needs to know about a plan, worked out whenever a version is saved and stored
 * with it. Only approved versions count towards readiness.
 */
export interface PlanSummary {
  sections: number;
  filled: number;
  rows: number;
  purposeStated: boolean;
  deliverablesWithoutAcceptance: number;
  changesDescribed: boolean;
  milestonesLate: number;
  bufferDescribed: boolean;
  rowsWithoutOneAccountable: number;
  highRisksWithoutOwnerOrResponse: number;
}

export function summarisePlan(kind: PlanKind, content: PlanContent): PlanSummary {
  const values = sectionsIn(kind, content).map((s) => content.sections[s.key]!);
  const text = (key: string) => {
    const v = content.sections[key];
    return v?.block === 'text' && v.text.trim() !== '';
  };
  const table = (key: string) => {
    const v = content.sections[key];
    return v?.block === 'table' ? v.rows : [];
  };
  const matrix = Object.values(content.sections).find((v): v is MatrixSection => v.block === 'matrix');
  const rows = values.reduce((n, v) => n + (v.block === 'table' || v.block === 'matrix' ? v.rows.length : v.block === 'list' ? v.items.length : 0), 0);
  return {
    sections: values.length,
    filled: values.filter((v) => !sectionIsEmpty(v)).length,
    rows,
    purposeStated: kind === 'charter' && text('purpose'),
    deliverablesWithoutAcceptance: kind === 'scope' ? table('deliverables').filter((r) => (r.cells.acceptance ?? '').trim() === '').length : 0,
    changesDescribed: kind === 'scope' && text('changes'),
    milestonesLate: kind === 'schedule' ? table('milestones').filter(milestoneLate).length : 0,
    bufferDescribed: kind === 'schedule' && text('buffer'),
    rowsWithoutOneAccountable: matrix ? matrix.rows.filter((r) => Object.values(r.cells).filter((l) => l === 'A').length !== 1).length : 0,
    highRisksWithoutOwnerOrResponse:
      kind === 'risks'
        ? table('register').filter((r) => (r.cells.likelihood === 'high' || r.cells.impact === 'high') && ((r.cells.owner ?? '').trim() === '' || (r.cells.response ?? '').trim() === '')).length
        : 0,
  };
}

/** Almodeer's own checks of a plan: certain, and run before Deputy's second opinion. */
export const PLAN_CHECK_CODES = [
  'empty_section',
  'deliverable_without_acceptance',
  'row_without_accountable',
  'row_with_several_accountable',
  'risk_without_owner',
  'risk_without_response',
  'milestone_late',
  'release_late',
  'stakeholder_without_engagement',
  'communication_without_owner',
  'number_not_in_sources',
] as const;
export type PlanCheckCode = (typeof PLAN_CHECK_CODES)[number];

export interface PlanCheck {
  section: string;
  code: PlanCheckCode;
  /** The entry the check is about, when there is one. */
  entryId: string | null;
  /** The entry's own words, so the check can name it. */
  subject: string | null;
}

export function checkPlan(kind: PlanKind, content: PlanContent): PlanCheck[] {
  const checks: PlanCheck[] = [];
  const add = (section: string, code: PlanCheckCode, entryId: string | null = null, subject: string | null = null) => checks.push({ section, code, entryId, subject });
  for (const def of sectionsIn(kind, content)) {
    const value = content.sections[def.key]!;
    if (sectionIsEmpty(value)) {
      add(def.key, 'empty_section');
      continue;
    }
    if (value.block === 'text' && value.check) add(def.key, 'number_not_in_sources');
    if (value.block === 'list') for (const item of value.items) if (item.check) add(def.key, 'number_not_in_sources', item.id, item.text);
    if (value.block === 'matrix') {
      for (const row of value.rows) {
        const accountable = Object.values(row.cells).filter((l) => l === 'A').length;
        if (accountable === 0) add(def.key, 'row_without_accountable', row.id, row.activity);
        if (accountable > 1) add(def.key, 'row_with_several_accountable', row.id, row.activity);
        if (row.check) add(def.key, 'number_not_in_sources', row.id, row.activity);
      }
    }
    if (value.block === 'table') {
      for (const row of value.rows) {
        const c = row.cells;
        const subject = c.deliverable ?? c.milestone ?? c.risk ?? c.name ?? c.what ?? null;
        if (row.check) add(def.key, 'number_not_in_sources', row.id, subject);
        if (kind === 'scope' && def.key === 'deliverables' && (c.acceptance ?? '').trim() === '') add(def.key, 'deliverable_without_acceptance', row.id, subject);
        if (kind === 'schedule' && def.key === 'milestones' && milestoneLate(row)) add(def.key, 'milestone_late', row.id, subject);
        // Certain from the records: a release planned after its milestone's due date (section 17.8).
        if (kind === 'schedule' && def.key === 'releases' && releaseLate(row)) add(def.key, 'release_late', row.id, c.release ?? null);
        if (kind === 'risks') {
          if ((c.owner ?? '').trim() === '') add(def.key, 'risk_without_owner', row.id, subject);
          if ((c.response ?? '').trim() === '') add(def.key, 'risk_without_response', row.id, subject);
        }
        if (kind === 'stakeholders' && (c.engagement ?? '').trim() === '') add(def.key, 'stakeholder_without_engagement', row.id, subject);
        if (kind === 'communication' && (c.owner ?? '').trim() === '') add(def.key, 'communication_without_owner', row.id, subject);
      }
    }
  }
  return checks;
}

/**
 * The checks that find a cell left empty in a table row, with the column to fill (UX-58). "Fix now"
 * opens that cell instead of offering to accept the point.
 */
export const GAP_CELLS: Partial<Record<PlanCheckCode, string>> = {
  deliverable_without_acceptance: 'acceptance',
  risk_without_owner: 'owner',
  risk_without_response: 'response',
  stakeholder_without_engagement: 'engagement',
  communication_without_owner: 'owner',
};

/**
 * Checks that name something missing from the plan. Accepting one means it has been filled in, so
 * the server refuses "accepted" while the gap is still there: otherwise a plan could be approved
 * with the very gap its check found.
 */
export function isGapCheck(code: PlanCheckCode | null): boolean {
  return code === 'empty_section' || code === 'row_without_accountable' || (code !== null && code in GAP_CELLS);
}

/** The plan still has the gap a check found: the same check on the same entry of the same section. */
export function gapRemains(kind: PlanKind, content: PlanContent, check: { section: string; code: PlanCheckCode; entryId: string | null }): boolean {
  return checkPlan(kind, content).some((c) => c.section === check.section && c.code === check.code && c.entryId === check.entryId);
}

/** What a plan lacks inside a section it has, that its page and its tile say beside the section count. */
const GAP_CODES: readonly PlanCheckCode[] = ['deliverable_without_acceptance', 'row_without_accountable', 'row_with_several_accountable', 'risk_without_owner', 'risk_without_response'];

export interface PlanGap {
  code: PlanCheckCode;
  section: string;
  count: number;
}

/**
 * The gaps in what a plan has written, counted from the second opinion's own checks, so a tile, the page
 * and the second opinion give one number: a section with a gap has words in it and is not complete.
 */
export function planGaps(kind: PlanKind, content: PlanContent): PlanGap[] {
  const gaps: PlanGap[] = [];
  for (const c of checkPlan(kind, content)) {
    if (!GAP_CODES.includes(c.code)) continue;
    const same = gaps.find((g) => g.code === c.code && g.section === c.section);
    if (same) same.count += 1;
    else gaps.push({ code: c.code, section: c.section, count: 1 });
  }
  return gaps;
}

/** Whether any words in a plan are Deputy's suggestion. */
export function hasDeputyWords(content: PlanContent): boolean {
  return Object.values(content.sections).some((v) => {
    if (v.block === 'text') return v.origin === 'deputy' && v.text.trim() !== '';
    return (v.block === 'list' ? v.items : v.rows).some((e) => e.origin === 'deputy');
  });
}

/** How many sections are written with nothing missing in them: what a tile's bar and its words count. */
export const completeSections = (filled: number, gaps: readonly Pick<PlanGap, 'section'>[]): number => Math.max(0, filled - new Set(gaps.map((g) => g.section)).size);

/** What stands in Deputy's ready words where a figure is needed that no record gives: a person's to fill in. */
export const BLANK = '____';

/** Second-opinion responses. A dismissal needs a reason; so does an adjustment. */
export const CHALLENGE_RESPONSES = ['open', 'accepted', 'adjusted', 'dismissed'] as const;
export type ChallengeResponse = (typeof CHALLENGE_RESPONSES)[number];

/** The two drafts made for the kickoff. Drafts only: Almodeer sends neither. */
export const KICKOFF_DRAFTS = ['kickoff_outline', 'client_email'] as const;
export type KickoffDraftKind = (typeof KICKOFF_DRAFTS)[number];

export const KickoffSlide = z.object({ id: entryId, title: z.string().min(1).max(LIMITS.cell), points: z.array(z.string().min(1).max(LIMITS.item)).max(8), refs: z.array(PlanRef).max(LIMITS.refs) });
/** Numbers and dates in a kickoff draft that the confirmed facts and the charter do not contain: shown for the manager to check. */
const Unverified = z.array(z.string().min(1).max(40)).max(20).default([]);
export const KickoffOutline = z.object({ language: z.enum(['en', 'ar']), slides: z.array(KickoffSlide).max(16), unverified: Unverified });
export const ClientEmail = z.object({
  language: z.enum(['en', 'ar']),
  subject: z.string().min(1).max(LIMITS.cell),
  body: z.string().min(1).max(LIMITS.text),
  refs: z.array(PlanRef).max(LIMITS.refs),
  unverified: Unverified,
});
export type KickoffSlide = z.infer<typeof KickoffSlide>;
export type KickoffOutline = z.infer<typeof KickoffOutline>;
export type ClientEmail = z.infer<typeof ClientEmail>;
