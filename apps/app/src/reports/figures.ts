/**
 * What the report screens work out for themselves (docs/reports-and-sponsor.md sections 12.4, 12.5
 * and 12.10): what a manager typed for a figure, read for its unit; the reports timeline's marks;
 * and what the approval dialog lists as flagged. Figures themselves are computed by the server.
 */
import { formatNumber, interpolate, pluralise, type Locale, type Messages } from '@almodeer/i18n';
import { parseDay, westernDigits } from '../lib/dates';

export type FigureUnit = 'date' | 'minor' | 'count' | 'status' | 'text';
/** Where a figure came from: the measure and the records it counted. */
export type FigureSource = { measure: string } & Record<string, unknown>;
export type FigureValue = string | number | null;

/** A whole amount in minor units as the field shows it, with its decimal point: "40650000" with 2 digits is "406500.00". */
export function amountInput(minor: string, digits: number): string {
  const plain = minor.replace(/^-/, '').padStart(digits + 1, '0');
  return digits === 0 ? plain : `${plain.slice(0, -digits)}.${plain.slice(-digits)}`;
}

/**
 * What a manager typed for a figure, as the figure's value: a calendar day for a date, an amount in
 * whole minor units for money (written with or without separators, in either set of digits), a whole
 * number for a count, or text. Null when it cannot be read, and always for the status.
 */
export function readFigureInput(unit: FigureUnit, text: string, digits: number): FigureValue | null {
  const plain = westernDigits(text).replace(/٬/g, ',').replace(/٫/g, '.').trim();
  if (!plain) return null;
  switch (unit) {
    case 'date':
      return parseDay(plain);
    case 'minor': {
      const m = /^(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?$/.exec(plain);
      if (!m || (m[2] ?? '').length > digits) return null;
      const whole = m[1]!.replace(/,/g, '');
      const minor = `${whole}${(m[2] ?? '').padEnd(digits, '0')}`.replace(/^0+(?=\d)/, '');
      return minor.length <= 15 ? minor : null;
    }
    case 'count':
      return /^\d{1,6}$/.test(plain) ? Number(plain) : null;
    case 'status':
      // The status is the rule's, the same for everyone: never typed by hand.
      return null;
    case 'text':
      return plain.length <= 300 ? plain : null;
  }
}

/** The field's starting text for a figure's value. */
export function figureInputOf(unit: FigureUnit, value: FigureValue, digits: number): string {
  if (value === null) return '';
  if (unit === 'minor') return amountInput(String(value), digits);
  return String(value);
}

/** What a mark names: the report's kind and who it is for, the party where one is addressed. */
export interface MarkSubject {
  kind: string;
  audience: string | null;
  party: string | null;
}

/** A report or a rule's date as the reports timeline draws it (docs/design-system.md section 14.4). */
export interface TimelineMark {
  id: string;
  on: string;
  /** Sent: a filled dot; waiting for approval or scheduled: a ring. */
  filled: boolean;
  /** Due and unsent: red, with "Late". */
  late: boolean;
  kind: 'sent' | 'waiting' | 'scheduled';
  label: string;
  subject: MarkSubject;
}

interface ListedReport {
  id: string;
  status: string;
  occursOn: string | null;
  sentOn: string | null;
  period: { to: string };
  late: boolean;
  title: string;
  kind?: string;
  audience?: string;
  party?: string | null;
}

interface ListedRule {
  id: string;
  label: string;
  next: string | null;
  nextReportId: string | null;
  late: readonly string[];
  kind?: string;
  party?: string | null;
}

const subjectOf = (x: { kind?: string; audience?: string; party?: string | null }): MarkSubject => ({ kind: x.kind ?? '', audience: x.audience ?? null, party: x.party ?? null });

/**
 * The reports timeline: sent reports as dots on the day they were sent, those waiting for approval as
 * rings on their date, the next date of each schedule not yet prepared as a ring, and each date gone
 * by with no report sent, red. Each report or date appears once.
 */
export function timelineMarks(reports: readonly ListedReport[], rules: readonly ListedRule[]): TimelineMark[] {
  const marks: TimelineMark[] = reports.map((r) =>
    r.status === 'sent'
      ? { id: r.id, on: r.sentOn ?? r.period.to, filled: true, late: false, kind: 'sent', label: r.title, subject: subjectOf(r) }
      : { id: r.id, on: r.occursOn ?? r.period.to, filled: false, late: r.late, kind: 'waiting', label: r.title, subject: subjectOf(r) },
  );
  for (const rule of rules) {
    const subject = subjectOf({ kind: rule.kind, party: rule.party });
    if (rule.next && !rule.nextReportId) marks.push({ id: `${rule.id}:${rule.next}`, on: rule.next, filled: false, late: false, kind: 'scheduled', label: rule.label, subject });
    for (const on of rule.late) {
      if (reports.some((r) => r.occursOn === on && r.status !== 'sent')) continue;
      marks.push({ id: `${rule.id}:${on}`, on, filled: false, late: true, kind: 'scheduled', label: rule.label, subject });
    }
  }
  return marks.sort((a, b) => (a.on < b.on ? -1 : a.on > b.on ? 1 : 0));
}

/**
 * What the timeline says, over it and to a screen reader. The managers read every report, so theirs says
 * how many are late, wait for approval and are scheduled. Everyone else reads only what was sent and
 * shared with them, so theirs says that and nothing of late, waiting or scheduled reports.
 */
export function timelineWords(
  m: Messages,
  locale: Locale,
  of: { manages: boolean; marks: readonly TimelineMark[]; sent: number; scheduled: number; drafts: readonly { status: string }[] },
): { title: string; summary: string } {
  const w = m.reports.page;
  if (!of.manages) return { title: pluralise(locale, w.sentenceReader, of.sent), summary: '' };
  const late = of.marks.filter((x) => x.late).length;
  const n = (x: number) => formatNumber(locale, x);
  return {
    title: late > 0 ? pluralise(locale, w.timelineTitle, late) : w.timelineNoneLate,
    // Waiting for approval are the drafts; an approved report waits only to be sent.
    summary: interpolate(w.timelineSummary, { sent: n(of.sent), waiting: n(of.drafts.filter((r) => r.status === 'draft').length), scheduled: n(of.scheduled) }),
  };
}

/** One mark on the timeline: a report or a date of its own, or several of one kind on one day, drawn as one. */
export interface TimelineGroup {
  id: string;
  on: string;
  filled: boolean;
  late: boolean;
  kind: TimelineMark['kind'];
  marks: TimelineMark[];
}

/**
 * The marks as the timeline draws them: reports of one kind on the same day, sent, waiting or
 * scheduled, late or not, share one mark, which says how many they are and opens their list, so two
 * marks never carry the same words.
 */
export function groupTimelineMarks(marks: readonly TimelineMark[]): TimelineGroup[] {
  const groups = new Map<string, TimelineGroup>();
  for (const m of marks) {
    const key = `${m.on}|${m.kind}|${m.late}`;
    const group = groups.get(key);
    if (group) group.marks.push(m);
    else groups.set(key, { id: m.id, on: m.on, filled: m.filled, late: m.late, kind: m.kind, marks: [m] });
  }
  return [...groups.values()].map((g) => (g.marks.length > 1 ? { ...g, id: `${g.kind}:${g.on}:${g.late ? 'late' : 'due'}` } : g));
}

/** The flagged items the approval dialog lists: each flagged block by its heading, and each flagged entry by its line. */
export function flaggedList(
  blocks: readonly { key: string; heading: string; lines: readonly { recordId: string | null; text: string; flagged: boolean }[] }[],
  flagged: { blocks: readonly string[]; entries: readonly string[] },
): { id: string; text: string }[] {
  const out: { id: string; text: string }[] = [];
  for (const b of blocks) {
    if (flagged.blocks.includes(b.key)) out.push({ id: b.key, text: b.heading });
    for (const line of b.lines) if (line.flagged && line.recordId && flagged.entries.includes(line.recordId) && !out.some((x) => x.id === line.recordId)) out.push({ id: line.recordId, text: line.text });
  }
  return out;
}

/** What opening a figure's source does: its task's sheet, the status's reasons on the report, or a page. */
export type SourceTarget = { kind: 'task'; taskId: string } | { kind: 'reasons' } | { kind: 'href'; href: string };

/**
 * Where a figure's source opens, as the reader may see it (section 12.3): a milestone or a task its
 * task, the status and the forecast their reasons, the budget the budget summary, a register entry
 * its register, a decision its page, a payment request or change request its document, a contract
 * date the contract's dates. Null for a source with nowhere to open.
 */
export function sourceTarget(source: FigureSource | null | undefined): SourceTarget | null {
  if (!source) return null;
  const s = source;
  // A value of a saved custom report opens that report, which runs again under the reader's access.
  if (typeof s.savedReportId === 'string') return { kind: 'href', href: `/report/reports/custom/${s.savedReportId}` };
  switch (s.measure) {
    case 'task':
    case 'moved_schedule':
    case 'acceptance':
      return { kind: 'task', taskId: String(s.taskId) };
    case 'status':
    case 'forecast':
      return { kind: 'reasons' };
    case 'budget_summary':
      return { kind: 'href', href: '/plan/budget' };
    case 'register_entry':
      return { kind: 'href', href: `/plan/risks?entry=${String(s.entryId)}` };
    case 'decision':
      return { kind: 'href', href: `/plan/decisions/${String(s.decisionId)}` };
    case 'change_request':
      return { kind: 'href', href: `/plan/scope/changes/${String(s.changeRequestId)}` };
    case 'payment_request':
      return { kind: 'href', href: `/plan/documents/outgoing/${String(s.outgoingId)}` };
    case 'contract_date':
      return { kind: 'href', href: '/plan/contract?view=dates' };
    case 'tasks':
      return { kind: 'href', href: '/run/tasks' };
    case 'register_count':
      return { kind: 'href', href: '/plan/risks' };
    default:
      return null;
  }
}
