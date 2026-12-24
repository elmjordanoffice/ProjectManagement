/**
 * What the Rehearsal room asks about: Deputy's ways, or the signs by themselves where nothing joins them, each with the
 * sign that says when it bites, what could change it, and where its contract words stand.
 */
import { SIGN_OPTIONS, signDate, type SignKey, type TryChange } from '@almodeer/domain';
import { annexOf, clausePlace, optionWords, type Locale } from '@almodeer/i18n';
import type { ClauseAt } from '../../contract/clauses';
import type { Answer, Rehearsal, Sign, Way } from '../data';

export interface Change {
  id: string;
  words: string;
  /** What Deputy recorded that it would move or cost. */
  moves: string | null;
  /** The fixed thing it comes from, and the sign that offers it. */
  option: string | null;
  sign: Sign | null;
  tries: TryChange | null;
}

export interface Item {
  id: string;
  /** Null for a sign, which has code's own name. */
  way: Way | null;
  /** The sign that says when it bites: the soonest that has a date, or the first. */
  lead: Sign | null;
  signs: readonly Sign[];
  changes: readonly Change[];
  tries: TryChange | null;
  answer: Answer | null;
}

export const leadOf = (signs: readonly Sign[]): Sign | null => [...signs].filter((s) => s.facts.date).sort((a, b) => signDate(a).localeCompare(signDate(b)))[0] ?? signs[0] ?? null;

/** Each fixed thing to change by the number Deputy was given it under ("O25"): the signs in order, and each one's in order. */
export function optionsByRef(signs: readonly Sign[]): Map<string, { sign: Sign; key: string }> {
  const all = signs.flatMap((sign) => SIGN_OPTIONS[sign.key as SignKey].map(({ key }) => ({ sign, key })));
  return new Map(all.map((option, i) => [`O${i + 1}`, option]));
}

export function waysOf(of: Pick<Rehearsal, 'ways' | 'signs'>): Item[] {
  const options = optionsByRef(of.signs);
  return of.ways.map((way) => {
    const signs = way.signs.flatMap((ref) => of.signs.find((s) => s.ref === ref) ?? []);
    const changes = way.changes.map((c, i): Change => {
      const option = c.refs.map((ref) => options.get(ref)).find((o) => o);
      const sign = option?.sign ?? c.refs.flatMap((ref) => of.signs.find((s) => s.ref === ref) ?? [])[0] ?? null;
      return { id: `${way.id}:${i}`, words: c.text, moves: c.moves, option: option?.key ?? null, sign, tries: c.tryChange };
    });
    return { id: way.id, way, lead: leadOf(signs), signs, changes, tries: way.tryChange, answer: way.answer };
  });
}

export const signsOf = (of: Pick<Rehearsal, 'signs'>, locale: Locale): Item[] =>
  of.signs.map((sign) => ({
    id: sign.id,
    way: null,
    lead: sign,
    signs: [sign],
    changes: sign.options.map((o): Change => ({ id: `${sign.id}:${o.key}`, words: optionWords(locale, o.key, { forReader: true }), moves: null, option: o.key, sign, tries: o.tryChange })),
    tries: sign.tryChange,
    answer: sign.answer,
  }));

/** Where the contract's words can be read: every quote the page holds. */
export interface Quoted {
  documentId: string;
  passageId: string;
  documentTitle: string;
  clause: string | null;
  quote: string;
}

/** The clause a record names ("Clause 4.3", "Annex B, M2"), as the contract holds it. A row of an annex's table is found by the words it starts with. Null where no quote is of it. */
export function clauseNamed(name: string | null | undefined, quotes: readonly Quoted[]): ClauseAt | null {
  if (!name) return null;
  const by = quotes.find((q) => clausePlace('en', q.clause, q.documentTitle) === name || clausePlace('ar', q.clause, q.documentTitle) === name);
  if (by) return by;
  const [annex, row] = name.split(', ');
  const of = row ? quotes.find((q) => annexOf(q.documentTitle) === annex && q.quote.startsWith(`${row} `)) : undefined;
  return of ? { ...of, clause: row! } : null;
}
