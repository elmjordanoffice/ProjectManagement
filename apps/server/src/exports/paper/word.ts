/**
 * A report's paper as a Word file (docs/reports-and-sponsor.md section 12.4): the sheet that the PDF prints, in tables that have no
 * lines between their columns, so that whoever gets it can still write in it. Its letters come with it, and each kind of line has a
 * style of its own name.
 *
 * It reads as well without being seen: the title and the parts are real headings, the points are a list, and every table has a head,
 * a name and a description of its columns. A part's heading stands before its table, where Word lists it for finding one's way, and
 * with both languages side by side the two headings share that line.
 */
import type { PaperPart, PaperPiece, PaperRow, ReportPaper } from '@almodeer/domain';
import { messages, onPaperWords, type Locale } from '@almodeer/i18n';
import {
  AlignmentType,
  Attributes,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  HeightRule,
  type IBorderOptions,
  ImageRun,
  type ITableOptions,
  type ITableRowOptions,
  LevelFormat,
  LineRuleType,
  Packer,
  PageNumber,
  PageOrientation,
  Paragraph,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TabStopType,
  TextRun,
  VerticalAlignTable,
  WidthType,
  XmlComponent,
} from 'docx';
import { columnOf, columnsFor, inTwo, LETTERHEAD, lineWidth, type Sheet, underColumnHeads, WORD_LEADING, wordEndOf, wordSheetFor, wordUnderHeading } from '../../reports/measure';
import { accentForHeadings, officeSvg, type PdfRenderer } from '../render';
import { CHART_WIDTH, drawReportChart } from '../reportCharts';
import type { PaperDress } from './html';
import { letterFile } from './letters';
import { heldRuns } from './runs';
import type { PaperVersion } from './versions';

const INK = '111113';
const MUTE = '5F5F66';
const HAIR = 'DCDCE0';
const LATE = 'B3261E';

const twips = (mm: number) => Math.round((mm / 25.4) * 1440);
const halfPoints = (points: number) => Math.round(points * 2);
const pixels = (mm: number) => (mm / 25.4) * 96;

const NONE: IBorderOptions = { style: BorderStyle.NONE, size: 0, color: 'auto' };
const hair: IBorderOptions = { style: BorderStyle.SINGLE, size: 4, color: HAIR };
const thick = (color: string): IBorderOptions => ({ style: BorderStyle.SINGLE, size: color === INK ? 8 : 12, color });

/** Each kind of line, by the name it has among Word's styles. */
const STYLES = { opening: 'Opening sentence', sub: 'After the opening', fact: 'Large fact', cols: 'Column head', quiet: 'Quiet words', point: 'Point', foot: 'Foot' } as const;
type Style = keyof typeof STYLES;

interface Look {
  style?: Style;
  heading?: 1 | 2 | 3;
  bold?: boolean;
  color?: string;
  /** Its letters, in points, where its style has others. */
  size?: number;
  leading?: 'text' | 'head' | 'fact';
  /** In a table's row: every cell's words stand on one line, whichever letters they are in. */
  level?: boolean;
  before?: number;
  after?: number;
  /** How far in it stands from its start and its end, in millimetres; `hang`: every line but the first stands further in. */
  start?: number;
  end?: number;
  hang?: number;
  align?: 'end' | 'center';
  keepNext?: boolean;
  /** Where its second half ends, after a tab. */
  tab?: number;
  border?: { top?: IBorderOptions; between?: IBorderOptions };
}

/** What a table is, for whoever hears it: its name and what its columns hold. Word keeps the two at the end of a table's properties. */
class Said extends XmlComponent {
  constructor(tag: 'w:tblCaption' | 'w:tblDescription', val: string) {
    super(tag);
    this.root.push(new Attributes({ val }));
  }
}
class NamedTable extends Table {
  constructor(options: ITableOptions, name: string, columns: string) {
    super(options);
    const properties = this.root[0] as XmlComponent;
    properties.addChildElement(new Said('w:tblCaption', name));
    if (columns) properties.addChildElement(new Said('w:tblDescription', columns));
  }
}

/** A drawing as Word carries it: the picture, and its lines beside it where Word can set its letters. */
interface Drawn {
  svg: string;
  png: Uint8Array;
}
type Drawings = ReadonlyMap<string, Uint8Array>;

const MARK = 36;
/** The marks on the line of dates, as they are printed. */
const MARKS: Readonly<Record<NonNullable<PaperRow['mark']>, string>> = Object.fromEntries(
  (
    [
      ['done', `<path d="M18 5 31 18 18 31 5 18Z" fill="#${INK}" stroke="#${INK}" stroke-width="4" stroke-linejoin="miter"/>`],
      ['open', `<path d="M18 5 31 18 18 31 5 18Z" fill="#fff" stroke="#${INK}" stroke-width="4" stroke-linejoin="miter"/>`],
      ['dot', `<circle cx="18" cy="18" r="9.5" fill="#fff" stroke="#${INK}" stroke-width="4"/>`],
    ] as const
  ).map(([mark, shape]) => [mark, `<svg xmlns="http://www.w3.org/2000/svg" width="${MARK}" height="${MARK}" viewBox="0 0 ${MARK} ${MARK}">${shape}</svg>`]),
) as Record<NonNullable<PaperRow['mark']>, string>;
/** Every one of them, for the check that a file holds no drawing that isn't the report's own. */
export const DATE_MARKS: readonly string[] = Object.values(MARKS);

const picture = ({ svg, png }: Drawn, width: number, height: number, alt: string | null) => {
  const lines = officeSvg(svg);
  const placed = { transformation: { width: pixels(width), height: pixels(height) }, ...(alt === null ? { altText: { name: 'Mark' }, decorative: true } : { altText: { name: alt.slice(0, 120), description: alt, title: alt.slice(0, 120) } }) };
  return lines === null ? new ImageRun({ type: 'png', data: png, ...placed }) : new ImageRun({ type: 'svg', data: Buffer.from(lines, 'utf8'), fallback: { type: 'png', data: png }, ...placed });
};

type Child = Paragraph | Table;
/** What stands under one heading, or under none. */
interface Group {
  heading: string | null;
  /** The room under its heading, in millimetres. */
  under: number;
  children: Child[];
  /** Short enough to go to the next page whole. */
  short: boolean;
}

/** The rows a part may have and still stand on one page. */
const SHORT = 8;

/** One language of a paper, set on its half of the sheet or on all of it. */
class Half {
  private readonly paper: ReportPaper;
  private readonly language: Locale;
  private readonly rtl: boolean;
  private readonly column: number;
  private readonly at: number;
  private readonly accent: string;
  /** The line takes any colour; words take it only where they can be read in it. */
  private readonly accentWords: string;

  constructor(
    version: PaperVersion,
    private readonly sheet: Sheet,
    dress: PaperDress,
    private readonly drawings: Drawings,
    /** It goes on to more pages, where a reader looks for a part by its heading: two or three facts said large have one there too. */
    private readonly pages: boolean,
  ) {
    this.paper = version.paper;
    this.language = version.paper.language;
    this.rtl = this.language === 'ar';
    this.column = columnOf(sheet);
    this.at = sheet.days + sheet.gap;
    this.accent = dress.accent ?? INK;
    this.accentWords = dress.accent && accentForHeadings(dress.accent) ? dress.accent : INK;
  }

  /** Words as Word's runs, each in its own direction. */
  private runs(text: string, look: Pick<Look, 'bold' | 'color' | 'size'> = {}): TextRun[] {
    return heldRuns(text, this.rtl ? 'rtl' : 'ltr').flatMap((part) => {
      const letters = {
        rightToLeft: part.rtl,
        ...(look.bold === undefined ? {} : { bold: look.bold, boldComplexScript: look.bold }),
        ...(look.color ? { color: look.color } : {}),
        ...(look.size ? { size: halfPoints(look.size), sizeComplexScript: halfPoints(look.size) } : {}),
      };
      return part.text.split('\n').map((words, i) => new TextRun({ text: words, ...(i > 0 ? { break: 1 } : {}), ...letters }));
    });
  }

  /** The letters of a line, in points. */
  private sizeOf(look: Look): number {
    const { sheet } = this;
    if (look.size) return look.size;
    if (look.heading === 2) return sheet.heading;
    return { opening: sheet.head, sub: sheet.sub, fact: sheet.fact, cols: sheet.cols, foot: sheet.foot, quiet: sheet.text, point: sheet.text, text: sheet.text }[look.style ?? 'text'];
  }

  line(children: string | readonly (TextRun | ImageRun)[], look: Look = {}): Paragraph {
    // Side by side the two languages have lines of one height.
    const leading = WORD_LEADING[this.sheet.halves === 2 ? 'ar' : this.language][look.leading ?? 'text'];
    return new Paragraph({
      bidirectional: this.rtl,
      ...(look.heading ? { heading: [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3][look.heading - 1] } : look.style ? { style: look.style } : {}),
      ...(look.style === 'point' ? { numbering: { reference: 'points', level: 0 } } : {}),
      ...(look.align ? { alignment: look.align === 'end' ? AlignmentType.END : AlignmentType.CENTER } : {}),
      spacing: { before: twips(look.before ?? 0), after: twips(look.after ?? 0), line: Math.round(this.sizeOf(look) * leading * 20), lineRule: look.level ? LineRuleType.EXACT : LineRuleType.AT_LEAST },
      ...(look.start || look.end || look.hang ? { indent: { start: twips((look.start ?? 0) + (look.hang ?? 0)), end: twips(look.end ?? 0), ...(look.hang ? { hanging: twips(look.hang) } : {}) } } : {}),
      ...(look.keepNext ? { keepNext: true } : {}),
      ...(look.tab ? { tabStops: [{ type: TabStopType.RIGHT, position: twips(look.tab) }] } : {}),
      ...(look.border ? { border: look.border } : {}),
      children: typeof children === 'string' ? this.runs(children, look) : children,
    });
  }

  private cell(children: readonly Child[], width: number, { top = NONE, pad = [0, 0], align }: { top?: IBorderOptions; pad?: readonly [number, number]; align?: 'bottom' | 'center' } = {}): TableCell {
    return new TableCell({
      width: { size: twips(width), type: WidthType.DXA },
      margins: { top: twips(pad[0]), bottom: twips(pad[1]), left: 0, right: 0 },
      borders: { top, bottom: NONE, left: NONE, right: NONE },
      ...(align ? { verticalAlign: align === 'bottom' ? VerticalAlignTable.BOTTOM : VerticalAlignTable.CENTER } : {}),
      children: [...children],
    });
  }

  private table(rows: readonly ITableRowOptions[], widths: readonly number[], { name, columns = '', start = 0, firstColumn = false }: { name: string; columns?: string; start?: number; firstColumn?: boolean }): Table {
    return new NamedTable(
      {
        visuallyRightToLeft: this.rtl,
        width: { size: widths.reduce((sum, w) => sum + twips(w), 0), type: WidthType.DXA },
        columnWidths: widths.map(twips),
        layout: TableLayoutType.FIXED,
        ...(start ? { indent: { size: twips(start), type: WidthType.DXA } } : {}),
        margins: { marginUnitType: WidthType.DXA, top: 0, bottom: 0, left: 0, right: 0 },
        borders: { top: NONE, bottom: NONE, left: NONE, right: NONE, insideHorizontal: NONE, insideVertical: NONE },
        tableLook: { firstRow: rows[0]?.tableHeader ?? false, firstColumn, lastRow: false, lastColumn: false, noHBand: true, noVBand: true },
        rows: rows.map((row) => new TableRow({ cantSplit: true, ...row })),
      },
      name,
      columns,
    );
  }

  /** What a table's columns hold, by their heads. */
  private said(heads: readonly string[]): string {
    return heads.join(this.rtl ? '؛ ' : '; ');
  }

  /** Room between two tables, which Word would join without a line between them. */
  private room(height: number): Paragraph {
    return new Paragraph({ spacing: { before: 0, after: 0, line: Math.max(20, twips(height)), lineRule: LineRuleType.EXACT }, children: [] });
  }

  /**
   * A part's heading, over all of the sheet or, with its other half's, on one line over the two of them. It stands before the part's
   * table and never in it, for Word lists no heading that stands in a table.
   */
  heading(words: string, under: number, beside: { half: Half; words: string } | null = null): Paragraph[] {
    const { sheet, at } = this;
    const look: Look = { heading: 2, before: sheet.abovePart, after: under, start: at, keepNext: true };
    if (!beside) return [this.line(words, look)];
    const { half } = beside;
    const names = this.column - at;
    const oneLine = [words, beside.words].every((w) => lineWidth(w, sheet.heading, true) <= names) && heldRuns(beside.words, 'rtl').every((r) => r.rtl);
    // One that needs more than its half, or holds a name in the other's letters, has a line of its own.
    if (!oneLine) return [this.line(words, { ...look, after: 0 }), half.line(beside.words, { ...look, before: 0 })];
    return [this.line([...this.runs(words), new TextRun({ text: '\t' }), ...half.runs(beside.words)], { ...look, tab: columnOf(sheet) * 2 + sheet.between - at })];
  }

  private lead({ lead }: PaperPart): Paragraph[] {
    return lead ? [this.line(lead, { after: this.sheet.underHeading, start: this.at, keepNext: true })] : [];
  }

  private rows(part: Extract<PaperPart, { kind: 'dates' | 'rows' }>): Child[] {
    const { sheet, at } = this;
    const end = wordEndOf(part, sheet);
    const widths = [at, this.column - at - (end ? end + sheet.gap : 0), ...(end ? [end + sheet.gap] : [])];
    const half = sheet.row / 2;
    const heads = [part.cols.day, part.cols.name, ...(end ? [part.cols.end] : [])];
    const colHead = (text: string, more: Look = {}) => this.line(text, { style: 'cols', keepNext: true, ...more });
    const pad = [0, underColumnHeads(sheet)] as const;
    /** The cells of a row that is no row of the table's own: no cell of it is joined with another, which whoever hears it would lose their place in. */
    const passing = (first: Paragraph, second: Paragraph, third: Paragraph | null, look: { top: IBorderOptions; pad: readonly [number, number] }) => [this.cell([first], widths[0]!, look), this.cell([second], widths[1]!, look), ...(end ? [this.cell([third ?? this.line('')], widths[2]!, look)] : [])];
    const out: ITableRowOptions[] = [
      {
        tableHeader: true,
        keepNext: true,
        children: [
          this.cell([colHead(part.cols.day)], widths[0]!, { pad, align: 'bottom' }),
          this.cell([colHead(part.cols.name)], widths[1]!, { pad, align: 'bottom' }),
          ...(end ? [this.cell([colHead(inTwo(part.cols.end, end, sheet.cols), { align: 'end' })], widths[2]!, { pad, align: 'bottom' })] : []),
        ],
      },
    ];
    const now = part.kind === 'dates' ? part.now : null;
    const nowRow = () => {
      const look = { color: this.accentWords, size: Math.min(sheet.halves === 2 ? 7.8 : 9, sheet.text), level: true };
      const words = this.line(now!.words, { ...look, align: 'end' });
      out.push({ keepNext: now!.before < part.rows.length, children: passing(this.line(now!.day, { ...look, bold: true }), end ? this.line('', look) : words, words, { top: thick(this.accent), pad: [half * 0.3, half * 0.3] }) });
    };
    part.rows.forEach((r, i) => {
      if (part.kind === 'dates' && part.fold?.before === i) {
        out.push({ children: passing(this.line(''), this.line(part.fold.words, { style: 'quiet', start: sheet.line, level: true }), null, { top: hair, pad: [half, half] }) });
      }
      if (now?.before === i) nowRow();
      const top = now?.before === i ? NONE : hair;
      const last = part.rows.length - 1;
      out.push({
        // One row alone is neither left at the foot of a page nor sent to the next.
        keepNext: i < last && (i === 0 || i === last - 1),
        children: [
          this.cell([this.line(r.day.text, { bold: true, level: true, end: sheet.gap, ...(r.dayIs === 'passed' ? { color: LATE } : r.dayIs === 'none' ? { color: MUTE } : {}) })], widths[0]!, { top, pad: [half, half] }),
          this.cell(this.name(r, part.kind === 'dates' ? sheet.line : 0), widths[1]!, { top, pad: [half, half] }),
          ...(end ? [this.cell([this.line(r.end?.text ?? '', { style: 'quiet', level: true, start: sheet.gap, align: 'end' })], widths[2]!, { top, pad: [half, half] })] : []),
        ],
      });
    });
    if (now && now.before >= part.rows.length) nowRow();
    return [
      ...this.lead(part),
      this.table(out, widths, { name: part.heading, columns: this.said(heads), firstColumn: true }),
      ...(part.more ? [this.line(part.more, { style: 'quiet', start: at, before: 1 })] : []),
    ];
  }

  /** Words that go to the next line together, unless they need more of it than a name leaves. */
  private whole(text: string): string {
    const { sheet } = this;
    return lineWidth(text, sheet.text) < (this.column - this.at) * 0.6 ? text.replaceAll(' ', '\u00a0') : text;
  }

  /** A row's name with what stands beside it, and under it what is said of it. */
  private name(r: PaperRow, inset: number): Paragraph[] {
    const MARK_SIZE = this.sheet.halves === 2 ? 2.5 : 3;
    const mark = inset && r.mark ? [picture({ svg: MARKS[r.mark], png: this.drawings.get(MARKS[r.mark])! }, MARK_SIZE, MARK_SIZE, null), new TextRun({ text: '\t' })] : [];
    return [
      this.line([...mark, ...this.runs(r.name, { bold: true }), ...(r.state ? [new TextRun({ text: '\u2002' }), ...this.runs(this.whole(r.state.text))] : [])], { level: true, hang: inset }),
      ...(r.note ? [this.line(r.note.text, { style: 'quiet', start: inset, level: true })] : []),
    ];
  }

  /** Facts said large, two beside each other, an odd one first by itself: each under its own name. */
  private facts(part: Extract<PaperPart, { kind: 'facts' }>): Child[] {
    const { sheet } = this;
    const between = sheet.halves === 2 ? 6 : 10;
    const odd = part.facts.length % 2;
    const groups = [...(odd ? [part.facts.slice(0, 1)] : []), ...Array.from({ length: (part.facts.length - odd) / 2 }, (_, i) => part.facts.slice(odd + 2 * i, odd + 2 * i + 2))];
    const line = thick(this.paper.parts.some((p) => p.kind === 'dates') ? INK : this.accent);
    const tables = groups.flatMap((facts, g): Child[] => {
      const widths = facts.map(() => this.column / facts.length);
      const aside = (i: number): Look => (facts.length === 1 ? {} : i === 0 ? { end: between / 2 } : { start: between / 2 });
      const row = (cells: readonly Paragraph[], extra: Partial<ITableRowOptions>, top?: IBorderOptions): ITableRowOptions => ({
        ...extra,
        children: cells.map((c, i) => this.cell([c], widths[i]!, { top, pad: [top ? 3 : 0, 0] })),
      });
      return [
        ...(g > 0 ? [this.room(3)] : []),
        this.table(
          [
            row(facts.map((f, i) => this.line(f.label, { heading: 3, keepNext: true, ...aside(i) })), { tableHeader: true, keepNext: true }, g === 0 ? line : undefined),
            row(facts.map((f, i) => this.line(f.value.text, { style: 'fact', leading: 'fact', before: 0.6, after: 1.2, ...aside(i) })), { keepNext: facts.some((f) => f.note) }),
            ...(facts.some((f) => f.note) ? [row(facts.map((f, i) => this.line(f.note?.text ?? '', { style: 'quiet', ...aside(i) })), {})] : []),
          ],
          widths,
          { name: part.heading, columns: this.said(facts.map((f) => f.label)) },
        ),
      ];
    });
    return [...(this.pages ? [] : [this.room(sheet.abovePart)]), ...(part.lead ? [this.line(part.lead, { after: sheet.underHeading, keepNext: true })] : []), ...tables];
  }

  private piece(p: PaperPiece, part: PaperPart, first: boolean): Child[] {
    const { sheet, at } = this;
    const half = sheet.row / 2;
    const names = this.column - at;
    switch (p.kind) {
      case 'line':
        return [
          this.line([...(p.lead ? this.runs(p.lead, { bold: true }) : []), ...this.runs(p.words.text)], {
            start: at,
            before: first ? 0 : half,
            after: half,
            border: { top: { ...hair, space: Math.round(half * 2.83) } },
          }),
        ];
      case 'figures':
        return [
          this.table(
            p.rows.map((f) => ({
              children: [
                this.cell([this.line(f.label, { style: 'quiet' })], names * 0.45, { top: hair, pad: [half, half] }),
                this.cell([this.line(f.value.text, { bold: true, align: 'end', start: 4 }), ...(f.note ? [this.line(f.note, { style: 'quiet', align: 'end', start: 4 })] : [])], names * 0.55, { top: hair, pad: [half, half] }),
              ],
            })),
            [names * 0.45, names * 0.55],
            { name: part.heading, start: at, firstColumn: true },
          ),
          this.room(1),
        ];
      case 'table':
        return [...(p.title ? [this.line(p.title, { bold: true, before: 2, after: 1.4, keepNext: true })] : [this.room(2)]), this.grid(p, part), this.room(1)];
      case 'chart': {
        const drawn = drawReportChart(p.chart, sheet.halves === 2 ? CHART_WIDTH.pageColumn : CHART_WIDTH.page, this.language);
        const scale = Math.min(1, pixels(this.column) / drawn.width);
        return [this.line([picture({ svg: drawn.svg, png: this.drawings.get(drawn.svg)! }, (drawn.width * scale * 25.4) / 96, (drawn.height * scale * 25.4) / 96, p.chart.alt)], { before: 2, after: 1 })];
      }
    }
  }

  /** A table with columns of its own, each as wide as its words need of the sheet. */
  private grid(p: Extract<PaperPiece, { kind: 'table' }>, part: PaperPart): Table {
    const { sheet } = this;
    const half = sheet.row / 2;
    const size = p.header.length > 6 ? sheet.text * 0.86 : sheet.text;
    const gap = 4;
    const widths = columnsFor(p.header, p.rows, this.column, size, gap);
    const aside = (c: number): Look => (c > 0 ? { start: gap / 2, end: c < widths.length - 1 ? gap / 2 : 0 } : { end: gap / 2 });
    return this.table(
      [
        { tableHeader: true, keepNext: true, children: p.header.map((h, c) => this.cell([this.line(h, { style: 'cols', ...aside(c) })], widths[c]!, { pad: [0, 1.4], align: 'bottom' })) },
        ...p.rows.map((r) => ({ children: p.header.map((_, c) => this.cell([this.line(r[c] ?? '', { ...(c === 0 ? {} : { style: 'quiet' as const }), size, ...aside(c) })], widths[c]!, { top: hair, pad: [half, half] })) })),
      ],
      widths,
      { name: p.title ?? part.heading, columns: this.said(p.header), firstColumn: true },
    );
  }

  private part(part: PaperPart): Child[] {
    switch (part.kind) {
      case 'dates':
      case 'rows':
        return this.rows(part);
      case 'facts':
        return this.facts(part);
      case 'pieces':
        return [...this.lead(part), ...part.pieces.flatMap((p, i) => this.piece(p, part, i === 0))];
    }
  }

  /** Everything it says in the order it is read, in as many groups as its other half has: its title and opening, each part under its heading, and its last lines. */
  groups(): Group[] {
    const { paper, sheet, at } = this;
    const bare = (children: Child[]): Group => ({ heading: null, under: 0, children, short: true });
    return [
      bare([
        this.line(paper.title, { heading: 1, before: sheet.aboveTitle, start: at }),
        this.line(paper.period, { style: 'quiet', start: at }),
        ...(paper.to ? [this.line(paper.to, { style: 'quiet', start: at })] : []),
        ...(paper.corrected ? [this.line(paper.corrected, { bold: true, start: at })] : []),
        ...(paper.head ? [this.line(paper.head, { style: 'opening', leading: 'head', before: sheet.aboveHead, start: at })] : []),
        ...(paper.sub ? [this.line(paper.sub, { style: 'sub', before: sheet.halves === 2 ? 1.6 : 3, start: at })] : []),
        ...paper.points.map((p, i) => this.line(p, { style: 'point', before: i === 0 ? 3 : 1.4, start: at, hang: 4 })),
      ]),
      ...paper.parts.map((p): Group => ({
        heading: p.kind === 'facts' && !this.pages ? null : p.heading,
        under: wordUnderHeading(p, sheet),
        children: this.part(p),
        short: p.kind === 'facts' || (p.kind === 'pieces' ? p.pieces : p.rows).length <= SHORT,
      })),
      bare([
        ...paper.quiet.map((q, i) => this.line(q.words.text, { style: 'quiet', start: at, before: i === 0 ? sheet.aboveQuiet : 1.4 })),
        ...paper.notes.map((n, i) => this.line(n, { style: 'foot', start: at, before: i === 0 ? sheet.aboveQuiet : 0.6 })),
      ]),
    ];
  }

  /** Whose paper it is and for which project, over it. */
  letterhead({ logo, organisation, project }: PaperDress, width: number): Table {
    const scale = logo ? Math.min(LETTERHEAD / logo.height, 48 / logo.width) : 1;
    const mark = logo
      ? new ImageRun({ type: logo.type === 'jpeg' ? 'jpg' : 'png', data: Buffer.from(logo.data), transformation: { width: pixels(logo.width * scale), height: pixels(logo.height * scale) }, altText: { name: logo.alt.slice(0, 120), description: logo.alt, title: logo.alt.slice(0, 120) } })
      : null;
    const cells = [this.cell([mark ? this.line([mark]) : this.line(organisation, { bold: true, size: 9 })], width * 0.5, { align: 'center' }), this.cell([this.line(project, { style: 'quiet', size: 9, align: 'end' })], width * 0.5, { align: 'center' })];
    return this.table([{ tableHeader: true, height: { value: twips(LETTERHEAD), rule: HeightRule.ATLEAST }, children: cells }], [width * 0.5, width * 0.5], { name: organisation });
  }

  /** What stands at the foot of every page: who approved it, what it was made with, and on a paper of more pages which of them it is. */
  foot(approved: string | null, made: string | null, numbered: boolean): Paragraph[][] {
    const words = onPaperWords(this.language).page.split(/\{(pages?)\}/);
    const page = numbered ? words.map((w) => (w === 'page' || w === 'pages' ? new TextRun({ children: [w === 'page' ? PageNumber.CURRENT : PageNumber.TOTAL_PAGES] }) : new TextRun({ text: w, rightToLeft: this.rtl }))) : [];
    const after = made ? [...this.runs(made), ...(numbered ? [new TextRun({ text: ' · ', rightToLeft: this.rtl })] : []), ...page] : page;
    return [[this.line(approved ? this.runs(approved) : '', { style: 'foot' })], ...(after.length ? [[this.line(after, { style: 'foot', align: made ? 'end' : 'center' })]] : [])];
  }

  /** The foot's cells side by side under one hairline. */
  footTable(cells: readonly (readonly Paragraph[])[], width: number, name: string): Table {
    const widths = cells.map((_, i) => (cells.length === 2 ? (i === 0 ? width * 0.62 : width * 0.38) : width / cells.length));
    return this.table([{ children: cells.map((c, i) => this.cell(c, widths[i]!, { top: hair, pad: [2.4, 0] })) }], widths, { name });
  }

  running(text: string): Paragraph[] {
    return text.split('\n').map((l) => this.line(l, { style: 'foot' }));
  }
}

/** Every drawing a paper's file needs, to be drawn before it is written. */
function drawingsOf(versions: readonly PaperVersion[], sheet: Sheet): { svg: string; width: number; height: number }[] {
  const out: { svg: string; width: number; height: number }[] = [];
  for (const { paper } of versions) {
    for (const part of paper.parts) {
      if (part.kind === 'dates') for (const mark of new Set(part.rows.flatMap((r) => (r.mark ? [r.mark] : [])))) out.push({ svg: MARKS[mark], width: MARK, height: MARK });
      if (part.kind === 'pieces') for (const p of part.pieces) if (p.kind === 'chart') out.push(drawReportChart(p.chart, sheet.halves === 2 ? CHART_WIDTH.pageColumn : CHART_WIDTH.page, paper.language));
    }
  }
  return out;
}

function stylesOf(sheet: Sheet) {
  const letters = (size: number, more: { bold?: boolean; color?: string } = {}) => ({ size: halfPoints(size), sizeComplexScript: halfPoints(size), bold: more.bold ?? false, boldComplexScript: more.bold ?? false, italics: false, color: more.color ?? INK });
  const own = (id: Style, size: number, more: Parameters<typeof letters>[1] = {}) => ({ id, name: STYLES[id], basedOn: 'Normal', quickFormat: true, run: letters(size, more) });
  return {
    default: {
      document: {
        run: { font: { ascii: 'Inter', hAnsi: 'Inter', eastAsia: 'Inter', cs: 'IBM Plex Sans Arabic' }, language: { value: 'en-GB', bidirectional: 'ar-SA' }, ...letters(sheet.text) },
      },
      heading1: { run: letters(sheet.text, { bold: true }) },
      heading2: { run: letters(sheet.heading, { bold: true }) },
      heading3: { run: letters(sheet.text, { color: MUTE }) },
    },
    paragraphStyles: [
      own('opening', sheet.head, { bold: true }),
      own('sub', sheet.sub),
      own('fact', sheet.fact, { bold: true }),
      own('cols', sheet.cols, { color: MUTE }),
      own('quiet', sheet.text, { color: MUTE }),
      own('point', sheet.text),
      own('foot', sheet.foot, { color: MUTE }),
    ],
  };
}

/** The file. `one`: it must be a single page. */
export async function paperDocx(versions: readonly PaperVersion[], dress: PaperDress, one: boolean, pdf: PdfRenderer): Promise<Buffer> {
  const { sheet, single } = wordSheetFor(versions.map((v) => v.paper), one);
  const drawings = new Map<string, Uint8Array>();
  for (const d of drawingsOf(versions, sheet)) if (!drawings.has(d.svg)) drawings.set(d.svg, new Uint8Array(await pdf.png(d.svg, d.width, d.height)));

  const [first, second] = versions.map((v) => new Half(v, sheet, dress, drawings, !single));
  const across = sheet.width - 2 * sheet.side;
  const made = (v: PaperVersion) => messages(v.paper.language).exports.preparedWith;
  const end = () => new Paragraph({ spacing: { before: 0, after: 0, line: 20, lineRule: LineRuleType.EXACT }, children: [] });
  /** Word wants a line after a table that ends a cell or the paper. */
  const closed = (children: readonly Child[]): Child[] => (children.at(-1) instanceof Table || children.length === 0 ? [...children, end()] : [...children]);

  let body: Child[];
  if (second) {
    // English and Arabic side by side, each part level with its other half and read after it.
    const [left, right] = [first!.groups(), second.groups()];
    const cell = (children: readonly Child[], width: number) =>
      new TableCell({ width: { size: twips(width), type: WidthType.DXA }, margins: { top: 0, bottom: 0, left: 0, right: 0 }, borders: { top: NONE, bottom: NONE, left: NONE, right: NONE }, children: closed(children) });
    const widths = [columnOf(sheet), sheet.between, columnOf(sheet)];
    const none: Group = { heading: null, under: 0, children: [], short: true };
    body = [];
    let rows: TableRow[] = [];
    const set = () => {
      if (rows.length)
        body.push(
          new Table({
            width: { size: twips(across), type: WidthType.DXA },
            columnWidths: widths.map(twips),
            layout: TableLayoutType.FIXED,
            margins: { marginUnitType: WidthType.DXA, top: 0, bottom: 0, left: 0, right: 0 },
            borders: { top: NONE, bottom: NONE, left: NONE, right: NONE, insideHorizontal: NONE, insideVertical: NONE },
            rows,
          }),
        );
      rows = [];
    };
    for (let i = 0; i < Math.max(left.length, right.length); i++) {
      const [l, r] = [left[i] ?? none, right[i] ?? none];
      if (l.heading !== null || r.heading !== null) {
        set();
        const under = Math.max(l.under, r.under);
        body.push(...(l.heading === null ? second.heading(r.heading!, under) : first!.heading(l.heading, under, r.heading === null ? null : { half: second, words: r.heading })));
      }
      rows.push(new TableRow({ cantSplit: l.short && r.short, children: [cell(l.children, widths[0]!), cell([], widths[1]!), cell(r.children, widths[2]!)] }));
    }
    set();
  } else body = first!.groups().flatMap((g) => [...(g.heading === null ? [] : first!.heading(g.heading, g.under)), ...g.children]);

  const feet = second
    ? [...first!.foot(versions[0]!.approved, null, !single).slice(0, 1), ...(single ? [] : first!.foot(null, null, true).slice(1)), ...second.foot(versions[1]!.approved, null, false).slice(0, 1)]
    : first!.foot(versions[0]!.approved, made(versions[0]!), !single);
  // The foot stands in the margin, as high over the sheet's edge as it is printed.
  const footHeight = 6.3 + (sheet.foot * 25.4 * WORD_LEADING.ar.text) / 72 + (dress.footer ? dress.footer.split('\n').length * 4.4 : 0);
  const title = versions.map((v) => v.paper.title).join(' · ');
  const document = new Document({
    creator: 'Almodeer',
    title,
    features: { updateFields: false },
    fonts: (['latin', 'arabic'] as const).map((script) => ({ name: script === 'latin' ? 'Inter' : 'IBM Plex Sans Arabic', data: letterFile(script, 400), bold: letterFile(script, 700) })),
    styles: stylesOf(sheet),
    numbering: { config: [{ reference: 'points', levels: [{ level: 0, format: LevelFormat.BULLET, text: '–', alignment: AlignmentType.START }] }] },
    sections: [
      {
        properties: {
          page: {
            // Word turns a sheet across by itself: it is given as it stands upright.
            size: { width: twips(Math.min(sheet.width, sheet.height)), height: twips(Math.max(sheet.width, sheet.height)), orientation: second ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT },
            margin: { top: twips(sheet.top), bottom: twips(sheet.bottom + footHeight), left: twips(sheet.side), right: twips(sheet.side), header: twips(8), footer: twips(sheet.bottom) },
          },
        },
        ...(dress.header ? { headers: { default: new Header({ children: first!.running(dress.header) }) } } : {}),
        footers: { default: new Footer({ children: [first!.footTable(feet, across, title), ...(dress.footer ? first!.running(dress.footer) : [end()])] }) },
        children: closed([first!.letterhead(dress, across), ...(second ? [end()] : []), ...body]),
      },
    ],
  });
  return Packer.toBuffer(document);
}
