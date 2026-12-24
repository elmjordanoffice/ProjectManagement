import type { Locale } from './format';

const words = {
  en: {
    /** Over the words themselves, chosen, where the browser wouldn't copy them. */
    byHand: { words: 'It couldn’t be copied. Here it is, to copy yourself.', link: 'The link couldn’t be copied. Here it is, to copy yourself.' },
  },
  ar: {
    byHand: { words: 'تعذّر النسخ. هذا هو النص، لنسخه يدويًا.', link: 'تعذّر نسخ الرابط. هذا هو، لنسخه يدويًا.' },
  },
} satisfies Record<Locale, object>;

/** What is said of copying words or a link, wherever it is done. */
export const copyWords = (locale: Locale): (typeof words)['en'] => words[locale];
