/**
 * Project settings (UX-59), the parts that can be checked on their own: who is offered the page,
 * how the working weekdays read, and whether the details form can be saved. Kept free of
 * components so the rules are tested without a screen.
 */
import { runsProject, type DeliveryApproach, type ProjectRole } from '@almodeer/domain';
import { interpolate, type Locale, type Messages } from '@almodeer/i18n';
import { joinList, weekdayName } from '../plan/format';

/**
 * Who is offered Project settings: the project manager, who changes the details, and the
 * co-manager, who changes the working days. Anyone else has nothing to change there.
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

/** The first holiday on or after today, if any. Holidays are ISO dates. */
export function nextHoliday(holidays: readonly string[], today: string): string | null {
  return [...holidays].sort().find((d) => d >= today) ?? null;
}

export interface DetailsForm {
  name: string;
  client: string;
  startsOn: string | null;
  finishesOn: string | null;
  approach: DeliveryApproach;
}

export type DetailsProblem = 'nameNeeded' | 'clientNeeded' | 'finishBeforeStart';

/**
 * Why the details cannot be saved as they stand, as the database would refuse them: a name is
 * needed, a client that has a name keeps one, and the contract date is not before the start.
 */
export function detailsProblem(form: DetailsForm, hadClient: boolean): DetailsProblem | null {
  if (!form.name.trim()) return 'nameNeeded';
  if (hadClient && !form.client.trim()) return 'clientNeeded';
  if (form.startsOn && form.finishesOn && form.finishesOn < form.startsOn) return 'finishBeforeStart';
  return null;
}

/** Whether the form differs from what is saved, ignoring spaces at either end of the words. */
export function detailsChanged(form: DetailsForm, saved: DetailsForm): boolean {
  return (
    form.name.trim() !== saved.name.trim() ||
    form.client.trim() !== saved.client.trim() ||
    form.startsOn !== saved.startsOn ||
    form.finishesOn !== saved.finishesOn ||
    form.approach !== saved.approach
  );
}
