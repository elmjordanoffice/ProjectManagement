import { isolate, interpolate, type Locale } from './format';
import { en } from './messages/en';
import { ar } from './messages/ar';

/**
 * A line's accessible name: "Qamar patient portal: 33 facts to review" (docs/one-today.md section 5.2). On an
 * Arabic page the project's name keeps its own direction.
 */
export function lineName(locale: Locale, project: string, line: string): string {
  return interpolate((locale === 'ar' ? ar : en).todayAll.lineName, { project: locale === 'ar' ? isolate(project) : project, line });
}
