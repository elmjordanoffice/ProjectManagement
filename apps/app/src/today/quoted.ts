import type { Locale } from '@almodeer/i18n';
import type { Quoted } from '../kit';

/** How much of a clause stands round the words that prove something. */
const ROUND = 220;

/** A passage's text with the words that prove something set apart. Words that are no longer in it leave it as it is. */
export function quotedIn(text: string, quote: string, language: Locale): Quoted {
  const at = quote ? text.indexOf(quote) : -1;
  const head = at < 0 ? '' : text.slice(0, at);
  const tail = at < 0 ? '' : text.slice(at + quote.length);
  const start = head.length <= ROUND ? head : `…\u00a0${head.slice(head.indexOf(' ', head.length - ROUND) + 1)}`;
  const end = tail.length <= ROUND ? tail : `${tail.slice(0, tail.lastIndexOf(' ', ROUND))}\u00a0…`;
  return at < 0 ? { before: text.length <= ROUND * 2 ? text : `${text.slice(0, text.lastIndexOf(' ', ROUND * 2))}\u00a0…`, key: '', after: '', language } : { before: start, key: quote, after: end, language };
}
