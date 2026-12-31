/**
 * The paper a report is, once (docs/reports-and-sponsor.md section 12.4): the page in the app, the live link, the PDF, the Word
 * file and the slides all draw this and nothing else, so what is approved is what each of them shows. The server words it in each
 * of the report's languages (apps/server/src/reports/onPaper.ts) and freezes it with the content; here are its shape and the rules
 * that need no words: what a reader outside gets, how far a forecast may be rounded, and what gives way on a page that must be one.
 *
 * One column of days runs down the paper. In the dates it holds the contract's day and nothing else: what happened, or is
 * expected, stands beside it.
 */
import { z } from 'zod';
import { ReportChartData } from './reportChartData';

const words = z.string().max(4000);

/** A figure's place in some words: it opens where the figure comes from, for whoever may go there. */
const Mark = z.strictObject({ id: z.string().max(200), start: z.number().int().min(0), end: z.number().int().min(1) });

export const PaperWords = z.strictObject({ text: words, marks: z.array(Mark).max(40).optional() });
export type PaperWords = z.infer<typeof PaperWords>;

export const PaperRow = z.strictObject({
  /** What stands in the column of days. */
  day: PaperWords,
  /** `none`: its words say that there is no day. `passed`: the day has gone by and nothing was done; `state` says it in words. */
  dayIs: z.enum(['set', 'none', 'passed']),
  /** The record's own name, or what is asked. */
  name: words,
  /** Beside the name: "Done 21 January", "Not done yet". */
  state: PaperWords.nullable(),
  /** At the end of the row: the clause, the day it is expected, an amount, a rating. */
  end: PaperWords.nullable(),
  /** Under the name. */
  note: PaperWords.nullable(),
  /** Its place on the line of dates: a milestone has a diamond, filled once it is done; anything else a dot. */
  mark: z.enum(['done', 'open', 'dot']).nullable(),
  /** The block it comes from and its record, for the report's managers alone. */
  from: z.string().max(40).optional(),
  id: z.string().max(80).optional(),
});
export type PaperRow = z.infer<typeof PaperRow>;

/**
 * What the column of days, the names and the end of the row hold. `quiet`: a row's own words say it already, so the line of them is
 * there for whoever hears the paper and has no use for whoever sees it.
 */
const PaperCols = z.strictObject({
  day: words,
  name: words,
  end: words,
  quiet: z.boolean(),
  /** What stands at the end of a row says itself what it is, a clause or an amount: under a name, where a sheet is narrow, it needs no head. */
  endSays: z.boolean().optional(),
});
export type PaperCols = z.infer<typeof PaperCols>;

const of = {
  /** The report's blocks it holds, the first of them its own. */
  blocks: z.array(z.string().max(40)).min(1).max(6),
  heading: words,
  /** What is said of it before its rows: a steering committee pack's line of words. */
  lead: words.nullable(),
};

export const PaperPiece = z.discriminatedUnion('kind', [
  /** A sentence; `lead` is the record's name, which it opens with. */
  z.strictObject({ kind: z.literal('line'), lead: words, words: PaperWords, from: z.string().max(40).optional(), id: z.string().max(80).optional() }),
  z.strictObject({ kind: z.literal('figures'), rows: z.array(z.strictObject({ label: words, value: PaperWords, note: words.nullable() })).max(40) }),
  z.strictObject({ kind: z.literal('table'), title: words.nullable(), header: z.array(words).max(12), rows: z.array(z.array(words).max(12)).max(200) }),
  z.strictObject({ kind: z.literal('chart'), chart: ReportChartData }),
]);
export type PaperPiece = z.infer<typeof PaperPiece>;

export const PaperPart = z.discriminatedUnion('kind', [
  z.strictObject({
    ...of,
    kind: z.literal('dates'),
    cols: PaperCols,
    rows: z.array(PaperRow).max(200),
    /** The line across the paper at the report's own day, before the row of this number. */
    now: z.strictObject({ before: z.number().int().min(0), day: words, words }),
    /** Dates that gave way on a page that must be one, before the row of this number, and how many. */
    fold: z.strictObject({ before: z.number().int().min(0), words }).nullable(),
    more: words.nullable(),
  }),
  z.strictObject({ ...of, kind: z.literal('rows'), cols: PaperCols, rows: z.array(PaperRow).max(200), more: words.nullable() }),
  /** Two or three facts said large, side by side. */
  z.strictObject({ ...of, kind: z.literal('facts'), facts: z.array(z.strictObject({ label: words, value: PaperWords, note: PaperWords.nullable(), from: z.string().max(40).optional() })).min(1).max(4) }),
  z.strictObject({ ...of, kind: z.literal('pieces'), pieces: z.array(PaperPiece).max(300) }),
]);
export type PaperPart = z.infer<typeof PaperPart>;
export type PaperDates = Extract<PaperPart, { kind: 'dates' }>;
export type PaperRows = Extract<PaperPart, { kind: 'rows' }>;

export const ReportPaper = z.strictObject({
  language: z.enum(['en', 'ar']),
  title: words,
  /** What its slides are called, where the title calls the paper a page. */
  titleOnSlides: words.optional(),
  period: words,
  /** Whom it is for, where the title doesn't say it. */
  to: words.nullable(),
  /**
   * That it corrects a version which somebody may have read, and which one. It is said where the paper is drawn and is never part of
   * what is approved: the day it was approved again is the day it was corrected.
   */
  corrected: words.optional(),
  /** The sentence it opens with, what goes on from it, and the points Deputy or a manager gave it. */
  head: words.nullable(),
  sub: words.nullable(),
  points: z.array(words).max(12),
  parts: z.array(PaperPart).max(60),
  /** What takes one line at the end: what is said in passing, and everything that has nothing to say, in one sentence. Each with the blocks it speaks for. */
  quiet: z.array(z.strictObject({ blocks: z.array(z.string().max(40)).max(60), words: PaperWords })).max(10),
  /** On our own side's papers: what was changed by hand, and where the figures come from. */
  notes: z.array(words).max(60),
});
export type ReportPaper = z.infer<typeof ReportPaper>;

/**
 * A report's paper in each of its languages. `both`: the two on one sheet, where that sheet has less room than each has alone and
 * more had to give way; it says how much, as they do.
 */
export const ReportPapers = z.strictObject({ en: ReportPaper.optional(), ar: ReportPaper.optional(), both: z.strictObject({ en: ReportPaper, ar: ReportPaper }).optional() });
export type ReportPapers = z.infer<typeof ReportPapers>;

/** How many of a report's parts its first page has room for, and how many lines of each. */
const COVER_PARTS = 4;
const COVER_LINES = 2;

/**
 * A report's first page in a few lines, for wherever a report is drawn small: its title, its period, for whom, what it says first and
 * the first parts that it holds, all as they stand on the paper.
 */
export function paperCover(paper: ReportPaper): { as: 'title' | 'note' | 'lead' | 'heading' | 'text'; text: string }[] {
  const heading = (text: string) => ({ as: 'heading' as const, text });
  const line = (text: string) => ({ as: 'text' as const, text });
  const note = (text: string) => ({ as: 'note' as const, text });
  return [
    { as: 'title', text: paper.title },
    note(paper.period),
    ...(paper.to ? [note(paper.to)] : []),
    ...(paper.head ? [{ as: 'lead' as const, text: paper.head }] : []),
    ...paper.parts.slice(0, COVER_PARTS).flatMap((part) => {
      switch (part.kind) {
        case 'dates':
        case 'rows':
          return [heading(part.heading), ...part.rows.slice(0, COVER_LINES).map((r) => line([r.day.text, r.name].filter(Boolean).join('\u2002')))];
        case 'facts':
          return part.facts.slice(0, COVER_LINES).flatMap((f) => [heading(f.label), line(f.value.text)]);
        case 'pieces':
          return [heading(part.heading), ...part.pieces.flatMap((p) => (p.kind === 'line' ? [line(`${p.lead}${p.words.text}`)] : [])).slice(0, COVER_LINES)];
      }
    }),
  ];
}

const plain = (w: PaperWords | null): PaperWords | null => (w ? { text: w.text } : null);
const plainRow = ({ from: _from, id: _id, ...row }: PaperRow): PaperRow => ({ ...row, day: plain(row.day)!, state: plain(row.state), end: plain(row.end), note: plain(row.note) });

/** The paper as it reads outside our organisation: the same words in the same places, without the way to a record or a figure and without our own notes. */
export function outsidePaper(paper: ReportPaper): ReportPaper {
  return {
    ...paper,
    notes: [],
    quiet: paper.quiet.map((q) => ({ ...q, words: plain(q.words)! })),
    parts: paper.parts.map((part): PaperPart => {
      switch (part.kind) {
        case 'dates':
        case 'rows':
          return { ...part, rows: part.rows.map(plainRow) };
        case 'facts':
          return { ...part, facts: part.facts.map(({ from: _from, ...f }) => ({ ...f, value: plain(f.value)!, note: plain(f.note) })) };
        case 'pieces':
          return {
            ...part,
            pieces: part.pieces.map((p): PaperPiece => {
              if (p.kind === 'line') return { kind: 'line', lead: p.lead, words: plain(p.words)! };
              return p.kind === 'figures' ? { ...p, rows: p.rows.map((r) => ({ ...r, value: plain(r.value)! })) } : p;
            }),
          };
      }
    }),
  };
}

/**
 * What a paper opens with, from words of any length: as many of its first sentences as read as a headline, and what goes on from
 * them. A first sentence longer than that stands alone.
 */
export function openingOf(text: string, longest = 110): { head: string; sub: string | null } {
  const sentences = text.trim().split(/(?<=[.؟?!]\u2069?)\s+/u);
  let head = sentences[0]!;
  let n = 1;
  while (n < sentences.length && head.length + 1 + sentences[n]!.length <= longest) head += ` ${sentences[n++]!}`;
  return { head, sub: n < sentences.length ? sentences.slice(n).join(' ') : null };
}

/**
 * Whether two papers are the same page in two languages: the same parts with as many rows, so that each row can stand beside its
 * other half. Deputy's points are drafted in each language on their own, so their number may differ.
 */
export function samePage(a: ReportPaper, b: ReportPaper): boolean {
  const shape = (paper: ReportPaper) =>
    paper.parts.map((p) => {
      switch (p.kind) {
        case 'dates':
          return `dates ${p.rows.length} ${p.now.before} ${p.fold?.before ?? '-'} ${p.more !== null}`;
        case 'rows':
          return `rows ${p.rows.length} ${p.more !== null}`;
        case 'facts':
          return `facts ${p.facts.length}`;
        case 'pieces':
          return `pieces ${p.pieces.map((x) => x.kind).join()}`;
      }
    });
  return shape(a).join('|') === shape(b).join('|');
}

// ---------------------------------------------------------------------------------------------
// A forecast's amounts, rounded
// ---------------------------------------------------------------------------------------------

/** How amounts are rounded: to the step, in minor units, and said in millions or in full. */
export interface Rounding {
  step: bigint;
  /** The decimals of a million; null where the amounts are said in full. */
  millions: number | null;
}

const half = (value: bigint, step: bigint) => (value < 0n ? -((-value + step / 2n) / step) : (value + step / 2n) / step);

/** An amount rounded to a step, a half away from nought. */
export const roundTo = (minor: bigint, { step }: Pick<Rounding, 'step'>): bigint => half(minor, step) * step;

/**
 * The coarsest rounding that still tells these amounts apart. A forecast is no more exact than this, but rounding never hides
 * that the budget is passed: SAR 3,632,100 beside a budget of SAR 3,600,000 is SAR 3.63 million, and never 3.6. Amounts that are
 * equal stay equal, and those that differ differ by whole currency units, or by its minor ones, where nothing coarser would show it.
 */
export function roundingApart(amounts: readonly bigint[], digits: number): Rounding {
  const unit = 10n ** BigInt(digits);
  const largest = amounts.reduce((max, a) => (a < 0n ? (-a > max ? -a : max) : a > max ? a : max), 0n);
  const different = new Set(amounts.map(String)).size;
  const steps: Rounding[] =
    largest >= 1_000_000n * unit
      ? [
          { step: 100_000n * unit, millions: 1 },
          { step: 10_000n * unit, millions: 2 },
          { step: 1_000n * unit, millions: 3 },
        ]
      : largest >= 10_000n * unit
        ? [
            { step: 1_000n * unit, millions: null },
            { step: 100n * unit, millions: null },
          ]
        : [];
  const apart = (r: Rounding) => new Set(amounts.map((a) => String(half(a, r.step)))).size === different;
  return [...steps, { step: unit, millions: null }].find(apart) ?? { step: 1n, millions: null };
}

// ---------------------------------------------------------------------------------------------
// A page that must be one
// ---------------------------------------------------------------------------------------------

/** What gave way, for the words that say so. */
export interface GaveWay {
  risks: number;
  dates: number;
}

/** The dates that may fold into one line: those between the next one still to come and the last. */
function foldable(part: PaperDates): { from: number; to: number } | null {
  const from = part.now.before + 1;
  const to = part.rows.length - 1;
  return to - from >= 2 ? { from, to } : null;
}

/**
 * Makes a paper fit its page, in every language it is in. What it says is never cut short: the lowest risks go first, down to the
 * highest, then the dates in the middle become one line, and the paper says how many it left out. The same gives way in each
 * language, so that they stay one page. `fits` is asked of them all as they would be drawn, and `say` words what gave way. A paper
 * that is still too high keeps all the rest and runs on.
 */
export function onOnePage(papers: readonly ReportPaper[], { fits, say }: { fits: (papers: readonly ReportPaper[]) => boolean; say: (language: ReportPaper['language'], left: GaveWay) => { risks: string; dates: string } }): ReportPaper[] {
  const left: GaveWay = { risks: 0, dates: 0 };
  const as = (): ReportPaper[] =>
    papers.map((paper) => ({
      ...paper,
      parts: paper.parts.map((part): PaperPart => {
        if (part.kind === 'rows' && part.blocks[0] === 'risks' && left.risks > 0) return { ...part, rows: part.rows.slice(0, part.rows.length - left.risks), more: say(paper.language, left).risks };
        if (part.kind === 'dates' && left.dates > 0) {
          const { to } = foldable(part)!;
          return { ...part, rows: [...part.rows.slice(0, to - left.dates), ...part.rows.slice(to)], fold: { before: to - left.dates, words: say(paper.language, left).dates } };
        }
        return part;
      }),
    }));
  const parts = papers[0]?.parts ?? [];
  const risks = parts.find((p): p is PaperRows => p.kind === 'rows' && p.blocks[0] === 'risks');
  const dates = parts.find((p): p is PaperDates => p.kind === 'dates');
  const span = dates ? foldable(dates) : null;
  while (!fits(as())) {
    if (risks && left.risks < risks.rows.length - 1) left.risks += 1;
    // One line in the place of one date saves nothing.
    else if (span && left.dates < span.to - span.from) left.dates += left.dates === 0 ? 2 : 1;
    else break;
  }
  return as();
}
