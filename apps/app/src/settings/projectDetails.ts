/** A project's settings, the parts that can be checked without a screen: who is offered them, and how the working weekdays read. */
import { runsProject, type ProjectRole } from '@almodeer/domain';
import { interpolate, type Locale, type Messages } from '@almodeer/i18n';
import { joinList, weekdayName } from '../plan/format';

/**
 * Who is offered the project's settings in the switcher and the search: the project manager, who changes the details, and the
 * co-manager, who changes the working days. Anyone else who reads the plan can read them.
 */
export function offersProjectSettings(role: ProjectRole | null): boolean {
  return runsProject(role);
}

/**
 * The working weekdays as a person says them: "Sunday to Thursday" for days in a row (counting
 * round the week, so Saturday to Wednesday is a row too), otherwise "Sunday, Tuesday and Thursday".
 */
export function weekdaysLine(locale: Locale, m: Messages, weekdays: readonly number[]): string {
  const set = new Set(weekdays);
  const sorted = [...set].sort((a, b) => a - b);
  if (sorted.length === 0) return '';
  if (sorted.length === 7) return interpolate(m.projectSettings.weekdayRange, { first: weekdayName(locale, 0), last: weekdayName(locale, 6) });
  // A run starts on a day whose day before is not a working day; one run means the days are in a row.
  const starts = sorted.filter((d) => !set.has((d + 6) % 7));
  if (starts.length === 1 && sorted.length > 2) {
    const first = starts[0]!;
    const last = (first + sorted.length - 1) % 7;
    return interpolate(m.projectSettings.weekdayRange, { first: weekdayName(locale, first), last: weekdayName(locale, last) });
  }
  const from = starts[0] ?? sorted[0]!;
  const ordered = [...sorted.filter((d) => d >= from), ...sorted.filter((d) => d < from)];
  return joinList(locale, ordered.map((d) => weekdayName(locale, d)));
}
