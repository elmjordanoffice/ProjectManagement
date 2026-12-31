/**
 * A report's paper as slides (docs/reports-and-sponsor.md sections 12.4 and 12.7): what its opening says large on the first, the line of
 * dates on a slide of its own, and the other parts together, as many to a slide as it holds. In both languages each slide has the two
 * side by side, row beside row.
 *
 * Its letters are Arial, which every program that opens slides has in both alphabets: a file of slides has no sure way to bring its own.
 * Every slide has a title that PowerPoint lists it by, every table a name and a description of its columns, and the line that joins the
 * dates is drawn for the eye alone.
 */
import { type PptxBox, type PptxCell, type PptxEdge, type PptxImage, type PptxParagraph, type PptxShape, type PptxSlide, type PptxTable, SLIDE, writePptx } from '@almodeer/documents';
import type { PaperPart, PaperPiece, PaperRow, ReportPaper } from '@almodeer/domain';
import { interpolate, messages, onPaperWords, type Locale } from '@almodeer/i18n';
import { columnsFor, inTwo, linesIn, lineWidth } from '../../reports/measure';
import { accentForHeadings, officeSvg, type PdfRenderer } from '../render';
import { CHART_WIDTH, drawReportChart } from '../reportCharts';
import type { PaperDress } from './html';
import { heldRuns } from './runs';
import { onSlides, paperCharts, type PaperVersion } from './versions';

const INK = '111113';
const MUTE = '5F5F66';
const HAIR = 'DCDCE0';
const PAPER = 'FFFFFF';
const LATE = 'B3261E';
const FONTS = { latin: 'Arial', complex: 'Arial' };

const PX_PER_POINT = 96 / 72;
const PX_PER_MM = 96 / 25.4;
/** A line's height, of its letters' size, the same for both alphabets so that a row of both is level. */
const LEAD = 1.36;
const HEAD_LEAD = 1.24;

const SIDE = (SLIDE.width - CHART_WIDTH.slide) / 2;
const BETWEEN = CHART_WIDTH.slide - 2 * CHART_WIDTH.slideColumn;
const LETTERHEAD = { y: 40, height: 38 };
const TOP = 112;
const BOTTOM = 624;
const FOOT = { rule: 644, y: 654, height: 26 };
const ROOM = BOTTOM - TOP;

/** Letters in points, and room in pixels. */
interface Size {
  text: number;
  quiet: number;
  cols: number;
  heading: number;
  title: number;
  head: number;
  sub: number;
  fact: number;
  foot: number;
  /** The column of days, how far the names stand in from the line of dates, the room at a column's end, over and under a row's words, and over a part. */
  days: number;
  line: number;
  gap: number;
  row: number;
  part: number;
}
const WHOLE: Size = { text: 18, quiet: 16, cols: 12, heading: 27, title: 18, head: 42, sub: 21, fact: 30, foot: 11, days: 216, line: 38, gap: 28, row: 12, part: 40 };
const HALF: Size = { text: 13, quiet: 12, cols: 10.5, heading: 19, title: 13, head: 25, sub: 15, fact: 18, foot: 10.5, days: 130, line: 24, gap: 16, row: 9, part: 28 };
/** Up to so many things to say are said large: twice as large as the rest, a step less where a name would take a third line, and less again until all of it fits. */
const FEW = 3;
const LARGER = [
  { by: 2, lines: 2 },
  { by: 1.65, lines: 3 },
  { by: 1.35, lines: 3 },
] as const;
const smaller = (size: Size, by: number): Size => ({ ...(Object.fromEntries(Object.entries(size).map(([key, n]) => [key, n * by])) as unknown as Size), foot: size.foot });

/** The rows by so much larger, under a heading that stays as it is on every slide. */
const larger = (size: Size, by: number): Size => ({ ...smaller(size, by), heading: size.heading, cols: size.cols * ((1 + by) / 2), part: size.part });

/** A box is a little higher than its words, so that no program sets them smaller to fit. */
const SPARE = 8;

const hair: PptxEdge = { color: HAIR, weight: 0.75 };

/** Words in a box of their own: how far in it starts and how wide it is, on its half of the slide. */
interface Words {
  at: number;
  width: number;
  paragraphs: PptxParagraph[];
}
type TableOf = Pick<PptxTable, 'name' | 'description' | 'widths'> & { head: Row | null; line: { at: number; size: number } | null };
interface Row {
  height: number;
  cells: PptxCell[];
  mark?: { is: NonNullable<PaperRow['mark']>; at: number };
  /** The line across at the report's own day. */
  now?: true;
}
/** What holds together on one slide: a row of a table, words, or a picture. */
type Piece = { height: number } & ({ kind: 'row'; table: TableOf; row: Row } | { kind: 'words'; words: Words[]; rule: PptxEdge | null; over: number } | { kind: 'picture'; image: PptxImage });
interface PartOf {
  heading: string;
  lead: PptxParagraph | null;
  pieces: Piece[];
}
/** The same piece in each language, or in the one there is. */
type Unit = (Piece | null)[];
interface Group {
  /** Each language's heading; none over what is said in passing. */
  headings: string[];
  leads: (PptxParagraph | null)[];
  units: Unit[];
}

/** How wide words are in Arial, in pixels: a little narrower than the printed paper's letters, and in Arabic taken wider, for each program sets those in its own. */
const wide = (text: string, points: number, bold = false): number => lineWidth(text, points, bold) * PX_PER_MM * letters(text);
const letters = (text: string) => (/[\u0600-\u06ff]/.test(text) ? 1.1 : 0.98);
const lines = (text: string, room: number, points: number, bold = false): number => linesIn(text.replaceAll('\u2002', ' '), room / PX_PER_MM / letters(text), points, bold);

/** How many things a part says one under another: its rows, what stands under one, and how many more there are. What isn't a list says too much. */
const saidIn = (part: PaperPart): number => {
  if (part.kind === 'facts') return Infinity;
  if (part.kind === 'pieces') return part.pieces.every((p) => p.kind === 'line') ? part.pieces.length : Infinity;
  return part.rows.length + part.rows.filter((r) => r.note).length + (part.more ? 1 : 0) + (part.kind === 'dates' && part.fold ? 1 : 0);
};

const heightOf = (unit: Unit): number => Math.max(0, ...unit.map((p) => p?.height ?? 0));
const headsOf = (unit: Unit): (TableOf | null)[] => unit.map((p) => (p?.kind === 'row' ? p.table : null));
/** The head that a unit's tables start with, when they start with it. */
const headHeight = (unit: Unit, before: Unit | undefined): number =>
  Math.max(0, ...headsOf(unit).map((table, i) => (table?.head && (!before || headsOf(before)[i] !== table) ? table.head.height : 0)));

/** One language of a paper, on its half of the slides or on all of each. */
class Half {
  readonly paper: ReportPaper;
  readonly language: Locale;
  readonly rtl: boolean;
  readonly width: number;
  private readonly accent: string;
  private readonly accentWords: string;

  constructor(
    readonly version: PaperVersion,
    private readonly x: number,
    readonly whole: boolean,
    private readonly dress: PaperDress,
    private readonly pictures: ReadonlyMap<string, Uint8Array>,
  ) {
    this.paper = version.paper;
    this.language = version.paper.language;
    this.rtl = this.language === 'ar';
    this.width = whole ? CHART_WIDTH.slide : CHART_WIDTH.slideColumn;
    this.accent = dress.accent ?? INK;
    this.accentWords = dress.accent && accentForHeadings(dress.accent) ? dress.accent : INK;
  }

  /** A box on this half, from its reading start. */
  box(at: number, y: number, width: number, height: number): PptxBox {
    return { x: this.rtl ? this.x + this.width - at - width : this.x + at, y, width, height };
  }

  words(text: string, size: number, look: Partial<PptxParagraph> = {}): PptxParagraph {
    return { runs: heldRuns(text, this.rtl ? 'rtl' : 'ltr'), rtl: this.rtl, size, color: INK, line: size * LEAD, ...look };
  }

  /** The height of a paragraph in a width, in pixels. */
  height(p: PptxParagraph, width: number): number {
    const count = lines(p.runs.map((r) => r.text).join(''), width - ((p.indent ?? 0) + (p.bullet ? 18 : 0)) * PX_PER_POINT, p.size!, p.bold ?? p.runs.some((r) => r.bold));
    return (count * p.line! + (p.before ?? 0) + (p.after ?? 0)) * PX_PER_POINT;
  }
  tall(paragraphs: readonly PptxParagraph[], width: number): number {
    return paragraphs.reduce((sum, p) => sum + this.height(p, width), 0);
  }

  heading(text: string, size: Size): PptxParagraph {
    return this.words(text, size.heading, { bold: true, line: size.heading * HEAD_LEAD });
  }

  private cell(paragraphs: PptxParagraph[], top: PptxEdge | undefined, pad: readonly [number, number], anchor?: 'bottom'): PptxCell {
    return { paragraphs, pad: { x: 0, top: pad[0], bottom: pad[1] }, ...(top ? { top } : {}), ...(anchor ? { anchor } : {}) };
  }

  /** The cells of a row side by side, as high as the highest needs. */
  private row(cells: readonly PptxParagraph[][], widths: readonly number[], { top, pad, anchor }: { top?: PptxEdge; pad: readonly [number, number]; anchor?: 'bottom' }): Row {
    return { cells: cells.map((c) => this.cell(c, top, pad, anchor)), height: pad[0] + pad[1] + Math.max(...cells.map((c, i) => this.tall(c, widths[i]!))) };
  }

  /** What a table's columns hold, by their heads. */
  private said(heads: readonly string[]): string {
    return heads.join(this.rtl ? '؛ ' : '; ');
  }

  private rows(part: Extract<PaperPart, { kind: 'dates' | 'rows' }>, size: Size): Piece[] {
    const dates = part.kind === 'dates' ? part : null;
    const inset = (dates ? size.line : 0) / PX_PER_POINT;
    const most = Math.max(0, ...part.rows.map((r) => wide(r.end?.text ?? '', size.text)));
    const headWidth = part.cols.quiet ? 0 : wide(part.cols.end, size.cols) * 1.06;
    const end = most ? Math.min(this.width * (this.whole ? 0.3 : 0.36), Math.max(most, headWidth > this.width * 0.16 ? headWidth * 0.62 : headWidth)) + size.gap : 0;
    const widths = [size.days, this.width - size.days - end, ...(end ? [end] : [])];
    const pad = [size.row, size.row] as const;
    const colHead = (text: string, look: Partial<PptxParagraph> = {}) => this.words(text, size.cols, { color: MUTE, ...look });
    const heads = [part.cols.day, part.cols.name, ...(end ? [part.cols.end] : [])];
    const table: TableOf = {
      name: part.heading,
      description: this.said(heads),
      widths,
      line: dates && part.rows.some((r) => r.mark) ? { at: size.days, size: size.text } : null,
      head: part.cols.quiet
        ? null
        : this.row([[colHead(part.cols.day)], [colHead(part.cols.name, { indent: inset })], ...(end ? [inTwo(part.cols.end, (end - size.gap) / PX_PER_MM, size.cols).split('\n').map((l) => colHead(l, { align: 'end' }))] : [])], widths, { pad: [0, size.row * 0.5], anchor: 'bottom' }),
    };
    const out: Piece[] = [];
    const push = (row: Row) => out.push({ kind: 'row', table, row, height: row.height });
    const now = () => {
      const look = { color: this.accentWords };
      const words = this.words(dates!.now.words, size.cols * 1.08, { ...look, align: 'end' });
      const cells = [[this.words(dates!.now.day, size.cols * 1.08, { ...look, bold: true })], ...(end ? [[this.words('', size.cols)], [words]] : [[words]])];
      push({ ...this.row(cells, widths, { top: { color: this.accent, weight: 1.75 }, pad: [size.row * 0.35, size.row * 0.35] }), now: true });
    };
    part.rows.forEach((r, i) => {
      if (dates?.fold?.before === i) push(this.row([[this.words('', size.quiet)], [this.words(dates.fold.words, size.quiet, { color: MUTE, indent: inset })], ...(end ? [[this.words('', size.quiet)]] : [])], widths, { top: hair, pad }));
      if (dates?.now.before === i) now();
      const name = this.words(r.name, size.text, { bold: true, indent: inset });
      const state = r.state ? [{ text: '\u2002', rtl: this.rtl, bold: false }, ...heldRuns(this.held(r.state.text, size), this.rtl ? 'rtl' : 'ltr').map((x) => ({ ...x, bold: false }))] : [];
      const cells = [
        [this.words(r.day.text, size.text, { bold: true, ...(r.dayIs === 'passed' ? { color: LATE } : r.dayIs === 'none' ? { color: MUTE } : {}) })],
        [{ ...name, runs: [...name.runs, ...state] }, ...(r.note ? [this.words(r.note.text, size.quiet, { color: MUTE, indent: inset, before: 2 })] : [])],
        ...(end ? [(r.end?.text ?? '').split('\n').map((line) => this.words(line, size.text, { color: MUTE, align: 'end' }))] : []),
      ];
      const row = this.row(cells, widths, { ...(dates?.now.before === i ? {} : { top: hair }), pad });
      push(r.mark && dates ? { ...row, mark: { is: r.mark, at: size.row + (size.text * LEAD * PX_PER_POINT) / 2 } } : row);
    });
    if (dates && dates.now.before >= part.rows.length) now();
    if (part.more) out.push(this.text([this.words(part.more, size.quiet, { color: MUTE })], { at: size.days, pad: size.row }));
    return out;
  }

  /** Words that go to the next line together, unless they need more of it than a name leaves. */
  private held(text: string, size: Size): string {
    return wide(text, size.text) < (this.width - size.days) * 0.5 ? text.replaceAll(' ', '\u00a0') : text;
  }

  /** Words by themselves, `at` as far in as they start, with room over them and under them. */
  private text(paragraphs: PptxParagraph[], { at = 0, pad = 0, over = pad, rule = null }: { at?: number; pad?: number; over?: number; rule?: PptxEdge | null } = {}): Piece {
    return { kind: 'words', words: [{ at, width: this.width - at, paragraphs }], rule, over, height: this.tall(paragraphs, this.width - at) + over + pad };
  }

  /** Two facts beside each other, each under its own name, an odd one first by itself. */
  private facts(part: Extract<PaperPart, { kind: 'facts' }>, size: Size): Piece[] {
    const odd = part.facts.length % 2;
    const pairs = [...(odd ? [part.facts.slice(0, 1)] : []), ...Array.from({ length: (part.facts.length - odd) / 2 }, (_, i) => part.facts.slice(odd + 2 * i, odd + 2 * i + 2))];
    return pairs.map((facts, i): Piece => {
      const width = facts.length === 1 ? this.width : (this.width - size.gap) / 2;
      // The two are set in one size, in which the longer has its line whole.
      const sizes = [size.fact, size.fact * 0.92, size.fact * 0.84, size.fact * 0.76];
      const large = sizes.find((s) => facts.every((f) => lines(f.value.text, width, s, true) === 1)) ?? sizes.at(-1)!;
      const words = facts.map(
        (f, n): Words => ({
          at: n * (width + size.gap),
          width,
          paragraphs: [
            this.words(f.label, size.quiet, { color: MUTE }),
            this.words(f.value.text, large, { bold: true, line: large * HEAD_LEAD, before: 2, after: 5 }),
            ...(f.note ? [this.words(f.note.text, size.quiet, { color: MUTE })] : []),
          ],
        }),
      );
      return { kind: 'words', words, rule: i === 0 ? { color: INK, weight: 1 } : null, over: size.row, height: Math.max(...words.map((w) => this.tall(w.paragraphs, w.width))) + 2 * size.row };
    });
  }

  private piece(p: PaperPiece, part: PaperPart, size: Size): Piece[] {
    const pad = [size.row * 0.8, size.row * 0.8] as const;
    switch (p.kind) {
      case 'line': {
        const words = this.words(p.words.text, size.text);
        const lead = p.lead ? heldRuns(p.lead, this.rtl ? 'rtl' : 'ltr').map((r) => ({ ...r, bold: true })) : [];
        return [this.text([{ ...words, runs: [...lead, ...words.runs] }], { rule: hair, pad: pad[0] })];
      }
      case 'figures': {
        const widths = [this.width * 0.45, this.width * 0.55];
        const table: TableOf = { name: part.heading, widths, line: null, head: null };
        return p.rows.map((f): Piece => {
          const row = this.row([[this.words(f.label, size.text, { color: MUTE })], [this.words(f.value.text, size.text, { bold: true, align: 'end' }), ...(f.note ? [this.words(f.note, size.quiet, { color: MUTE, align: 'end' })] : [])]], widths, { top: hair, pad });
          return { kind: 'row', table, row, height: row.height };
        });
      }
      case 'table': {
        const letters = p.header.length > 6 ? size.quiet * 0.86 : size.quiet;
        const gap = size.gap * 0.7;
        const widths = columnsFor(p.header, p.rows, this.width / PX_PER_MM, letters, gap / PX_PER_MM).map((w) => w * PX_PER_MM);
        // Words turn to the next line a little before their column ends, so that two columns never touch.
        const cell = (text: string, look: Partial<PptxParagraph>) => [this.words(text, letters, look)];
        const row = (cells: readonly string[], look: (c: number) => Partial<PptxParagraph>, how: Parameters<Half['row']>[2]): Row => {
          const set = p.header.map((_, c) => cell(cells[c] ?? '', look(c)));
          const made = this.row(set, widths, how);
          return { ...made, height: how.pad[0] + how.pad[1] + Math.max(...set.map((c, i) => this.tall(c, widths[i]! - gap))), cells: made.cells.map((c) => ({ ...c, pad: { ...c.pad, x: gap / 2 } })) };
        };
        const table: TableOf = {
          name: p.title ?? part.heading,
          description: this.said(p.header),
          widths,
          line: null,
          head: row(p.header, () => ({ color: MUTE, size: size.cols, line: size.cols * LEAD }), { pad: [0, size.row * 0.5], anchor: 'bottom' }),
        };
        const rows = p.rows.map((r): Piece => {
          const made = row(r, (c) => (c === 0 ? {} : { color: MUTE }), { top: hair, pad });
          return { kind: 'row', table, row: made, height: made.height };
        });
        return [...(p.title ? [this.text([this.words(p.title, size.text, { bold: true })], { pad: size.row })] : []), ...rows];
      }
      case 'chart': {
        const drawn = drawReportChart(p.chart, this.width, this.language);
        const scale = Math.min(1, 390 / drawn.height);
        return [{ kind: 'picture', image: { svg: officeSvg(drawn.svg), png: this.pictures.get(drawn.svg)!, width: drawn.width * scale, height: drawn.height * scale, alt: p.chart.alt }, height: drawn.height * scale + size.row }];
      }
    }
  }

  /** The most lines that a name takes in these pieces. */
  winds(pieces: readonly Piece[]): number {
    return Math.max(0, ...pieces.flatMap((p) => (p.kind === 'row' && p.row.cells[1] ? [this.height(p.row.cells[1].paragraphs[0]!, p.table.widths[1]!) / (p.row.cells[1].paragraphs[0]!.line! * PX_PER_POINT)] : [])));
  }

  /** The widest day that stands in these parts, or on any of its slides. */
  days(size: Size, parts: readonly PaperPart[] = this.paper.parts): number {
    return Math.max(0, ...parts.flatMap((p) => (p.kind === 'dates' || p.kind === 'rows' ? p.rows : [])).map((r) => wide(r.day.text, size.text, true)));
  }

  part(part: PaperPart, size: Size): PartOf {
    const lead = part.lead ? this.words(part.lead, size.text, { after: 4 }) : null;
    const pieces = part.kind === 'facts' ? this.facts(part, size) : part.kind === 'pieces' ? part.pieces.flatMap((p) => this.piece(p, part, size)) : this.rows(part, size);
    return { heading: part.heading, lead, pieces };
  }

  /** What is said in passing at the end, and where the figures come from. */
  last(size: Size): Piece[] {
    return [
      ...this.paper.quiet.map((q) => this.text([this.words(q.words.text, size.quiet, { color: MUTE })], { pad: size.row * 0.4 })),
      ...this.paper.notes.map((n) => this.text([this.words(n, size.cols, { color: MUTE })], { pad: size.row * 0.3 })),
    ];
  }

  /** What the first slide says under its title. */
  opening(size: Size): Piece[] {
    const { paper } = this;
    return [
      ...[paper.period, paper.to].filter((t): t is string => !!t).map((t) => this.text([this.words(t, size.title, { color: MUTE })])),
      ...(paper.corrected ? [this.text([this.words(paper.corrected, size.title, { bold: true })])] : []),
      ...(paper.head ? [this.text([this.words(paper.head, size.head, { bold: true, line: size.head * (this.whole && !this.rtl ? HEAD_LEAD : 1.36) })], { pad: size.head * 0.15, over: size.head * 0.6 })] : []),
      ...(paper.sub ? [this.text([this.words(paper.sub, size.sub)], { over: size.sub * 0.6 })] : []),
      ...paper.points.map((p, i) => this.text([this.words(p, size.text, { bullet: true })], { over: i === 0 ? size.text * 1.3 : size.text * 0.5 })),
    ];
  }

  /** Draws the pieces it is given from `y` down, each as high as its unit. */
  draw(units: readonly Unit[], half: number, y: number): PptxShape[] {
    const shapes: PptxShape[] = [];
    let open: { table: TableOf; y: number; rows: { row: Row; height: number }[]; first: number } | null = null;
    const close = () => {
      if (!open) return;
      const { table, rows } = open;
      const head = rows[0]!.row === table.head;
      // Its columns stand as they are seen, from the left: only PowerPoint itself turns a table that says it runs from the right,
      // and in every other program the days would stand at its wrong end.
      const seen = <T>(cells: readonly T[]): T[] => (this.rtl ? cells.toReversed() : [...cells]);
      shapes.push({
        kind: 'table',
        x: this.x,
        y: open.y,
        table: { name: table.name, ...(table.description ? { description: table.description } : {}), widths: seen(table.widths), head, rows: rows.map((r) => ({ height: r.height, cells: seen(r.row.cells) })), rtl: false },
      });
      if (table.line) shapes.push(...this.marks(table.line, open.y, rows));
      open = null;
    };
    units.forEach((unit, i) => {
      const height = heightOf(unit);
      const p = unit[half];
      const head = headHeight(unit, units[i - 1]);
      if (p?.kind === 'row') {
        if (open?.table !== p.table) {
          close();
          open = { table: p.table, y, rows: p.table.head ? [{ row: p.table.head, height: head }] : [], first: i };
          if (!p.table.head) open.y += head;
        }
        open!.rows.push({ row: p.row, height });
      } else {
        close();
        if (p?.kind === 'words') {
          if (p.rule) shapes.push({ kind: 'drawing', name: 'Line', marks: [{ shape: 'line', box: this.box(0, y, this.width, 0), edge: p.rule }] });
          for (const w of p.words) shapes.push({ kind: 'text', box: this.box(w.at, y + p.over, w.width, Math.max(height - p.over, this.tall(w.paragraphs, w.width) + SPARE)), paragraphs: w.paragraphs });
        } else if (p) shapes.push({ kind: 'image', box: this.box(0, y, this.width, p.height), image: p.image, end: this.rtl });
      }
      y += head + height;
    });
    close();
    return shapes;
  }

  /** The line of dates: a diamond for each milestone, filled once it is done, a circle for the rest, and the line that joins them, darker up to the report's own day. */
  private marks({ at, size }: { at: number; size: number }, y: number, rows: readonly { row: Row; height: number }[]): PptxShape[] {
    const side = size * PX_PER_POINT * 0.72;
    const found: { is: NonNullable<PaperRow['mark']>; y: number }[] = [];
    let now: number | null = null;
    for (const { row, height } of rows) {
      if (row.now) now = y;
      if (row.mark) found.push({ is: row.mark.is, y: y + row.mark.at });
      y += height;
    }
    if (found.length === 0) return [];
    const [first, last] = [found[0]!.y, found.at(-1)!.y];
    const turn = now === null ? first : Math.min(Math.max(now, first), last);
    const line = (from: number, to: number, edge: PptxEdge) => (to - from > 1 ? [{ shape: 'line' as const, box: this.box(at + side / 2, from, 0, to - from), edge }] : []);
    return [
      {
        kind: 'drawing',
        name: this.paper.language === 'ar' ? 'خط المواعيد' : 'Line of dates',
        marks: [
          ...line(first, turn, { color: INK, weight: 1.25 }),
          ...line(turn, last, { color: 'BDBDC4', weight: 1.25 }),
          ...found.map(({ is, y: middle }) => ({ shape: is === 'dot' ? ('ellipse' as const) : ('diamond' as const), box: is === 'dot' ? this.box(at + side * 0.14, middle - side * 0.36, side * 0.72, side * 0.72) : this.box(at, middle - side / 2, side, side), fill: is === 'done' ? INK : PAPER, edge: { color: INK, weight: 1.5 } })),
        ],
      },
    ];
  }

  /** Whose slides they are and for which project, over every one of them. */
  letterhead(whole: PptxBox): PptxShape[] {
    const { logo, organisation, project } = this.dress;
    const [start, end] = this.rtl ? [whole.x + whole.width * 0.55, whole.x] : [whole.x, whole.x + whole.width * 0.45];
    const scale = logo ? Math.min(whole.height / logo.height, 220 / logo.width) : 1;
    const image = logo ? { svg: null, png: logo.data, width: logo.width * scale, height: logo.height * scale, alt: logo.alt } : null;
    return [
      image
        ? { kind: 'image', box: { x: start, y: whole.y + (whole.height - image.height) / 2, width: whole.width * 0.45, height: image.height }, image, end: this.rtl }
        : { kind: 'text', box: { x: start, y: whole.y, width: whole.width * 0.45, height: whole.height }, paragraphs: [this.words(organisation, 13, { bold: true })], anchor: 'middle' },
      { kind: 'text', box: { x: end, y: whole.y, width: whole.width * 0.55, height: whole.height }, paragraphs: [this.words(project, 13, { color: MUTE, align: 'end' })], anchor: 'middle' },
    ];
  }

  /** "2 of 3", the first number the slide's own. */
  number(n: number, of: number, look: Partial<PptxParagraph>): PptxParagraph {
    const runs = onPaperWords(this.language)
      .page.split(/\{(pages?)\}/)
      .filter(Boolean)
      .map((w) => (w === 'page' ? { text: String(n), rtl: false, number: true } : { text: w === 'pages' ? String(of) : w, rtl: this.rtl && w !== 'pages' }));
    return this.words('', WHOLE.foot, { ...look, runs });
  }
}

/** Every drawing the slides need, to be drawn before they are written. */
const drawingsOf = (versions: readonly PaperVersion[]) => versions.flatMap(({ paper }) => paperCharts(paper).map((c) => drawReportChart(c, versions.length > 1 ? CHART_WIDTH.slideColumn : CHART_WIDTH.slide, paper.language)));

/** The slides of a paper: `pdf` draws the pictures. */
export async function paperPptx(papers: readonly PaperVersion[], dress: PaperDress, pdf: PdfRenderer): Promise<Uint8Array> {
  const versions = papers.map(onSlides);
  const pictures = new Map<string, Uint8Array>();
  for (const d of drawingsOf(versions)) if (!pictures.has(d.svg)) pictures.set(d.svg, new Uint8Array(await pdf.png(d.svg, d.width, d.height)));
  const halves = versions.map((v, i) => new Half(v, SIDE + i * (CHART_WIDTH.slideColumn + BETWEEN), versions.length === 1, dress, pictures));
  const opening = openingSlides(halves);
  const slides = [...opening.slides, ...contentSlides(halves, opening.at)];
  return writePptx({
    title: versions.map((v) => v.paper.title).join(' · '),
    ...(dress.accent ? { accent: dress.accent } : {}),
    fonts: FONTS,
    rtl: halves.every((h) => h.rtl),
    slides: slides.map((slide, i) => dressed(slide, halves, dress, i + 1, slides.length)),
  });
}

/** Pieces of two languages side by side, one beside the other in the order they come. */
const beside = (pieces: readonly (readonly Piece[])[]): Unit[] => Array.from({ length: Math.max(...pieces.map((p) => p.length)) }, (_, i) => pieces.map((p) => p[i] ?? null));

/** The first slide: the paper's title over what it opens with, in letters as large as its words leave room for; and where its headline starts. */
function openingSlides(halves: readonly Half[]): { slides: PptxSlide[]; at: number } {
  const base = halves[0]!.whole ? WHOLE : HALF;
  const large = halves.some((h) => h.paper.head) ? 1 : 1.9;
  const at = (by: number) => {
    const size = smaller(base, by);
    const titles = halves.map((h) => h.words(h.paper.title, size.title * large, { bold: true }));
    const top = Math.max(...halves.map((h, i) => h.height(titles[i]!, h.width))) + 4;
    const units = beside(halves.map((h) => h.opening(size)));
    return { size, titles, top, units, height: top + units.reduce((sum, u) => sum + heightOf(u), 0) };
  };
  const ways = [1, 0.9, 0.8, 0.7, 0.62].map(at);
  const { size, titles, top, units, height } = ways.find((w) => w.height <= ROOM) ?? ways.at(-1)!;
  // A little over the middle, where the eye looks for it.
  const y = TOP + Math.max(0, (ROOM - height) * 0.42);
  let fitting = 0;
  for (let used = top; fitting < units.length && (fitting === 0 || used + heightOf(units[fitting]!) <= ROOM); fitting++) used += heightOf(units[fitting]!);
  const [first, ...others] = halves;
  const box = (h: Half) => h.box(0, y, h.width, top);
  const slide: PptxSlide = {
    title: { paragraph: titles[0]!, box: box(first!) },
    shapes: [
      ...first!.draw(units.slice(0, fitting), 0, y + top),
      ...others.flatMap((h, i): PptxShape[] => [{ kind: 'text', box: box(h), paragraphs: [titles[i + 1]!] }, ...h.draw(units.slice(0, fitting), i + 1, y + top)]),
    ],
  };
  const over = halves[0]!.paper.head ? [halves[0]!.paper.period, halves[0]!.paper.to, halves[0]!.paper.corrected].filter(Boolean).length : 0;
  const starts = y + (halves[0]!.paper.head ? top + units.slice(0, over).reduce((sum, u) => sum + heightOf(u), 0) + size.head * 0.6 : 0);
  // What it has no room for goes on to a slide of its own.
  return { at: starts, slides: fitting < units.length ? [slide, ...cut({ headings: halves.map((h) => h.paper.title), leads: halves.map(() => null), units: units.slice(fitting) }, halves, size, true).map((g) => slideOf([g], halves, size))] : [slide] };
}

/** A piece without the rule over it, which stands somewhere else. */
const unruled = (p: Piece | null): Piece | null => {
  if (p?.kind === 'words') return { ...p, rule: null };
  if (p?.kind !== 'row' || p.table.head) return p;
  return { ...p, row: { ...p.row, cells: p.row.cells.map(({ top: _, ...cell }) => cell) } };
};

/** A group's heading and what is said of it before its rows, in pixels. */
const overOf = (g: Pick<Group, 'headings' | 'leads'>, halves: readonly Half[], size: Size): number =>
  g.headings.length === 0 ? 0 : Math.max(...halves.map((h, i) => h.height(h.heading(g.headings[i]!, size), h.width) + (g.leads[i] ? h.height(g.leads[i]!, h.width) : 0))) + size.row;
const bodyOf = (units: readonly Unit[]): number => units.reduce((sum, u, i) => sum + headHeight(u, units[i - 1]) + heightOf(u), 0);
const groupHeight = (g: Group, halves: readonly Half[], size: Size): number => overOf(g, halves, size) + bodyOf(g.units);

/** A group on as many slides as it needs, between its rows; each but the first says that it goes on. */
function cut(group: Group, halves: readonly Half[], size: Size, goesOn = false): Group[] {
  const on = (g: Pick<Group, 'headings' | 'leads'>) => ({ headings: g.headings.map((title, i) => interpolate(messages(halves[i]!.language).reportFiles.continued, { title })), leads: g.leads.map(() => null) });
  const out: Group[] = [];
  let left = group.units;
  let over: Pick<Group, 'headings' | 'leads'> = goesOn ? on(group) : group;
  while (left.length > 0) {
    let n = 1;
    while (n < left.length && overOf(over, halves, size) + bodyOf(left.slice(0, n + 1)) <= ROOM) n += 1;
    // One row alone isn't sent to the next slide.
    if (left.length - n === 1 && n > 2) n -= 1;
    out.push({ headings: over.headings, leads: over.leads, units: left.slice(0, n) });
    left = left.slice(n);
    over = on(group);
  }
  return out;
}

/** The slides after the first, whose headline starts at `from`. */
function contentSlides(halves: readonly Half[], from: number): PptxSlide[] {
  const base = halves[0]!.whole ? WHOLE : HALF;
  const { parts: ofPaper, quiet, notes } = halves[0]!.paper;
  const kinds = ofPaper.map((p) => p.kind);
  const groupAt = (size: Size, i: number): Group => {
    const parts = halves.map((h) => (h.paper.parts[i] ? h.part(h.paper.parts[i]!, size) : { heading: '', lead: null, pieces: [] }));
    return { headings: parts.map((p) => p.heading), leads: parts.map((p) => p.lead), units: beside(parts.map((p) => p.pieces)) };
  };
  const groupsAt = (size: Size): Group[] => kinds.map((_, i) => groupAt(size, i));
  const closing = (size: Size): Group => ({ headings: [], leads: [], units: beside(halves.map((h) => h.last(size))) });
  // One size of letters for them all: the largest at which the line of dates is whole on its slide.
  const sizes = [1, 0.93, 0.86, 0.8].map((by) => {
    const size = smaller(base, by);
    // A day has its line whole, and the names stand at one place on every slide.
    return { ...size, days: Math.min(size.days * 1.4, Math.max(size.days, ...halves.map((h) => h.days(size) + size.text))) };
  });
  const size = sizes.find((s) => groupsAt(s).every((g, i) => kinds[i] !== 'dates' || groupHeight(g, halves, s) <= ROOM)) ?? sizes.at(-1)!;
  const groups = groupsAt(size);

  // In the paper's order, as many of its parts to a slide as it holds; the dates have slides of their own.
  const together: { groups: Group[]; used: number; whole: number[]; closes?: true }[] = [];
  groups.forEach((g, i) => {
    const height = groupHeight(g, halves, size);
    const last = together.at(-1);
    if (last && kinds[i] !== 'dates' && kinds[i - 1] !== 'dates' && last.used + size.part + height <= ROOM) {
      last.groups.push(g);
      last.whole.push(i);
      last.used += size.part + height;
    } else together.push(...cut(g, halves, size).map((c, _, all) => ({ groups: [c], used: groupHeight(c, halves, size), whole: all.length > 1 ? [] : [i] })));
  });

  const last = closing(size);
  if (last.units.length > 0) {
    const height = bodyOf(last.units);
    const end = together.at(-1);
    if (end && end.used + size.part * 0.6 + height <= ROOM) {
      end.groups.push(last);
      end.closes = true;
    } else together.push(...cut({ ...last, headings: halves.map((h) => h.paper.title), leads: halves.map(() => null) }, halves, size).map((c) => ({ groups: [c], used: 0, whole: [] })));
  }

  // A slide with few things to say would stand almost empty in the letters of the others.
  const large = ({ whole, closes }: (typeof together)[number]): PptxSlide | null => {
    if (whole.length === 0 || whole.reduce((sum, i) => sum + saidIn(ofPaper[i]!), closes ? quiet.length + notes.length : 0) > FEW) return null;
    const ways = LARGER.flatMap(({ by, lines: most }) => {
      const at = larger(size, by);
      const own = { ...at, days: Math.max(...halves.map((h) => h.days(at, whole.flatMap((i) => h.paper.parts[i] ?? [])))) + at.gap };
      const groups = [...whole.map((i) => groupAt(own, i)), ...(closes ? [closing(own)] : [])];
      const winds = Math.max(...halves.map((h, i) => h.winds(groups.flatMap((g) => g.units.flatMap((u) => u[i] ?? [])))));
      return winds > most ? [] : [{ own, groups, starts: startOf(groups, halves, own, from) }];
    });
    // Its words start as far down as the headline of the first slide, or, where no size of them has room under that, higher up.
    const way = ways.find((w) => w.starts.asked) ?? ways.find((w) => w.starts.fits);
    return way ? slideOf(way.groups, halves, way.own, way.starts.at) : null;
  };
  return together.map((t) => large(t) ?? slideOf(t.groups, halves, size));
}

/** Where the rows of a slide start whose words start at `from`, or as far over it as they need: whether that is where they were asked to, and whether they have room under its heading at all. */
function startOf(groups: readonly Group[], halves: readonly Half[], size: Size, from: number): { at: number; asked: boolean; fits: boolean } {
  const [first, ...others] = groups;
  const height = bodyOf(first!.units) + others.reduce((sum, g) => sum + (g.headings.length ? size.part : size.part * 0.6) + groupHeight(g, halves, size), 0);
  const asked = from - size.row;
  const at = Math.min(asked, BOTTOM - height);
  return { at, asked: at === asked, fits: at >= TOP + overOf(first!, halves, size) };
}

/** One slide of groups under each other, each language read through before the next. The rows of the first start under its heading, or `starts` pixels down with a rule in their place. */
function slideOf(groups: readonly Group[], halves: readonly Half[], size: Size, starts: number | null = null): PptxSlide {
  const heading = (h: Half, i: number, g: Group, y: number) => {
    const paragraph = h.heading(g.headings[i]!, size);
    return { paragraph, box: h.box(0, y, h.width, h.height(paragraph, h.width) + SPARE) };
  };
  const shapes = halves.flatMap((h, i): PptxShape[] => {
    let y = TOP;
    return groups.flatMap((g, n): PptxShape[] => {
      if (n > 0) y += g.headings.length ? size.part : size.part * 0.6;
      const at = y;
      const over = overOf(g, halves, size);
      const apart = n === 0 && starts !== null;
      const body = apart ? starts : at + over;
      y = body + bodyOf(g.units);
      const title = g.headings.length ? heading(h, i, g, at) : null;
      const lead = g.leads[i];
      return [
        // The first heading in the first language is the slide's own title.
        ...(title && !(n === 0 && i === 0) ? [{ kind: 'text' as const, box: title.box, paragraphs: [title.paragraph] }] : []),
        ...(title && lead ? [{ kind: 'text' as const, box: h.box(0, at + title.box.height - SPARE, h.width, h.height(lead, h.width) + SPARE), paragraphs: [lead] }] : []),
        ...(apart ? [{ kind: 'drawing' as const, name: 'Line', marks: [{ shape: 'line' as const, box: h.box(0, at + over, h.width, 0), edge: hair }] }] : []),
        ...h.draw(apart ? [g.units[0]!.map(unruled), ...g.units.slice(1)] : g.units, i, body),
      ];
    });
  });
  return { title: heading(halves[0]!, 0, groups[0]!, TOP), shapes };
}

/** A slide with what stands over and under every one: the logo and the project, and whose paper it is, its period and its number. */
function dressed(slide: PptxSlide, halves: readonly Half[], dress: PaperDress, n: number, of: number): PptxSlide {
  const [first, second] = halves;
  const whole: PptxBox = { x: SIDE, width: CHART_WIDTH.slide, ...LETTERHEAD };
  const words = (h: Half, text: string, align?: 'end' | 'center') => h.words(text, WHOLE.foot, { color: MUTE, ...(align ? { align } : {}) });
  const box = (at: number, width: number, rtl: boolean): PptxBox => ({ x: rtl ? SIDE + CHART_WIDTH.slide * (1 - at - width) : SIDE + CHART_WIDTH.slide * at, y: FOOT.y, width: CHART_WIDTH.slide * width, height: FOOT.height });
  const said = (h: Half) => (n === 1 ? h.version.approved : h.paper.title) ?? '';
  const made = (h: Half) => (n === 1 ? messages(h.language).exports.preparedWith : h.paper.period);
  const parts: { box: PptxBox; paragraph: PptxParagraph }[] = second
    ? [
        { box: box(0, 0.42, false), paragraph: words(first!, said(first!)) },
        { box: box(0.42, 0.16, false), paragraph: first!.number(n, of, { color: MUTE, align: 'center' }) },
        { box: box(0.58, 0.42, false), paragraph: words(second, said(second)) },
      ]
    : [
        { box: box(0, 0.45, first!.rtl), paragraph: words(first!, said(first!)) },
        { box: box(0.45, 0.35, first!.rtl), paragraph: words(first!, made(first!)) },
        { box: box(0.8, 0.2, first!.rtl), paragraph: first!.number(n, of, { color: MUTE, align: 'end' }) },
      ];
  return {
    ...slide,
    shapes: [
      ...first!.letterhead(whole),
      ...slide.shapes,
      { kind: 'drawing', name: 'Line', marks: [{ shape: 'line', box: { x: SIDE, y: FOOT.rule, width: CHART_WIDTH.slide, height: 0 }, edge: hair }] },
      ...parts.filter((p) => p.paragraph.runs.some((r) => r.text)).map(({ box: at, paragraph }): PptxShape => ({ kind: 'text', box: at, paragraphs: [paragraph] })),
    ],
  };
}
