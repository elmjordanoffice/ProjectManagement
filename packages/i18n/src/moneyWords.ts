/**
 * The sentences of the budget, the decision log and the change log (docs/spaces-and-registers.md
 * sections 6.5, 6.6 and 6.10), worded once for the app and the exports from figures code computed.
 */
import { formatAmountMinor, formatDate, interpolate, isolate, pluralise, type Locale } from './format';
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

/**
 * Beside a forecast above the budget, how that can be while no line has spent more than its own: "No line has
 * spent more than its budget so far. Design has spent SAR 33,600.00 more than its work is worth." The line is
 * the one whose spending runs furthest ahead of what its work is worth; null when none does. A line that has
 * spent more than its budget is counted apart, so the first sentence is then left out.
 */
export function budgetDriverText(
  locale: Locale,
  lines: readonly { name: string; plannedMinor: string; spentMinor: string; earnedMinor: string }[],
  money: { currency: string; digits: number },
): string | null {
  const b = messages(locale).money.budget;
  const ahead = (l: (typeof lines)[number]) => BigInt(l.spentMinor) - BigInt(l.earnedMinor);
  const most = lines.reduce<(typeof lines)[number] | null>((m, l) => (ahead(l) > (m ? ahead(m) : 0n) ? l : m), null);
  if (!most) return null;
  const driver = interpolate(b.driver, { line: locale === 'ar' ? isolate(most.name) : most.name, amount: budgetAmount(locale, ahead(most), money.digits, money.currency) });
  return lines.some((l) => BigInt(l.spentMinor) > BigInt(l.plannedMinor)) ? driver : `${b.noneOver} ${driver}`;
}

/** One amount of the budget as its sentence writes it: "SAR 64,000.00", «64,000.00 ريال». Whole minor units. */
export function budgetAmount(locale: Locale, minor: bigint | string, digits: number, currency: string): string {
  const b = messages(locale).money.budget;
  return interpolate(b.figure, { amount: formatAmountMinor(locale, minor, digits), currency: (b.currency as Record<string, string>)[currency] ?? currency });
}

/**
 * An option worded by code, in the reader's language, from what it was worded from: its clauses,
 * its dates (written out in the reader's language) and the client's name, each set apart from the
 * words around it. Null for an id code does not word.
 */
export function codeOptionText(locale: Locale, id: string, words: Readonly<Record<string, string>> = {}): { label: string; consequence: string } | null {
  const coded = (messages(locale).money.options as Record<string, { label: string; consequence: string }>)[id];
  if (!coded) return null;
  const filled = Object.fromEntries(Object.entries(words).map(([k, v]) => [k, isolate(/^\d{4}-\d{2}-\d{2}$/.test(v) ? formatDate(locale, v, 'long') : v)]));
  return { label: interpolate(coded.label, filled), consequence: interpolate(coded.consequence, filled) };
}

/** A decision's question as the reader reads it: a slip's is worded by code from its task's name. */
export function decisionQuestion(locale: Locale, d: { kind: string; question: string }): string {
  return d.kind === 'slip' ? interpolate(messages(locale).money.decisions.slipQuestion, { task: isolate(d.question) }) : d.question;
}

/** Whose decisions a reader of the log is told of: whether they decide, and who was asked (`sponsorAsked`). */
export interface DecisionReader {
  /** The project manager, who decides. */
  decides: boolean;
  sponsor: { name: string | null; me: boolean } | null;
}

/**
 * Where the decisions stand, from `decisionCounts`: "No decision is yours to make. 2 wait for Omar
 * Saleh’s answer. 1 to look back on." What waits for the sponsor is never said to be the project
 * manager's, and anyone who does not decide reads whom each waits for.
 */
export function decisionSentence(locale: Locale, counts: { toMake: number; late: number; withSponsor: number; toLookBack: number }, reader: DecisionReader, total: number): string {
  const d = messages(locale).money.decisions;
  if (total === 0) return d.none;
  const whose = reader.decides ? d.yours : d.managers;
  const open = counts.toMake === 0 ? whose.none : pluralise(locale, whose.some, counts.toMake);
  const parts = [`${counts.late === 0 ? open : interpolate(d.toMakeLate, { open, late: pluralise(locale, d.pastDate, counts.late) })}.`];
  if (counts.withSponsor > 0) {
    parts.push(
      reader.sponsor?.me
        ? pluralise(locale, d.withYou, counts.withSponsor)
        : pluralise(locale, d.withSponsor, counts.withSponsor, { name: reader.sponsor?.name ? isolate(reader.sponsor.name) : d.theSponsor }),
    );
  }
  if (counts.toLookBack > 0) parts.push(pluralise(locale, d.toLookBack, counts.toLookBack));
  return parts.join(' ');
}

export type ChangeStatusKey = 'assessing' | 'in_scope' | 'waiting' | 'drafted' | 'sent' | 'signed' | 'declined' | 'withdrawn';

/** "3 client requests: 1 in scope, 1 waiting for the client, 1 change signed.", from the parts above zero in the sentence's order. */
export function changeSentence(locale: Locale, parts: readonly { status: ChangeStatusKey; count: number }[]): string {
  const c = messages(locale).money.changes;
  const total = parts.reduce((a, p) => a + p.count, 0);
  if (total === 0) return c.none;
  // One request has one status, said once: "1 client request, being assessed."
  if (total === 1) return c.single[parts.find((p) => p.count > 0)!.status];
  const words = parts.map((p) => pluralise(locale, c.parts[p.status], p.count));
  const joined = words.length > 1 ? `${words.slice(0, -1).join(c.listJoin)}${c.listLast}${words.at(-1)}` : words[0]!;
  return pluralise(locale, c.sentence, total, { parts: joined });
}
