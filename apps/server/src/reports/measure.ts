/**
 * How much room a report's paper takes on its sheet, worked out from its words before it is drawn: the paper gives way by it once
 * (packages/domain/src/reportPaper.ts, `onOnePage`), so that the page in the app, the link and every file hold the same rows. The
 * measures are those of the printed sheet (exports/paper/html.ts), in millimetres, and the widths of letters are rounded up.
 */
import type { PaperPart, PaperRow, PaperWords, ReportPaper } from '@almodeer/domain';

/** One way to set a paper on a sheet. */
export interface Sheet {
  /** The sheet's own size and margins. */
  width: number;
  height: number;
  top: number;
  side: number;
  bottom: number;
  /** The column of days, the room beside it, and how far the names stand in from the line of dates. */
  days: number;
  gap: number;
  line: number;
  /** The halves a sheet of both languages has, and the room between them. */
  halves: 1 | 2;
  between: number;
  /** Letters, in points: the text, the sentence it opens with, what goes on from it, a heading, a fact said large, a column's head, the foot. */
  text: number;
  head: number;
  sub: number;
  heading: number;
  fact: number;
  cols: number;
  foot: number;
  /** Above and below: the title, the opening, a part, a row (both sides), under a heading, the last lines. */
  aboveTitle: number;
  aboveHead: number;
  abovePart: number;
  row: number;
  underHeading: number;
  aboveQuiet: number;
}

/** A client's paper, and every other of more than a page. */
export const PAPER: Sheet = { width: 210, height: 297, top: 17, side: 18, bottom: 13, days: 32, gap: 6, line: 7, halves: 1, between: 0, text: 10, head: 21, sub: 11.5, heading: 12.5, fact: 15.5, cols: 8.5, foot: 8, aboveTitle: 15, aboveHead: 5, abovePart: 10, row: 5.3, underHeading: 2.2, aboveQuiet: 9 };
/** The sponsor's one page. */
export const ONE_PAGE: Sheet = { ...PAPER, text: 9.5, head: 18.5, sub: 11, heading: 12, fact: 15, aboveTitle: 8, aboveHead: 3, abovePart: 6.4, row: 3.2, underHeading: 1.8, aboveQuiet: 3 };
/** Both languages on one sheet across, a half each. */
export const ACROSS: Sheet = { width: 297, height: 210, top: 13, side: 14, bottom: 9, days: 23, gap: 4, line: 5.6, halves: 2, between: 13, text: 8.4, head: 15, sub: 9.4, heading: 10.4, fact: 12.5, cols: 7.6, foot: 7.6, aboveTitle: 8, aboveHead: 2.6, abovePart: 6.4, row: 3.5, underHeading: 1.4, aboveQuiet: 5 };
export const ONE_PAGE_ACROSS: Sheet = { ...ACROSS, top: 9, side: 13, bottom: 8, days: 22, gap: 3.6, line: 5.2, between: 11, text: 8, head: 12.5, sub: 8.8, heading: 9.6, fact: 10.6, cols: 7.2, foot: 7.2, aboveTitle: 2, aboveHead: 1.4, abovePart: 3.6, row: 1.9, underHeading: 1, aboveQuiet: 1.8 };

const MM_PER_POINT = 25.4 / 72;
/** The height of a line, of its letters' size: Arabic needs more, for its marks above and below. */
export const LEADING = { en: { text: 1.45, head: 1.24, fact: 1.3 }, ar: { text: 1.55, head: 1.4, fact: 1.4 } } as const;
/** In Word a line is never lower than its letters' own height, which Arabic ones have more of. */
export const WORD_LEADING = { en: LEADING.en, ar: { text: 1.5, head: 1.5, fact: 1.5 } } as const;

/** The widths of Inter's heavier letters, of their size: the letters that share one, from the narrowest to the widest. */
const LATIN: readonly (readonly [number, string])[] = [
  [0.25, ' \u00a0'],
  [0.27, 'ijlI'],
  [0.3, '’‘'],
  [0.33, "!,.:·;'"],
  [0.36, 't|()[]`'],
  [0.4, 'fr/\\1'],
  [0.47, '-_{}^\u2011'],
  [0.53, '*?"“”–s'],
  [0.58, 'LakxzcJ7Fevy'],
  [0.61, '5Ehnou2bdpq'],
  [0.65, 'g«»#3689$PRSZ&0BT+4<=>~'],
  [0.71, 'KYDXAV'],
  [0.76, 'CUGHNOQ'],
  [0.85, 'w'],
  [0.92, 'mM—'],
  [1.02, 'W%@…'],
];
const WIDTH = new Map(LATIN.flatMap(([wide, letters]) => [...letters].map((c) => [c, wide] as const)));

/** A letter's width, of its size. Arabic ones, which change with their neighbours, by what they come to in a sentence. */
function widthOf(letter: string): number {
  if (/[\u2066-\u2069\u200e\u200f\u2060\p{M}]/u.test(letter)) return 0;
  if (/[\u0600-\u06ff]/.test(letter)) return /[اأإآلدذرزو،؛]/.test(letter) ? 0.34 : 0.6;
  return WIDTH.get(letter) ?? 0.7;
}

/** How wide some words are on one line, or the widest of the lines they are given in, in millimetres; lighter letters are narrower. */
export const lineWidth = (text: string, points: number, heavy = false): number => Math.max(...text.split('\n').map((line) => [...line].reduce((w, c) => w + widthOf(c), 0))) * points * MM_PER_POINT * (heavy ? 1.01 : 0.98);

/** How many lines some words take in a column, broken between words. */
export function linesIn(text: string, room: number, points: number, heavy = false): number {
  if (text.includes('\n')) return text.split('\n').reduce((sum, line) => sum + linesIn(line, room, points, heavy), 0);
  const space = lineWidth(' ', points, heavy);
  let lines = 1;
  let at = 0;
  for (const word of text.split(/ +/)) {
    const wide = lineWidth(word, points, heavy);
    if (at > 0 && at + space + wide > room) {
      lines += 1;
      at = 0;
    }
    at += (at > 0 ? space : 0) + wide;
    // A word longer than its column is broken where it ends.
    for (; at > room; at -= room) lines += 1;
  }
  return lines;
}

/** The head of a column that is too narrow for it, on two lines of nearly one length, so that no word is left alone on the second. */
export function inTwo(head: string, room: number, points: number): string {
  if (lineWidth(head, points) <= room) return head;
  const words = head.split(' ');
  const cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
  const widest = (lines: readonly string[]) => Math.max(...lines.map((l) => lineWidth(l, points)));
  const best = cuts.reduce<string[] | null>((a, b) => (a === null || widest(b) < widest(a) ? b : a), null);
  return best && widest(best) <= room ? best.join('\n') : head;
}

/** The widths of a table's own columns, each as much of the room as its words need beside the others'. */
export function columnsFor(header: readonly string[], rows: readonly (readonly string[])[], room: number, points: number, gap: number): number[] {
  const need = header.map((head, c) => {
    const cells = [head, ...rows.map((r) => r[c] ?? '')];
    const word = Math.max(...cells.flatMap((t) => t.split(/\s+/)).map((w) => lineWidth(w, points, true)));
    return Math.max(word, Math.min(room * 0.26, Math.max(...cells.map((t) => lineWidth(t, points, true))))) + gap;
  });
  const total = need.reduce((a, b) => a + b, 0);
  return need.map((n) => (n / total) * room);
}

const textOf = (w: PaperWords | null | undefined): string => w?.text ?? '';

/** The width of a sheet's columns, or of one of its two halves. */
export const columnOf = (sheet: Sheet): number => (sheet.width - 2 * sheet.side - (sheet.halves - 1) * sheet.between) / sheet.halves;

/** The most that the end of a row may take of the room beside the days. */
const mostEnd = (sheet: Sheet) => (columnOf(sheet) - sheet.days - sheet.gap) * 0.4;

/** The column at the end of a part's rows, as wide as the widest of its words and never more than two fifths of the room beside the days; none where no row has any. */
export function endOf(part: Extract<PaperPart, { kind: 'dates' | 'rows' }>, sheet: Sheet): number {
  const widest = Math.max(0, ...part.rows.map((r) => lineWidth(textOf(r.end), sheet.text) * 1.08));
  return Math.min(widest, mostEnd(sheet));
}

/** How wide the head of a table's last column is on one line. */
const headOf = (part: Extract<PaperPart, { kind: 'dates' | 'rows' }>, sheet: Sheet) => lineWidth(part.cols.end, sheet.cols) * 1.08;
/** A head that no last column is made wide enough for: it takes two lines. */
const LONG_HEAD = 28;

/**
 * The same column in Word, whose cells hold their words where the browser lets a head run past its own: it is as wide as its head
 * too, or as half of one that would take too much from the names.
 */
export function wordEndOf(part: Extract<PaperPart, { kind: 'dates' | 'rows' }>, sheet: Sheet): number {
  const end = endOf(part, sheet);
  const head = headOf(part, sheet);
  return end && Math.max(end, head <= LONG_HEAD ? head : head * 0.62);
}

/** In Word the heads of a table's columns have a line of their own, close under the part's heading and close over its rows. */
export const underColumnHeads = (sheet: Sheet): number => sheet.underHeading * 0.6;
export const wordUnderHeading = (part: PaperPart, sheet: Sheet): number => sheet.underHeading * ((part.kind === 'dates' || part.kind === 'rows') && !part.lead ? 0.2 : 1);

/** Whether what stands at the end of every row has its line whole, or is wider than its column and breaks. */
export const endWhole = (part: Extract<PaperPart, { kind: 'dates' | 'rows' }>, sheet: Sheet): boolean => endOf(part, sheet) < mostEnd(sheet);

/**
 * The height of each line across the sheet's grid that a paper takes, in the order they come: its title, its opening, and of every
 * part its heading, the heads of its columns, its rows and what stands under them (exports/paper/html.ts sets them the same way).
 */
function linesOf(paper: ReportPaper, sheet: Sheet, word: boolean): number[] {
  // Side by side in Word the two languages have lines of one height.
  const leading = word ? WORD_LEADING[sheet.halves === 2 ? 'ar' : paper.language] : LEADING[paper.language];
  const column = columnOf(sheet);
  const names = column - sheet.days - sheet.gap;
  const lines = (n: number, points: number, by: number = leading.text) => n * points * MM_PER_POINT * by;
  const words = (text: string, room: number, points = sheet.text, heavy = false) => (text ? lines(linesIn(text, room, points, heavy), points) : 0);

  const partOf = (part: PaperPart): number[] => {
    const heading = [sheet.abovePart + lines(1, sheet.heading) + (word ? wordUnderHeading(part, sheet) : sheet.underHeading), ...(part.lead ? [words(part.lead, names) + sheet.underHeading] : [])];
    switch (part.kind) {
      case 'dates':
      case 'rows': {
        const inset = part.kind === 'dates' ? sheet.line : 0;
        const end = (word ? wordEndOf : endOf)(part, sheet);
        const beside = names - inset - (end ? end + sheet.gap : 0);
        const row = (r: PaperRow) => {
          const name = `${r.name}${r.state ? `  ${r.state.text}` : ''}`;
          return sheet.row + 0.25 + Math.max(words(r.day.text, sheet.days, sheet.text, true), words(name, beside, sheet.text, true) + words(textOf(r.note), beside), end && !endWhole(part, sheet) ? words(textOf(r.end), end) : 0);
        };
        // The heads of the columns stand on the heading's own line, and under what is said of the part where something is. In Word they have a line of their own.
        const cols = word ? lines(end && headOf(part, sheet) > LONG_HEAD ? 2 : 1, sheet.cols) + underColumnHeads(sheet) : part.cols.quiet ? 0.4 : part.lead ? lines(1, sheet.cols) + sheet.underHeading : 0;
        const rows = part.rows.flatMap((r, i) => [
          ...(part.kind === 'dates' && part.fold?.before === i ? [sheet.row + 0.25 + lines(1, sheet.text)] : []),
          ...(part.kind === 'dates' && part.now.before === i ? [lines(1, 9, 1.25)] : []),
          row(r),
        ]);
        if (part.kind === 'dates' && part.now.before >= part.rows.length) rows.push(lines(1, 9, 1.25));
        return [...heading, cols, ...rows, ...(part.more ? [words(part.more, names) + 1] : [])];
      }
      case 'facts': {
        const across = (column - (sheet.halves === 2 ? 6 : 10)) / 2;
        const one = (f: (typeof part.facts)[number], room: number) => lines(1, sheet.text) + lines(linesIn(f.value.text, room, sheet.fact, true), sheet.fact, leading.fact) + 2 + words(textOf(f.note), room);
        const [first, ...rest] = part.facts;
        // An odd one stands over the others, on a line of its own.
        const alone = part.facts.length % 2 === 1 ? one(first!, column) + (rest.length ? 3 : 0) : 0;
        const pairs = part.facts.length % 2 === 1 ? rest : part.facts;
        let height = alone;
        for (let i = 0; i < pairs.length; i += 2) height += Math.max(one(pairs[i]!, across), one(pairs[i + 1]!, across));
        return [sheet.abovePart + 3.9 + (part.lead ? words(part.lead, column) + sheet.underHeading : 0) + height];
      }
      case 'pieces':
        return [
          ...heading,
          ...part.pieces.map((p) => {
            if (p.kind === 'line') return sheet.row + 0.25 + words(`${p.lead}${p.words.text}`, names);
            if (p.kind === 'figures') return p.rows.reduce((sum, r) => sum + sheet.row + 0.25 + words(r.value.text, names / 2) + words(r.note ?? '', names / 2), 0);
            if (p.kind === 'chart') return 45;
            return 2 + (p.rows.length + 1) * (sheet.row + lines(1, sheet.text));
          }),
        ];
    }
  };

  return [
    sheet.aboveTitle + words(paper.title, names, sheet.text, true) + words(paper.period, names) + words(paper.to ?? '', names) + words(paper.corrected ?? '', names, sheet.text, true),
    (paper.head ? sheet.aboveHead + lines(linesIn(paper.head, names, sheet.head, true), sheet.head, leading.head) : 0) +
      (paper.sub ? 3 + words(paper.sub, names, sheet.sub) : 0) +
      paper.points.reduce((sum, p) => sum + 1.4 + words(p, names - 4), paper.points.length ? 3 : 0),
    ...paper.parts.flatMap(partOf),
    ...paper.quiet.map((q, i) => (i === 0 ? sheet.aboveQuiet : 1.4) + words(q.words.text, names)),
    ...(paper.notes.length ? [sheet.aboveQuiet + paper.notes.reduce((sum, n) => sum + words(n, names, sheet.foot), 0)] : []),
  ];
}

/** The height of a paper on a sheet, or of both languages side by side: each of their lines is as high as the higher half. */
export function heightOf(papers: readonly ReportPaper[], sheet: Sheet, word = false): number {
  const halves = papers.map((p) => linesOf(p, sheet, word));
  const [one, two] = halves;
  const sum = (n: readonly number[]) => n.reduce((a, b) => a + b, 0);
  const content = two && one!.length === two.length ? sum(one!.map((h, i) => Math.max(h, two[i]!))) : Math.max(...halves.map(sum));
  // The letterhead, and the foot with its line.
  return LETTERHEAD + content + 6.3 + sheet.foot * MM_PER_POINT * LEADING.ar.text;
}

/** The height that a letterhead keeps: an organisation's logo, and the project's name beside it. */
export const LETTERHEAD = 9;

/** The room a sheet has between its margins. */
export const roomOf = (sheet: Sheet): number => sheet.height - sheet.top - sheet.bottom;

/** Whether a paper in one language, or both side by side, is one page of a sheet. */
export const fitsOn = (papers: readonly ReportPaper[], sheet: Sheet): boolean => heightOf(papers, sheet) <= roomOf(sheet);

/** Between a paper's own sheet and the closest that it may be set, a part of the way. */
const between = (wide: Sheet, close: Sheet, way: number): Sheet => {
  const of = (key: keyof Sheet) => wide[key] + (close[key] - wide[key]) * way;
  return { ...wide, ...Object.fromEntries((Object.keys(wide) as (keyof Sheet)[]).map((key) => [key, of(key)])) };
};

/**
 * The sheet that a paper is set on, alone or in both of its languages. `one`: it must be a single page. Any other is set closer,
 * by as little as it takes, where that makes a single page of it, so that nobody turns a leaf for its last lines.
 */
export function sheetFor(papers: readonly ReportPaper[], one: boolean): Sheet {
  const [wide, close] = papers.length === 2 ? [ACROSS, ONE_PAGE_ACROSS] : [PAPER, ONE_PAGE];
  // One that has a line more than it was approved with, which says what it corrects, is still one page.
  if (one) return [1, 0.99, 0.98, 0.97].map((by) => (by === 1 ? close : smaller(close, by))).find((sheet) => fitsOn(papers, sheet)) ?? close;
  return [0, 0.25, 0.5, 0.75, 1].map((way) => between(wide, close, way)).find((sheet) => fitsOn(papers, sheet)) ?? wide;
}

/** Everything on a sheet smaller by one part, but for its margins. */
const smaller = (sheet: Sheet, by: number): Sheet => {
  const { width, height, top, side, bottom, halves, between: apart, ...rest } = sheet;
  return { width, height, top, side, bottom, halves, between: apart, ...(Object.fromEntries(Object.entries(rest).map(([key, n]) => [key, n * by])) as typeof rest) };
};

/**
 * The sheet that a paper is set on in Word, and whether that is a single page. Nobody sees Word's pages before they are opened, so
 * a part of the page is kept in hand: a paper is set closer, and one that must be a single page smaller, until it fits with that
 * much to spare.
 */
export function wordSheetFor(papers: readonly ReportPaper[], one: boolean): { sheet: Sheet; single: boolean } {
  const IN_HAND = 0.96;
  const [wide, close] = papers.length === 2 ? [ACROSS, ONE_PAGE_ACROSS] : [PAPER, ONE_PAGE];
  const closest: Sheet = { ...close, aboveTitle: close.aboveTitle * 0.4, abovePart: close.abovePart * 0.6, row: close.row * 0.65, aboveQuiet: close.aboveQuiet * 0.65 };
  const ways = [
    ...(one ? [] : [0, 0.25, 0.5, 0.75].map((way) => between(wide, close, way))),
    ...[0, 0.25, 0.5, 0.75, 1].map((way) => between(close, closest, way)),
    ...(one ? Array.from({ length: 40 }, (_, i) => smaller(closest, 0.995 - i / 200)) : []),
  ];
  const sheet = ways.find((way) => heightOf(papers, way, true) <= roomOf(way) * IN_HAND);
  return sheet ? { sheet, single: true } : { sheet: one ? ways.at(-1)! : wide, single: one };
}
