/** What the page of the two papers for the kick-off says round their sheets. */
import type { Locale } from './format';
import { kickoffPageAr } from './messages/kickoffPageAr';
import { kickoffPageEn } from './messages/kickoffPageEn';

export const kickoffPageWords = (locale: Locale): typeof kickoffPageEn => (locale === 'ar' ? kickoffPageAr : kickoffPageEn);
