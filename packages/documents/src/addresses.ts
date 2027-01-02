/**
 * Web and e-mail addresses as they stand in a text. What Deputy writes may name only one that its sources hold: words hidden in a
 * file could otherwise have it send a reader anywhere. Word by word, so a long text takes no longer than it has words.
 */

/** What stands around an address and is no part of it. */
const BETWEEN = /[\s<>()[\]{}"'“”«»،؛,;|]+/;
/** The endings by which a name with a dot in it, and nothing else, is taken for an address. Others are file names and words that lack a space. */
const ENDING = '(?:com|net|org|info|biz|io|app|dev|link|site|online|store|shop|xyz|co|me|ly|gov|edu|sa|ae|qa|kw|bh|om|jo|eg|lb|iq|uk|eu|de|fr|cn|ru)';
const BARE = new RegExp(`(?:^|[^a-z0-9.-])((?:[a-z0-9-]{1,63}\\.){1,8}${ENDING}(?:[/:?#].*)?)$`);

/** A word without the marks that end its sentence. */
function unended(word: string, marks = '.:!?؟…'): string {
  let end = word.length;
  while (end > 0 && marks.includes(word[end - 1]!)) end--;
  return word.slice(0, end);
}

/** An address as it is compared: in small letters, without `https://`, `www.` or a last stroke. */
const plain = (address: string) => unended(address.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, ''), '/');

/** The address in a word, if it holds one. */
function addressIn(word: string): string | null {
  const scheme = word.indexOf('://');
  if (scheme >= 0) return /[a-z][a-z0-9+.-]{0,30}$/i.exec(word.slice(Math.max(0, scheme - 31), scheme))?.[0].concat(word.slice(scheme)) ?? word.slice(scheme + 3);
  const at = word.indexOf('@');
  if (at > 0 && word.indexOf('.', at) > at + 1) return word.slice(word.lastIndexOf(':', at) + 1);
  const www = /(?:^|[^\p{L}\p{N}])(www\..+)$/iu.exec(word);
  return www ? www[1]! : (BARE.exec(word.toLowerCase())?.[1] ?? null);
}

/** Each address of a text, as it is written there. */
export const addressesIn = (text: string): string[] =>
  text
    .normalize('NFKC')
    .replace(/\p{Cf}/gu, '')
    .split(BETWEEN)
    .map((word) => unended(word))
    .flatMap((word) => (word.includes('.') || word.includes('://') ? (addressIn(word) ?? []) : []));

/** The addresses of what was written that the sources don't hold. One that a source gives in full may be written short, to the end of a part of it. */
export function addressesMissing(written: string, sources: string): string[] {
  const found = addressesIn(written);
  if (found.length === 0) return [];
  const known = addressesIn(sources).map(plain);
  return [...new Set(found.filter((address) => !known.some((k) => k === plain(address) || (k.startsWith(plain(address)) && '/?#'.includes(k[plain(address).length]!)))))];
}
