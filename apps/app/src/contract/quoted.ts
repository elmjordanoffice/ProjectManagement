import type { Locale } from '@almodeer/i18n';
import type { Quoted } from '../kit';

/** How much of a clause stands round the words that prove a fact, before it is cut at a word. */
const ROUND = 220;

/** A clause's text with the words that prove a fact set apart. Words that are no longer there leave the clause as it is. */
export function quotedIn(text: string, quote: string, language: Locale, round = ROUND): Quoted {
  const at = quote ? text.indexOf(quote) : -1;
  if (at < 0) return { before: cut(text, 'end', round * 2), key: '', after: '', language };
  return { before: cut(text.slice(0, at), 'start', round), key: quote, after: cut(text.slice(at + quote.length), 'end', round), language };
}

function cut(text: string, side: 'start' | 'end', most: number): string {
  if (text.length <= most) return text;
  if (side === 'end') return `${text.slice(0, text.lastIndexOf(' ', most))}\u00a0…`;
  const from = text.indexOf(' ', text.length - most);
  return `…\u00a0${text.slice(from + 1)}`;
}
