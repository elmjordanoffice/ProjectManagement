/**
 * What stands over words that somebody wrote earlier and that are back in their field: that they are, whether the record says
 * something else since, and the way to clear them.
 */
import type { Locale } from './format';

const words = {
  en: {
    unsaved: 'You wrote this earlier. It isn’t saved yet.',
    unsent: 'You wrote this earlier. It hasn’t been sent yet.',
    since: 'Someone has changed this since you wrote it. What it says now is under yours: save to keep yours.',
    clear: 'Clear it',
    cleared: 'What you wrote is cleared.',
    undo: 'Undo',
  },
  ar: {
    unsaved: 'هذا ما كتبته من قبل، ولم يُحفظ بعد.',
    unsent: 'هذا ما كتبته من قبل، ولم يُرسل بعد.',
    since: 'غيّر شخص آخر هذا بعد أن كتبته. المحفوظ الآن يظهر تحت ما كتبته، والحفظ يعتمد ما كتبته.',
    clear: 'مسح ما كُتب',
    cleared: 'مُسح ما كتبته.',
    undo: 'تراجع',
  },
} as const;

export const draftWords = (locale: Locale) => words[locale];
