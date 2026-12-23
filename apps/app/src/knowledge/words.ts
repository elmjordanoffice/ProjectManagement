/**
 * Knowledge's words in the app, from what the server computed (docs/knowledge-and-archive.md sections
 * 13 to 15): why a lesson fits, in the reader's language; a lesson's cost or saving; a Library item's
 * kind. Nothing here decides what fits or what is due.
 */
import { currencyDigits, type CostOrSaving, type FitReason } from '@almodeer/domain';
import { approachName, costOrSavingAmount, costOrSavingLine, fitReasonLine, isolate, type Locale } from '@almodeer/i18n';

/** Each reason a lesson fits, as a sentence. */
export function whyLines(locale: Locale, why: readonly FitReason[]): string[] {
  return why.map((r) => (r.kind === 'approach' ? fitReasonLine(locale, { kind: 'approach', approachName: approachName(locale, r.approach) }) : fitReasonLine(locale, r)));
}

/** A lesson's cost or saving, or null when it has none. */
export function costLine(locale: Locale, cost: CostOrSaving | null | undefined): string | null {
  return cost ? costOrSavingLine(locale, cost, currencyDigits(cost.currency)) : null;
}

/**
 * A lesson's cost or saving as two lines: the amount, then how it was worked out, which is a person's
 * own words, often in the other language, so it stands on a line of its own in its own direction.
 */
export function costLines(locale: Locale, cost: CostOrSaving | null | undefined): { amount: string; how: string | null } | null {
  return cost ? { amount: costOrSavingAmount(locale, cost, currencyDigits(cost.currency)), how: cost.how?.trim() || null } : null;
}

/** Tags typed as one line, separated by commas in either language, as the server keeps them. */
export function tagsFrom(text: string): string[] {
  return text
    .split(/[,،]/)
    .map((t) => t.trim())
    .filter((t) => t !== '');
}

/** A name or a person's words inside a line: set apart in Arabic, so an English name keeps its own direction and its stop stays at its end. */
export function own(locale: Locale, text: string): string {
  return locale === 'ar' ? isolate(text) : text;
}
