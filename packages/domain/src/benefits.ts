/**
 * Benefits after go-live (docs/closure-and-portfolio.md section 5; decisions E118 to E124): how a
 * benefit is measured, the values people record or import for periods that have ended, what the values
 * show, and the values due. Everything here is worked out by code from records: no value is ever
 * estimated, filled in between two others, carried forward, smoothed or forecast, and "too early to say"
 * is said in words while the values are few.
 *
 * A benefit's state is read in this order: a person's verdict (realised, not realised, no longer
 * measured) first; then from its values: not measured yet, no value yet, met its target, missed its
 * target date, too early to say, short of its target. The database keeps the values and verdicts
 * (migration 0109); `app.benefit_states` returns them to whoever reads the benefit, and this module says
 * what they show, for the screens, Today, the sponsor's home and the reports alike.
 */
import { z } from 'zod';
import { isIsoDate } from './contract';

// ---------------------------------------------------------------------------------------------
// How a benefit is measured (section 5.2): typed by a manager, never drafted.

export const BENEFIT_BETTER = ['up', 'down'] as const;
export type BenefitBetter = (typeof BENEFIT_BETTER)[number];

/** How often a value is recorded: each month, each quarter, or when recorded (a date of its own). */
export const BENEFIT_EVERY = ['month', 'quarter', 'recorded'] as const;
export type BenefitEvery = (typeof BENEFIT_EVERY)[number];

/** The measure's fields, each optional until a manager sets it, kept in the benefit's `fields`. */
export const MEASURE_FIELDS = ['unit', 'better', 'decimals', 'targetValue', 'measureFrom', 'every', 'valuesFrom'] as const;
export type MeasureField = (typeof MEASURE_FIELDS)[number];

export const BENEFIT_LIMITS = { unit: 40, valuesFrom: 300, fromWords: 300, note: 500, reason: 500, value: 1e12 } as const;

const isoDate = z.string().refine(isIsoDate, 'Not a calendar date (YYYY-MM-DD)');

/** When measuring starts: when a milestone is done (go-live by default), or on a date. */
export const MeasureFromSchema = z.union([z.strictObject({ milestone: z.uuid() }), z.strictObject({ date: isoDate })]);
export type MeasureFrom = z.infer<typeof MeasureFromSchema>;

/** A benefit's value or target: a finite number of at most two decimals, below a million million either way. */
export const BenefitNumberSchema = z
  .number()
  .finite()
  .refine((n) => Math.abs(n) < BENEFIT_LIMITS.value && Math.round(n * 100) / 100 === n, 'At most two decimals');

/** Each measure field's rule, as the Zod schema of the benefit's fields and `app.valid_benefit_measure` hold it. */
export const MEASURE_SHAPE = {
  unit: z.string().trim().min(1).max(BENEFIT_LIMITS.unit),
  better: z.enum(BENEFIT_BETTER),
  decimals: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  targetValue: BenefitNumberSchema,
  measureFrom: MeasureFromSchema,
  every: z.enum(BENEFIT_EVERY),
  valuesFrom: z.string().trim().min(1).max(BENEFIT_LIMITS.valuesFrom),
} as const;

/** Who set each measure field and on which of the project's days: "Set on 20 October 2026 · Hana Aziz". */
export const MeasureSetSchema = z.partialRecord(z.enum(MEASURE_FIELDS), z.strictObject({ on: isoDate, by: z.uuid() }));
export type MeasureSet = z.infer<typeof MeasureSetSchema>;

/** The measure fields as the benefit's `fields` hold them: each optional until set, with who set it. */
export const BENEFIT_MEASURE_FIELDS = {
  unit: MEASURE_SHAPE.unit.optional(),
  better: MEASURE_SHAPE.better.optional(),
  decimals: MEASURE_SHAPE.decimals.optional(),
  targetValue: MEASURE_SHAPE.targetValue.optional(),
  measureFrom: MEASURE_SHAPE.measureFrom.optional(),
  every: MEASURE_SHAPE.every.optional(),
  valuesFrom: MEASURE_SHAPE.valuesFrom.optional(),
  measureSet: MeasureSetSchema.optional(),
} as const;

export interface BenefitMeasure {
  unit?: string;
  better?: BenefitBetter;
  decimals?: 0 | 1 | 2;
  targetValue?: number;
  measureFrom?: MeasureFrom;
  every?: BenefitEvery;
  valuesFrom?: string;
}

/** A change to how a benefit is measured, as `benefits.setMeasure` takes it: a field given is set, a null clears it, one left out stays. */
export const MeasureChangeSchema = z.strictObject({
  unit: MEASURE_SHAPE.unit.nullable().optional(),
  better: MEASURE_SHAPE.better.nullable().optional(),
  decimals: MEASURE_SHAPE.decimals.nullable().optional(),
  targetValue: MEASURE_SHAPE.targetValue.nullable().optional(),
  measureFrom: MEASURE_SHAPE.measureFrom.nullable().optional(),
  every: MEASURE_SHAPE.every.nullable().optional(),
  valuesFrom: MEASURE_SHAPE.valuesFrom.nullable().optional(),
});
export type MeasureChange = z.infer<typeof MeasureChangeSchema>;

/** The measure fields a benefit's `fields` hold, read leniently: anything not of its shape is not set. */
export function measureOf(fields: Record<string, unknown>): BenefitMeasure {
  const out: BenefitMeasure = {};
  for (const key of MEASURE_FIELDS) {
    const parsed = MEASURE_SHAPE[key].safeParse(fields[key]);
    if (parsed.success) (out as Record<string, unknown>)[key] = parsed.data;
  }
  return out;
}

/** Who set each measure field, read leniently. */
export function measureSetOf(fields: Record<string, unknown>): MeasureSet {
  const parsed = MeasureSetSchema.safeParse(fields.measureSet ?? {});
  return parsed.success ? parsed.data : {};
}

/** Whether values can be recorded: how often is set. Which way is better and the target are needed only to say whether it is met. */
export function measureReady(m: BenefitMeasure): boolean {
  return m.every !== undefined;
}

/** Whether part of how it is measured is set, and how often is still to be said. */
export function measureBegun(m: BenefitMeasure): boolean {
  return !measureReady(m) && MEASURE_FIELDS.some((field) => m[field] !== undefined);
}

// ---------------------------------------------------------------------------------------------
// Days and periods. Dates are calendar dates (YYYY-MM-DD), worked in UTC.

const DAY = 86_400_000;
const dayOf = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const isoOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const addDays = (iso: string, days: number) => isoOf(dayOf(iso) + days * DAY);

/** The last day of the month a date falls in. */
export function monthEnd(iso: string): string {
  const d = new Date(dayOf(iso));
  return isoOf(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0));
}

/** The last day of the quarter a date falls in (31 March, 30 June, 30 September, 31 December). */
export function quarterEnd(iso: string): string {
  const d = new Date(dayOf(iso));
  const q = Math.floor(d.getUTCMonth() / 3);
  return isoOf(Date.UTC(d.getUTCFullYear(), q * 3 + 3, 0));
}

/** The last day of the period a date falls in; for "when recorded", the date itself. */
export function periodEnd(every: BenefitEvery, iso: string): string {
  return every === 'month' ? monthEnd(iso) : every === 'quarter' ? quarterEnd(iso) : iso;
}

/** The first day of the period that ends on `end`. */
export function periodStart(every: BenefitEvery, end: string): string {
  if (every === 'recorded') return end;
  const d = new Date(dayOf(end));
  return isoOf(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - (every === 'quarter' ? 2 : 0), 1));
}

/** Whether a date is the last day of a period: the only date a monthly or quarterly value is for. */
export function isPeriodEnd(every: BenefitEvery, iso: string): boolean {
  return isIsoDate(iso) && periodEnd(every, iso) === iso;
}

/** The end of the period after the one ending on `end`. */
export function nextPeriodEnd(every: Exclude<BenefitEvery, 'recorded'>, end: string): string {
  return periodEnd(every, addDays(end, 1));
}

/**
 * Whether the period a value is for has ended by the project's today: a month ends with its last day,
 * so March's value can be recorded from 1 April. A value measured "when recorded" is for a day that
 * has come, today included.
 */
export function periodEnded(every: BenefitEvery, forDate: string, today: string): boolean {
  return every === 'recorded' ? forDate <= today : forDate < today;
}

/** The first period measured: the one measuring starts in (go-live on 3 November measures November). */
export function firstPeriodEnd(every: Exclude<BenefitEvery, 'recorded'>, startedOn: string): string {
  return periodEnd(every, startedOn);
}

// ---------------------------------------------------------------------------------------------
// Values and verdicts (sections 5.3 and 5.5).

export const VALUE_KINDS = ['starting', 'value'] as const;
export type BenefitValueKind = (typeof VALUE_KINDS)[number];
export const VALUE_SOURCES = ['typed', 'import'] as const;
export type BenefitValueSource = (typeof VALUE_SOURCES)[number];
export const VERDICTS = ['realised', 'not_realised', 'stopped', 'measuring'] as const;
export type BenefitVerdictKey = (typeof VERDICTS)[number];

export interface BenefitValue {
  id: string;
  kind: BenefitValueKind;
  /** The period's last day, or the date when measured "when recorded". */
  for: string;
  /** The number, as the database holds it: a decimal string such as "2350" or "2.0". */
  value: string;
  source: BenefitValueSource;
  importId: string | null;
  /** The value this one corrects, which stays in the history struck through. */
  replacesId: string | null;
  withdrawn: boolean;
}

export interface BenefitVerdict {
  verdict: BenefitVerdictKey;
  on: string;
  reason: string | null;
}

/** What code reads of one benefit to say what its values show. */
export interface BenefitFacts {
  measure: BenefitMeasure;
  /** Step 3b's target date (the benefit's `targetDate` field). */
  targetDate: string | null;
  /** When measuring started (measuringStartedOn); null while it has not. */
  startedOn: string | null;
  values: readonly BenefitValue[];
  /** The newest verdict, if any. */
  verdict: BenefitVerdict | null;
}

/**
 * The values that count: not withdrawn, and not corrected by a later value that is not withdrawn. A
 * correction withdrawn by undoing its import leaves the value it corrected counting again.
 */
export function currentValues(values: readonly BenefitValue[]): BenefitValue[] {
  const live = values.filter((v) => !v.withdrawn);
  const replaced = new Set(live.map((v) => v.replacesId).filter((x): x is string => x !== null));
  return live.filter((v) => !replaced.has(v.id));
}

/** The starting value: the one counting value of kind `starting`. */
export function startingValue(values: readonly BenefitValue[]): BenefitValue | null {
  return currentValues(values).filter((v) => v.kind === 'starting').sort((a, b) => b.for.localeCompare(a.for))[0] ?? null;
}

/** The values since measuring started, oldest first: one per period. */
export function measuredValues(facts: Pick<BenefitFacts, 'values' | 'startedOn'>): BenefitValue[] {
  if (facts.startedOn === null) return [];
  const byFor = new Map<string, BenefitValue>();
  for (const v of currentValues(facts.values)) if (v.kind === 'value' && v.for >= facts.startedOn) byFor.set(v.for, v);
  return [...byFor.values()].sort((a, b) => a.for.localeCompare(b.for));
}

/** Whether a value meets the target, by which way is better. */
export function meetsTarget(better: BenefitBetter, value: number, target: number): boolean {
  return better === 'down' ? value <= target : value >= target;
}

/** How far a value is from its target; null once it is there, or while nothing says which way is better. */
export function stillToGo(value: string, { better, targetValue }: Pick<BenefitMeasure, 'better' | 'targetValue'>): number | null {
  if (better === undefined || targetValue === undefined || meetsTarget(better, Number(value), targetValue)) return null;
  return Number(Math.abs(targetValue - Number(value)).toFixed(2));
}

/** With fewer values than this since measuring started, it is too early to say which way a benefit is moving (E120). */
export const VALUES_NEEDED = 3;

/** What a benefit's values show (section 5.4), before any verdict. */
export type ValuesReading =
  | { key: 'not_started' }
  | { key: 'no_value'; startedOn: string; firstFor: string | null }
  | { key: 'met'; on: string; value: string; target: number }
  | { key: 'missed'; latest: BenefitValue; target: number | null; targetDate: string }
  /** Its target date has passed with the latest value short of it, and `awaits`, the period or the day whose value tells, holds none. */
  | { key: 'awaited'; latest: BenefitValue; target: number | null; targetDate: string; awaits: string }
  | { key: 'too_early'; count: number; startedOn: string }
  | { key: 'short'; baseline: BenefitValue | null; latest: BenefitValue; target: number | null; targetDate: string | null };

/**
 * What the values show, by the rules of section 5.4: met when the latest value reaches the target,
 * dated by the first value of the run that reaches it; missed once the target date has passed and the
 * value of its own period, or a later one, is short of it, and waiting for that value until it is recorded:
 * an earlier month's value never says that a target was missed; too early with fewer than three values since
 * measuring started; short of its target otherwise. Nothing is forecast.
 */
export function readValues(facts: BenefitFacts, today: string): ValuesReading {
  if (facts.startedOn === null) return { key: 'not_started' };
  const measured = measuredValues(facts);
  const every = facts.measure.every;
  if (measured.length === 0) return { key: 'no_value', startedOn: facts.startedOn, firstFor: every && every !== 'recorded' ? firstPeriodEnd(every, facts.startedOn) : null };
  const latest = measured[measured.length - 1]!;
  const { better, targetValue } = facts.measure;
  const meets = (v: BenefitValue) => better !== undefined && targetValue !== undefined && meetsTarget(better, Number(v.value), targetValue);
  if (meets(latest)) {
    let first = measured.length - 1;
    while (first > 0 && meets(measured[first - 1]!)) first--;
    return { key: 'met', on: measured[first]!.for, value: measured[first]!.value, target: targetValue! };
  }
  if (facts.targetDate !== null && facts.targetDate < today) {
    const of = { latest, target: targetValue ?? null, targetDate: facts.targetDate };
    const awaits = periodEnd(every ?? 'recorded', facts.targetDate);
    return latest.for >= awaits ? { key: 'missed', ...of } : { key: 'awaited', ...of, awaits };
  }
  if (measured.length < VALUES_NEEDED) return { key: 'too_early', count: measured.length, startedOn: facts.startedOn };
  return { key: 'short', baseline: startingValue(facts.values), latest, target: targetValue ?? null, targetDate: facts.targetDate };
}

/** A benefit's state, in the order the Benefits page counts them (section 5.6). */
export const BENEFIT_STATES = ['realised', 'met', 'short', 'missed', 'awaited', 'too_early', 'no_value', 'not_realised', 'stopped', 'not_started'] as const;
export type BenefitStateKey = (typeof BENEFIT_STATES)[number];

/** A person's verdict wins; "Measure again" hands the state back to the values. */
export function benefitState(facts: BenefitFacts, today: string): { key: BenefitStateKey; reading: ValuesReading } {
  const reading = readValues(facts, today);
  const v = facts.verdict?.verdict;
  if (v === 'realised' || v === 'not_realised' || v === 'stopped') return { key: v, reading };
  return { key: reading.key, reading };
}

/** How many benefits are in each state, in the page's order, each part only when it has one. */
export function stateCounts(keys: readonly BenefitStateKey[]): { key: BenefitStateKey; count: number }[] {
  return BENEFIT_STATES.map((key) => ({ key, count: keys.filter((k) => k === key).length })).filter((c) => c.count > 0);
}

/** Whether a verdict can be recorded now (section 5.5): realised once met; not realised and stopping at any time; measuring again after a verdict. */
export function verdictsOffered(facts: BenefitFacts, today: string): BenefitVerdictKey[] {
  const state = benefitState(facts, today);
  const closed = state.key === 'realised' || state.key === 'not_realised' || state.key === 'stopped';
  if (closed) return ['measuring'];
  return [...(state.reading.key === 'met' ? (['realised'] as const) : []), 'not_realised', 'stopped'];
}

// ---------------------------------------------------------------------------------------------
// Values due (section 5.7; E124).

/**
 * The periods due a value: each that has ended since measuring started and holds none, while the
 * benefit has no verdict that closes it and is measured each month or quarter. Oldest first.
 */
export function duePeriods(facts: BenefitFacts, today: string): string[] {
  const every = facts.measure.every;
  if (facts.startedOn === null || every === undefined || every === 'recorded') return [];
  const v = facts.verdict?.verdict;
  if (v === 'realised' || v === 'not_realised' || v === 'stopped') return [];
  const held = new Set(measuredValues(facts).map((x) => x.for));
  const due: string[] = [];
  for (let end = firstPeriodEnd(every, facts.startedOn); end < today && due.length < 120; end = nextPeriodEnd(every, end)) {
    if (!held.has(end)) due.push(end);
  }
  return due;
}

/** The day a period's value has been due since: the day after it ended. */
export const dueSince = (periodEndOn: string) => addDays(periodEndOn, 1);

// ---------------------------------------------------------------------------------------------
// Recording a value (section 5.3): what the server and `app.record_benefit_value` both refuse.

export const VALUE_REFUSALS = ['measureNotSet', 'notMeasuringYet', 'notPeriodEnd', 'periodNotEnded', 'beforeStart', 'startingAfterStart', 'periodHasValue', 'tooPrecise', 'reasonRequired'] as const;
export type ValueRefusal = (typeof VALUE_REFUSALS)[number];

/** The number of decimals a decimal string holds. */
export const decimalsIn = (value: string) => (value.includes('.') ? value.split('.')[1]!.replace(/0+$/, '').length : 0);

/**
 * Why a value for a period cannot be recorded, or null when it can. A value already held for the
 * period is corrected, with a reason, never recorded twice.
 */
export function valueRefusal(
  facts: BenefitFacts,
  v: { kind: BenefitValueKind; for: string; value: string; correcting: boolean; reason: string | null },
  today: string,
): ValueRefusal | null {
  const every = facts.measure.every;
  if (every === undefined) return 'measureNotSet';
  if (!isPeriodEnd(every, v.for)) return 'notPeriodEnd';
  if (!periodEnded(every, v.for, today)) return 'periodNotEnded';
  if (decimalsIn(v.value) > (facts.measure.decimals ?? 0)) return 'tooPrecise';
  if (v.kind === 'value') {
    if (facts.startedOn === null) return 'notMeasuringYet';
    if (v.for < (every === 'recorded' ? facts.startedOn : firstPeriodEnd(every, facts.startedOn))) return 'beforeStart';
  } else if (facts.startedOn !== null && v.for >= facts.startedOn) return 'startingAfterStart';
  const held = currentValues(facts.values).some((x) => x.kind === v.kind && (v.kind === 'starting' || x.for === v.for));
  if (held && !v.correcting) return 'periodHasValue';
  if (v.correcting && (v.reason === null || v.reason.trim() === '')) return 'reasonRequired';
  return null;
}

/** The value a correction replaces: the counting value of the same kind and period. */
export function valueToCorrect(values: readonly BenefitValue[], kind: BenefitValueKind, forDate: string): BenefitValue | null {
  return currentValues(values).find((x) => x.kind === kind && (kind === 'starting' || x.for === forDate)) ?? null;
}

// ---------------------------------------------------------------------------------------------
// The import (section 5.3): Benefit, For, Value, From, Note, from Excel or CSV.

/** The columns, by their headings in English or Arabic, in any case. */
export const IMPORT_COLUMNS = {
  benefit: ['benefit', 'المنفعة'],
  for: ['for', 'عن', 'الفترة'],
  value: ['value', 'القيمة'],
  from: ['from', 'المصدر', 'من'],
  note: ['note', 'ملاحظة'],
} as const;
export type ImportColumn = keyof typeof IMPORT_COLUMNS;

export type ImportCellValue = string | number | boolean | { date: string } | null;

/** Which column each heading is, or null when the sheet has no Benefit, For or Value column. */
export function importColumns(headings: readonly string[]): Record<ImportColumn, number> | null {
  const at = (names: readonly string[]) => headings.findIndex((h) => names.includes(h.trim().toLowerCase()));
  const cols = { benefit: at(IMPORT_COLUMNS.benefit), for: at(IMPORT_COLUMNS.for), value: at(IMPORT_COLUMNS.value), from: at(IMPORT_COLUMNS.from), note: at(IMPORT_COLUMNS.note) };
  return cols.benefit < 0 || cols.for < 0 || cols.value < 0 ? null : cols;
}

const cellText = (c: ImportCellValue | undefined): string =>
  c === null || c === undefined ? '' : typeof c === 'object' ? c.date : typeof c === 'number' ? String(c) : String(c).trim();

/**
 * A number as the decimal it is written as, never in exponent form: 1e-7 is "0.0000001", 1e21 is
 * "1000000000000000000000". The digits are those of its shortest form that reads back as the same number,
 * which is what a spreadsheet shows for the cell.
 */
export function decimalOf(n: number): string | null {
  if (!Number.isFinite(n)) return null;
  const [mantissa, exponent] = String(n).toLowerCase().split('e') as [string, string | undefined];
  if (exponent === undefined) return mantissa;
  const negative = mantissa.startsWith('-');
  const [whole, fraction = ''] = mantissa.replace(/^-/, '').split('.') as [string, string | undefined];
  const digits = whole + fraction;
  const point = whole.length + Number(exponent);
  const plain = point <= 0 ? `0.${'0'.repeat(-point)}${digits}` : point >= digits.length ? `${digits}${'0'.repeat(point - digits.length)}` : `${digits.slice(0, point)}.${digits.slice(point)}`;
  return `${negative ? '-' : ''}${plain.replace(/^0+(?=\d)/, '')}`;
}

/**
 * A value cell as a decimal string, or null when it is not a number. Grouping commas and Eastern Arabic digits
 * are read; a numeric cell is read as its exact decimal. Its size and decimals are checked by the import's rows.
 */
export function importNumber(c: ImportCellValue | undefined): string | null {
  if (typeof c === 'number') return decimalOf(c);
  if (typeof c !== 'string') return null;
  const t = c
    .trim()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[٬,](?=\d{3}(\D|$))/g, '')
    .replace(/٫/g, '.');
  if (!/^-?\d+(\.\d+)?$/.test(t)) return null;
  return t.replace(/^(-?)0+(?=\d)/, '$1');
}

/** Whether a decimal string is within a benefit's values: below a million million either way. */
export const withinLimit = (value: string) => Math.abs(Number(value)) < BENEFIT_LIMITS.value;

/** The period a For cell names, for a benefit measured `every`: "2027-02" or a date for a month, "2027-Q1" or a date for a quarter, a date when recorded. */
export function importPeriod(c: ImportCellValue | undefined, every: BenefitEvery): string | null {
  const t = cellText(c);
  if (every !== 'recorded') {
    const month = /^(\d{4})-(\d{2})$/.exec(t);
    if (month && Number(month[2]) >= 1 && Number(month[2]) <= 12) return periodEnd(every, `${month[1]}-${month[2]}-01`);
    const quarter = /^(\d{4})-?Q([1-4])$/i.exec(t);
    if (quarter && every === 'quarter') return quarterEnd(`${quarter[1]}-${String(Number(quarter[2]) * 3).padStart(2, '0')}-01`);
  }
  return isIsoDate(t) ? periodEnd(every, t) : null;
}

export interface ImportBenefit {
  id: string;
  /** Its number as shown, such as "B1". */
  label: string | null;
  title: string;
  facts: BenefitFacts;
}

export const IMPORT_OUTCOMES = ['keep', 'correct', 'same', 'unknownBenefit', 'notMeasured', 'badPeriod', 'notEnded', 'beforeStart', 'notNumber', 'tooLarge', 'tooPrecise', 'repeated'] as const;
export type ImportOutcome = (typeof IMPORT_OUTCOMES)[number];

export interface ImportRowReading {
  /** The row's place among the sheet's data rows, from 0. */
  index: number;
  /** The Benefit cell as written. */
  benefitText: string;
  benefitId: string | null;
  forText: string;
  for: string | null;
  value: string | null;
  fromWords: string | null;
  note: string | null;
  outcome: ImportOutcome;
  /** For `correct`: the value the row would replace. */
  replaces: { id: string; value: string } | null;
}

const clip = (s: string, max: number) => (s === '' ? null : s.slice(0, max));

/**
 * Each row of the sheet read against the project's benefits: kept; a correction of a period that
 * already holds a value (applied only with "Correct the values" and one reason for all); the same value
 * already recorded, which adds nothing, so the same file imported again adds each value once; or
 * refused, saying why (a benefit not on this project, a period not ended, a value not a number, a
 * period named twice in the file). A benefit is named by its number or its
 * title. Blank rows are skipped. Nothing is written here.
 */
export function readImportRows(rows: readonly (readonly ImportCellValue[])[], cols: Record<ImportColumn, number>, benefits: readonly ImportBenefit[], today: string): ImportRowReading[] {
  const byLabel = new Map(benefits.filter((b) => b.label).map((b) => [b.label!.toUpperCase(), b]));
  const byTitle = new Map(benefits.map((b) => [b.title.trim().toLowerCase(), b]));
  const seen = new Set<string>();
  const out: ImportRowReading[] = [];
  rows.forEach((row, index) => {
    if (row.every((c) => cellText(c) === '')) return;
    const benefitText = cellText(row[cols.benefit]);
    const forText = cellText(row[cols.for]);
    const b = byLabel.get(benefitText.toUpperCase()) ?? byTitle.get(benefitText.toLowerCase()) ?? null;
    const value = importNumber(row[cols.value]);
    const base = {
      index,
      benefitText,
      benefitId: b?.id ?? null,
      forText,
      for: null as string | null,
      value,
      fromWords: cols.from >= 0 ? clip(cellText(row[cols.from]), BENEFIT_LIMITS.fromWords) : null,
      note: cols.note >= 0 ? clip(cellText(row[cols.note]), BENEFIT_LIMITS.note) : null,
      replaces: null as ImportRowReading['replaces'],
    };
    if (!b) return void out.push({ ...base, outcome: 'unknownBenefit' });
    const every = b.facts.measure.every;
    if (!every) return void out.push({ ...base, outcome: 'notMeasured' });
    const period = importPeriod(row[cols.for], every);
    if (!period) return void out.push({ ...base, outcome: 'badPeriod' });
    const withPeriod = { ...base, for: period };
    if (!periodEnded(every, period, today)) return void out.push({ ...withPeriod, outcome: 'notEnded' });
    if (b.facts.startedOn === null) return void out.push({ ...withPeriod, outcome: 'notMeasured' });
    if (value === null) return void out.push({ ...withPeriod, outcome: 'notNumber' });
    if (!withinLimit(value)) return void out.push({ ...withPeriod, outcome: 'tooLarge' });
    const refusal = valueRefusal(b.facts, { kind: 'value', for: period, value, correcting: true, reason: 'import' }, today);
    if (refusal === 'beforeStart') return void out.push({ ...withPeriod, outcome: 'beforeStart' });
    if (refusal === 'tooPrecise') return void out.push({ ...withPeriod, outcome: 'tooPrecise' });
    // The same benefit and period twice in one file: the first row counts, and the second is refused.
    const key = `${b.id}:${period}`;
    if (seen.has(key)) return void out.push({ ...withPeriod, outcome: 'repeated' });
    seen.add(key);
    const held = valueToCorrect(b.facts.values, 'value', period);
    if (held && Number(held.value) === Number(value)) return void out.push({ ...withPeriod, outcome: 'same' });
    out.push({ ...withPeriod, outcome: held ? 'correct' : 'keep', replaces: held ? { id: held.id, value: held.value } : null });
  });
  return out;
}
