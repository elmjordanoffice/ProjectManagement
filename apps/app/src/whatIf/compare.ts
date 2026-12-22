/**
 * Compare's table (docs/foresight.md section 6.6): the same rows in the same order for every option,
 * the plan as it is first, each row read at one date basis and grouped under it, so a figure is always
 * read the same way: if the rest goes to plan (the key date, the contract's dates and the commitments that land after their days, the
 * instalments that move and the penalty both ways), at the pace so far (the key date and the penalty
 * both ways), and the money no date moves (typed costs). Beside each scenario's figure, how far it is
 * from the plan as it is: "7 days later", "3 fewer". Apart from React so it can be checked on its own.
 */
import { formatNumber, interpolate, missedCountText, pluralise, type Locale, type Messages } from '@almodeer/i18n';
import { calendarDaysBetween, type PenaltyReading, type WhatIfPlan, type WhatIfResult } from '@almodeer/domain';
import { day } from '../plan/format';
import { amount, lateBy, nameIn, say } from './words';

type M = Messages['whatIf'];

export interface CompareColumn {
  id: string | null;
  name: string;
  /** Under the name: how the plan as it is is read, or when an applied scenario was worked out. */
  note: string | null;
  result: WhatIfResult;
}

export interface CompareCell {
  /** One line per item; a date past its contract date is `late`, with `lateWords` saying so. */
  lines: string[];
  late: boolean;
  lateWords: string | null;
  /** How far it is from the plan as it is, for a scenario; null for the plan as it is, and where nothing is compared. */
  diff: string | null;
}

export interface CompareRow {
  key: string;
  label: string;
  cells: CompareCell[];
}

export interface CompareGroup {
  key: 'plan' | 'pace' | 'money';
  title: string;
  rows: CompareRow[];
}

const cell = (lines: string[], diff: string | null = null, late = false, lateWords: string | null = null): CompareCell => ({ lines, late, lateWords, diff });

export function compareGroups(
  m: M,
  locale: Locale,
  columns: readonly CompareColumn[],
  project: Pick<WhatIfPlan, 'money'>,
): CompareGroup[] {
  const c = m.compare;
  const rows = c.rows;
  const d = (iso: string) => day(locale, iso, 'medium');
  const money = (minor: string) => amount(locale, project, minor);
  const asIs = columns[0]!.result;
  const contract = asIs.key.contract;
  const keyName = asIs.key.name ? nameIn(asIs.key.name) : rows.keyNoName;

  /** A date beside the plan as it is's: later or earlier in calendar days, as a scenario's first sentence counts them. */
  const dateDiff = (date: string | null, was: string | null, i: number): string | null => {
    if (i === 0 || !date || !was) return null;
    const n = calendarDaysBetween(was, date);
    if (n === 0) return c.sameDay;
    return say(locale, n > 0 ? c.later : c.earlier, { days: pluralise(locale, m.results.calendarDays, Math.abs(n)) });
  };
  const countDiff = (n: number, was: number, i: number): string | null => {
    if (i === 0) return null;
    if (n === was) return c.same;
    return say(locale, n > was ? c.more : c.fewer, { count: formatNumber(locale, Math.abs(n - was)) });
  };
  const dateCell = (date: string | null, was: string | null, i: number): CompareCell => {
    if (!date) return cell([c.tooEarly]);
    const late = !!contract && date > contract;
    return cell([d(date)], dateDiff(date, was, i), late, late ? lateBy(m, locale, contract!, date) : null);
  };
  const penaltyOf = (r: WhatIfResult) => r.money.penalties.find((p) => p.anchor) ?? null;
  const penaltyCell = (r: WhatIfResult, at: 'earliest' | 'likely', minor: 'fullMinor' | 'partMinor'): CompareCell => {
    const p = penaltyOf(r);
    if (!p) return cell([r.money.unread?.penalties ? c.penaltyUnread[r.money.unread.penalties] : c.penaltyNotAsked]);
    if (at === 'likely' && !r.key.dates.likely) return cell([c.tooEarly]);
    const reading: PenaltyReading | null = p.readings[at];
    return cell([reading ? money(reading[minor]) : c.noPenalty]);
  };
  /** The contract's dates still open that fall after their day, as Health counts them: those already missed, and those expected to be. */
  const afterTheirDay = (r: WhatIfResult) => {
    const after = r.milestones.filter((x) => !x.done && x.dates.earliest > x.deadline);
    const missed = after.filter((x) => x.deadline < r.today).length;
    return { total: after.length, missed, expected: after.length - missed };
  };
  const paymentsCell = (r: WhatIfResult): string[] => {
    if (r.money.unread?.payments) return [c.paymentsUnread[r.money.unread.payments]];
    if (r.money.payments.length === 0) return [r.money.unread && r.money.unread.instalments.length === 0 ? c.none : c.noneCompared];
    return r.money.payments.map((p) => say(locale, c.paymentCell, { milestone: nameIn(p.milestone), date: d(p.on.earliest) }));
  };

  const ifPlan: CompareRow[] = [
    { key: 'key', label: keyName, cells: columns.map((col, i) => dateCell(col.result.key.dates.earliest, asIs.key.dates.earliest, i)) },
    {
      key: 'milestonesLate',
      label: rows.milestonesLate,
      cells: columns.map((col, i) => {
        const n = afterTheirDay(col.result);
        const parts = [n.missed > 0 ? missedCountText(locale, 'missed', n.missed) : null, n.expected > 0 ? missedCountText(locale, 'expected', n.expected) : null].filter((x) => x !== null);
        return cell(n.total === 0 ? [c.none] : [formatNumber(locale, n.total), ...parts], countDiff(n.total, afterTheirDay(asIs).total, i));
      }),
    },
    {
      key: 'commitmentsLate',
      label: rows.commitmentsLate,
      cells: columns.map((col, i) => {
        const n = col.result.commitments.late.length;
        return cell([n === 0 ? c.none : pluralise(locale, m.phrases.commitments, n)], countDiff(n, asIs.commitments.late.length, i));
      }),
    },
    {
      key: 'payments',
      label: rows.payments,
      cells: columns.map((col) => cell(paymentsCell(col.result))),
    },
    { key: 'penaltyFull', label: rows.penaltyFull, cells: columns.map((col) => penaltyCell(col.result, 'earliest', 'fullMinor')) },
    { key: 'penaltyPart', label: rows.penaltyPart, cells: columns.map((col) => penaltyCell(col.result, 'earliest', 'partMinor')) },
  ];
  const pace: CompareRow[] = [
    { key: 'keyPace', label: keyName, cells: columns.map((col, i) => dateCell(col.result.key.dates.likely, asIs.key.dates.likely, i)) },
    { key: 'penaltyFullPace', label: rows.penaltyFull, cells: columns.map((col) => penaltyCell(col.result, 'likely', 'fullMinor')) },
    { key: 'penaltyPartPace', label: rows.penaltyPart, cells: columns.map((col) => penaltyCell(col.result, 'likely', 'partMinor')) },
  ];
  const costs: CompareRow[] = [
    {
      key: 'costs',
      label: rows.costs,
      cells: columns.map((col) => {
        const total = col.result.money.costs.reduce((n, x) => n + BigInt(x.amountMinor), 0n);
        return cell([total === 0n ? c.none : money(total.toString())]);
      }),
    },
  ];
  return [
    { key: 'plan', title: c.groups.plan, rows: ifPlan },
    { key: 'pace', title: c.groups.pace, rows: pace },
    { key: 'money', title: c.groups.money, rows: costs },
  ];
}

/** "Applied on 10 Mar 2027, as worked out then", under an applied scenario's name. */
export function appliedNote(m: M, locale: Locale, on: string): string {
  return interpolate(m.compare.appliedNote, { date: day(locale, on, 'medium') });
}
