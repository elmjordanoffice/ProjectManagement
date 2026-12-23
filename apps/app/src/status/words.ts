/**
 * The status in the reader's words (docs/reports-and-sponsor.md sections 9.2, 9.6 and 11), from
 * what the server sent this reader: the reasons that count, the managers' "Not counting yet", the
 * stone beside the word, and the sponsor's top three risks and milestones. The server sends each
 * reader only the parts their words read; a part a reader's words never read is not sent, and is
 * filled here only so the shared words can be called with one shape.
 */
import { betterLine, countsFromLine, reasonLines, warningLine, type Locale, type ReasonForWords, type StatusReader } from '@almodeer/i18n';
import { portfolioFinish, portfolioStatus, type ProjectStatus, type RiskRating, type ShownStatus } from '@almodeer/domain';
import type { ReasonView, SponsorMilestone, StatusView, Warning } from './data';

/** Whose words the reasons are read in: the managers', the sponsor's (with amounts), or everyone else's. */
export function wordsReader(view: Pick<StatusView, 'reader'>): StatusReader {
  return view.reader === 'manager' ? 'manager' : view.reader === 'sponsor' ? 'sponsor' : 'other';
}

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
      return { key: r.key, firstOn: r.firstOn, likely: r.likely, contract: r.contract, back: r.back };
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

/** "Why": the reasons that count, one sentence each, in the reader's words. */
export function whyLines(locale: Locale, view: Pick<StatusView, 'reader' | 'reasons' | 'money' | 'owedNames'>): WhyLine[] {
  const reader = wordsReader(view);
  return view.reasons.flatMap((r) => reasonLines(locale, forWords(r), reader, { money: view.money, owedNames: view.owedNames }).map((text, i) => ({ key: `${r.key}-${i}`, text })));
}

/** "Not counting yet", the managers': each reason still building up, with the day it counts from if it still holds. */
export function buildingLines(locale: Locale, view: Pick<StatusView, 'reader' | 'building' | 'money' | 'owedNames'>): (WhyLine & { countsFrom: string | null })[] {
  const reader = wordsReader(view);
  return view.building.flatMap((r) =>
    reasonLines(locale, forWords(r), reader, { money: view.money, owedNames: view.owedNames }).map((text, i) => ({
      key: `${r.key}-${i}`,
      text,
      countsFrom: r.countsFrom ? countsFromLine(locale, r.countsFrom) : null,
    })),
  );
}

/** The stone beside the status word: neutral ink on track or finished, amber at risk, red off track. */
export function statusTone(status: ShownStatus): 'ink' | 'amber' | 'red' {
  return status === 'off_track' ? 'red' : status === 'at_risk' ? 'amber' : 'ink';
}

/**
 * A portfolio row's status as shown and its finish in days: "Finished" once its key date's milestone is
 * done with nothing counting (packages/domain `shownStatus`), and the calendar days from its contract date
 * to the day it was done, or, while that milestone waits for its party, how many after it the delivery was.
 */
export function rowFinish(row: { status: ProjectStatus | null; contract: string | null; doneOn: string | null; deliveredOn?: string | null }): { shown: ShownStatus | null; doneDays: number | null; deliveredDays: number | null } {
  const { doneDays, deliveredDays } = portfolioFinish({ ...row, likely: null });
  return { shown: portfolioStatus({ ...row, likely: null }), doneDays, deliveredDays };
}

/** The day an open milestone was delivered, while it waits; when one is expected, else when it is due. */
const openOn = (m: SponsorMilestone) => m.delivered?.on ?? m.restToPlan ?? m.atPace ?? m.due ?? '9999-12-31';

/** Block 2's rows: the last two milestones done and the next two open, each in date order. */
export function milestoneRows(milestones: readonly SponsorMilestone[]): { done: SponsorMilestone[]; next: SponsorMilestone[] } {
  const done = milestones.filter((m) => m.done).sort((a, b) => (a.doneOn ?? '').localeCompare(b.doneOn ?? ''));
  const next = milestones.filter((m) => !m.done).sort((a, b) => openOn(a).localeCompare(openOn(b)) || a.name.localeCompare(b.name));
  return { done: done.slice(-2), next: next.slice(0, 2) };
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

/** The warning's line, in the managers' words, or null when nothing changes in the next five working days. */
export function warningText(locale: Locale, w: Warning | undefined | null): { worse: string | null; better: string | null } {
  if (!w) return { worse: null, better: null };
  return {
    worse: w.worse ? warningLine(locale, { on: w.worse.on, status: w.worse.status, reasons: w.worse.reasons.map(forWords) }, w.sponsorName, { money: w.money, owedNames: w.owedNames }) : null,
    better: w.better ? betterLine(locale, w.better, w.sponsorName) : null,
  };
}

/** The key the Today ring counts the warning under, while it shows: the day and status it warns of. */
export function warningKey(w: Warning | undefined | null): string | null {
  return w?.worse ? `sponsorWarning:${w.worse.on}:${w.worse.status}` : null;
}
