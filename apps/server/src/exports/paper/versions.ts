/**
 * The papers a report's files are drawn from (docs/reports-and-sponsor.md section 12.4): the ones its approval covers, or, for a
 * report approved before it had one, its own parts set on the same sheet, with every word it was approved with and in its order.
 */
import { FrozenReportContent, openingOf, type PaperPart, type PaperPiece, type PaperRow, type PaperWords, type ReportPaper } from '@almodeer/domain';
import { interpolate, onPaperWords, type Locale } from '@almodeer/i18n';
import { reportDocument, type ReportFacts } from '../../delivery/document';
import { joinParts } from '../../reports/onPaper';
import { editedNote, type ReportDocument, type ReportVersion } from '../report';
import type { ReportChart } from '../reportCharts';

/** One language of a paper, with who approved it. */
export interface PaperVersion {
  paper: ReportPaper;
  /** "Approved by Layla Haddad on 10 March 2027"; none on a paper nobody has approved. */
  approved: string | null;
}

/** A report's own parts as a paper: nothing is worded again, and nothing is left out. */
function fromParts(v: ReportVersion): ReportPaper {
  const parts: Extract<PaperPart, { kind: 'pieces' }>[] = [];
  const notes: string[] = [];
  let summary: string | null = null;
  let points: string[] = [];
  const open = (heading: string) => {
    parts.push({ kind: 'pieces', blocks: ['part'], heading, lead: null, pieces: [] });
    return parts.at(-1)!;
  };
  const last = () => parts.at(-1) ?? open('');
  const line = (text: string): PaperPiece => ({ kind: 'line', lead: '', words: { text } });
  for (const [i, b] of v.blocks.entries()) {
    switch (b.type) {
      case 'heading':
        open(b.text);
        break;
      case 'paragraph':
        if (b.field === 'summary') summary = b.text;
        else last().pieces.push(line(b.text));
        break;
      case 'list': {
        // The points drafted under a summary open the paper with it.
        const before = v.blocks[i - 1];
        if (before?.type === 'paragraph' && before.field === 'summary') points = b.items;
        else last().pieces.push(...b.items.map(line));
        break;
      }
      case 'figures':
        last().pieces.push({ kind: 'figures', rows: b.figures.map((f) => ({ label: f.label, value: { text: f.value }, note: f.edited ? editedNote(v.language, f.edited) : null })) });
        for (const f of b.figures) if (f.source && !notes.includes(f.source)) notes.push(f.source);
        break;
      case 'table':
        last().pieces.push({ kind: 'table', title: null, header: b.header, rows: b.rows });
        break;
      case 'chart':
        last().pieces.push({ kind: 'chart', chart: b.chart });
        break;
    }
  }
  const { head, sub } = summary === null ? { head: null, sub: null } : openingOf(summary);
  return {
    language: v.language,
    title: v.title,
    period: v.period,
    to: null,
    head,
    sub,
    points,
    parts: parts.filter((p) => p.pieces.length > 0),
    quiet: [],
    notes: notes.length ? [interpolate(onPaperWords(v.language).from, { sources: joinParts(v.language, notes) })] : [],
  };
}

export const paperVersions = (report: ReportDocument): PaperVersion[] =>
  (report.papers ?? report.versions.map((v) => ({ paper: fromParts(v), approved: v.meta.join(' · ') || null }))).map((v, i) => {
    const corrected = report.versions[i]?.corrected;
    return corrected ? { ...v, paper: { ...v.paper, corrected } } : v;
  });

/**
 * A frozen report's paper in one of its languages, for a page that shows one at a time: the paper its approval covers, or the
 * same as its files make of one that was approved before it had any.
 */
export function frozenPaper(raw: unknown, facts: Pick<ReportFacts, 'kind' | 'audience' | 'title'>, language: Locale): ReportPaper {
  const content = FrozenReportContent.parse(raw);
  const kept = content.paper?.[language];
  if (kept) return kept;
  const { period } = content as { period?: { from: string; to: string } };
  const names = { organisation: '', project: '', code: '', client: null, manager: null, sponsor: null };
  return fromParts(reportDocument(content, { ...facts, language, periodFrom: period?.from ?? null, periodTo: period?.to ?? null, dated: null, preparedBy: null, approvedBy: null, approvedOn: null, corrected: null, names }, language, null).versions[0]);
}

const rowTexts = (r: PaperRow): (PaperWords | string | null)[] => [r.day, r.name, r.state, r.note, r.end];
const pieceTexts = (p: PaperPiece): (PaperWords | string | null)[] => {
  switch (p.kind) {
    case 'line':
      return [p.lead, p.words];
    case 'figures':
      return p.rows.flatMap((f) => [f.label, f.value, f.note]);
    case 'table':
      return [p.title, ...p.header, ...p.rows.flat()];
    case 'chart':
      return [];
  }
};
const partTexts = (p: PaperPart): (PaperWords | string | null)[] => {
  switch (p.kind) {
    case 'dates':
      return [p.heading, p.lead, p.cols.day, p.cols.name, ...(p.rows.some((r) => r.end?.text) ? [p.cols.end] : []), p.now.day, p.now.words, p.fold?.words ?? null, ...p.rows.flatMap(rowTexts), p.more];
    case 'rows':
      return [p.heading, p.lead, p.cols.day, p.cols.name, ...(p.rows.some((r) => r.end?.text) ? [p.cols.end] : []), ...p.rows.flatMap(rowTexts), p.more];
    case 'facts':
      return [p.heading, p.lead, ...p.facts.flatMap((f) => [f.label, f.value, f.note])];
    case 'pieces':
      return [p.heading, p.lead, ...p.pieces.flatMap(pieceTexts)];
  }
};

/** The paper as its slides say it. */
export const onSlides = ({ paper, approved }: PaperVersion): PaperVersion => ({ paper: { ...paper, title: paper.titleOnSlides ?? paper.title }, approved });

/** Everything a paper says, for the check of the files made of it. */
export const paperTexts = ({ paper, approved }: PaperVersion): string[] =>
  [paper.title, paper.period, paper.to, paper.corrected ?? null, paper.head, paper.sub, ...paper.points, ...paper.parts.flatMap(partTexts), ...paper.quiet.map((q) => q.words), ...paper.notes, approved].map((w) => (typeof w === 'string' ? w : (w?.text ?? ''))).filter((w) => w.trim());

/** The drawings on a paper. */
export const paperCharts = (paper: ReportPaper): ReportChart[] => paper.parts.flatMap((p) => (p.kind === 'pieces' ? p.pieces.flatMap((x) => (x.kind === 'chart' ? [x.chart] : [])) : []));

/** Whose paper it is, and for which project: names, the same in either language. */
export const namesOn = ({ versions: [{ fields }] }: ReportDocument) => ({ organisation: fields['org.name'] ?? '', project: fields['project.name'] ?? '' });
