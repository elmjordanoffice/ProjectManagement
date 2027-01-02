/**
 * A report's content in words, in one language (docs/reports-and-sponsor.md sections 12.3 and 12.4):
 * each block's heading and lines, its figures as shown with their sources and hand edits, and its
 * visual. One layout serves the report's page, the numbered lines Deputy words around (E1…), and the
 * words stored in its content for its files and live link page (frozen.ts), so a report reads the
 * same in the app, in Deputy's lines and in a file.
 *
 * Figures are read from the content as shown, so a figure edited by hand shows wherever it is used.
 * Code words every sentence; nothing here computes a figure the composer did not.
 */
import { benefitLine } from '../benefits/report';
import { createHash } from 'node:crypto';
import { calendarDaysBetween, deliveredOf, MEASURE_INFO, NO_VALUE, REPORT_KINDS, shownStatus, withOff, type DayOff, type Dimension, type Measure, type ProjectStatus, type ReportAudience } from '@almodeer/domain';
import {
  audienceName,
  budgetWords,
  contractDateText,
  contractSource,
  dayOffText,
  expectedText,
  deliveredDayText,
  deliveredText,
  dueDayText,
  forecastSentence,
  firstStatusLines,
  forecastTitle,
  formatDate,
  formatNumber,
  interpolate,
  intlTag,
  isolate,
  likelyToMissLabel,
  messages,
  moneyText,
  noStatusSaid,
  pluralise,
  projectStatusWord,
  reasonLines,
  releaseName,
  reportKindName,
  sponsorStatusSentence,
  sprintName,
  unlinkedItsWords,
  updatedLine,
  waitsForText,
  type DateLength,
  type ForecastForWords,
  type Locale,
  type ProjectStatusWord,
  type ReasonForWords,
  type StatusReader,
} from '@almodeer/i18n';
import { periodWords } from '../delivery/document';
import type { ReportChart } from '../exports/reportCharts';
import { agileFigureLabel, agileName, releasesLines, sprintsLines, velocityLines } from './agileLayout';
import { contentRule, flagOf, holdsFlaggedPart } from './compose';
import { composedDay, computedOnly, contractDates, isListBlock, type ContentBlock, type CustomTable, type ListBlock, type ContentBlockKey, type ContentRow, type FigureSource, type FigureUnit, type FigureValue, type ReportContent, type StoredReasonWords } from './content';

/** A figure row as stored, with who edited it by hand. */
export interface FigureRow {
  key: string;
  label: string;
  unit: FigureUnit;
  source: FigureSource;
  computed: FigureValue;
  edited: FigureValue | null;
  editedBy: string | null;
}

export interface LaidFigure {
  key: string;
  label: string;
  unit: FigureUnit;
  /** As shown, in words. */
  value: string;
  raw: FigureValue;
  /** What Almodeer computed, in words and as stored. */
  computedText: string;
  computed: FigureValue;
  /** Changed by hand to differ from the value computed. */
  edited: { by: string | null } | null;
  /** Whether a manager may change it by hand: never the status, its "since" day or the forecast's dates, and never a date the contract gives. */
  editable: boolean;
  /** A date the contract gives, which is put right there. */
  contracts?: true;
  /** Where it came from; none in a copy read outside our organisation (`outsideCopy`). */
  source: FigureSource | null;
}

export interface LaidLine {
  text: string;
  /** The record it names, which it opens. */
  recordId: string | null;
  source: FigureSource | null;
  /** A register entry left out for this audience unless included on purpose. */
  flagged: boolean;
}

export interface LaidBlock {
  key: ContentBlockKey;
  heading: string;
  /** Flagged for the report's audience: in only when included on purpose (section 12.5). */
  flag: 'internal' | 'not_whole_team' | null;
  lines: LaidLine[];
  /** Said when the block has nothing to list. */
  empty: string | null;
  /**
   * The block is not in the copy its readers get, heading and all: it would list only what is marked safe
   * for them, and nothing is, or compare a budget that nobody entered. To say the first would tell them that
   * something is held back, so only the managers' draft does (`draftNotes`).
   */
  leftOut?: true;
  figures: LaidFigure[];
  chart: ReportChart | null;
  /** More charts after the first: one for each release of a block of releases. */
  moreCharts?: ReportChart[];
  /** The status block's sentences an organisation template fills (section 12.6), in this language. */
  fields?: Partial<Record<StatusTextField, string>>;
  /** A saved custom report's table, as its files show it: a line naming it, its header and its rows. */
  tables?: LaidTable[];
}

export interface LaidTable {
  title: string;
  header: string[];
  rows: string[][];
  total: string | null;
}

/** The template fields the status block words besides its figures: its sentence with the likely finish, its time and the note. */
export type StatusTextField = 'status.sentence' | 'status.updated' | 'status.note';

export interface LaidReport {
  language: Locale;
  title: string;
  period: string;
  meta: string[];
  blocks: LaidBlock[];
}

export interface LayoutContext {
  locale: Locale;
  /** The report's title, as its document holds it. */
  title: string;
  /** Lines under the title: who prepared and approved it. */
  meta?: string[];
}

const words = (locale: Locale) => messages(locale).reports;
export const own = (locale: Locale, text: string) => (locale === 'ar' ? isolate(text) : text);

/** A record's name that stands as a sentence of its own before what is said of it, so it ends as one, with its stop on its own side of the words. */
export const asSentence = (name: string) => (/[.!?؟…]\u2069?$/.test(name) ? name : name.replace(/\u2069?$/, '.$&'));
const day = (locale: Locale, iso: string) => formatDate(locale, iso, 'long');

/** A figure's value in words. */
export function figureText(locale: Locale, unit: FigureUnit, value: FigureValue, money: { currency: string; digits: number }): string {
  if (value === null) return '–';
  switch (unit) {
    case 'date':
      return day(locale, String(value));
    case 'minor':
      return moneyText(locale, BigInt(value), money);
    case 'count':
    case 'points':
      return formatNumber(locale, Number(value));
    case 'status':
      return projectStatusWord(locale, value as ProjectStatusWord);
    case 'text':
      return String(value);
  }
}

/** The period in words: "1 to 10 March 2027" as two dates, or one day. */
export function periodText(locale: Locale, period: { from: string; to: string }): string {
  return period.from === period.to ? day(locale, period.to) : interpolate(words(locale).report.period, { from: day(locale, period.from), to: day(locale, period.to) });
}

/** The default title of a report: its kind and date, a milestone's name, or the whole project. */
export function reportTitle(locale: Locale, kind: ReportContent['reportKind'], date: string, milestone: string | null): string {
  const t = words(locale).titles;
  const name = reportKindName(locale, kind);
  if (kind === 'milestone_closure') return milestone ? interpolate(t.milestone, { kind: name, name: milestone }) : interpolate(t.closure, { kind: name });
  return interpolate(t.dated, { kind: name, date: day(locale, date) });
}

/**
 * A stored reason as its words read it, and whose words: the sponsor's, naming the cost reasons'
 * amounts, only in a report for the sponsor that keeps them; everyone else's otherwise, which name
 * none. A report is never in the managers' words, so a payment's title and amount are never stored;
 * a part the words never read is filled here only so the shared words can be called with one shape.
 */
export function reasonForWords(r: StoredReasonWords, audience: ReportContent['audience'], money: { currency: string; digits: number }): { reason: ReasonForWords; reader: StatusReader } {
  const reader: StatusReader = audience === 'sponsor' ? 'sponsor' : 'other';
  switch (r.key) {
    case 'payment_overdue':
      return { reason: { key: r.key, items: r.items.map((i) => ({ label: '', due: i.due, amountMinor: 0n })) }, reader };
    case 'spent_over_budget':
      return r.amounts
        ? { reason: { key: r.key, ...r.amounts, spentMinor: BigInt(r.amounts.spentMinor), plannedMinor: BigInt(r.amounts.plannedMinor) }, reader }
        : { reason: { key: r.key, spentMinor: 0n, plannedMinor: 0n, ...money }, reader: 'other' };
    case 'likely_after_contract':
      return { reason: { ...r, back: null }, reader };
    case 'cost_forecast_over':
      return r.amounts
        ? { reason: { key: r.key, firstOn: r.firstOn, ...r.amounts, forecastMinor: BigInt(r.amounts.forecastMinor), plannedMinor: BigInt(r.amounts.plannedMinor), back: null }, reader }
        : { reason: { key: r.key, firstOn: r.firstOn, forecastMinor: null, plannedMinor: 0n, ...money, back: null }, reader: 'other' };
    case 'owed_work_at_risk':
      return { reason: { ...r, back: null }, reader };
    default:
      return { reason: r, reader };
  }
}

/** The figures as the content shows them, in words. */
export class Shown {
  private readonly contracts: ReadonlySet<string>;

  constructor(
    private readonly content: ReportContent,
    private readonly locale: Locale,
    private readonly money: { currency: string; digits: number },
  ) {
    this.contracts = contractDates(content.blocks);
  }

  raw(key: string | undefined): FigureValue {
    if (!key) return null;
    return this.content.figures[key]?.value ?? null;
  }

  text(key: string | undefined): string {
    const f = key ? this.content.figures[key] : undefined;
    return f ? figureText(this.locale, f.unit, f.value, this.money) : '–';
  }

  date(key: string | undefined): string | null {
    const v = this.raw(key);
    return typeof v === 'string' ? v : null;
  }

  /** The clause a date comes from. A day changed by hand has none: the clause gives another. */
  clause(key: string | undefined, source: string | null | undefined): string | null {
    return key && this.content.figures[key]?.edited ? null : (source ?? null);
  }

  figure(key: string, label: string): LaidFigure | null {
    const f = this.content.figures[key];
    if (!f) return null;
    const contracts = this.contracts.has(key);
    return {
      key,
      label,
      unit: f.unit,
      value: figureText(this.locale, f.unit, f.value, this.money),
      raw: f.value,
      computedText: figureText(this.locale, f.unit, f.computedValue, this.money),
      computed: f.computedValue,
      edited: f.edited ? { by: f.editedBy } : null,
      editable: !computedOnly(f.from) && !contracts,
      ...(contracts ? { contracts } : {}),
      source: f.from,
    };
  }
}

const ROLE_LABELS = (locale: Locale) => words(locale).roles;

/** The label of a figure: its role, with the record it belongs to where it has one. */
function labelOf(locale: Locale, role: string, name: string | null): string {
  const roles = ROLE_LABELS(locale) as Record<string, string>;
  const word = roles[role] ?? role;
  // A name that ends a sentence loses its full stop before the role: "Scope disputes because Annex A is missing: review by".
  return name ? interpolate(roles.named!, { name: own(locale, name.replace(/[.。؟?]$/, '')), role: word }) : word;
}

/** Joins a row's sentences, each with its record's source, as "{text} ({source})": a clause named in the report's own language, «البند 4.4». */
const withSource = (locale: Locale, text: string, source: string | null | undefined) => (source ? interpolate(words(locale).lines.source, { text, source: contractSource(locale, source) }) : text);
const startOf = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const sentences = (...parts: (string | null | false | undefined)[]) => parts.filter((p): p is string => !!p).join(' ');

/** A row's due date in words, with where the contract sets it, and both dates while the contract gives two: "due 15 June 2027 (Clause 6.2) or 22 June 2027 (Annex B, M7); the contract gives two dates". Null with none. */
function dueText(locale: Locale, r: ContentRow, shown: Shown, options: { role?: 'due' | 'contract'; length?: DateLength; sources?: boolean } = {}): string | null {
  const key = r.figures[options.role ?? 'due'];
  const due = shown.date(key);
  if (!due) return null;
  const other = shown.date(r.figures.other);
  return contractDateText(locale, { due, source: shown.clause(key, r.source), other: other ? { date: other, source: shown.clause(r.figures.other, r.otherSource) } : null, off: r.off }, { sources: options.sources ?? true, length: options.length });
}

/** "15 May 2027 (a Saturday, so by 13 May)", with its clause where the line has no other place for it. */
const offDay = (locale: Locale, off: DayOff, source: string | null = null): string =>
  dayOffText(locale, off, { day: (on) => day(locale, on), near: (on) => formatDate(locale, on, 'dayMonth'), source: source && contractSource(locale, source) });

/** Its due date alone, in a line with words of its own. */
const dueDay = (locale: Locale, r: ContentRow, shown: Shown): string => (r.off ? offDay(locale, r.off) : shown.text(r.figures.due));

/** When a row's work is expected, each date with what it rests on; null when the report gives none, as a client's does not. */
const expectedOf = (locale: Locale, r: ContentRow, shown: Shown): string | null => expectedText(locale, { restToPlan: shown.date(r.figures.expected), atPace: shown.date(r.figures.atPace) });

/** A row delivered and waiting for its party (E168): the day, how late that was by the dates the row gives, and whom it waits for. A client's own report leaves the last out, being theirs, and of work of ours how late it was. Null for any other. */
/** Why a milestone of the contract has no day of its own: "No work leads to it yet." */
export const noWorkSaid = (locale: Locale, r: Pick<ContentRow, 'tags'>): string | null => (r.tags.includes('unlinked') ? `${unlinkedItsWords(locale).title}.` : null);

function deliveredLine(locale: Locale, r: ContentRow, shown: Shown, audience: ReportAudience, side: 'we' | 'they'): string | null {
  const on = shown.date(r.figures.delivered);
  if (!on || !r.tags.includes('delivered')) return null;
  const dates = audience === 'client' && side === 'we' ? [] : [shown.date(r.figures.due ?? r.figures.contract), shown.date(r.figures.other)].filter((d): d is string => d !== null).sort();
  const to = r.tags.includes('for_client') ? (audience === 'client' ? undefined : 'client') : r.tags.includes('for_party') ? 'party' : null;
  return `${deliveredText(locale, deliveredOf({ status: 'not_started', deliveredOn: on, deliveredTo: to, dates })!)}.`;
}

function rowLines(locale: Locale, block: ListBlock, shown: Shown, content: ReportContent, today: string): LaidLine[] {
  const l = words(locale).lines;
  const name = (r: ContentRow) => own(locale, r.name);
  const alone = (r: ContentRow) => asSentence(name(r));
  const line = (r: ContentRow, text: string, source: FigureSource | null): LaidLine => ({ text, recordId: r.id, source, flagged: r.internal === true && flagOf(content.audience) !== null });
  switch (block.key) {
    case 'milestones':
      return block.rows.map((r) => {
        const due = dueText(locale, r, shown);
        const expected = expectedOf(locale, r, shown);
        // A report stored with planned dates keeps the line it was sent with.
        const asSent = !r.figures.planned || r.figures.done ? null : due ? interpolate(l.asSent.milestoneOpen, { name: name(r), due: withSource(locale, shown.text(r.figures.due), r.source), planned: shown.text(r.figures.planned) }) : interpolate(l.asSent.milestonePlanned, { name: name(r), planned: shown.text(r.figures.planned) });
        const head = asSent
          ? asSent
          : r.figures.done
          ? interpolate(l.milestoneDone, { name: name(r), done: shown.text(r.figures.done) })
          : r.tags.includes('done')
            ? interpolate(l.milestoneDoneNoDate, { name: name(r) })
            : due
              ? interpolate(l.milestoneOpen, { name: name(r), due })
              : expected
                ? interpolate(l.expectedNoDue, { name: name(r), expected })
                : interpolate(l.milestoneOpenNoDate, { name: name(r) });
        const later = !r.tags.includes('done') && due && expected ? interpolate(l.expectedOn, { expected }) : null;
        return line(r, sentences(head, r.tags.includes('late') && l.late, r.tags.includes('passed') && l.milestoneNotDone, deliveredLine(locale, r, shown, content.audience, 'we'), later, noWorkSaid(locale, r), r.tags.includes('accepted') && l.accepted, r.tags.includes('deemed') && l.deemed), { measure: 'task', taskId: r.id });
      });
    case 'milestones_expected':
      return block.rows.map((r) => {
        const due = dueText(locale, r, shown);
        const expected = expectedOf(locale, r, shown) ?? '–';
        return line(r, sentences(interpolate(l.expectedNoDue, { name: name(r), expected }), due && interpolate(l.dueOn, { due: startOf(due) }), r.tags.includes('expected_after') && l.expectedAfter), { measure: 'task', taskId: r.id });
      });
    case 'milestone':
      return block.rows.map((r) => {
        const expected = expectedOf(locale, r, shown);
        const contract = shown.date(r.figures.other) || r.off ? dueText(locale, r, shown, { role: 'contract' }) : null;
        return line(
          r,
          sentences(
            interpolate(l.milestone, { name: alone(r) }),
            r.figures.baseline && interpolate(l.milestoneBaseline, { date: shown.text(r.figures.baseline) }),
            contract ? interpolate(l.dueOn, { due: startOf(contract) }) : r.figures.contract && interpolate(l.milestoneContract, { date: withSource(locale, shown.text(r.figures.contract), shown.clause(r.figures.contract, r.source)) }),
            r.figures.done ? interpolate(l.milestoneDoneOn, { date: shown.text(r.figures.done) }) : r.tags.includes('done') ? l.milestoneDoneAlone : (deliveredLine(locale, r, shown, content.audience, 'we') ?? l.milestoneNotDone),
            expected && interpolate(l.expectedOn, { expected }),
            noWorkSaid(locale, r),
            r.tags.includes('accepted') && l.accepted,
            r.tags.includes('deemed') && l.deemed,
          ),
          { measure: 'task', taskId: r.id },
        );
      });
    case 'risks':
      return block.rows.map((r) => {
        const like = r.tags.find((x) => x.startsWith('likelihood_'))?.slice('likelihood_'.length) as keyof typeof l.ratings | undefined;
        const impact = r.tags.find((x) => x.startsWith('impact_'))?.slice('impact_'.length) as keyof typeof l.ratings | undefined;
        const head = like && impact ? interpolate(l.risk, { name: alone(r), likelihood: l.ratings[like], impact: l.ratings[impact] }) : interpolate(l.riskUnrated, { name: alone(r) });
        return line(r, sentences(head, r.figures.review && interpolate(l.reviewBy, { date: shown.text(r.figures.review) })), { measure: 'register_entry', entryId: r.id });
      });
    case 'lessons':
      return block.rows.map((r) => line(r, sentences(interpolate(l.entry, { name: alone(r) }), r.nextTime && asSentence(own(locale, r.nextTime))), { measure: 'register_entry', entryId: r.id }));
    case 'issues':
      return block.rows.map((r) => line(r, sentences(interpolate(l.entry, { name: alone(r) }), r.figures.review && interpolate(l.reviewBy, { date: shown.text(r.figures.review) })), { measure: 'register_entry', entryId: r.id }));
    case 'benefits':
      // Each benefit with its latest value and what its values show, in the Benefits page's words (docs/closure-and-portfolio.md section 5.10).
      return block.rows.map((r) => line(r, benefitLine(locale, r, (key) => shown.raw(key)), { measure: 'register_entry', entryId: r.id }));
    case 'decisions':
      return block.rows.map((r) => {
        const text = r.figures.decided
          ? r.source
            ? interpolate(l.decided, { name: alone(r), date: shown.text(r.figures.decided), chosen: own(locale, r.source) })
            : interpolate(l.decidedPlain, { name: alone(r), date: shown.text(r.figures.decided) })
          : r.figures.decideBy
            ? interpolate(l.toDecide, { name: alone(r), date: shown.text(r.figures.decideBy) })
            : interpolate(l.toDecidePlain, { name: alone(r) });
        return line(r, text, { measure: 'decision', decisionId: r.id });
      });
    case 'changes':
      return block.rows.map((r) => {
        const state = (r.tags[0] ?? 'assessing') as keyof typeof l.changeStates;
        const stateText = interpolate(l.changeStates[state] ?? l.changeStates.assessing, { date: shown.text(r.figures.sent) });
        return line(r, sentences(interpolate(l.change, { number: formatNumber(locale, Number(r.source ?? 0)), name: name(r) }), stateText), { measure: 'change_request', changeRequestId: r.id });
      });
    case 'we_owe':
    case 'you_owe':
      return block.rows.map((r) => {
        // Nothing is needed from them until ours has come, whatever the day first agreed was.
        if (r.tags.includes('after_ours')) return line(r, interpolate(r.tags.includes('agreed') ? l.afterOursAgreed : l.afterOurs, { name: name(r), date: dueDay(locale, r, shown) }), null);
        // Work that waits for earlier work: a client reads their own pieces by name and anything else as the project team's.
        const waits = r.tags.includes('waits') ? waitsForText(locale, (r.waitsFor ?? []).map((n) => own(locale, n)), r.tags.includes('waits_for_team')) : null;
        const due = r.tags.includes('agreed') ? interpolate(messages(locale).commitments.dueAgreed, { date: shown.text(r.figures.due) }) : dueText(locale, r, shown);
        return line(r, sentences(interpolate(l.owe, { name: name(r), due: due ?? '–' }), waits && `${waits}.`, deliveredLine(locale, r, shown, content.audience, block.key === 'we_owe' ? 'we' : 'they'), r.tags.includes('late') && l.late, r.tags.includes('passed') && l.milestoneNotDone, r.tags.includes('overdue') && l.overdue, noWorkSaid(locale, r)), null);
      });
    case 'deliveries':
      return block.rows.map((r) => {
        const state = (r.tags[0] ?? 'delivered') as keyof typeof l.deliveryStates;
        return line(
          r,
          sentences(interpolate(l.delivery, { name: name(r), delivered: shown.text(r.figures.delivered) }), interpolate(l.deliveryStates[state] ?? l.deliveryStates.delivered, { date: shown.text(r.figures.accepted) })),
          { measure: 'acceptance', acceptanceId: r.id, taskId: r.id },
        );
      });
    case 'payments':
    case 'final_payments':
      return block.rows.map((r) =>
        line(
          r,
          sentences(
            interpolate(l.payment, { name: name(r), amount: shown.text(r.figures.amount) }),
            r.figures.sent ? interpolate(l.paymentSent, { sent: shown.text(r.figures.sent) }) : l.paymentDraft,
            r.figures.due && interpolate(l.paymentDue, { due: shown.text(r.figures.due) }),
            r.figures.paid && interpolate(l.paymentPaid, { paid: shown.text(r.figures.paid) }),
            r.tags.includes('overdue') && l.overdue,
          ),
          { measure: 'payment_request', outgoingId: r.id },
        ),
      );
    case 'coming_up':
      return block.rows.map((r) => {
        const on = dueText(locale, r, shown) ?? expectedOf(locale, r, shown) ?? (r.off ? offDay(locale, r.off, r.source) : withSource(locale, shown.text(r.figures.on), shown.clause(r.figures.on, r.source)));
        return line(r, sentences(interpolate(l.comingUp, { name: r.tags.includes('next_report') ? l.nextReport : name(r), on }), noWorkSaid(locale, r)), null);
      });
    case 'needs_from_sponsor':
      return block.rows.map((r) => {
        const asks = l.asks[(r.tags[0] ?? 'decide') as keyof typeof l.asks] ?? l.asks.decide;
        const date = shown.date(r.figures.decideBy);
        const text = date
          ? interpolate(date < today ? l.needWas : l.need, { asks, name: name(r), date: shown.text(r.figures.decideBy) })
          : interpolate(l.needPlain, { asks, name: name(r) });
        return line(r, text, { measure: 'decision', decisionId: r.id });
      });
    case 'follow_ups':
      return block.rows.map((r) => {
        const expected = expectedOf(locale, r, shown);
        return line(r, r.figures.finish ? interpolate(l.asSent.followUp, { name: name(r), finish: shown.text(r.figures.finish) }) : expected ? interpolate(l.expectedNoDue, { name: name(r), expected }) : interpolate(l.milestoneOpenNoDate, { name: name(r) }), { measure: 'task', taskId: r.id });
      });
  }
}

/** Under what each side owes: where the list stops, and how many open commitments it leaves out, so a client never takes it for everything. */
function upToText(locale: Locale, { on, later, undated, cut }: NonNullable<ListBlock['upTo']>, listed: number): string {
  const l = words(locale).lines;
  const date = day(locale, on);
  return sentences(
    listed === 0 ? interpolate(l.upToNone, { date }) : cut > 0 ? pluralise(locale, l.upToCut, cut, { date }) : interpolate(l.upTo, { date }),
    later > 0 && pluralise(locale, l.moreLater, later),
    undated > 0 && pluralise(locale, l.moreUndated, undated),
  );
}

/** One value a saved custom report groups by, named in a language: a party's or a phase's name, a state, a week, a month or a quarter. */
function groupName(locale: Locale, dimension: Dimension, key: string, names: Readonly<Record<string, string>>): string {
  const c = messages(locale).customReports;
  if (key === NO_VALUE) return dimension === 'party' ? c.none.party : dimension === 'phase' ? c.none.phase : c.none.other;
  switch (dimension) {
    case 'party':
    case 'phase':
    case 'budget_line':
      return own(locale, names[key] ?? key);
    case 'state':
      return c.states[key as keyof typeof c.states] ?? key;
    case 'attention':
      return c.attention[key as keyof typeof c.attention] ?? key;
    case 'document_kind':
      return (REPORT_KINDS as readonly string[]).includes(key) ? reportKindName(locale, key as (typeof REPORT_KINDS)[number]) : (c.documentKinds[key as keyof typeof c.documentKinds] ?? key);
    case 'week':
      return interpolate(c.week, { date: day(locale, key) });
    case 'month':
      return new Intl.DateTimeFormat(intlTag(locale), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${key}-01T00:00:00Z`));
    case 'quarter':
      return interpolate(c.periods.quarter, { quarter: c.periods.quarterNames[Number(key.slice(6)) - 1] ?? key.slice(6), year: key.slice(0, 4) });
    case 'sprint':
    case 'release':
    case 'epic':
      return customRecordName(locale, dimension, names[key] ?? key);
    case 'item_kind':
      return messages(locale).agile.kinds[key as keyof ReturnType<typeof messages>['agile']['kinds']] ?? key;
  }
}

/**
 * A sprint, a release or an epic as a custom report groups by it: an epic by its name, and a sprint or
 * a release by its own name, or by its number as "Sprint {n}" or "Release {n}" in the language when it
 * has none (customReports/facts.ts names such a one by its number alone).
 */
export function customRecordName(locale: Locale, dimension: 'sprint' | 'release' | 'epic', name: string): string {
  if (dimension !== 'epic' && /^\d+$/.test(name)) return dimension === 'sprint' ? sprintName(locale, Number(name)) : releaseName(locale, Number(name));
  return own(locale, name);
}

/** A row of a saved custom report named by its groups, joined. */
const groupOf = (locale: Locale, t: CustomTable, keys: readonly string[]) => keys.map((k, i) => groupName(locale, t.dimensions[i]!, k, t.names)).join(messages(locale).customReports.result.joiner);

/** A saved custom report's value with its measure, as its answer says it: "1 late task", "SAR 960,000 requested". */
function valuePhrase(locale: Locale, t: CustomTable, measure: Measure, value: number): string {
  const phrase = messages(locale).customReports.values[measure];
  return MEASURE_INFO[measure].unit === 'amount' ? pluralise(locale, phrase, 0, { amount: moneyText(locale, BigInt(Math.round(value)), t.money) }) : pluralise(locale, phrase, value);
}

/**
 * A saved custom report's lines and table, from its figures as shown, so a hand edit shows wherever
 * the value is used: a line naming it and its period, a line for each group with its values, and the
 * totals; the table holds the same values under each measure's name, for its files.
 */
function customLines(locale: Locale, block: Extract<ContentBlock, { key: 'custom' }>, shown: Shown): { lines: LaidLine[]; tables: LaidTable[] } {
  const l = words(locale).lines;
  const r = messages(locale).customReports.result;
  const lines: LaidLine[] = [];
  const tables: LaidTable[] = [];
  const line = (text: string): LaidLine => ({ text, recordId: null, source: null, flagged: false });
  for (const t of block.tables) {
    const measures = t.measures.map((measure, m) => ({ measure, m })).filter(({ m }) => !t.withheld[m]);
    const valueOf = (key: string | null) => {
      const v = shown.raw(key ?? undefined);
      return v === null ? null : Number(v);
    };
    const values = (keys: readonly (string | null)[]) =>
      measures.flatMap(({ measure, m }) => {
        const v = valueOf(keys[m] ?? null);
        return v === null ? [] : [valuePhrase(locale, t, measure, v)];
      }).join(locale === 'ar' ? '، ' : ', ');
    const title = t.period ? interpolate(l.customTable, { name: own(locale, t.name), from: day(locale, t.period.from), to: day(locale, t.period.to) }) : interpolate(l.customTableUndated, { name: own(locale, t.name) });
    lines.push(line(title));
    if (t.dimensions.length > 0) for (const row of t.rows) lines.push(line(interpolate(r.answerOne, { group: groupOf(locale, t, row.keys), values: values(row.figures) })));
    const total = interpolate(l.customTotal, { values: values(t.totals) });
    lines.push(line(total));
    const custom = messages(locale).reporting.custom;
    tables.push({
      title,
      header: [...t.dimensions.map((d) => custom.dimensions[d]), ...measures.map(({ measure }) => custom.measures[measure])],
      rows: (t.dimensions.length > 0 ? t.rows : [{ keys: [], figures: t.totals }]).map((row) => [
        ...row.keys.map((k, i) => groupName(locale, t.dimensions[i]!, k, t.names)),
        ...measures.map(({ m }) => shown.text(row.figures[m] ?? undefined)),
      ]),
      total: t.dimensions.length > 0 ? total : null,
    });
  }
  return { lines, tables };
}

/** The figures a block shows, labelled by their role and record. */
function blockFigures(locale: Locale, block: ContentBlock, shown: Shown): LaidFigure[] {
  const out: LaidFigure[] = [];
  const push = (key: string | undefined, role: string, name: string | null) => {
    if (!key) return;
    const f = shown.figure(key, labelOf(locale, role, name));
    if (f) out.push(f);
  };
  if (block.key === 'status' || block.key === 'budget' || block.key === 'still_open') {
    for (const [role, key] of Object.entries(block.figures)) push(key, role, null);
  } else if (block.key === 'work') {
    push(block.figures.done, 'workDoneCount', null);
    push(block.figures.next, 'workNextCount', null);
    for (const r of block.done) push(r.figures.finish, 'finish', r.name);
    for (const r of block.next) for (const [role, key] of Object.entries(r.figures)) push(key, role, r.name);
  } else if (block.key === 'changed_since') {
    for (const r of block.rows) push(r.figures.on, 'on', r.name);
  } else if (block.key === 'custom') {
    const l = words(locale).lines;
    for (const t of block.tables) {
      const measure = (m: number) => messages(locale).reporting.custom.measures[t.measures[m]!];
      t.rows.forEach((row) =>
        row.figures.forEach((key, m) => {
          const f = key ? shown.figure(key, interpolate(l.customFigure, { name: own(locale, t.name), group: groupOf(locale, t, row.keys), measure: measure(m) })) : null;
          if (f) out.push(f);
        }),
      );
      t.totals.forEach((key, m) => {
        const f = key ? shown.figure(key, interpolate(l.customFigureTotal, { name: own(locale, t.name), measure: measure(m) })) : null;
        if (f) out.push(f);
      });
    }
  } else if (block.key === 'sprints') {
    const name = agileName.sprint(locale, block.sprint);
    for (const [role, key] of Object.entries(block.figures)) {
      const f = shown.figure(key, agileFigureLabel(locale, role as 'done', name));
      if (f) out.push(f);
    }
  } else if (block.key === 'releases') {
    for (const r of block.rows) {
      for (const [role, key] of Object.entries(r.figures)) {
        const f = shown.figure(key, agileFigureLabel(locale, role as 'done', agileName.release(locale, r)));
        if (f) out.push(f);
      }
    }
  } else if (block.key === 'velocity') {
    const f = block.figures.average ? shown.figure(block.figures.average, agileFigureLabel(locale, 'average', '')) : null;
    if (f) out.push(f);
  } else if (isListBlock(block)) {
    for (const r of block.rows) for (const [role, key] of Object.entries(r.figures)) push(key, role === 'due' && r.tags.includes('agreed') ? 'agreed' : role, r.name);
  }
  return out;
}

export function forecastOf(block: Extract<ContentBlock, { key: 'status' }>, shown: Shown): ForecastForWords {
  const f = block.forecast;
  const contract = shown.date(block.figures.contractDate);
  const likely = shown.date(block.figures.likely);
  return {
    case: f.case,
    key: f.keyName ? { name: f.keyName } : null,
    contract: contract ? { date: contract, source: f.contractSource, ...withOff({ off: f.contractOff }) } : null,
    earliest: shown.date(block.figures.earliest),
    likely,
    pace: f.pace,
    remaining: f.remaining,
    needed: f.needed,
    baselineSavedOn: f.baselineSavedOn,
    against: f.against && f.against.days === undefined && contract && likely ? { ...f.against, days: calendarDaysBetween(contract, likely) } : f.against ? { ...f.against, days: f.against.days ?? null } : null,
    oneDate: f.oneDate,
    done: f.done ?? null,
    ...(f.delivered ? { delivered: f.delivered } : {}),
    ...(f.unlinked ? { unlinked: f.unlinked } : {}),
    agile: f.agile ?? null,
  };
}

/**
 * Why a project has no status yet, for its report: what builds up against the first one with the day it starts to count, or, for
 * whoever isn't told what that is, that something does. Nothing where the project has no plan, or no work leads to its go-live, since
 * the forecast says that; and null for a client, who is told nothing of a status that isn't there.
 */
export function withoutStatus(locale: Locale, block: Extract<ContentBlock, { key: 'status' }>, forecast: ForecastForWords, audience: ReportContent['audience']): string[] | null {
  if (audience === 'client') return null;
  if (forecast.case === 'no_schedule' || forecast.case === 'unlinked') return [];
  const ahead = (block.first ?? []).map((of) => ({ ...of, reasons: of.reasons.map((r) => reasonForWords(r, audience, block.money).reason) }));
  return firstStatusLines(locale, ahead, forecast, audience === 'sponsor' ? 'sponsor' : 'other', { money: block.money });
}

function statusLines(
  locale: Locale,
  block: Extract<ContentBlock, { key: 'status' }>,
  shown: Shown,
  content: ReportContent,
): { lines: LaidLine[]; chart: ReportChart | null; fields: Partial<Record<StatusTextField, string>> } {
  const l = words(locale).lines;
  const forecast = forecastOf(block, shown);
  // The rule's status as every screen shows it: "Finished" once the key date's milestone is done with nothing counting.
  const rule = shown.raw(block.figures.word) as ProjectStatus | null;
  const status: ProjectStatusWord | null = rule ? shownStatus(rule, forecast.case === 'finished') : null;
  const since = shown.date(block.figures.since);
  const reader = content.audience === 'client' ? ('client' as const) : ('other' as const);
  const lines: LaidLine[] = [];
  const statusSource: FigureSource = { measure: 'status', snapshotId: block.snapshotId };
  const none = status ? null : withoutStatus(locale, block, forecast, content.audience);
  if (none) for (const text of [noStatusSaid(locale, null), ...none]) lines.push({ text, recordId: null, source: statusSource, flagged: false });
  if (status && since) lines.push({ text: interpolate(l.statusLine, { status: projectStatusWord(locale, status), since: day(locale, since) }), recordId: null, source: statusSource, flagged: false });
  for (const r of block.reasons) {
    const { reason, reader } = reasonForWords(r, content.audience, block.money);
    for (const text of reasonLines(locale, reason, reader, { money: block.money })) lines.push({ text, recordId: null, source: statusSource, flagged: false });
  }
  lines.push({ text: forecastSentence(locale, forecast, reader), recordId: null, source: { measure: 'forecast', taskId: null }, flagged: false });
  const note = block.note ? interpolate(l.noteLine, { name: own(locale, block.note.by), date: day(locale, block.note.on), body: own(locale, block.note.body) }) : null;
  if (note) lines.push({ text: note, recordId: null, source: null, flagged: false });
  // The status's sentence as everyone but the managers reads it, with the likely finish, and when it last changed.
  const fields: Partial<Record<StatusTextField, string>> = {
    'status.sentence': sponsorStatusSentence(locale, status, forecast, reader),
    ...(block.updatedAt ? { 'status.updated': updatedLine(locale, block.updatedAt, block.timeZone, block.updatedOn ?? block.computedOn) } : {}),
    ...(note ? { 'status.note': note } : {}),
  };
  const c = words(locale).charts;
  const chart: ReportChart | null =
    // A finished project draws no forecast, nor one whose key date's milestone is delivered and waits: that is a fact, said in the line above.
    forecast.earliest && !forecast.delivered && forecast.case !== 'no_schedule' && forecast.case !== 'finished'
      ? {
          kind: 'forecast',
          title: forecastTitle(locale, forecast, 'other'),
          alt: forecastSentence(locale, forecast, 'other'),
          today: block.computedOn,
          earliest: forecast.earliest,
          likely: forecast.likely,
          contract: forecast.contract?.date ?? null,
          words: {
            // A report is read on many days, so its drawings name the day it was composed, never "Today".
            today: day(locale, block.computedOn),
            contract: forecast.contract ? (forecast.contract.source ? interpolate(c.contract, { date: day(locale, forecast.contract.date), source: contractSource(locale, forecast.contract.source) }) : day(locale, forecast.contract.date)) : null,
            likely: forecast.likely ? expectedText(locale, { restToPlan: null, atPace: forecast.likely }) : null,
            earliest: expectedText(locale, { restToPlan: forecast.earliest, atPace: null })!,
            miss: likelyToMissLabel(locale),
          },
        }
      : null;
  return { lines, chart, fields };
}

function budgetLines(locale: Locale, block: Extract<ContentBlock, { key: 'budget' }>, shown: Shown): { lines: LaidLine[]; chart: ReportChart | null } {
  const money = { currency: block.currency, digits: block.digits };
  const amount = (key: string | undefined) => (key && shown.raw(key) !== null ? BigInt(shown.raw(key)!) : null);
  const planned = amount(block.figures.total) ?? 0n;
  const spent = amount(block.figures.spent) ?? 0n;
  const earned = amount(block.figures.workDone) ?? 0n;
  const atRate = amount(block.figures.forecast);
  const unit = 10n ** BigInt(block.digits);
  const w = budgetWords(
    locale,
    {
      case: block.case,
      plannedMinor: planned,
      spentMinor: spent,
      earnedMinor: earned,
      asBudgetedMinor: amount(block.figures.asBudgeted) ?? 0n,
      atRateMinor: atRate,
      overMinor: atRate !== null && atRate > planned ? atRate - planned : null,
      // What one unit of work has cost, worked out from the figures as shown.
      rateMinor: earned > 0n && spent > 0n ? (spent * unit * 2n + earned) / (earned * 2n) : null,
      costsTo: shown.date(block.figures.costsTo),
    },
    money,
    'sponsor',
  );
  const lines = [w.sentence, w.overBy, w.asBudgeted, w.rate, w.costsTo]
    .filter((x): x is string => !!x)
    .map((text) => ({ text, recordId: null, source: { measure: 'budget_summary' } as FigureSource, flagged: false }));
  const c = words(locale).charts;
  const m = (minor: bigint) => moneyText(locale, minor, money);
  const chart: ReportChart | null =
    block.case === 'no_lines'
      ? null
      : {
          kind: 'budget',
          title: w.sentence.split(/(?<=[.؟])\s/)[0] ?? w.sentence,
          alt: w.sentence,
          plannedMinor: String(planned),
          spentMinor: String(spent),
          earnedMinor: String(earned),
          forecastMinor: atRate === null ? null : String(atRate),
          words: { spent: interpolate(c.spent, { amount: m(spent) }), earned: interpolate(c.earned, { amount: m(earned) }), budget: interpolate(c.budget, { amount: m(planned) }), forecast: atRate === null ? null : interpolate(c.forecast, { amount: m(atRate) }), over: w.overBy },
        };
  return { lines, chart };
}

function milestoneChart(locale: Locale, block: ListBlock, shown: Shown, content: ReportContent, today: string): ReportChart | null {
  const l = words(locale).lines;
  const short = (iso: string) => formatDate(locale, iso, 'medium');
  // Each on the day it was done, or delivered and waits, else its due date, else the day it is expected. One with no date has no place on the track.
  const marks = block.rows.flatMap((r) => {
    const done = r.tags.includes('done');
    const due = shown.date(r.figures.due);
    const other = shown.date(r.figures.other);
    const expected = shown.date(r.figures.expected) ?? shown.date(r.figures.atPace);
    const delivered = r.tags.includes('delivered') ? shown.date(r.figures.delivered) : null;
    const date = done ? shown.date(r.figures.done) : (delivered ?? due ?? expected);
    if (!date) return [];
    const late = r.tags.includes('late');
    const dated = done ? short(date) : delivered ? deliveredDayText(locale, delivered, 'medium') : !due ? expectedOf(locale, r, shown)! : dueDayText(locale, r.off?.on ?? date, other, 'medium');
    return [{ id: r.id, name: r.name, date, done, late, dateText: late ? `${dated} · ${messages(locale).visuals.late}` : r.tags.includes('passed') ? `${dated} · ${l.markNotDone}` : dated }];
  });
  if (marks.length === 0) return null;
  const lines = rowLines(locale, block, shown, content, today);
  return {
    kind: 'milestones',
    title: lines[0]?.text ?? interpolate(l.entry, { name: '' }),
    alt: lines.map((x) => x.text).join(' '),
    today,
    contractDate: null,
    milestones: marks,
    words: { today: day(locale, today), contract: null },
  };
}

/** The lists that hold, for a client or the team, only the register entries marked safe to share outside. */
const SAFE_ONLY: readonly ContentBlockKey[] = ['risks', 'issues', 'benefits'];

/** A report's content laid out in words in one language, as of the day it was composed, so it reads the same whenever it is opened. */
export function layoutReport(content: ReportContent, ctx: LayoutContext): LaidReport {
  const { locale } = ctx;
  const today = composedDay(content);
  const budget = content.blocks.find((b): b is Extract<ContentBlock, { key: 'budget' }> => b.key === 'budget');
  const money = budget ? { currency: budget.currency, digits: budget.digits } : { currency: 'SAR', digits: 2 };
  const shown = new Shown(content, locale, money);
  const w = words(locale);
  const flag = flagOf(content.audience);
  const party = content.blocks.find((b): b is Extract<ContentBlock, { key: 'heading' }> => b.key === 'heading')?.party ?? null;
  const blocks: LaidBlock[] = content.blocks.map((block) => {
    const headingKey = block.key;
    const heading =
      headingKey === 'sprints' || headingKey === 'releases' || headingKey === 'velocity'
        ? messages(locale).agile.reports.blocks[headingKey]
        : (headingKey === 'we_owe' || headingKey === 'you_owe') && content.audience !== 'client'
          ? w.ownSide[headingKey]
          : w.blocks[headingKey];
    const blockFlag = flag !== null && (contentRule(block, content.audience) === 'flagged' || holdsFlaggedPart(block, content.audience)) ? flag : null;
    const base = { key: block.key, heading, flag: blockFlag, figures: blockFigures(locale, block, shown), chart: null as ReportChart | null, empty: null as string | null };
    switch (block.key) {
      case 'heading': {
        const text = block.party
          ? interpolate(w.lines.heading, { project: own(locale, block.project), party: own(locale, block.party), name: own(locale, block.preparedBy) })
          : interpolate(w.lines.headingOwn, { project: own(locale, block.project), name: own(locale, block.preparedBy) });
        return { ...base, lines: [{ text: `${text} ${periodText(locale, content.period)}.`, recordId: null, source: null, flagged: false }] };
      }
      case 'summary':
        return { ...base, lines: [] };
      case 'status': {
        const { lines, chart, fields } = statusLines(locale, block, shown, content);
        return { ...base, lines, chart, fields };
      }
      case 'budget': {
        // Nothing is entered to compare: its readers get no part that says only so.
        if (block.case === 'no_lines') return { ...base, lines: [], leftOut: true };
        const { lines, chart } = budgetLines(locale, block, shown);
        return { ...base, lines, chart };
      }
      case 'custom': {
        const { lines, tables } = customLines(locale, block, shown);
        return { ...base, lines, tables };
      }
      case 'sprints': {
        const { lines, chart } = sprintsLines(locale, block, shown);
        return { ...base, lines, chart };
      }
      case 'releases': {
        const { lines, charts } = releasesLines(locale, block, shown, today);
        return { ...base, lines, chart: charts[0] ?? null, moreCharts: charts.slice(1) };
      }
      case 'velocity': {
        const { lines, chart } = velocityLines(locale, block);
        return { ...base, lines, chart };
      }
      case 'work': {
        const l = w.lines;
        const lines: LaidLine[] = [
          { text: interpolate(l.workLead, { done: shown.text(block.figures.done), next: shown.text(block.figures.next) }), recordId: null, source: { measure: 'tasks', taskIds: block.done.map((r) => r.id) }, flagged: false },
          ...block.done.map((r) => ({ text: r.figures.finish ? interpolate(l.workDone, { name: own(locale, r.name), finish: shown.text(r.figures.finish) }) : interpolate(l.milestoneDoneNoDate, { name: own(locale, r.name) }), recordId: r.id, source: { measure: 'task', taskId: r.id } as FigureSource, flagged: false })),
          ...block.next.map((r) => {
            const expected = expectedOf(locale, r, shown);
            return {
              text: sentences(interpolate(l.workNext, { name: own(locale, r.name), due: r.figures.due ? dueDay(locale, r, shown) : shown.text(r.figures.finish) }), expected && interpolate(l.expectedOn, { expected })),
              recordId: r.id,
              source: { measure: 'task', taskId: r.id } as FigureSource,
              flagged: false,
            };
          }),
        ];
        return { ...base, lines };
      }
      case 'still_open':
        return {
          ...base,
          lines: [
            {
              text: interpolate(w.lines.stillOpen, { risks: shown.text(block.figures.risks), issues: shown.text(block.figures.issues), commitments: shown.text(block.figures.commitments) }),
              recordId: null,
              source: null,
              flagged: false,
            },
          ],
        };
      case 'handover':
        return { ...base, lines: [{ text: block.done ? w.lines.handoverDone : w.lines.handoverOpen, recordId: null, source: null, flagged: false }] };
      case 'changed_since': {
        const lines = block.rows.map((r) => ({
          text: interpolate(w.lines.changed[(r.tags[0] ?? 'milestone_done') as keyof typeof w.lines.changed], { name: own(locale, r.name), on: shown.text(r.figures.on) }),
          recordId: r.id,
          source: null,
          flagged: false,
        }));
        return { ...base, lines: block.since && lines.length > 0 ? [{ text: interpolate(w.lines.changedSince, { date: day(locale, block.since) }), recordId: null, source: null, flagged: false }, ...lines] : lines, empty: lines.length === 0 ? w.report.nothing : null };
      }
      default: {
        if (!isListBlock(block)) return { ...base, lines: [] };
        const lines = rowLines(locale, block, shown, content, today);
        if (block.upTo) lines.push({ text: upToText(locale, block.upTo, lines.length), recordId: null, source: null, flagged: false });
        if (lines.length === 0 && flag !== null && SAFE_ONLY.includes(block.key)) return { ...base, lines, leftOut: true };
        const chart = block.key === 'milestones' ? milestoneChart(locale, block, shown, content, today) : null;
        const empty = block.noneConfirmed && (block.key === 'risks' || block.key === 'issues' || block.key === 'benefits') ? w.report.noneConfirmed[block.key] : w.report.nothing;
        return { ...base, lines, empty: lines.length > 0 ? null : empty, chart };
      }
    }
  });
  const kindFor = interpolate(w.report.kindFor, { kind: reportKindName(locale, content.reportKind), audience: party && content.audience === 'client' ? own(locale, party) : audienceName(locale, content.audience) });
  return { language: locale, title: ctx.title, period: periodWords(locale, content.period.from, content.period.to), meta: [kindFor, ...(ctx.meta ?? [])], blocks };
}

/**
 * A report as it reads outside our organisation (section 12.4): a client's files and live link page
 * carry no note beside a figure edited by hand, no editor's name and no source, because the client
 * cannot open our sources, so the copy a client's or vendor's representative reads in the app carries
 * none either. Each figure shows the value as sent, and no line or figure opens a record.
 */
export function outsideCopy(laid: LaidReport): LaidReport {
  return {
    ...laid,
    blocks: laid.blocks.map((b) => ({
      ...b,
      lines: b.lines.map((l) => ({ ...l, source: null })),
      figures: b.figures.map((f) => ({ ...f, computed: f.raw, computedText: f.value, edited: null, editable: false, contracts: undefined, source: null })),
    })),
  };
}

/** A report without the blocks its readers do not get (`leftOut`): what every page of it shows. */
export const withoutLeftOut = (laid: LaidReport): LaidReport => ({ ...laid, blocks: laid.blocks.filter((b) => !b.leftOut) });

/** What Deputy reads: each block's lines, numbered E1…, leaving out what is flagged and not included on purpose. */
export interface DeputyLines {
  lines: { ref: string; text: string }[];
  slides: { key: string; heading: string }[];
  /** A fingerprint of the lines, so the words know when they were drafted from lines that have since changed. */
  key: string;
}

export function deputyLines(content: ReportContent, laid: LaidReport): DeputyLines {
  const included = new Set(content.includedOnPurpose);
  const lines: { ref: string; text: string }[] = [];
  const slides: { key: string; heading: string }[] = [];
  for (const block of laid.blocks) {
    if (block.key === 'summary') continue;
    if (block.leftOut || (block.flag && !included.has(block.key))) continue;
    for (const line of block.lines) {
      if (line.flagged && !(line.recordId && included.has(line.recordId))) continue;
      lines.push({ ref: `E${lines.length + 1}`, text: line.text });
    }
    if (content.reportKind === 'steering_pack' && block.key !== 'heading') slides.push({ key: block.key, heading: block.heading });
  }
  const key = createHash('sha256').update(JSON.stringify(lines)).digest('hex');
  return { lines, slides, key };
}
