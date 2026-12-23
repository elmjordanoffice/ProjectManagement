/**
 * Contract dates in words (docs/living-plans.md 4.1): a date with its weekday, flagged when it falls
 * on a day the project does not work; a disputed date with every candidate and its clause; where a
 * date comes from; and a rule as a sentence. Everything here only words what code computed.
 */
import { weekdayOf, type CalendarRow, type DueRule, type Occurrence, type Offset, type SourceLabel } from '@almodeer/domain';
import { contractSource, deliveredText, doneText, formatDate, formatMoneyMinor, intlTag, interpolate, pluralise, type Locale, type Messages } from '@almodeer/i18n';

/** A calendar date as words with its weekday: "Wednesday 24 March 2027". */
export function fullDay(locale: Locale, iso: string): string {
  return formatDate(locale, `${iso}T00:00:00Z`, 'full');
}

/** "15 June 2027": a date without its weekday, for lists of candidates. */
export function longDay(locale: Locale, iso: string): string {
  return formatDate(locale, `${iso}T00:00:00Z`, 'long');
}

/** The name of a weekday, 0 being Sunday as the project's calendar counts them. 3 January 2027 was a Sunday. */
export function weekdayName(locale: Locale, weekday: number): string {
  return new Intl.DateTimeFormat(intlTag(locale), { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2027, 0, 3 + weekday)));
}

/** "Sunday to Thursday" for a run of consecutive working days, or the days listed when they are not one run. */
export function workingDaysWords(locale: Locale, m: Messages, weekdays: readonly number[]): string {
  const days = [...new Set(weekdays)].sort((a, b) => a - b);
  if (days.length === 0) return '';
  if (days.length === 1) return weekdayName(locale, days[0]!);
  // Going round the week, one run has exactly one gap, where it ends; it may wrap past Saturday
  // (Saturday to Wednesday), so it starts after that gap. All seven days have no gap.
  const gaps = days.flatMap((d, i) => ((days[(i + 1) % days.length]! - d + 7) % 7 !== 1 ? [i] : []));
  if (gaps.length <= 1 && days.length > 2) {
    const run = gaps.length === 0 ? days : [...days.slice(gaps[0]! + 1), ...days.slice(0, gaps[0]! + 1)];
    return interpolate(m.dates.weekdayRange, { first: weekdayName(locale, run[0]!), last: weekdayName(locale, run.at(-1)!) });
  }
  return listOf(locale, days.map((d) => weekdayName(locale, d)), 'conjunction');
}

/** The header line: "Working days: Sunday to Thursday. Holidays entered on the plan's calendar: none." */
export function calendarLine(locale: Locale, m: Messages, weekdays: readonly number[], holidays: number): string {
  return interpolate(m.dates.calendarLine, {
    days: workingDaysWords(locale, m, weekdays),
    holidays: holidays === 0 ? m.dates.holidaysNone : new Intl.NumberFormat(intlTag(locale)).format(holidays),
  });
}

/** "6.2 and B.3", "15 June 2027 or 22 June 2027": a list joined as the language joins one. */
export function listOf(locale: Locale, items: readonly string[], type: 'conjunction' | 'disjunction'): string {
  if (typeof Intl.ListFormat === 'function') return new Intl.ListFormat(intlTag(locale), { style: 'long', type }).format([...items]);
  return items.join(locale === 'ar' ? '، ' : ', ');
}

/**
 * The date of an occurrence in words. A disputed date lists every candidate with its clause, and the
 * annex it is in when it is not the main agreement, joined by "or", because code never picks one:
 * "15 June 2027 (clause 4.3) or 22 June 2027 (Annex B, B.2), not settled". A date on a
 * non-working day says so and is never moved.
 */
export function occurrenceWords(locale: Locale, m: Messages, o: Pick<Occurrence, 'on' | 'candidates' | 'nonWorking'>): string | null {
  if (o.candidates && o.candidates.length > 1) {
    const each = o.candidates.map((c) => {
      const date = longDay(locale, c.date);
      const flagged = c.nonWorking ? `${date} ${nonWorkingWords(locale, m, c.date)}` : date;
      if (c.document) return interpolate(c.clause ? m.dates.candidateIn : m.dates.candidateInDocument, { date: flagged, document: c.document, clause: c.clause ?? '' });
      return c.clause ? interpolate(m.dates.candidate, { date: flagged, clause: c.clause }) : interpolate(m.dates.candidateNoClause, { date: flagged });
    });
    return interpolate(m.dates.disputed, { dates: listOf(locale, each, 'disjunction') });
  }
  if (!o.on) return null;
  const words = fullDay(locale, o.on);
  return o.nonWorking ? `${words} ${nonWorkingWords(locale, m, o.on)}` : words;
}

/** "(a Saturday, not a working day)". */
export function nonWorkingWords(locale: Locale, m: Messages, iso: string): string {
  return interpolate(m.dates.nonWorking, { weekday: weekdayName(locale, weekdayOf(iso)) });
}

/**
 * Where a date comes from: "Clause 5.3", "From the Project plan" or "Added by Layla Haddad". A plan
 * row is already titled with its task, so its source does not name the task again.
 */
export function sourceWords(locale: Locale, m: Messages, s: SourceLabel): string {
  switch (s.kind) {
    case 'clause':
      return s.clause ? interpolate(m.dates.source.clause, { clause: s.clause }) : m.dates.source.contract;
    case 'written':
      return contractSource(locale, s.source);
    case 'plan':
      return m.dates.fromPlan;
    case 'manager':
      return interpolate(m.dates.source.manager, { name: s.personName });
  }
}

/** "45 calendar days", "10 working days", "24 hours". */
export function amountWords(locale: Locale, m: Messages, offset: Pick<Offset, 'n' | 'unit'>): string {
  return pluralise(locale, m.dates.words.amounts[offset.unit], offset.n);
}

/**
 * A rule as a sentence: "45 calendar days after Start Date", "10 working days before the start of
 * User acceptance testing", "Every 2 weeks from 11 March 2027", "10 working days after a delivery",
 * "Within 24 hours of receiving a request", "When a delivery is made", "Applies throughout".
 */
export function ruleWords(locale: Locale, m: Messages, rule: DueRule, tasks: ReadonlyMap<string, string> = new Map()): string {
  const w = m.dates.words;
  switch (rule.mode) {
    case 'ongoing':
    case null:
      return w.always;
    case 'repeats': {
      if (!rule.every || !rule.firstOn) return w.missing;
      const template = rule.every.unit === 'weeks' ? w.every : w.everyMonth;
      const sentence = pluralise(locale, template, rule.every.n, { date: longDay(locale, rule.firstOn) });
      return rule.untilOn ? interpolate(w.until, { rule: sentence, date: longDay(locale, rule.untilOn) }) : sentence;
    }
    case 'on_event': {
      // With no time limit the event itself is the moment, said as a whole sentence for each event.
      if (!rule.offset || rule.offset.n === 0) return w.onEvent[rule.event ?? 'other'];
      const amount = amountWords(locale, m, rule.offset);
      return interpolate(rule.offset.unit === 'hours' ? w.withinEvent : w.afterEvent, { amount, event: w.events[rule.event ?? 'other'] });
    }
    case 'once': {
      const a = rule.anchor;
      if (a?.kind === 'fact' && rule.fact && a.link.key === rule.fact.key && (!rule.offset || rule.offset.n === 0)) return w.onOwnDate;
      const anchor = !a
        ? w.missing
        : a.kind === 'fact'
          ? a.link.label
          : a.kind === 'date'
            ? longDay(locale, a.on)
            : interpolate(a.kind === 'task_start' ? w.taskStart : w.taskFinish, { task: (a.taskId && tasks.get(a.taskId)) || w.missing });
      if (!rule.offset || rule.offset.n === 0) return interpolate(w.on, { anchor });
      return interpolate(rule.offset.direction === 'before' ? w.before : w.after, { amount: amountWords(locale, m, rule.offset), anchor });
    }
  }
}

/**
 * What a row is called: a review window names the delivery it follows, and a payment says it is one,
 * since its request is titled like the milestone that released it.
 */
export function rowTitle(m: Messages, row: Pick<CalendarRow, 'label' | 'source' | 'occurrence'>): string {
  if (row.source === 'review' && row.occurrence?.subject) return interpolate(m.dates.reviewRow, { task: row.occurrence.subject.label });
  if (row.source === 'payment') return interpolate(m.dates.paymentRow, { title: row.label });
  return row.label;
}

/**
 * What the clause of a row not sorted yet reads as, by the grammar the rule sheet proposes with: "The clause
 * reads as 24 February 2027, already passed. Not confirmed." It is a reading, and dates nothing.
 */
export function readsAs(locale: Locale, m: Messages, o: Pick<Occurrence, 'on' | 'candidates' | 'nonWorking'>, today: string): string | null {
  if (!o.on) return null;
  const date = o.candidates && o.candidates.length > 1 ? occurrenceWords(locale, m, o)! : longDay(locale, o.on);
  return interpolate(o.on < today ? m.dates.readsPassed : m.dates.reads, { date });
}

/**
 * What a row's date line says, and the rule beneath it when there is one. A dated row shows its date.
 * Under "When it happens", a review window or a payment due date whose event is recorded shows the
 * date it gives, with its rule as the second line; a rule still waiting for its event, and a duty
 * with no date, show the rule as a sentence. A row not sorted yet says why it has no date, and what its
 * clause reads as (`reading`) when it reads as one.
 */
export function rowWhen(
  locale: Locale,
  m: Messages,
  row: Pick<CalendarRow, 'group' | 'needs' | 'rule' | 'occurrence'>,
  tasks: ReadonlyMap<string, string> = new Map(),
  reading: string | null = null,
): { when: string; rule: string | null } {
  if (row.group === 'needs_a_date') return { when: row.needs ? m.dates.needs[row.needs] : m.dates.needs.rule, rule: reading };
  const dated = row.occurrence ? occurrenceWords(locale, m, row.occurrence) : null;
  const sentence = row.rule ? ruleWords(locale, m, row.rule, tasks) : null;
  // Beside "Done" or "Delivered", the contract's date is said to be the date it was due, never read as the day it was done.
  if (dated && (row.occurrence?.mark || row.occurrence?.delivered)) return { when: interpolate(m.dates.dueWas, { date: dated }), rule: sentence };
  if (row.group === 'when_it_happens' && dated) return { when: dated, rule: sentence };
  if (row.group === 'when_it_happens' || row.group === 'always') return { when: sentence ?? m.dates.words.always, rule: null };
  return { when: dated ?? m.dates.words.missing, rule: null };
}

/** What a marked row says of itself: "Done 28 October 2026", "Done" with no day recorded, or "Not needed". */
export function markWords(locale: Locale, m: Messages, mark: NonNullable<Occurrence['mark']>): string {
  return mark.status === 'done' ? doneText(locale, mark.on) : m.dates.marked[mark.status];
}

/** What a row says beside its name: its mark, or, for a milestone that waits for its party, "Delivered on 10 March 2027, waiting for the client". */
export function stateWords(locale: Locale, m: Messages, o: Pick<Occurrence, 'mark' | 'delivered'>): string | null {
  if (o.mark) return markWords(locale, m, o.mark);
  return o.delivered ? deliveredText(locale, o.delivered) : null;
}

/**
 * What a row says about its reminder: none for a date that fell before its rule was confirmed, and a
 * warning for one that passed unmarked. A rule set to remind no days ahead says nothing more. A
 * payment due date or a plan milestone has no rule of its own; it takes the default reminder, and its
 * row says when that starts, as every row under "Later" does.
 */
export function reminderWords(locale: Locale, m: Messages, row: Pick<CalendarRow, 'rule' | 'occurrence'>): { text: string; late?: boolean } | null {
  const o = row.occurrence;
  if (!o || o.mark || o.delivered) return null;
  if (o.state === 'earlier') return { text: m.dates.noReminder };
  if (o.state === 'passed') return { text: m.dates.passed, late: true };
  if (o.remindFrom && (!row.rule || row.rule.remindDays > 0)) return { text: interpolate(m.dates.reminderFrom, { date: fullDay(locale, o.remindFrom) }) };
  return null;
}

/** "March 2027": the heading of a month under "Later". */
export function monthWords(locale: Locale, month: string): string {
  return new Intl.DateTimeFormat(intlTag(locale), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01T00:00:00Z`));
}

/**
 * An amount as the contract writes it ("150000.00") in the locale's money format. The text is split
 * at its decimal point into whole minor units, so the amount never passes through a floating-point number.
 */
export function moneyWords(locale: Locale, amount: string, currency: string): string {
  const [whole = '0', fraction = ''] = amount.split('.');
  return formatMoneyMinor(locale, `${whole}${fraction}`, fraction.length, currency);
}

/** The jobs whose answer the manager approves or sets aside: a plan, the kickoff material, a progress draft. */
const REVIEWED_TASKS: ReadonlySet<string> = new Set(['draft_plan', 'draft_kickoff', 'draft_progress']);

/**
 * What a row of What Deputy did says became of the answer (docs/living-plans.md 12.1): stopped,
 * approved, rejected or replaced by a later answer, or still waiting for the manager. A reading, a
 * second opinion and a meeting brief's topic have no approval step, so they never wait: they stand
 * until a later answer replaces them.
 */
export function logOutcome(a: {
  task: string;
  status: 'succeeded' | 'failed';
  outcome: 'approved' | 'rejected' | 'superseded' | null;
}): 'failed' | 'approved' | 'rejected' | 'superseded' | 'waiting' | null {
  if (a.status === 'failed') return 'failed';
  if (a.outcome) return a.outcome;
  return REVIEWED_TASKS.has(a.task) ? 'waiting' : null;
}
