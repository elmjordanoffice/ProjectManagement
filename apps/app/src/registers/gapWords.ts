/**
 * How a gap check reads (docs/spaces-and-registers.md section 7): each finding in words naming what
 * it is about, so it reads on its own, and each group of identical findings as one line with its
 * count in the plural forms of the person's language. Every date and amount comes from the finding,
 * formatted here; nothing is added.
 */
import type { AnyGapCheck, GapParams } from '@almodeer/domain';
import { formatMoneyMinor, formatNumber, interpolate, pluralise, type Locale, type Messages } from '@almodeer/i18n';
import { day, isolate, names } from '../plan/format';

/** What wording a finding needs: its check, which of its sentences, and what it names. */
export interface Worded {
  check: AnyGapCheck;
  variant: string | null;
  params: GapParams;
}

export interface Money {
  currency: string;
  minorDigits: number;
}

type LineKey = keyof Messages['gapChecks']['lines'];
type GroupKey = keyof Messages['gapChecks']['groups'];

/** The message a finding is worded by: its check, and for checks with more than one sentence, the one its variant names. */
function lineKey(f: Worded): LineKey {
  switch (f.check) {
    case 'risk_without_owner':
      return f.variant === 'left' ? 'risk_without_owner_left' : 'risk_without_owner';
    case 'assumption_unconfirmed':
      return f.variant === 'late' ? 'assumption_unconfirmed_late' : f.variant === 'work_done' ? 'assumption_unconfirmed_work_done' : 'assumption_unconfirmed_none';
    case 'entry_without_owner':
      return f.variant === 'dependency' ? 'entry_without_owner_dependency' : 'entry_without_owner_issue';
    case 'entry_without_date':
      return f.variant === 'dependency' ? 'entry_without_date_dependency' : 'entry_without_date_risk';
    case 'benefit_incomplete':
      return f.variant === 'measure' ? 'benefit_incomplete_measure' : 'benefit_incomplete_owner';
    default:
      return f.check;
  }
}

/** One finding in words. */
export function gapLine(m: Messages, locale: Locale, f: Worded, money: Money): string {
  const p = f.params;
  const params: Record<string, string> = {
    // A title or name in the other language keeps its own direction inside the sentence (UX-49).
    title: isolate(locale, p.title ?? ''),
    name: isolate(locale, p.name ?? ''),
    names: names(locale, p.names ?? []),
    date: p.date ? day(locale, p.date) : '',
    spent: p.spentMinor ? formatMoneyMinor(locale, p.spentMinor, money.minorDigits, money.currency) : '',
    budget: p.plannedMinor ? formatMoneyMinor(locale, p.plannedMinor, money.minorDigits, money.currency) : '',
  };
  const message = m.gapChecks.lines[lineKey(f)];
  const line = typeof message === 'string' ? interpolate(message, params) : pluralise(locale, message, p.count ?? 0, params);
  // A quoted title that ends its own sentence ends the line too: “… in the agreement.” takes no second full stop.
  return line.replace(/([.!?؟])(\u2069?)([”»])\./g, '$1$2$3');
}

/** The message a group of findings is worded by. */
function groupKey(g: { check: AnyGapCheck; variant: string | null }): GroupKey {
  if (g.check === 'entry_without_owner') return g.variant === 'dependency' ? 'entry_without_owner_dependency' : 'entry_without_owner_issue';
  if (g.check === 'entry_without_date') return g.variant === 'dependency' ? 'entry_without_date_dependency' : 'entry_without_date_risk';
  if (g.variant === 'work_done') return 'assumption_unconfirmed_work_done';
  return g.check as GroupKey;
}

/**
 * A group of identical findings in words: the one finding's own line when it stands alone, else the
 * group's count, and for parties not reached one line naming every party.
 */
export function groupLine(m: Messages, locale: Locale, g: { check: AnyGapCheck; variant: string | null; items: readonly Worded[] }, money: Money): string {
  if (g.items.length === 1) return gapLine(m, locale, g.items[0]!, money);
  const message = m.gapChecks.groups[groupKey(g)];
  if (typeof message === 'string') return interpolate(message, { names: names(locale, g.items.map((i) => i.params.name ?? '')) });
  const late = g.items.filter((i) => i.variant === 'late').length;
  if (g.check === 'assumption_unconfirmed' && g.variant !== 'work_done') {
    if (late === g.items.length) return pluralise(locale, m.gapChecks.groups.assumption_unconfirmed_late, late);
    if (late === 0) return pluralise(locale, m.gapChecks.groups.assumption_unconfirmed_none, g.items.length);
  }
  return pluralise(locale, message, g.items.length, { late: formatNumber(locale, late) });
}

/**
 * The heading of a list of gaps: the kinds it lists, and how many records they are in. A record with two
 * gaps is one record, and a deliverable's row in the matrix is the deliverable.
 */
export function gapsHeading(m: Messages, locale: Locale, groups: readonly { items: readonly { subject: string }[] }[]): string {
  const records = new Set(groups.flatMap((g) => g.items.map((i) => i.subject.replace(/^row:/, ''))));
  const g = m.gapChecks.heading;
  return interpolate(g.line, { kinds: pluralise(locale, g.kinds, groups.length), records: pluralise(locale, g.records, records.size) });
}

/** What each group lists, so its button names it: "Show the 5 deliverables". */
const LISTS: Record<GroupKey, keyof Messages['gapChecks']['showItems']> = {
  no_accountable: 'deliverables',
  two_accountable: 'deliverables',
  risk_without_owner: 'risks',
  assumption_unconfirmed: 'assumptions',
  assumption_unconfirmed_late: 'assumptions',
  assumption_unconfirmed_none: 'assumptions',
  assumption_unconfirmed_work_done: 'assumptions',
  risk_without_response: 'risks',
  entry_without_owner_issue: 'issues',
  entry_without_owner_dependency: 'dependencies',
  entry_without_date_risk: 'risks',
  entry_without_date_dependency: 'dependencies',
  deliverable_without_criteria: 'deliverables',
  accepted_with_open_checks: 'deliverables',
  party_not_reached: 'parties',
  benefit_incomplete: 'benefits',
  line_over_budget: 'lines',
  risk_review_due: 'risks',
  issue_review_due: 'issues',
  dependency_overdue: 'dependencies',
};

/** The button that lists a group's findings, by the word for what they are about. */
export function showLine(m: Messages, locale: Locale, g: { check: AnyGapCheck; variant: string | null; items: readonly unknown[] }): string {
  return pluralise(locale, m.gapChecks.showItems[LISTS[groupKey(g)]], g.items.length);
}

