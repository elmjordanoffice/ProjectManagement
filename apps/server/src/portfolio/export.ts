/**
 * The portfolio's export (docs/closure-and-portfolio.md section 6.7; decision E131): Excel and PDF, in
 * English or Arabic, one row per active project with its status, its finish against its contract date,
 * its stage and its counts, closure work, the closure packs and the benefits by state among them (Phase
 * 5's join), headed with the organisation, the date and "Internal". It holds no person's name, no title
 * of any entry, decision, commitment, benefit or pack, and no amount of money: the rows are made from the
 * list's rows, which carry none of them (read.ts), and the budget's totals stay on a project's page.
 */
import { BENEFIT_STATES, datedCommitments, shownStatus } from '@almodeer/domain';
import { writeXlsx } from '@almodeer/documents';
import { approachName, formatDate, interpolate, isolate, messages, type Locale } from '@almodeer/i18n';
import { renderHtml, type ExportDoc, type PdfRenderer } from '../exports/render';
import type { PortfolioCounts, PortfolioRow } from './read';

export const PORTFOLIO_EXPORT_FORMATS = ['xlsx', 'pdf'] as const;
export type PortfolioExportFormat = (typeof PORTFOLIO_EXPORT_FORMATS)[number];

export const PORTFOLIO_EXPORT_MEDIA: Record<PortfolioExportFormat, string> = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pdf: 'application/pdf',
};

/** A column of the export, by the key of its heading. */
type Head = keyof ReturnType<typeof messages>['portfolio']['export']['head'];

/** A count of a row: one of its figures, or its commitments late, only waiting, at risk or with no work leading to them, as the page counts them. */
type Counted = keyof PortfolioCounts | 'late' | 'lateWaiting' | 'atRisk' | 'unlinked';

/** The counts each row carries, in the order of their columns. */
const COUNT_COLUMNS: readonly [Counted, Head][] = [
  ['commitmentsOpen', 'open'],
  ['late', 'late'],
  ['lateWaiting', 'lateWaiting'],
  ['atRisk', 'atRisk'],
  ['unlinked', 'unlinked'],
  ['commitmentsDone', 'commitmentsDone'],
  ['risksOpen', 'risksOpen'],
  ['risksNeedAttention', 'risksAttention'],
  ['risksPastReview', 'risksPast'],
  ['issuesOpen', 'issuesOpen'],
  ['issuesPastReview', 'issuesPast'],
  ['assumptionsOpen', 'assumptionsOpen'],
  ['assumptionsPastVerify', 'assumptionsPast'],
  ['dependenciesOpen', 'dependenciesOpen'],
  ['dependenciesPastNeeded', 'dependenciesPast'],
  ['lessonsConfirmed', 'lessons'],
  ['decisionsOpen', 'decisionsOpen'],
  ['decisionsPastDecideBy', 'decisionsPast'],
  ['readyNow', 'ready'],
  ['readyTotal', 'readyTotal'],
  ['closureDone', 'closureDone'],
  ['closureTotal', 'closureTotal'],
  ['packsSent', 'packsSent'],
  ['packsAnswered', 'packsAnswered'],
  ['packsAccepted', 'packsAccepted'],
];

const countOf = (c: PortfolioCounts, key: Counted): number | null | undefined => (key === 'late' || key === 'lateWaiting' || key === 'atRisk' || key === 'unlinked' ? datedCommitments(c)[key] : c[key]);

/** The benefits' columns: how many are confirmed, then how many in each state, in the Benefits page's order. */
const BENEFIT_COLUMNS: readonly Head[] = ['benefits', ...BENEFIT_STATES];

/** A row's benefits as cells: the total, then the count in each state, nought where none. */
const benefitCells = (r: PortfolioRow): number[] => [
  r.benefits.reduce((n, b) => n + b.count, 0),
  ...BENEFIT_STATES.map((key) => r.benefits.find((b) => b.key === key)?.count ?? 0),
];

const FIRST_COLUMNS: readonly Head[] = ['project', 'code', 'client', 'stage', 'approach', 'status', 'since', 'likely', 'delivered', 'done', 'contract'];

/** The export's table: its columns' keys, its heading row, and one row of cells per project, dates as ISO dates and counts as numbers. */
export function portfolioTable(rows: readonly PortfolioRow[], language: Locale): { keys: Head[]; header: string[]; rows: (string | number | { date: string } | null)[][] } {
  const m = messages(language);
  const h = m.portfolio.export.head;
  const keys = [...FIRST_COLUMNS, ...COUNT_COLUMNS.map(([, k]) => k), ...BENEFIT_COLUMNS];
  const header = keys.map((k) => h[k]);
  const date = (iso: string | null) => (iso ? { date: iso } : null);
  return {
    keys,
    header,
    rows: rows.map((r) => [
      r.name,
      r.code,
      r.client,
      m.stages[r.stage],
      approachName(language, r.approach),
      r.status ? m.reporting.status.words[shownStatus(r.status, r.doneOn !== null)] : r.needsManager ? m.portfolio.export.noFigures : m.portfolio.filters.noStatus,
      date(r.since),
      r.doneOn || r.deliveredOn ? null : date(r.likely),
      r.doneOn ? null : date(r.deliveredOn ?? null),
      date(r.doneOn),
      date(r.contract),
      // A row whose figures could not be worked out says so in its first count's place, and a register with no entry confirmed says that.
      ...COUNT_COLUMNS.map(([key], i) => (r.counts ? countOf(r.counts, key) === undefined ? m.portfolio.project.registers.noneConfirmed : countOf(r.counts, key)! : r.figuresFailed && i === 0 ? m.portfolio.export.figuresFailed : null)),
      ...benefitCells(r),
    ]),
  };
}

/** The file, in the format and language asked for. */
export async function portfolioFile(
  rows: readonly PortfolioRow[],
  facts: { organisation: string; today: string },
  format: PortfolioExportFormat,
  language: Locale,
  pdf: PdfRenderer,
): Promise<{ bytes: Uint8Array<ArrayBuffer>; name: string }> {
  const m = messages(language).portfolio.export;
  const table = portfolioTable(rows, language);
  // The organisation's name keeps its own direction inside an Arabic line.
  const meta = interpolate(m.meta, { organisation: language === 'ar' ? isolate(facts.organisation) : facts.organisation, date: formatDate(language, facts.today, 'long') });
  const name = `${m.fileTitle} ${facts.today} ${language.toUpperCase()}`;
  if (format === 'xlsx') {
    const sheet = { name: m.sheet, rows: [[m.internal], [meta], [], table.header, ...table.rows], rtl: language === 'ar' };
    return { bytes: new Uint8Array(writeXlsx([sheet], { title: m.fileTitle, creator: 'Almodeer' })), name };
  }
  // On paper the row is read in six tables, each narrow enough to read: its status and finish, the work and its decisions, the registers in two,
  // closure, and the benefits by state.
  const text = (cell: (typeof table.rows)[number][number]) => (cell === null ? '' : typeof cell === 'object' ? formatDate(language, cell.date, 'medium') : String(cell));
  const part = (keys: readonly Head[]) => {
    const columns = ['code' as const, ...keys].map((k) => table.keys.indexOf(k));
    return { type: 'table' as const, header: columns.map((i) => table.header[i]!), rows: table.rows.map((r) => columns.map((i) => text(r[i]!))) };
  };
  const p = messages(language).portfolio.export.parts;
  const sections: ExportDoc['sections'] =
    rows.length === 0
      ? [{ heading: '', blocks: [{ type: 'note', text: m.none }] }]
      : [
          { heading: p.status, blocks: [part(['project', 'client', 'stage', 'approach', 'status', 'likely', 'done', 'contract'])] },
          { heading: p.work, blocks: [part(['open', 'late', 'lateWaiting', 'atRisk', 'unlinked', 'commitmentsDone', 'decisionsOpen', 'decisionsPast', 'ready', 'readyTotal'])] },
          { heading: p.risks, blocks: [part(['risksOpen', 'risksAttention', 'risksPast', 'issuesOpen', 'issuesPast'])] },
          { heading: p.others, blocks: [part(['assumptionsOpen', 'assumptionsPast', 'dependenciesOpen', 'dependenciesPast', 'lessons'])] },
          { heading: p.closure, blocks: [part(['closureDone', 'closureTotal', 'packsSent', 'packsAnswered', 'packsAccepted'])] },
          { heading: p.benefits, blocks: [part(BENEFIT_COLUMNS)] },
        ];
  const doc: ExportDoc = { language, title: m.fileTitle, meta: [m.internal, meta], sections, footer: m.footer, landscape: true };
  return { bytes: new Uint8Array(await pdf.render(renderHtml(doc))), name };
}
