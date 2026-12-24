/** What a file's own page says beside the file (docs/ui/pages/paper.md section 7). */
import type { Locale } from './format';
import { fileAr } from './messages/fileAr';
import { fileEn } from './messages/fileEn';

export const filePageWords = (locale: Locale): typeof fileEn => (locale === 'ar' ? fileAr : fileEn);
