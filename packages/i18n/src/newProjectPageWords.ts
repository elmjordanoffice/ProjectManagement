/** The words of starting a project (docs/ui/pages/sheets-states.md section 11). */
import type { Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';

export const newProjectPageWords = (locale: Locale): typeof en.newProjectPage => (locale === 'ar' ? ar : en).newProjectPage;
