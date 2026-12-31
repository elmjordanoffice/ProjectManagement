/**
 * How English and Arabic count and join a list, for the phones: of the language parts of a browser, their engine (Hermes) has only
 * those that sort, write numbers and write dates. Each says what `intl.ts` says (`intl.test.ts` holds the two side by side).
 */
import type { ListFormat, PluralRules } from './intl';

const isArabic = (tag: string) => /^ar\b/.test(tag);

const english = (n: number): Intl.LDMLPluralRule => (n === 1 ? 'one' : 'other');

function arabic(n: number): Intl.LDMLPluralRule {
  if (n === 0) return 'zero';
  if (n === 1) return 'one';
  if (n === 2) return 'two';
  const end = n % 100;
  if (!Number.isInteger(n) || end < 3) return 'other';
  return end <= 10 ? 'few' : 'many';
}

/** A number is counted as it is written, to three places after the point. */
const written = (n: number) => Math.abs(Math.round(n * 1000) / 1000);

export const pluralRules = (tag: string): PluralRules => {
  const rule = isArabic(tag) ? arabic : english;
  return { select: (n) => rule(written(n)) };
};

export const listFormat = (tag: string, type: 'conjunction' | 'disjunction'): ListFormat => {
  const and = type === 'conjunction';
  if (isArabic(tag)) return { format: (items) => items.join(and ? ' و' : ' أو ') };
  return { format: (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${and ? 'and' : 'or'} ${items.at(-1)!}`) };
};
