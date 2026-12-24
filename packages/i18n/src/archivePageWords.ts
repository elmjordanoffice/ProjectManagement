/** The words of the page that looks through what the archive will hold (docs/knowledge-and-archive.md sections 9 and 10). */
import type { Locale } from './format';
import { archivePageAr } from './messages/archivePageAr';
import { archivePageEn } from './messages/archivePageEn';

export const archivePageWords = (locale: Locale): typeof archivePageEn => (locale === 'ar' ? archivePageAr : archivePageEn);
