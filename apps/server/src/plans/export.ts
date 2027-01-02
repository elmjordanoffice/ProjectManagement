/**
 * Plans as Word and PDF files (docs/plan-set.md section 8): a version laid out as plain blocks with
 * headings in the chosen language, written by the shared export machinery (exports/render.ts), and
 * downloaded through a link signed for one person (exports/links.ts).
 */
import { isIsoDate, sectionsIn, type ColumnType, type PlanContent, type PlanKind, type PlanMark, type PlanRef, type SectionDef, type TableRow } from '@almodeer/domain';
import { formatDate, interpolate, messages, planCellText, planPageWords, pluralise, type Locale } from '@almodeer/i18n';
import { signLink, verifyLink, type ExportFormat } from '../exports/links';
import { WIDE_TABLE, type ExportBlock, type ExportDoc } from '../exports/render';

// ---------------------------------------------------------------------------------------------
// Download links: signed for one person, one version, one format and language, for five minutes.

export interface ExportGrant {
  versionId: string;
  format: ExportFormat;
  language: Locale;
  userId: string;
  orgId: string;
}

export function signExportLink(secret: string, grant: ExportGrant, now = Date.now()): string {
  const { versionId, ...rest } = grant;
  return signLink(secret, 'plan', { id: versionId, ...rest }, now);
}

/** The grant a link carries, or null if it was altered or has expired. */
export function verifyExportLink(secret: string, versionId: string, query: Record<string, string | undefined>, now = Date.now()): ExportGrant | null {
  const grant = verifyLink(secret, 'plan', versionId, query, now);
  if (!grant) return null;
  const { id, ...rest } = grant;
  return { versionId: id, ...rest };
}

// ---------------------------------------------------------------------------------------------
// Layout: the plan as headings, paragraphs, lists and tables, in the chosen language.

export interface ExportSource {
  kind: PlanKind;
  content: PlanContent;
  number: number;
  status: 'draft' | 'approved' | 'superseded';
  approvedBy: string | null;
  approvedOn: string | null;
  project: { name: string; code: string; client: string | null };
  /** The date the export is made, as YYYY-MM-DD. */
  today: string;
  /**
   * For a Schedule, how many unfinished tasks the Project plan still has before today: its dates
   * then assume that work catches up, and the document says so. 0 or absent: no warning.
   */
  lateWork?: number;
  /** What the project's records say today of a draft's dates and rhythms; none for an approved version. */
  marks?: readonly PlanMark[];
  /** The Schedule of a project in Sprints is its release plan (docs/delivery-and-agile.md section 17.8). */
  releasePlan?: boolean;
}

/** A plan's name as the document and its file give it. */
export const planTitle = (m: ReturnType<typeof messages>, kind: PlanKind, releasePlan: boolean | undefined) => (kind === 'schedule' && releasePlan ? m.agilePlan.plan.releasePlan : m.planKinds[kind]);

const sourcesOf = (language: Locale, refs: readonly PlanRef[]) => (refs.length > 0 ? refs.map((r) => r.label).join(language === 'ar' ? '؛ ' : '; ') : null);

/**
 * A charter's deliverables and milestones by their days, as its page has them. What the contract only counts ("45 days after the
 * Start Date"), or gives no day, comes after, as it was written. Every other table keeps its own order.
 */
function inOrder(src: ExportSource, def: SectionDef, rows: readonly TableRow[]): readonly TableRow[] {
  const when = src.kind === 'charter' && def.block === 'table' ? def.columns.find((c) => c.type === 'when')?.key : undefined;
  if (!when) return rows;
  const dayOf = (row: TableRow) => {
    const two = (src.marks ?? []).flatMap((m) => (m.entryId === row.id && m.kind === 'two_dates' ? [m.due, m.other.date] : []));
    return [row.cells[when] ?? '', ...two].filter((d) => isIsoDate(d)).sort()[0] ?? '';
  };
  const dated = rows.filter((row) => dayOf(row)).sort((a, b) => dayOf(a).localeCompare(dayOf(b)));
  return [...dated, ...rows.filter((row) => !dayOf(row))];
}

export function layoutPlan(src: ExportSource, language: Locale): ExportDoc {
  const m = messages(language);
  const words = m.planSections[src.kind] as Record<string, { title: string; columns?: Record<string, string> }>;
  const cell = (type: ColumnType, value: string) => {
    if (value === '') return '';
    if (type === 'level') return m.plans.levels[value as keyof typeof m.plans.levels] ?? value;
    if ((type === 'when' || type === 'date') && isIsoDate(value)) return formatDate(language, value);
    return value;
  };
  const sections = sectionsIn(src.kind, src.content).map((def) => {
    const value = src.content.sections[def.key]!;
    const heading = words[def.key]!.title;
    const empty = { type: 'note' as const, text: m.plans.emptySection };
    let blocks: ExportBlock[];
    switch (value.block) {
      case 'text': {
        const paragraphs = value.text.split(/\n+/).map((p) => p.trim()).filter(Boolean);
        blocks = paragraphs.length === 0 ? [empty] : paragraphs.map((text, i) => ({ type: 'paragraph', text, sources: i === paragraphs.length - 1 ? sourcesOf(language, value.refs) : null }));
        break;
      }
      case 'list':
        blocks = value.items.length === 0 ? [empty] : [{ type: 'list', items: value.items.map((item) => ({ text: item.text, sources: sourcesOf(language, item.refs) })) }];
        break;
      case 'table': {
        if (value.rows.length === 0 || def.block !== 'table') {
          blocks = [empty];
          break;
        }
        const withSources = value.rows.some((r) => r.refs.length > 0);
        const header = def.columns.map((c) => words[def.key]!.columns?.[c.key] ?? c.key);
        blocks = [
          {
            type: 'table',
            header: withSources ? [...header, m.exports.source] : header,
            rows: inOrder(src, def, value.rows).map((r) => {
              const marked = (column: string) => (src.marks ?? []).filter((x) => x.section === def.key && x.entryId === r.id && x.column === column);
              // The contract's own column says that it gives no date: an empty cell reads as one that was forgotten.
              const cells = def.columns.map((c) => planCellText(language, cell(c.type, r.cells[c.key] ?? '') || (c.key === 'contract' ? planPageWords(language).sheet.missing.contract : ''), marked(c.key)));
              return withSources ? [...cells, sourcesOf(language, r.refs) ?? ''] : cells;
            }),
          },
        ];
        break;
      }
      case 'matrix': {
        if (value.rows.length === 0) {
          blocks = [empty];
          break;
        }
        blocks = [
          {
            type: 'table',
            header: [m.exports.activity, ...value.columns.map((c) => c.name)],
            rows: value.rows.map((r) => [r.activity, ...value.columns.map((c) => (r.cells[c.id] ? m.plans.raci[r.cells[c.id]!].short : ''))]),
          },
          { type: 'note', text: m.exports.legend },
        ];
        break;
      }
    }
    return { heading, blocks };
  });
  const status =
    src.status === 'approved' && src.approvedOn
      ? interpolate(m.exports.approvedBy, { name: src.approvedBy ?? '', date: formatDate(language, src.approvedOn) })
      : src.status === 'superseded'
        ? m.exports.superseded
        : m.exports.draftNotice;
  return {
    language,
    title: planTitle(m, src.kind, src.releasePlan),
    meta: [
      `${m.exports.project}: ${src.project.name} (${src.project.code})`,
      ...(src.project.client ? [`${m.exports.client}: ${src.project.client}`] : []),
      `${interpolate(m.plans.version, { number: src.number })} · ${status}`,
      interpolate(m.exports.exportedOn, { date: formatDate(language, src.today) }),
    ],
    warning: src.lateWork ? `${m.plans.lateWarning} ${pluralise(language, m.plans.lateDetail, src.lateWork)}` : null,
    sections,
    footer: m.exports.preparedWith,
    landscape: sections.some((s) => s.blocks.some((b) => b.type === 'table' && b.header.length > WIDE_TABLE)),
  };
}
