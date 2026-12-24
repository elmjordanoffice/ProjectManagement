/** What stands on the sheet of a closure pack and round it: preparing it, giving it, and answering it (docs/design-system.md section 15). */
import type { Locale } from './format';
import { closurePaperAr } from './messages/closurePaperAr';
import { closurePaperEn } from './messages/closurePaperEn';

export const closurePaperWords = (locale: Locale): typeof closurePaperEn => (locale === 'ar' ? closurePaperAr : closurePaperEn);
