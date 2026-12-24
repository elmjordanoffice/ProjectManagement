import { detachWaw } from '@almodeer/i18n';

/**
 * Words as an Arabic page shows them: a short name or reference in another script ("Annex B, M2") is
 * kept whole on one line, and «و» stands apart before a word in Latin letters (docs/design-system.md section 11). English pages are left as they are. Only what is shown changes: the words Deputy is given stay
 * Almodeer's own.
 */
export function shownWords(locale: 'en' | 'ar', text: string): string {
  if (locale !== 'ar') return text;
  return detachWaw(text.replace(/\u2068([^\u2068\u2069]{1,32})\u2069/g, (_, inner: string) => `\u2068${inner.replace(/ /g, '\u00a0')}\u2069`));
}
