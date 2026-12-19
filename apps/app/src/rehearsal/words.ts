/**
 * Words as an Arabic page shows them: a short name or reference in another script ("Annex B, M2") is
 * kept whole on one line, and «و» stands apart before a word in Latin letters or digits (docs/design-system.md
 * section 11). English pages are left as they are. Only what is shown changes: the words Deputy is given stay
 * Almodeer's own.
 */
export function shownWords(locale: 'en' | 'ar', text: string): string {
  if (locale !== 'ar') return text;
  return text
    .replace(/\u2068([^\u2068\u2069]{1,32})\u2069/g, (_, inner: string) => `\u2068${inner.replace(/ /g, '\u00a0')}\u2069`)
    .replace(/(^|[\s(«،])و(?=[\u2066-\u2068]?[A-Za-z0-9\u0660-\u0669])/g, '$1و ');
}
