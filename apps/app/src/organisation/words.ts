/**
 * The Organisation area's sentences (docs/delivery-and-agile.md section 4.7), each stating what the
 * page holds, composed from counts code made. Arabic counts take their plural forms.
 */
import { formatNumber, interpolate, pluralise, type Locale, type Messages } from '@almodeer/i18n';
import type { ProjectStatus } from '@almodeer/domain';

/** "4 members, 2 guests." */
export function membersSentence(locale: Locale, m: Messages, members: number, guests: number): string {
  const w = m.projects.organisation;
  return interpolate(w.membersLine, { members: pluralise(locale, w.members, members), guests: pluralise(locale, w.guests, guests) });
}

/** "2 projects: 0 off track, 1 at risk.", or "2 projects, all on track." when none is at risk or off track. */
export function projectsSentence(locale: Locale, m: Messages, statuses: readonly (ProjectStatus | null)[]): string {
  const w = m.projects.organisation;
  const projects = pluralise(locale, w.projects, statuses.length);
  const off = statuses.filter((s) => s === 'off_track').length;
  const risk = statuses.filter((s) => s === 'at_risk').length;
  if (statuses.length > 0 && off === 0 && risk === 0 && statuses.every((s) => s === 'on_track')) return interpolate(w.projectsAllOnTrack, { projects });
  return interpolate(w.projectsLine, { projects, off: formatNumber(locale, off), risk: formatNumber(locale, risk) });
}

/** "1 project template and 2 report templates." */
export function templatesSentence(locale: Locale, m: Messages, projectTemplates: number, reportTemplates: number): string {
  const w = m.projects.organisation;
  return interpolate(w.templatesLine, { projects: pluralise(locale, w.projectTemplates, projectTemplates), reports: pluralise(locale, w.reportTemplates, reportTemplates) });
}
