/**
 * The internal cost budget computed by code (docs/spaces-and-registers.md section 6.10; decision E8):
 * what each line has spent, and what the work done is worth by the budget. Each line names one task
 * of the Schedule, usually a phase, whose progress counts as its work done; a line that names none
 * counts every task no other line counts. A line's work done is its budget times that task's percent
 * complete, rolled up by duration as the Schedule rolls it up, and a task inside a line's phase that
 * another line counts is left out of the first line's roll-up, so no work is counted twice. Amounts
 * are whole minor units of the project's currency, carried as bigint so none is rounded on the way.
 *
 * The finance import (section 6.10) reads a spreadsheet's rows through a column mapping, matches
 * each row's line by name, ignoring case and spacing, and leaves a row that matches no line for the
 * manager to give a line or leave out. No cost names a person: there is no column for one.
 */
import { isIsoDate } from './contract';
import { toMinor } from './money';
import { lineNameKey } from './registers';

/** A task as the budget reads it: its place in the outline, its duration in working days and its progress. */
export interface BudgetTask {
  id: string;
  parentId: string | null;
  duration: number;
  percentComplete: number;
}

export interface BudgetLineInput {
  id: string;
  plannedMinor: bigint;
  taskId: string | null;
  spentMinor: bigint;
}

export interface LineFigures {
  lineId: string;
  plannedMinor: bigint;
  spentMinor: bigint;
  /** The work its task has done, as a percent from 0 to 100, rolled up by duration. */
  percent: number;
  /** What that work is worth by the line's budget. */
  earnedMinor: bigint;
  /** How many tasks of the Schedule its progress counts. */
  tasks: number;
  /** Spent beyond its budget; zero when it is within it. */
  overMinor: bigint;
}

export interface BudgetFigures {
  plannedMinor: bigint;
  spentMinor: bigint;
  earnedMinor: bigint;
  lines: LineFigures[];
  /** The lines that have spent more than their budget, in the order given. */
  overLines: string[];
}

/** Rounds a non-negative fraction of bigints half up. */
function divideRounded(numerator: bigint, denominator: bigint): bigint {
  if (denominator === 0n) return 0n;
  return (numerator * 2n + denominator) / (denominator * 2n);
}

/**
 * The leaf tasks each line counts: a leaf belongs to the nearest line task above it (or itself);
 * a leaf no line task holds belongs to every line that names no task.
 */
export function countedLeaves(lines: readonly Pick<BudgetLineInput, 'id' | 'taskId'>[], tasks: readonly BudgetTask[]): Map<string, BudgetTask[]> {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const parents = new Set(tasks.map((t) => t.parentId).filter((p): p is string => p !== null));
  const lineOfTask = new Map<string, string>();
  for (const line of lines) if (line.taskId && byId.has(line.taskId)) lineOfTask.set(line.taskId, line.id);
  const unnamed = lines.filter((l) => !l.taskId || !byId.has(l.taskId)).map((l) => l.id);
  const counted = new Map<string, BudgetTask[]>(lines.map((l) => [l.id, []]));
  for (const task of tasks) {
    if (parents.has(task.id)) continue;
    let at: BudgetTask | undefined = task;
    let owner: string | undefined;
    // Walks up the outline; a parent missing from the list ends the walk, as does a loop.
    const seen = new Set<string>();
    while (at && !seen.has(at.id)) {
      seen.add(at.id);
      owner = lineOfTask.get(at.id);
      if (owner) break;
      at = at.parentId ? byId.get(at.parentId) : undefined;
    }
    for (const id of owner ? [owner] : unnamed) counted.get(id)!.push(task);
  }
  return counted;
}

/** The duration-weighted percent complete of some leaf tasks, as the Schedule rolls a summary up; a plain average when every one is a milestone. */
function rollUp(leaves: readonly BudgetTask[]): { weight: bigint; weighted: bigint; count: bigint; plain: bigint } {
  let weight = 0n;
  let weighted = 0n;
  let plain = 0n;
  for (const t of leaves) {
    const duration = BigInt(Math.max(0, Math.round(t.duration)));
    const pc = BigInt(Math.min(100, Math.max(0, Math.round(t.percentComplete))));
    weight += duration;
    weighted += duration * pc;
    plain += pc;
  }
  return { weight, weighted, count: BigInt(leaves.length), plain };
}

/** Every line's spent, work done and overspend, and the budget's totals. */
export function budgetFigures(lines: readonly BudgetLineInput[], tasks: readonly BudgetTask[]): BudgetFigures {
  const counted = countedLeaves(lines, tasks);
  const figures = lines.map((line): LineFigures => {
    const leaves = counted.get(line.id) ?? [];
    const r = rollUp(leaves);
    const [numerator, denominator] = r.weight > 0n ? [r.weighted, r.weight * 100n] : r.count > 0n ? [r.plain, r.count * 100n] : [0n, 1n];
    const earnedMinor = divideRounded(line.plannedMinor * numerator, denominator);
    const percent = denominator === 0n ? 0 : Number((numerator * 10000n) / denominator) / 100;
    const overMinor = line.spentMinor > line.plannedMinor ? line.spentMinor - line.plannedMinor : 0n;
    return { lineId: line.id, plannedMinor: line.plannedMinor, spentMinor: line.spentMinor, percent, earnedMinor, tasks: leaves.length, overMinor };
  });
  return {
    plannedMinor: figures.reduce((a, l) => a + l.plannedMinor, 0n),
    spentMinor: figures.reduce((a, l) => a + l.spentMinor, 0n),
    earnedMinor: figures.reduce((a, l) => a + l.earnedMinor, 0n),
    lines: figures,
    overLines: figures.filter((l) => l.overMinor > 0n).map((l) => l.lineId),
  };
}

/** How many minor digits a currency has (SAR 2, KWD 3, JPY 0), as the platform's currency data gives them. */
export function currencyDigits(currency: string): number {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
}

// ---------------------------------------------------------------------------------------------
// The finance import
// ---------------------------------------------------------------------------------------------

/** The columns a finance export is read through. Reference is optional; the others are needed. */
export const COST_COLUMNS = ['date', 'line', 'description', 'amount', 'reference'] as const;
export type CostColumn = (typeof COST_COLUMNS)[number];
export const REQUIRED_COST_COLUMNS: readonly CostColumn[] = ['date', 'line', 'description', 'amount'];

/** Which column of the sheet holds each field, by its index from 0. */
export type CostMapping = Partial<Record<CostColumn, number>>;

/** What a heading says, in English or Arabic, for each field, to suggest a mapping the manager can change. */
const HEADING_WORDS: Record<CostColumn, RegExp> = {
  date: /date|incurred|تاريخ/i,
  line: /line|budget|category|بند|الميزانية/i,
  description: /description|details|narrative|وصف|بيان|تفاصيل/i,
  amount: /amount|value|cost\b|sum|مبلغ|قيمة/i,
  reference: /ref|voucher|invoice|مرجع|رقم/i,
};

/** A mapping from the sheet's headings: each field takes the first heading that names it and no other field took. */
export function suggestCostMapping(headings: readonly string[]): CostMapping {
  const mapping: CostMapping = {};
  const taken = new Set<number>();
  // The line before the description and amount, so "Cost line" is the line, not an amount.
  for (const column of ['date', 'line', 'description', 'amount', 'reference'] as const) {
    const at = headings.findIndex((h, i) => !taken.has(i) && HEADING_WORDS[column].test(h));
    if (at >= 0) {
      mapping[column] = at;
      taken.add(at);
    }
  }
  return mapping;
}

/** Whether a mapping names a different column for every field it needs. */
export function mappingComplete(mapping: CostMapping, columns: number): boolean {
  const used = REQUIRED_COST_COLUMNS.map((c) => mapping[c]);
  if (used.some((i) => i === undefined || i < 0 || i >= columns)) return false;
  const all = COST_COLUMNS.map((c) => mapping[c]).filter((i): i is number => i !== undefined);
  return new Set(all).size === all.length && all.every((i) => i >= 0 && i < columns);
}

/** A cell as the import reads it. */
export type ImportCell = string | number | boolean | { date: string } | null;

export type ImportProblem = 'date' | 'future' | 'amount' | 'description';

export interface CostImportRow {
  /** The row's place among the sheet's data rows, from 0, so a choice for it survives reading the file again. */
  index: number;
  on: string | null;
  lineName: string;
  description: string;
  amountMinor: bigint | null;
  reference: string | null;
  /** The line its name matches, ignoring case and spacing. */
  lineId: string | null;
  /** A row that cannot be kept as it is, whatever line it is given. */
  problem: ImportProblem | null;
}

const text = (cell: ImportCell | undefined): string => {
  if (cell === null || cell === undefined) return '';
  if (typeof cell === 'object') return cell.date;
  return String(cell).trim();
};

/**
 * A cell's text with its numbers in Western form, as finance's sheets in Arabic write them otherwise:
 * Arabic-Indic digits (as the database's app.fold reads them), the Arabic decimal and thousands marks,
 * the minus sign, and no direction marks.
 */
const western = (s: string): string =>
  s
    .replace(/\p{Cf}/gu, '')
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\u066B/g, '.')
    .replace(/\u066C/g, ',')
    .replace(/\u2212/g, '-');

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

/**
 * A day from a cell: a date cell, an ISO date, "7 March 2027", or 07/03/2027 read day first, as finance
 * in the region writes it, in Western or Arabic-Indic digits.
 */
export function importDate(cell: ImportCell | undefined): string | null {
  if (cell && typeof cell === 'object') return isIsoDate(cell.date) ? cell.date : null;
  const s = western(text(cell));
  if (isIsoDate(s)) return s;
  const pad = (n: number) => String(n).padStart(2, '0');
  const iso = (y: number, m: number, d: number) => {
    const out = `${y}-${pad(m)}-${pad(d)}`;
    return isIsoDate(out) ? out : null;
  };
  const words = /^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/.exec(s);
  if (words) {
    const month = MONTHS.findIndex((m) => m.startsWith(words[2]!.toLowerCase()) && words[2]!.length >= 3);
    return month >= 0 ? iso(Number(words[3]), month + 1, Number(words[1])) : null;
  }
  const slashed = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s);
  return slashed ? iso(Number(slashed[3]), Number(slashed[2]), Number(slashed[1])) : null;
}

/**
 * An amount from a cell, in whole minor units: a number, or text with digits, group separators and
 * an optional currency word or abbreviation, its dots included ("64,000.00", "SAR 3,200.00",
 * "3,200.00 ر.س", "-1,500"), in Western or Arabic-Indic digits with either script's separators
 * ("٦٤٬٠٠٠٫٠٠"). Null for anything else, for zero, and for an amount the currency cannot hold
 * exactly, which would have to be rounded.
 */
export function importAmount(cell: ImportCell | undefined, digits: number): bigint | null {
  let raw: string;
  if (typeof cell === 'number') {
    if (!Number.isFinite(cell)) return null;
    raw = cell.toFixed(digits);
    if (Math.abs(Number(raw) - cell) > 1e-9 * Math.max(1, Math.abs(cell))) return null;
  } else if (typeof cell === 'string') {
    const written = western(cell).trim();
    raw = written.replace(/\p{L}+(?:\.\p{L}+)*\.?/gu, '').replace(/[\s,()]/g, '');
    if (/^\(.*\)$/.test(written)) raw = `-${raw}`;
  } else {
    return null;
  }
  const negative = raw.startsWith('-');
  const plain = negative ? raw.slice(1) : raw;
  if (!/^\d+(\.\d+)?$/.test(plain)) return null;
  try {
    const minor = toMinor(plain, digits);
    if (minor === 0n) return null;
    return negative ? -minor : minor;
  } catch {
    return null;
  }
}

/** Whether a row holds nothing at all, so it is not counted as a row read. */
export function blankRow(row: readonly ImportCell[]): boolean {
  return row.every((cell) => text(cell) === '');
}

/** The sheet's data rows read through a mapping, each matched to a line by name. Blank rows are skipped. A day that hasn't come (`today`) is no cost yet. */
export function readCostRows(rows: readonly (readonly ImportCell[])[], mapping: CostMapping, digits: number, lines: readonly { id: string; name: string }[], today: string): CostImportRow[] {
  const byKey = new Map(lines.map((l) => [lineNameKey(l.name), l.id]));
  const cell = (row: readonly ImportCell[], column: CostColumn) => (mapping[column] === undefined ? undefined : row[mapping[column]!]);
  const out: CostImportRow[] = [];
  rows.forEach((row, index) => {
    if (blankRow(row)) return;
    const on = importDate(cell(row, 'date'));
    const amountMinor = importAmount(cell(row, 'amount'), digits);
    const description = text(cell(row, 'description')).slice(0, 500);
    const lineName = text(cell(row, 'line')).slice(0, 200);
    const reference = text(cell(row, 'reference')).slice(0, 100) || null;
    const problem: ImportProblem | null = !on ? 'date' : on > today ? 'future' : amountMinor === null ? 'amount' : !description ? 'description' : null;
    out.push({ index, on, lineName, description, amountMinor, reference, lineId: lineName ? (byKey.get(lineNameKey(lineName)) ?? null) : null, problem });
  });
  return out;
}

/** What the manager chose for a row that matches no line, or one they move to another line: a line, or leaving it out. */
export type RowChoice = { lineId: string } | 'leave';

export interface ImportPlan {
  /** The rows to keep, each with its line. */
  keep: (CostImportRow & { lineId: string; on: string; amountMinor: bigint })[];
  rowsRead: number;
  /** Rows that still need a choice: no line matched and none was given. */
  undecided: number[];
}

/**
 * What applying the import writes: every row read, less those left out and those with a problem
 * (which can only be left out). A row that matches no line must be given one or left out before the
 * import is applied.
 */
export function planCostImport(rows: readonly CostImportRow[], choices: Readonly<Record<number, RowChoice>>, lineIds: ReadonlySet<string>): ImportPlan {
  const keep: ImportPlan['keep'] = [];
  const undecided: number[] = [];
  for (const row of rows) {
    const choice = choices[row.index];
    if (choice === 'leave' || row.problem) continue;
    const lineId = choice && lineIds.has(choice.lineId) ? choice.lineId : row.lineId;
    if (!lineId) {
      undecided.push(row.index);
      continue;
    }
    keep.push({ ...row, lineId, on: row.on!, amountMinor: row.amountMinor! });
  }
  return { keep, rowsRead: rows.length, undecided };
}
