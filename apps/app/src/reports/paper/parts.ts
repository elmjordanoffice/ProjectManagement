/**
 * A report as its sheet shows it, from either of the two ways it is read: laid out by the server for someone in the app, or
 * frozen for whoever holds its link. Both give the same parts with the same words, so what is approved is what its reader gets.
 * No word is written here, only put in its place.
 */
import type { ReportChartData } from '@almodeer/domain';
import { ar, en, type Locale, type Messages } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import type { Marked } from '../../kit/sheet';
import type { LaidFigure, LaidReport, ReportWords } from '../data';

type Opened = Extract<AppRouterOutputs['liveLink']['open'], { available: true }>;
export type LinkVersion = Opened['versions'][number];
type LinkBlock = LinkVersion['blocks'][number];

export interface SheetLine {
  /** The name it is about, which stands before the rest in a heavier weight. Empty for a sentence about no one record. */
  lead: string;
  text: string;
  /** The figures that stand in `text`, by their key. */
  marks: Marked[];
  /** The record it names. */
  id: string | null;
}

export type Piece =
  | { kind: 'line'; of: SheetLine }
  | { kind: 'said'; text: string }
  | { kind: 'figures'; rows: { key: string | null; label: string; value: string; note: string | null }[] }
  | { kind: 'table'; header: readonly string[]; rows: readonly (readonly string[])[] }
  | { kind: 'chart'; chart: ReportChartData };

export interface SheetPart {
  /** The block it is, where the way it is read says so. */
  key: string;
  heading: string;
  pieces: Piece[];
}

export interface SheetOf {
  language: Locale;
  title: string;
  period: string;
  opening: { summary: string | null; points: string[] };
  parts: SheetPart[];
  /** The parts that have nothing to say of the period: one sentence for all of them. */
  nothing: { key: string; heading: string }[];
}

const reports = (language: Locale) => (language === 'ar' ? ar : en).reports;
/** What each side owes stands beside each other, and every line of it is a name, then its day. */
export const OWED = ['you_owe', 'we_owe'] as const;
/** A block whose figures stand on their own beside its sentences, as they do in its files. */
const WITH_FIGURES: readonly string[] = ['status', 'budget'];
/** Registers, whose entries are named by a sentence of their own. */
const SENTENCES: readonly string[] = ['risks', 'issues', 'lessons', 'benefits', 'decisions'];
/** Lists that name no record. */
const NO_NAMES: readonly string[] = ['handover', 'still_open'];

/**
 * Where a line's own name ends: before its first ": ", or, for one that is a sentence of its own, after its full stop, which
 * in a register comes first. An Arabic line sets the name apart with two unseen letters, which stay together.
 */
export function leadOf(line: string, key: string): string {
  const alone = /^\u2068[^\u2069]*\u2069/.exec(line)?.[0] ?? null;
  if (alone) return alone;
  const colon = line.indexOf(': ');
  const stop = line.search(/[.؟?!] /);
  if (colon > 0 && !(SENTENCES.includes(key) && stop > 0 && stop < colon)) return line.slice(0, colon);
  if ((OWED as readonly string[]).includes(key)) return '';
  return stop > 0 ? line.slice(0, stop + 1) : line;
}

function lineOf(whole: string, key: string, id: string | null, named: boolean, figures: readonly LaidFigure[]): SheetLine {
  const lead = named ? leadOf(whole, key) : '';
  const text = whole.slice(lead.length);
  const marks: Marked[] = [];
  for (const f of figures) {
    const start = f.value ? text.indexOf(f.value) : -1;
    if (start >= 0 && !marks.some((m) => start < m.end && start + f.value.length > m.start)) marks.push({ id: f.key, start, end: start + f.value.length });
  }
  return { lead, text, marks, id };
}

/** Which figures a line may hold: its own record's, or, for a sentence about none, those that belong to no record. */
function figuresOf(all: readonly LaidFigure[], id: string | null): LaidFigure[] {
  const own = id?.replaceAll('-', '_');
  return all.filter((f) => (own ? f.key.includes(own) : !/[0-9a-f]{8}_[0-9a-f]{4}_/.test(f.key)));
}

const openingOf = (words: Pick<ReportWords, 'summary' | 'points'> | null | undefined): SheetOf['opening'] => ({ summary: words?.summary?.text ?? null, points: words?.points.map((p) => p.text) ?? [] });

/** A figure that a sentence of its part says already isn't listed over it as well. */
function saidOnce(pieces: readonly Piece[]): Piece[] {
  const lines = pieces.flatMap((p) => (p.kind === 'line' ? [`${p.of.lead}${p.of.text}`] : []));
  return pieces.flatMap((p): Piece[] => {
    if (p.kind !== 'figures') return [p];
    const rows = p.rows.filter((r) => r.note || !lines.some((l) => l.includes(r.value)));
    return rows.length ? [{ ...p, rows }] : [];
  });
}

/** The report as the server lays it out for someone in the app. */
export function sheetOfLaid(laid: LaidReport, words: ReportWords | null | undefined): SheetOf {
  const parts: SheetPart[] = [];
  const nothing: SheetOf['nothing'] = [];
  for (const b of laid.blocks) {
    if (b.key === 'heading' || b.key === 'summary' || b.leftOut) continue;
    const { key, heading } = b;
    if (b.empty === reports(laid.language).report.nothing && b.lines.length === 0) {
      nothing.push({ key, heading });
      continue;
    }
    const pieces: Piece[] = [];
    if (WITH_FIGURES.includes(key) && b.figures.length) pieces.push({ kind: 'figures', rows: b.figures.map((f) => ({ key: f.key, label: f.label, value: f.value, note: null })) });
    if (b.tables?.length) {
      for (const t of b.tables) pieces.push({ kind: 'said', text: t.title }, { kind: 'table', header: t.header, rows: t.rows }, ...(t.total ? [{ kind: 'said' as const, text: t.total }] : []));
    } else {
      for (const l of b.lines) pieces.push({ kind: 'line', of: lineOf(l.text, key, l.recordId, l.recordId !== null, figuresOf(b.figures, l.recordId)) });
    }
    if (b.empty) pieces.push({ kind: 'said', text: b.empty });
    for (const chart of [b.chart, ...(b.moreCharts ?? [])]) if (chart) pieces.push({ kind: 'chart', chart });
    parts.push({ key, heading, pieces: saidOnce(pieces) });
  }
  return { language: laid.language, title: laid.title, period: laid.period, opening: openingOf(words), parts, nothing };
}

/** The block a part of the frozen copy is, by the field that its list fills. */
const blockOf = (blocks: readonly LinkBlock[]): string | null => {
  for (const b of blocks) if (b.type !== 'heading' && 'field' in b && b.field) return b.field.split('.')[0]!;
  return null;
};

/** The report as it was frozen for whoever holds its link. */
export function sheetOfLink(version: LinkVersion): SheetOf {
  const opening: SheetOf['opening'] = { summary: null, points: [] };
  const parts: SheetPart[] = [];
  const nothing: SheetOf['nothing'] = [];
  const cut: { heading: string; blocks: LinkBlock[] }[] = [];
  for (const b of version.blocks) {
    if (b.type === 'heading') cut.push({ heading: b.text, blocks: [] });
    else if (cut.length) cut.at(-1)!.blocks.push(b);
    else cut.push({ heading: '', blocks: [b] });
  }
  cut.forEach(({ heading, blocks }, i) => {
    const field = blockOf(blocks);
    if (field === 'summary' || field === 'points') {
      for (const b of blocks) {
        if (b.type === 'paragraph') opening.summary = b.text;
        if (b.type === 'list') opening.points = [...b.items];
      }
      return;
    }
    const key = field ?? `part-${i}`;
    if (blocks.length === 1 && blocks[0]!.type === 'paragraph' && blocks[0]!.text === reports(version.language).report.nothing) {
      nothing.push({ key, heading });
      return;
    }
    const pieces = blocks.flatMap((b): Piece[] => {
      switch (b.type) {
        case 'heading':
          return [];
        case 'paragraph':
          return [{ kind: 'said', text: b.text }];
        case 'list':
          return b.items.map((item) => ({ kind: 'line', of: lineOf(item, key, null, !NO_NAMES.includes(key), []) }));
        case 'figures':
          return [{ kind: 'figures', rows: b.figures.map((f) => ({ key: null, label: f.label, value: f.value, note: f.edited ? `${f.edited.by}: ${f.edited.computed}` : null })) }];
        case 'table':
          return [{ kind: 'table', header: b.header, rows: b.rows }];
        case 'chart':
          return [{ kind: 'chart', chart: b.chart }];
      }
    });
    if (heading || pieces.length) parts.push({ key, heading, pieces: saidOnce(pieces) });
  });
  return { language: version.language, title: version.title, period: version.period, opening, parts, nothing };
}

/** A part's name as the reader's language calls it. */
export const partName = (m: Messages, key: string): string => {
  const agile = m.agile.reports.blocks as Record<string, string>;
  return agile[key] ?? (m.reports.blocks as Record<string, string>)[key] ?? key;
};

/** What each side owes, beside each other where a client reads it; then the rest in the report's own order. */
export function arranged({ parts }: Pick<SheetOf, 'parts'>): { owed: SheetPart[]; rest: SheetPart[] } {
  const owed = OWED.flatMap((key) => parts.filter((p) => p.key === key));
  return { owed, rest: parts.filter((p) => !owed.includes(p)) };
}

/** The line that says each milestone of a drawing, and the lines that have no place on it. */
export function onLine(chart: Extract<ReportChartData, { kind: 'milestones' }>, lines: readonly SheetLine[]): { marks: { mark: (typeof chart.milestones)[number]; line: SheetLine | null }[]; rest: SheetLine[] } {
  const taken = new Set<SheetLine>();
  const marks = [...chart.milestones]
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .map((mark) => {
      const line = lines.find((l) => !taken.has(l) && (l.id ? l.id === mark.id : l.lead.replace(/[\u2068\u2069]/g, '') === mark.name)) ?? null;
      if (line) taken.add(line);
      return { mark, line };
    });
  return { marks, rest: lines.filter((l) => !taken.has(l)) };
}
