/**
 * What a report says, written into its stored content in each of its languages (`FrozenReportContent`
 * in packages/domain/src/reportDelivery.ts; docs/architecture.md section 3.9): its title, each
 * block's heading and parts (paragraphs, figures by key, lists and charts' data, each list naming the
 * template field it fills), and each figure's label, value as shown, the value computed when it was
 * edited by hand, who edited it and its source. The words are written afresh with every change to a
 * draft and once more when the project manager approves it, so the approval fingerprint covers them,
 * and the report's files and live link page are made from its content alone. `paper` is the report as it is set on its sheet
 * (onPaper.ts), which the page, the link and the files draw; the parts beside it fill an organisation's own templates.
 */
import { interpolate, isolate, messages, type Locale } from '@almodeer/i18n';
import type { ReportContentPart, ReportWords } from '@almodeer/domain';
import { fromCustomReport, isListBlock, languagesOf, type ContentBlock, type FigureWords, type ReportContent, type StoredContent } from './content';
import { papersOf } from './onPaper';
import { layoutReport, reportTitle, type LaidBlock, type LaidFigure, type LaidReport, type StatusTextField } from './layout';

/** The status's sentences an organisation template fills besides its figures (section 12.6). */
const STATUS_TEXT_FIELDS: readonly StatusTextField[] = ['status.sentence', 'status.updated', 'status.note'];

/** The template field each list block fills (section 12.6), where it fills one. */
const LIST_FIELDS: Partial<Record<ContentBlock['key'], string>> = {
  milestones_expected: 'milestones.expected',
  risks: 'risks.top',
  issues: 'issues.open',
  decisions: 'decisions',
  changes: 'changes',
  we_owe: 'we_owe',
  you_owe: 'you_owe',
  deliveries: 'deliveries',
  payments: 'payments',
  final_payments: 'final_payments',
  coming_up: 'coming_up',
  needs_from_sponsor: 'needs_from_sponsor',
  changed_since: 'changed_since',
  follow_ups: 'follow_ups',
  handover: 'handover',
  still_open: 'still_open',
  lessons: 'lessons',
  benefits: 'benefits',
  sprints: 'sprints',
  releases: 'releases',
  velocity: 'velocity',
};

/** The blocks whose figures stand on their own, beside their sentences; every other block's figures are in its lines. */
const FIGURE_BLOCKS = new Set<ContentBlock['key']>(['status', 'budget']);

/** Words in each of the report's languages, from what each language's layout says; null when no language says anything. */
function wordsOf(layouts: readonly LaidReport[], pick: (laid: LaidReport, i: number) => string | null | undefined): ReportWords | null {
  const out: ReportWords = {};
  layouts.forEach((laid, i) => {
    const text = pick(laid, i);
    if (text !== null && text !== undefined) out[laid.language] = text;
  });
  return Object.keys(out).length > 0 ? out : null;
}

/** The name of the milestone a milestone report is about, as the project holds it. */
export function milestoneName(content: ReportContent): string | null {
  if (!content.milestoneTaskId) return null;
  for (const block of content.blocks) if (isListBlock(block)) for (const row of block.rows) if (row.id === content.milestoneTaskId) return row.name;
  return null;
}

/** The parts of the summary block: Deputy's or the managers' summary, then the points, in each language that has them. */
function summaryParts(content: ReportContent, layouts: readonly LaidReport[]): ReportContentPart[] {
  const parts: ReportContentPart[] = [];
  const summary = wordsOf(layouts, (laid) => content.words[laid.language]?.summary?.text);
  if (summary) parts.push({ type: 'paragraph', text: summary, field: 'summary' });
  // Each language is drafted on its own and keeps the points its check kept, so the lists can differ in length.
  const count = Math.max(0, ...layouts.map((laid) => content.words[laid.language]?.points.length ?? 0));
  const items = Array.from({ length: count }, (_, i) => wordsOf(layouts, (laid) => content.words[laid.language]?.points[i]?.text)).filter((w): w is ReportWords => w !== null);
  if (items.length > 0) parts.push({ type: 'list', items, field: 'points' });
  return parts;
}

/** The list parts of a block's lines, split where a block fills two template fields. */
function lineParts(block: ContentBlock, laid: readonly LaidBlock[], layouts: readonly LaidReport[]): ReportContentPart[] {
  const at = (from: number, to: number) =>
    Array.from({ length: to - from }, (_, j) => wordsOf(layouts, (_l, i) => laid[i]!.lines[from + j]?.text)).filter((w): w is ReportWords => w !== null);
  const lines = laid[0]!.lines.length;
  if (block.key === 'milestones') {
    // Done milestones fill one field and those still to come another; the lines follow the rows.
    const done = block.rows.filter((r) => r.tags.includes('done')).length;
    const parts: ReportContentPart[] = [];
    if (done > 0) parts.push({ type: 'list', items: at(0, done), field: 'milestones.done' });
    if (lines > done) parts.push({ type: 'list', items: at(done, lines), field: 'milestones.next' });
    return parts;
  }
  if (block.key === 'work') {
    const lead: ReportContentPart = { type: 'paragraph', text: at(0, 1)[0]! };
    const done = 1 + block.done.length;
    const parts: ReportContentPart[] = [lead];
    if (block.done.length > 0) parts.push({ type: 'list', items: at(1, done), field: 'work.done' });
    if (block.next.length > 0) parts.push({ type: 'list', items: at(done, lines), field: 'work.next' });
    return parts;
  }
  if (block.key === 'changed_since' && block.since && lines > 0) {
    return [{ type: 'paragraph', text: at(0, 1)[0]! }, { type: 'list', items: at(1, lines), field: 'changed_since' }];
  }
  if (lines === 0) return [];
  const field = LIST_FIELDS[block.key];
  if (field || isListBlock(block)) return [{ type: 'list', items: at(0, lines), ...(field ? { field } : {}) }];
  return at(0, lines).map((text) => ({ type: 'paragraph' as const, text }));
}

/**
 * A custom block's parts: for each saved custom report, the line naming it and its period, its table
 * under the measures' names, filling the template field `custom`, and its totals.
 */
function customParts(laid: readonly LaidBlock[], layouts: readonly LaidReport[]): ReportContentPart[] {
  const tables = laid[0]!.tables ?? [];
  return tables.flatMap((first, n): ReportContentPart[] => {
    const at = (i: number) => laid[i]!.tables![n]!;
    const title = wordsOf(layouts, (_l, i) => at(i).title)!;
    const header = first.header.map((_h, c) => wordsOf(layouts, (_l, i) => at(i).header[c])!);
    const rows = first.rows.map((row, r) => row.map((_cell, c) => wordsOf(layouts, (_l, i) => at(i).rows[r]![c])!));
    const total = wordsOf(layouts, (_l, i) => at(i).total);
    return [{ type: 'paragraph', text: title }, { type: 'table', header, rows, field: 'custom' }, ...(total ? [{ type: 'paragraph' as const, text: total }] : [])];
  });
}

/** Where a figure came from, in words: an end note in our own side's files. */
function sourceWords(content: ReportContent, layouts: readonly LaidReport[], figure: (i: number) => LaidFigure): ReportWords | null {
  return wordsOf(layouts, (laid, i) => {
    const source = figure(i).source;
    if (!source) return null;
    const sources = messages(laid.language).reports.sources;
    if (source.measure === 'sprint' || source.measure === 'release' || source.measure === 'release_forecast' || source.measure === 'velocity') return messages(laid.language).rituals.reports.sources[source.measure];
    if (!fromCustomReport(source)) return sources[source.measure];
    // A saved custom report's value: the report it came from, by its name.
    const table = content.blocks.flatMap((b) => (b.key === 'custom' ? b.tables : [])).find((t) => t.savedReportId === source.savedReportId);
    return interpolate(sources.custom, { name: laid.language === 'ar' ? isolate(table?.name ?? '') : (table?.name ?? '') });
  });
}

/** A report's title in a language: the document's own in its language, and composed in the other for a report in both. */
export function titleIn(content: ReportContent, title: string, locale: Locale): string {
  const own: Locale = content.language === 'ar' ? 'ar' : 'en';
  return locale === own ? title : reportTitle(locale, content.reportKind, content.date, milestoneName(content));
}

/** The stored content of a report: what code composed, with its words in each of its languages. */
export function freezeContent(content: ReportContent, ctx: { title: string }): StoredContent {
  const languages = languagesOf(content.language);
  const layouts = languages.map((locale) => layoutReport(content, { locale, title: titleIn(content, ctx.title, locale) }));

  const blocks = content.blocks.map((block, b) => {
    const laid = layouts.map((l) => l.blocks[b]!);
    // Left out of the copy its readers get: no heading and no word of it (`LaidBlock.leftOut`).
    if (block.key === 'heading' || laid[0]!.leftOut) return { ...block, parts: [] };
    if (block.key === 'summary') {
      const parts = summaryParts(content, layouts);
      return parts.length > 0 ? { ...block, heading: wordsOf(layouts, (_l, i) => laid[i]!.heading)!, parts } : { ...block, parts };
    }
    if (block.key === 'custom') return { ...block, heading: wordsOf(layouts, (_l, i) => laid[i]!.heading)!, parts: customParts(laid, layouts) };
    const parts: ReportContentPart[] = [];
    // A steering committee pack's slide opens with its line of words.
    const slide = content.reportKind === 'steering_pack' ? wordsOf(layouts, (l) => content.words[l.language]?.slides.find((s) => s.slide === block.key)?.text) : null;
    if (slide) parts.push({ type: 'paragraph', text: slide });
    if (FIGURE_BLOCKS.has(block.key) && laid[0]!.figures.length > 0) parts.push({ type: 'figures', keys: laid[0]!.figures.map((f) => f.key) });
    parts.push(...lineParts(block, laid, layouts));
    const empty = wordsOf(layouts, (_l, i) => laid[i]!.empty);
    if (empty) parts.push({ type: 'paragraph', text: empty });
    if (laid.every((l) => l.chart)) parts.push({ type: 'chart', chart: Object.fromEntries(layouts.map((l, i) => [l.language, laid[i]!.chart!])) });
    // A block of releases draws one chart for each release, in each language.
    (laid[0]!.moreCharts ?? []).forEach((_c, n) => {
      if (laid.every((l) => l.moreCharts?.[n])) parts.push({ type: 'chart', chart: Object.fromEntries(layouts.map((l, i) => [l.language, laid[i]!.moreCharts![n]!])) });
    });
    return { ...block, heading: wordsOf(layouts, (_l, i) => laid[i]!.heading)!, parts };
  });

  // Each figure's words, from the first block that shows it.
  const laidFigures = new Map<string, LaidFigure>();
  layouts.forEach((laid, i) => {
    for (const block of laid.blocks) for (const f of block.figures) if (!laidFigures.has(`${i}:${f.key}`)) laidFigures.set(`${i}:${f.key}`, f);
  });
  const figures = Object.fromEntries(
    Object.entries(content.figures).map(([key, f]) => {
      const laid = (i: number) => {
        const found = laidFigures.get(`${i}:${key}`);
        if (!found) throw new Error(`A report figure is in no block: ${key}`);
        return found;
      };
      const words: FigureWords = {
        label: wordsOf(layouts, (_l, i) => laid(i).label)!,
        shown: wordsOf(layouts, (_l, i) => laid(i).value)!,
        computed: f.edited ? wordsOf(layouts, (_l, i) => laid(i).computedText) : null,
        source: sourceWords(content, layouts, laid),
      };
      return [key, { ...f, ...words }];
    }),
  );

  // The status's sentences a template fills, in each language that words them.
  const statusOf = (laid: LaidReport) => laid.blocks.find((b) => b.key === 'status');
  const fields = Object.fromEntries(
    STATUS_TEXT_FIELDS.flatMap((field) => {
      const said = wordsOf(layouts, (laid) => statusOf(laid)?.fields?.[field]);
      return said ? [[field, said]] : [];
    }),
  );

  return { ...content, title: wordsOf(layouts, (l) => l.title)!, blocks, figures, fields, paper: papersOf(content, layouts) };
}
