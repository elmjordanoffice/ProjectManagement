/** The words of Settings: a person's own, and a project's (docs/ui/pages/sheets-states.md section 12). */
import type { Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';

export const settingsPageWords = (locale: Locale): typeof en.settingsPage => (locale === 'ar' ? ar : en).settingsPage;
