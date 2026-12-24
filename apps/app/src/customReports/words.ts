/**
 * A custom report in words (docs/reports-and-sponsor.md sections 12.10 and 12.11): what it counts,
 * for which period, the answer its title states, its bars and its table's cells, and the documents
 * the history lists. Everything here words what the server computed; nothing computes a figure.
 * In an Arabic sentence, names of the project's own records keep their own direction.
 */
import {
  ATTENTION_VALUES,
  DOCUMENT_KIND_VALUES,
  FILTERS,
  ITEM_KIND_VALUES,
  MEASURE_INFO,
  PARTY_KIND_VALUES,
  REPORT_KINDS,
  TIME_DIMENSIONS,
  accepts,
  stateValues,
  type Dimension,
  type FilterName,
  type Measure,
  type Period,
  type ReportQueryDraft,
} from '@almodeer/domain';
import { formatDate, formatNumber, interpolate, intlTag, isolate, moneyText, pluralise, releaseName, sprintName, type Locale, type Messages } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';

export type RunOutcome = AppRouterOutputs['customReports']['run'];
export type RunResult = Extract<RunOutcome, { ok: true }>;
export type Catalogue = AppRouterOutputs['customReports']['catalogue'];

export interface Words {
  m: Messages;
  locale: Locale;
}

const own = (w: Words, text: string) => (w.locale === 'ar' ? isolate(text) : text);
const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const upperFirst = (w: Words, text: string) => (w.locale === 'en' ? text.charAt(0).toUpperCase() + text.slice(1) : text);
const longDate = (w: Words, date: string) => formatDate(w.locale, date, 'long');
const join = (w: Words, parts: readonly string[]) => parts.join(w.locale === 'ar' ? '، ' : ', ');
/** "Late tasks and late milestones": the catalogue's own words, joined as the language joins a list. */
const andList = (w: Words, parts: readonly string[]) => new Intl.ListFormat(intlTag(w.locale), { style: 'long', type: 'conjunction' }).format(parts);

/** "March 2027", «مارس 2027». */
export function monthName(w: Words, year: number, month: number): string {
  return new Intl.DateTimeFormat(intlTag(w.locale), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1, 1)));
}

/** The period in words, with its first and last day for a relative one: "This year (1 January 2027 to 31 December 2027)". */
export function periodText(w: Words, period: Period, range: { from: string; to: string } | null): string {
  const p = w.m.customReports.periods;
  switch (period.kind) {
    case 'relative': {
      const named = p[period.which][period.unit];
      return range ? interpolate(p.withDates, { period: named, from: longDate(w, range.from), to: longDate(w, range.to) }) : named;
    }
    case 'month':
      return monthName(w, period.year, period.month);
    case 'quarter':
      return interpolate(p.quarter, { quarter: p.quarterNames[period.quarter - 1] ?? String(period.quarter), year: String(period.year) });
    case 'year':
      return String(period.year);
    case 'range':
      return interpolate(p.range, { from: longDate(w, period.from), to: longDate(w, period.to) });
  }
}

/** A measure's or a grouping's name, as a sentence names it. */
export const measureName = (w: Words, measure: Measure) => w.m.reporting.custom.measures[measure];
export const dimensionName = (w: Words, by: Dimension | FilterName) => w.m.reporting.custom.dimensions[by];

/** What one value of a grouping or a filter is called: a party's or a phase's name, a state, a week. */
export function valueLabel(w: Words, by: Dimension | FilterName, key: string, names: Readonly<Record<string, string>>): string {
  const c = w.m.customReports;
  if (key === 'none') return by === 'party' ? c.none.party : by === 'phase' ? c.none.phase : c.none.other;
  switch (by) {
    case 'party':
    case 'phase':
    case 'budget_line':
      return own(w, names[key] ?? key);
    case 'party_kind':
      return c.partyKinds[key as keyof typeof c.partyKinds] ?? key;
    case 'state':
      return c.states[key as keyof typeof c.states] ?? key;
    case 'attention':
      return c.attention[key as keyof typeof c.attention] ?? key;
    case 'document_kind':
      return (REPORT_KINDS as readonly string[]).includes(key) ? w.m.reporting.reportKinds[key as keyof Messages['reporting']['reportKinds']] : (c.documentKinds[key as keyof typeof c.documentKinds] ?? key);
    case 'week':
      return interpolate(c.week, { date: longDate(w, key) });
    case 'month':
      return monthName(w, Number(key.slice(0, 4)), Number(key.slice(5, 7)));
    case 'quarter':
      return periodText(w, { kind: 'quarter', year: Number(key.slice(0, 4)), quarter: Number(key.slice(6)) }, null);
    case 'sprint':
    case 'release': {
      // A sprint or a release with no name of its own is named by its number (catalogue version 2).
      const name = names[key] ?? key;
      return /^\d+$/.test(name) ? (by === 'sprint' ? sprintName(w.locale, Number(name)) : releaseName(w.locale, Number(name))) : own(w, name);
    }
    case 'epic':
      return own(w, names[key] ?? key);
    case 'item_kind':
      return w.m.agile.kinds[key as keyof Messages['agile']['kinds']] ?? key;
  }
}

/**
 * What a description counts, in one line: "Late tasks and late milestones by party · Kind of party:
 * Vendor · This year (1 January 2027 to 31 December 2027)".
 */
export function describeQuery(w: Words, query: ReportQueryDraft, names: Readonly<Record<string, string>>, range: { from: string; to: string } | null): string {
  const r = w.m.customReports.result;
  // In English the measures after the first read on in lower case: "Late tasks and late milestones".
  const measures = andList(w, query.measures.map((m, i) => (i > 0 && w.locale === 'en' ? lowerFirst(measureName(w, m as Measure)) : measureName(w, m as Measure))));
  const what = query.dimensions.length > 0 ? interpolate(r.what, { measures, dimensions: andList(w, query.dimensions.map((d) => dimensionName(w, d as Dimension))) }) : measures;
  const filters = query.filters.map((f) => interpolate(r.filter, { name: upperFirst(w, dimensionName(w, f.name as FilterName)), values: join(w, f.values.map((v) => valueLabel(w, f.name as FilterName, v, names))) }));
  return [upperFirst(w, what), ...filters, ...(query.period ? [periodText(w, query.period, range)] : [])].join(r.joiner);
}

/** A value with its measure: "1 late task", "17 days late at the finish", "SAR 960,000.00 requested". */
export function valueText(w: Words, measure: Measure, value: number, money: { currency: string; digits: number }): string {
  const phrase = w.m.customReports.values[measure];
  if (MEASURE_INFO[measure].unit === 'amount') return pluralise(w.locale, phrase, 0, { amount: moneyText(w.locale, BigInt(Math.round(value)), money) });
  return pluralise(w.locale, phrase, Math.round(value * 10) / 10);
}

/** A value alone, in a table's cell under its measure's heading. */
export function cellText(w: Words, measure: Measure, value: number | null, money: { currency: string; digits: number }): string {
  if (value === null) return '';
  if (MEASURE_INFO[measure].unit === 'amount') return moneyText(w.locale, BigInt(Math.round(value)), money);
  return formatNumber(w.locale, Math.round(value * 10) / 10);
}

const shownMeasures = (run: RunResult) => run.result.measures.map((m, i) => ({ ...m, i })).filter((m) => !m.withheld);

/** A row's (or the totals') values, each with its measure, for the measures the reader may read. */
function valuesOf(w: Words, run: RunResult, values: readonly (number | null)[]): string {
  return join(
    w,
    shownMeasures(run).map((m) => valueText(w, m.measure, values[m.i] ?? 0, run)),
  );
}

/** The label of a row: its groups' values, joined. */
export function rowLabel(w: Words, run: RunResult, keys: readonly string[]): string {
  return keys.map((k, i) => valueLabel(w, run.result.dimensions[i]!, k, run.names)).join(w.m.customReports.result.joiner);
}

/**
 * The answer a result's title states: "Bayan Hosting: 1 late task, 1 commitment at risk." for one
 * group; grouped by attention, with some needing it and some not, how many of them all need it, "3 of
 * the 5 open risks need attention.";
 * for several other groups, the one with the most by the first measure, "Bayan Hosting has the most:
 * 3 late tasks."; the totals with no grouping, or with two; "Nothing to show for this period." when
 * nothing counted.
 */
export function answerSentence(w: Words, run: RunResult): string {
  const r = w.m.customReports.result;
  const shown = shownMeasures(run);
  if (shown.length === 0) return r.nothingShown;
  if (run.result.empty) return w.m.reporting.custom.nothingToShow;
  const rows = run.result.rows;
  if (run.result.dimensions.length === 0) return interpolate(r.answerAll, { values: upperFirst(w, valuesOf(w, run, run.result.totals)) });
  if (run.result.dimensions.length === 2) return interpolate(r.answerTable, { values: valuesOf(w, run, run.result.totals) });
  const first = shown[0]!.i;
  if (rows.length === 1) return interpolate(r.answerOne, { group: rowLabel(w, run, rows[0]!.keys), values: valuesOf(w, run, rows[0]!.values) });
  // Some need attention and some do not: how many of them all do.
  if (run.result.dimensions[0] === 'attention') {
    const total = valueText(w, shown[0]!.measure, run.result.totals[first] ?? 0, run);
    const count = Math.round(rows.find((row) => row.keys[0] === 'yes')?.values[first] ?? 0);
    return pluralise(w.locale, r.answerAttention, count, { total });
  }
  const most = rows.reduce((best, row) => ((row.values[first] ?? 0) > (best.values[first] ?? 0) ? row : best), rows[0]!);
  return interpolate(r.answerMost, { group: rowLabel(w, run, most.keys), values: valuesOf(w, run, most.values) });
}

export interface Bar {
  key: string;
  label: string;
  parts: { key: string; count: number; role: 'ink'; name: string }[];
}

/**
 * The bars of a result with one grouping, in the table's order: each labelled with its group and
 * its value for the first measure the reader may read. Null when the result is drawn as a table
 * alone, or holds nothing.
 */
export function barsOf(w: Words, run: RunResult): Bar[] | null {
  if (run.result.chart === 'table' || run.result.empty) return null;
  const m = shownMeasures(run)[0];
  if (!m) return null;
  return run.result.rows.map((row) => {
    const value = row.values[m.i] ?? 0;
    const text = valueText(w, m.measure, value, run);
    return { key: row.keys[0]!, label: interpolate(w.m.customReports.result.answerOne, { group: rowLabel(w, run, row.keys), values: text }).replace(/\.$/, ''), parts: [{ key: m.measure, count: value, role: 'ink', name: text }] };
  });
}

export interface DocumentLine {
  id: string;
  /** A report, listed first and opened in Report → Reports. */
  report: boolean;
  title: string;
  line: string;
  to: string;
  by: string | null;
  byLink: boolean;
}

/** The documents a history question lists: reports first, then the other documents, each with when, what, to whom and who marked it sent. */
export function documentGroups(w: Words, run: RunResult): { reports: DocumentLine[]; other: DocumentLine[] } | null {
  const index = run.result.measures.findIndex((m) => m.measure === 'documents_sent' && !m.withheld);
  if (index < 0) return null;
  const d = w.m.customReports.documents;
  const groups: { reports: DocumentLine[]; other: DocumentLine[] } = { reports: [], other: [] };
  for (const item of run.result.totalItems[index] ?? []) {
    const doc = item.document;
    if (!doc) continue;
    const party = doc.partyId ? (run.names[doc.partyId] ?? '') : (run.names.ours ?? '');
    const report = (REPORT_KINDS as readonly string[]).includes(doc.kind);
    // A report and a pack are given, as their own buttons say; a letter and a request are sent.
    const given = report || doc.kind === 'closure_pack';
    // A report is named by its title and described by its kind; any other document by its kind and number, "Payment request 1", and described by its title.
    const numbered = { payment_request: w.m.outgoingDoc.paymentRequest, change_request: w.m.money.changeDoc.title, word_request: w.m.customReports.documentKinds.word_request, closure_pack: w.m.archive.outgoingLabels.closure_pack };
    const line: DocumentLine = {
      id: item.id,
      report,
      title: report ? item.label : interpolate(numbered[doc.kind as keyof typeof numbered], { number: formatNumber(w.locale, doc.sequence), n: formatNumber(w.locale, doc.sequence) }),
      line: interpolate(doc.byLink ? d.opened : given ? d.given : d.sent, { kind: report ? valueLabel(w, 'document_kind', doc.kind, run.names) : own(w, item.label), date: longDate(w, doc.on) }),
      to:
        doc.recipients.length > 0
          ? interpolate(d.to, { names: join(w, doc.recipients.map((r) => interpolate(d.recipient, { name: own(w, r.name), party: own(w, r.party) }))) })
          : interpolate(d.toParty, { party: own(w, party) }),
      by: doc.sentBy ? interpolate(given ? d.givenBy : d.by, { name: own(w, doc.sentBy) }) : null,
      byLink: doc.byLink,
    };
    (report ? groups.reports : groups.other).push(line);
  }
  return groups;
}

// ---------------------------------------------------------------------------------------------
// The form
// ---------------------------------------------------------------------------------------------

/** The catalogue's measures by where they come from, in the form's order. */
export const MEASURE_AREAS: { area: keyof Messages['customReports']['form']['areas']; measures: Measure[] }[] = [
  { area: 'schedule', measures: ['tasks', 'tasks_overdue', 'tasks_late', 'working_days_late', 'milestones_due', 'milestones_overdue', 'milestones_missed', 'work_done_days'] },
  { area: 'commitments', measures: ['commitments', 'commitments_overdue', 'commitments_at_risk'] },
  { area: 'registers', measures: ['risks_open', 'risks_attention', 'risks_past_review', 'issues_open'] },
  { area: 'decisions', measures: ['decisions', 'decisions_overdue', 'change_requests', 'client_requests'] },
  { area: 'money', measures: ['deliveries', 'amount_requested', 'amount_paid', 'amount_overdue', 'budget', 'spent', 'work_done_value'] },
  { area: 'documents', measures: ['documents_sent'] },
  { area: 'sprints', measures: ['items_done', 'points_done'] },
];

/** The areas a project offers: work in sprints only where the project's work runs in sprints (catalogue version 2). */
export function measureAreas(catalogue: Pick<Catalogue, 'worksInSprints'>): typeof MEASURE_AREAS {
  return MEASURE_AREAS.filter((a) => a.area !== 'sprints' || catalogue.worksInSprints);
}

/** The groupings every chosen measure accepts: only those are offered. */
export function dimensionsFor(measures: readonly Measure[]): Dimension[] {
  const all: Dimension[] = [...TIME_DIMENSIONS, 'party', 'phase', 'budget_line', 'state', 'attention', 'document_kind', 'sprint', 'release', 'epic', 'item_kind'];
  return measures.length === 0 ? [] : all.filter((d) => measures.every((m) => accepts(m, d)));
}

/** The filters every chosen measure accepts, each with the values it may keep. */
export function filtersFor(measures: readonly Measure[], catalogue: Pick<Catalogue, 'parties' | 'phases' | 'budgetLines' | 'sprints' | 'releases' | 'epics'>): { name: FilterName; values: string[] }[] {
  if (measures.length === 0) return [];
  const values = (name: FilterName): string[] => {
    switch (name) {
      case 'party':
        return catalogue.parties.map((p) => p.id);
      case 'party_kind':
        return [...PARTY_KIND_VALUES];
      case 'phase':
        return catalogue.phases.map((p) => p.id);
      case 'budget_line':
        return catalogue.budgetLines.map((b) => b.id);
      case 'state':
        return [...new Set(measures.flatMap((m) => stateValues(m)))];
      case 'attention':
        return [...ATTENTION_VALUES];
      case 'document_kind':
        return [...DOCUMENT_KIND_VALUES];
      case 'sprint':
        return catalogue.sprints.map((x) => x.id);
      case 'release':
        return catalogue.releases.map((x) => x.id);
      case 'epic':
        return catalogue.epics.map((x) => x.id);
      case 'item_kind':
        return [...ITEM_KIND_VALUES];
    }
  };
  return FILTERS.filter((f) => measures.every((m) => accepts(m, f)))
    .map((name) => ({ name, values: values(name) }))
    .filter((f) => f.values.length > 0);
}

/** Whether any chosen measure is dated, so the report has a period. */
export const needsPeriod = (measures: readonly Measure[]) => measures.some((m) => MEASURE_INFO[m].date !== null);

/** The names of the project's own records a description may hold, for the form and the words. */
export function namesOf(catalogue: Pick<Catalogue, 'parties' | 'phases' | 'budgetLines'>): Record<string, string> {
  return Object.fromEntries([...catalogue.parties, ...catalogue.phases, ...catalogue.budgetLines].map((x) => [x.id, x.name]));
}
