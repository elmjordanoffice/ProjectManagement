import { useEffect } from 'react';
import { AccessibilityInfo } from 'react-native';
import { textDirection, type Locale } from '@almodeer/i18n';
import { isWeb } from '../../ui/web';
import { useLook } from '../look';
import type { Tell } from './contract';

/**
 * The page's one live line. It stands in the document outside everything React draws, so a redraw never takes it away and
 * nothing that closes the rest of the page hides it. It is empty until something is told: a line that arrives with its
 * words already in it is often not read.
 */
let line: HTMLElement | null = null;
let waiting: ReturnType<typeof setTimeout> | undefined;
/** How many times something was told, which says whether the line still holds the same. */
let times = 0;
/** The page has settled by then, and a screen reader has finished with the press itself. */
const SETTLED = 80;
/** What a press told before it left the page has been heard by then. */
const HEARD = 2000;

function liveLine(): HTMLElement {
  if (line?.isConnected) return line;
  line = document.createElement('div');
  line.setAttribute('role', 'status');
  line.setAttribute('aria-live', 'polite');
  line.setAttribute('aria-atomic', 'true');
  Object.assign(line.style, { position: 'fixed', top: '0', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap' } satisfies Partial<CSSStyleDeclaration>);
  document.body.append(line);
  return line;
}

function tell(words: string, locale: Locale): void {
  if (!isWeb) {
    if (words) AccessibilityInfo.announceForAccessibility(words);
    return;
  }
  const at = liveLine();
  times++;
  at.lang = locale;
  at.dir = textDirection(words, locale === 'ar' ? 'rtl' : 'ltr');
  at.textContent = '';
  clearTimeout(waiting);
  waiting = setTimeout(() => {
    at.textContent = words;
  }, SETTLED);
}

/** What was told belongs to its page, and goes a moment after that is left. */
export function letTold(): void {
  const of = times;
  setTimeout(() => {
    if (line && of === times) line.textContent = '';
  }, HEARD);
}

const tellers: Record<Locale, Tell> = { en: (words, language = 'en') => tell(words, language), ar: (words, language = 'ar') => tell(words, language) };

/** Says what a press changed (or, with no words, takes back what was told), for someone who can't see it change. What takes the keyboard's focus is read by that, and isn't told as well. */
export function useTell(): Tell {
  const { locale } = useLook();
  useEffect(() => {
    if (isWeb) liveLine();
  }, []);
  return tellers[locale];
}
