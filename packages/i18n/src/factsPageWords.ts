/** What the page of facts says of them (docs/ui/pages/paper.md section 6). One fact is worded as it is beside its clause. */
import { contractPaperWords, factLine, type FactForWords } from './contractPaperWords';
import { interpolate, isolate, pluralise, type Locale } from './format';
import { factsPageAr } from './messages/factsPageAr';
import { factsPageEn } from './messages/factsPageEn';

export const factsPageWords = (locale: Locale): typeof factsPageEn => (locale === 'ar' ? factsPageAr : factsPageEn);

export type FactKind = keyof typeof factsPageEn.kinds;

/** How a kind stands: what waits first, then what is confirmed. */
export function kindState(locale: Locale, { open, kept }: { open: number; kept: number }): string {
  const { state } = contractPaperWords(locale);
  return pluralise(locale, open ? state.toCheck : state.confirmed, open || kept);
}

/** The same for someone who hears it: "Milestones: 5 to check, 2 confirmed". */
export function kindHeard(locale: Locale, kind: FactKind, { open, kept }: { open: number; kept: number }): string {
  const w = factsPageWords(locale);
  const { state } = contractPaperWords(locale);
  const parts = [...(open ? [pluralise(locale, state.toCheck, open)] : []), ...(kept ? [pluralise(locale, state.confirmed, kept)] : [])];
  return interpolate(w.heard, { kind: w.kinds[kind], state: parts.join(locale === 'ar' ? '، ' : ', ') });
}

const OWN: Partial<Record<FactKind, string>> = { scope: 'statement', acceptance_criterion: 'criterion', obligation: 'description' };

export interface FactSaid {
  /** What stands first. */
  value: string;
  /** What it is after it. */
  rest: string | null;
  /** The words are the file's own and keep its direction. */
  own: boolean;
  /** Under it, where the fact itself is a sentence: whether it is in the scope, when it falls due. */
  under: string | null;
}

/**
 * A fact away from its clause. A sum or a date stands first, as it does beside the clause. What is only a sentence says the
 * sentence, and what the clause's line says of it goes under it.
 */
export function factSaid(locale: Locale, today: string, f: FactForWords): FactSaid {
  const line = factLine(locale, today, f);
  const key = OWN[f.kind];
  const text = key ? f.fields[key] : null;
  if (typeof text !== 'string' || !text.trim()) return { ...line, own: false, under: null };
  const said = [line.value, line.rest].filter((s): s is string => !!s && s !== isolate(text.trim()));
  return { value: text.trim(), rest: null, own: true, under: said.join(' ') || null };
}
