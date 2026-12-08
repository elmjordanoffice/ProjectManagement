/**
 * The sentences of the budget, the decision log and the change log (docs/spaces-and-registers.md
 * sections 6.5, 6.6 and 6.10), worded once for the app and the exports from figures code computed.
 */
import { formatAmountMinor, interpolate, pluralise, type Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';

const messages = (locale: Locale) => (locale === 'ar' ? ar : en);

/** "SAR 406,500.00 spent of SAR 3,600,000.00, for work worth SAR 374,400.00 by the budget." Amounts are whole minor units. */
export function budgetSentence(
  locale: Locale,
  figures: { currency: string; digits: number; plannedMinor: string; spentMinor: string; earnedMinor: string; lines: number },
): string {
  const b = messages(locale).money.budget;
  if (figures.lines === 0) return b.noLines;
  const amount = (minor: string) => formatAmountMinor(locale, minor, figures.digits);
  const currency = (b.currency as Record<string, string>)[figures.currency] ?? figures.currency;
  return interpolate(b.sentence, { spent: amount(figures.spentMinor), budget: amount(figures.plannedMinor), earned: amount(figures.earnedMinor), currency });
}

/** One amount of the budget as its sentence writes it: "SAR 64,000.00", «64,000.00 ريال». Whole minor units. */
export function budgetAmount(locale: Locale, minor: bigint | string, digits: number, currency: string): string {
  const b = messages(locale).money.budget;
  return interpolate(b.figure, { amount: formatAmountMinor(locale, minor, digits), currency: (b.currency as Record<string, string>)[currency] ?? currency });
}

/** "{open} decisions to make, {late} past their date; {lookBack} to look back on.", the parts at zero said in words. */
export function decisionSentence(locale: Locale, counts: { open: number; late: number; lookBack: number }, total: number): string {
  const d = messages(locale).money.decisions;
  if (total === 0) return d.none;
  const open =
    counts.open === 0
      ? d.noneToMake
      : counts.late === 0
        ? pluralise(locale, d.toMake, counts.open)
        : pluralise(locale, d.toMakeLate, counts.open, { late: pluralise(locale, d.pastDate, counts.late) });
  const back = counts.lookBack === 0 ? d.noneToLookBack : pluralise(locale, d.toLookBack, counts.lookBack);
  return interpolate(d.sentence, { open, back });
}

export type ChangeStatusKey = 'assessing' | 'in_scope' | 'waiting' | 'drafted' | 'sent' | 'signed' | 'declined' | 'withdrawn';

/** "3 client requests: 1 in scope, 1 waiting for the client, 1 change signed.", from the parts above zero in the sentence's order. */
export function changeSentence(locale: Locale, parts: readonly { status: ChangeStatusKey; count: number }[]): string {
  const c = messages(locale).money.changes;
  const total = parts.reduce((a, p) => a + p.count, 0);
  if (total === 0) return c.none;
  const words = parts.map((p) => pluralise(locale, c.parts[p.status], p.count));
  const joined = words.length > 1 ? `${words.slice(0, -1).join(c.listJoin)}${c.listLast}${words.at(-1)}` : words[0]!;
  return pluralise(locale, c.sentence, total, { parts: joined });
}
