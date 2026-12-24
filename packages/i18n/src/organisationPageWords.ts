/** The words of the organisation's own pages: its people, its templates and its settings. */
import type { Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';

export const organisationPageWords = (locale: Locale): typeof en.organisationPage => (locale === 'ar' ? ar : en).organisationPage;
