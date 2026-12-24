/** What the page of the project's reports says of them (docs/design-system.md section 15): which one comes next, for whom and by which day. */
import type { Locale } from './format';
import { reportsPageAr } from './messages/reportsPageAr';
import { reportsPageEn } from './messages/reportsPageEn';

export const reportsPageWords = (locale: Locale): typeof reportsPageEn => (locale === 'ar' ? reportsPageAr : reportsPageEn);
