/** What a report says on its paper (packages/domain/src/reportPaper.ts), in the report's own language. */
import type { Locale } from './format';
import { onPaperAr } from './messages/onPaperAr';
import { onPaperEn } from './messages/onPaperEn';

export const onPaperWords = (locale: Locale): typeof onPaperEn => (locale === 'ar' ? onPaperAr : onPaperEn);
