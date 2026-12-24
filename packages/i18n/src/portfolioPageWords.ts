/**
 * The words of Projects, the portfolio, and of one project in it (docs/ui/pages/roles.md sections 5 and 6). What the export
 * and the reports say of the same counts stays in portfolioWords.ts.
 */
import type { Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';

export const portfolioPageWords = (locale: Locale): typeof en.portfolioPage => (locale === 'ar' ? ar : en).portfolioPage;
