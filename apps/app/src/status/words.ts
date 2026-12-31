/**
 * The status in the reader's words (docs/reports-and-sponsor.md sections 9.2, 9.6 and 11), from
 * what the server sent this reader: the reasons that count, the managers' "Not counting yet", and
 * the sponsor's top three risks and milestones. The server sends each
 * reader only the parts their words read; a part a reader's words never read is not sent, and is
 * filled here only so the shared words can be called with one shape.
 */
import { countsFromLine, firstStatusLines, messages, noStatusWhy, reasonLines, type Locale, type ReasonForWords, type StatusReader } from '@almodeer/i18n';
import { type RiskRating } from '@almodeer/domain';
import type { ReasonView, StatusView } from './data';

/** Whose words the reasons are read in: the managers', the sponsor's (with amounts), or everyone else's. */
export function wordsReader(view: Pick<StatusView, 'reader'>): StatusReader {
  return view.reader === 'manager' ? 'manager' : view.reader === 'sponsor' ? 'sponsor' : 'other';
}

/** What opens the working behind the status. The organisation's leaders are given no reason, so for them it is the rule alone. */
export const workingSaid = (locale: Locale, { reader }: Pick<StatusView, 'reader'>): string => (reader === 'leader' ? messages(locale).reporting.rule.title : messages(locale).sponsorDay.status.how);

/** A reason in the shape the shared words read. */
export function forWords(r: ReasonView): ReasonForWords {
  switch (r.key) {
    case 'key_date_missed':
    case 'contract_date_missed':
      return { key: r.key, items: r.items };
    case 'duty_missed':
      return { key: r.key, items: r.items };
    case 'payment_overdue':
      // A payment's title and amount reach the managers only; everyone else's words read its day.
      return { key: r.key, items: r.items.map((i) => ({ label: i.label ?? '', due: i.due, amountMinor: i.amountMinor ?? 0n })) };
    case 'spent_over_budget':
      return { key: r.key, spentMinor: r.spentMinor ?? 0n, plannedMinor: r.plannedMinor ?? 0n, currency: r.currency, digits: r.digits };
    case 'likely_after_contract':
      return { key: r.key, firstOn: r.firstOn, likely: r.likely, contract: r.contract, off: r.off, back: r.back, ...(r.unlinked ? { unlinked: r.unlinked } : {}) };
    case 'cost_forecast_over':
      return { key: r.key, firstOn: r.firstOn, forecastMinor: r.forecastMinor, plannedMinor: r.plannedMinor ?? 0n, currency: r.currency, digits: r.digits, back: r.back };
    case 'owed_work_at_risk':
      return { key: r.key, firstOn: r.firstOn, count: r.count, back: r.back };
  }
}

export interface WhyLine {
  key: string;
  text: string;
}

/** "Why": the reasons that count, one sentence each, in the reader's words; without a status yet, why there is none. */
export function whyLines(locale: Locale, view: Pick<StatusView, 'reader' | 'reasons' | 'first' | 'money' | 'owedNames' | 'noStatus' | 'forecast'>): WhyLine[] {
  const reader = wordsReader(view);
  if (view.noStatus === 'building') {
    const ahead = view.first.map((day) => ({ ...day, reasons: day.reasons.map(forWords) }));
    return firstStatusLines(locale, ahead, view.forecast ?? { case: 'too_early', key: null, against: null }, reader, { ...view, today: view.forecast?.today }).map((text, i) => ({ key: `first-${i}`, text }));
  }
  if (view.noStatus) return [{ key: view.noStatus, text: noStatusWhy(locale, view.noStatus, view.forecast, view.forecast?.today) }];
  return view.reasons.flatMap((r) => reasonLines(locale, forWords(r), reader, { money: view.money, owedNames: view.owedNames }).map((text, i) => ({ key: `${r.key}-${i}`, text })));
}

/** "Not counting yet", the managers': each reason still building up, with the day it counts from if it still holds, and how far it is. */
export function buildingLines(locale: Locale, view: Pick<StatusView, 'reader' | 'building' | 'money' | 'owedNames'>): (WhyLine & { countsFrom: string | null })[] {
  const reader = wordsReader(view);
  return view.building.flatMap((r) =>
    reasonLines(locale, forWords(r), reader, { money: view.money, owedNames: view.owedNames }).map((text, i) => ({
      key: `${r.key}-${i}`,
      text,
      countsFrom: r.countsFrom ? countsFromLine(locale, r.countsFrom, r.held) : null,
    })),
  );
}

/** A risk entry as the sponsor's top three read it. */
export interface RiskForTop {
  id: string;
  number: number | null;
  open: boolean;
  needsAttention?: boolean | null;
  fields: Record<string, unknown>;
}

const LEVEL_STEP: Record<'low' | 'medium' | 'high', number> = { low: 1, medium: 2, high: 3 };

/** A rating folded to the risk map's three steps on a phone: low (1, 2), medium (3), high (4, 5). */
function folded(r: RiskRating | null): number {
  if (r === null) return 0;
  if (typeof r === 'string') return LEVEL_STEP[r];
  return r <= 2 ? 1 : r === 3 ? 2 : 3;
}
/** A rating's own step, for ordering within a cell: on five steps, or a level placed on them. */
function step(r: RiskRating | null): number {
  if (r === null) return 0;
  return typeof r === 'string' ? LEVEL_STEP[r] * 2 - 1 : r;
}

/**
 * The sponsor's top three risks (section 11.1, block 4): the confirmed open risks that matter most:
 * those that need attention first, then by folded cell (high and high first), then likelihood, then
 * impact, then register order.
 */
export function topRisks<R extends RiskForTop>(risks: readonly R[]): R[] {
  const rating = (r: R, key: 'likelihood' | 'impact') => (r.fields[key] ?? null) as RiskRating | null;
  return risks
    .filter((r) => r.open)
    .sort((a, b) => {
      if (!!a.needsAttention !== !!b.needsAttention) return a.needsAttention ? -1 : 1;
      const cell = (r: R) => folded(rating(r, 'likelihood')) + folded(rating(r, 'impact'));
      return (
        cell(b) - cell(a) ||
        step(rating(b, 'likelihood')) - step(rating(a, 'likelihood')) ||
        step(rating(b, 'impact')) - step(rating(a, 'impact')) ||
        (a.number ?? Number.MAX_SAFE_INTEGER) - (b.number ?? Number.MAX_SAFE_INTEGER)
      );
    })
    .slice(0, 3);
}
