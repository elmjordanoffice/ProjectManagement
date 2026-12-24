/** What every paper says beside its sheet (docs/ui/pages/paper.md, "What the papers share"). */
import type { Locale } from './format';
import { paperAr } from './messages/paperAr';
import { paperEn } from './messages/paperEn';

export const paperWords = (locale: Locale): typeof paperEn => (locale === 'ar' ? paperAr : paperEn);
