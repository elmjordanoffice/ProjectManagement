/** The few words a page of tiles says by itself. What a tile is about comes from its page. */
import type { Locale } from './format';

const en = {
  today: 'Today',
  /** In the line at a page's head: it opens Deputy with the cursor in its question. Its place there holds two short words in a line. */
  ask: 'Ask Deputy',
  /** A card behind the front one of a stack, as a screen reader hears it. */
  bringForward: 'Show it first: {words}',
  /** The two bars of each task that moves: where the plan has it, and where it goes. */
  planned: 'In the plan now',
  moved: 'Once moved',
};

const words: Record<Locale, typeof en> = {
  en,
  ar: { today: 'اليوم', ask: 'سؤال النائب', bringForward: 'عرضه أولًا: {words}', planned: 'في الخطة الآن', moved: 'بعد النقل' },
};

export const tileWords = (locale: Locale): typeof en => words[locale];
