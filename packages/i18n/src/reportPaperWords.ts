/** What stands round the sheet of a report that is approved, given and read (docs/design-system.md section 15). */
import type { Locale } from './format';
import { reportPaperAr } from './messages/reportPaperAr';
import { reportPaperEn } from './messages/reportPaperEn';

export const reportPaperWords = (locale: Locale): typeof reportPaperEn => (locale === 'ar' ? reportPaperAr : reportPaperEn);
