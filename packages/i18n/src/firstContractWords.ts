/** The words of the first step of a project, where its contract's dates are found (docs/delivery-and-agile.md section 4.2). */
import type { Locale } from './format';
import { firstContractAr } from './messages/firstContractAr';
import { firstContractEn } from './messages/firstContractEn';

export const firstContractWords = (locale: Locale): typeof firstContractEn => (locale === 'ar' ? firstContractAr : firstContractEn);
