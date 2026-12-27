/** The few words a page of tiles says by itself. What a tile is about comes from its page. */
import type { Locale } from './format';

const en = {
  today: 'Today',
  /** In the line at a page's head: it opens Deputy. */
  ask: 'Ask Deputy about the project',
  /** A card behind the front one of a stack, as a screen reader hears it. */
  bringForward: 'Show it first: {words}',
};

const words: Record<Locale, typeof en> = {
  en,
  ar: { today: 'اليوم', ask: 'سؤال النائب عن المشروع', bringForward: 'عرضه أولًا: {words}' },
};

export const tileWords = (locale: Locale): typeof en => words[locale];
