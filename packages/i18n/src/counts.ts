import { formatNumber, type Locale } from './format';

const ENGLISH = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
/** Arabic's words for 3 to 10, before a noun that is masculine («أربعة أسئلة») or feminine («أربع إجابات»). */
export const ARABIC = {
  masculine: ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة'],
  feminine: ['', 'واحدة', 'اثنتان', 'ثلاث', 'أربع', 'خمس', 'ست', 'سبع', 'ثماني', 'تسع', 'عشر'],
} as const;

/** A count that stands beside another one: a word up to nine, so that two figures never compete (docs/ui/house-style.md section 6.3). In Arabic it takes the gender of the noun it counts. */
export function secondCount(locale: Locale, n: number, gender: keyof typeof ARABIC = 'masculine'): string {
  return (n < 10 ? (locale === 'ar' ? ARABIC[gender] : ENGLISH)[n] : undefined) || formatNumber(locale, n);
}
