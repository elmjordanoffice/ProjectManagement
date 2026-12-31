/** How a language counts and joins a list, as the engine knows it. The phones' engine knows neither: `intl.native.ts` has the same for them. */

export interface PluralRules {
  select: (n: number) => Intl.LDMLPluralRule;
}
export interface ListFormat {
  format: (items: readonly string[]) => string;
}

export const pluralRules = (tag: string): PluralRules => new Intl.PluralRules(tag);
export const listFormat = (tag: string, type: 'conjunction' | 'disjunction'): ListFormat => new Intl.ListFormat(tag, { style: 'long', type });
