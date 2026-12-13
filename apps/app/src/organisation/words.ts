/**
 * The Organisation area's sentences (docs/delivery-and-agile.md section 4.7), each stating what the
 * page holds, composed from counts code made. Arabic counts take their plural forms.
 */
import { interpolate, pluralise, type Locale, type Messages } from '@almodeer/i18n';
import type { ProjectStatus } from '@almodeer/domain';

/** "4 members, 2 guests." */
export function membersSentence(locale: Locale, m: Messages, members: number, guests: number): string {
  const w = m.projects.organisation;
  return interpolate(w.membersLine, { members: pluralise(locale, w.members, members), guests: pluralise(locale, w.guests, guests) });
}

/**
 * "3 projects: 1 at risk, none off track.", the counts that are not nought first, off track before at
 * risk; or "2 projects, all on track." when every project is on track. Arabic joins the second count
 * with «و», spaced from a number that follows it: «منها مشروع واحد معرّض للخطر، ولا مشروع خارج المسار».
 */
export function projectsSentence(locale: Locale, m: Messages, statuses: readonly (ProjectStatus | null)[]): string {
  const w = m.projects.organisation;
  const projects = pluralise(locale, w.projects, statuses.length);
  const off = statuses.filter((s) => s === 'off_track').length;
  const risk = statuses.filter((s) => s === 'at_risk').length;
  if (statuses.length > 0 && off === 0 && risk === 0 && statuses.every((s) => s === 'on_track')) return interpolate(w.projectsAllOnTrack, { projects });
  if (off === 0 && risk === 0) return interpolate(w.projectsNoneFlagged, { projects });
  const parts = [
    { n: off, words: off > 0 ? pluralise(locale, w.offTrack, off) : w.noneOffTrack },
    { n: risk, words: risk > 0 ? pluralise(locale, w.atRisk, risk) : w.noneAtRisk },
  ].sort((a, b) => Number(b.n > 0) - Number(a.n > 0));
  const second = parts[1]!.words;
  return interpolate(w.projectsLine, { projects, first: parts[0]!.words, second: locale === 'ar' ? `و${/^[0-9٠-٩A-Za-z]/.test(second) ? ' ' : ''}${second}` : second });
}

/** "1 project template and 2 report templates.", or what there is none of yet: «لا قوالب مشاريع ولا قوالب تقارير بعد.» */
export function templatesSentence(locale: Locale, m: Messages, projectTemplates: number, reportTemplates: number): string {
  const w = m.projects.organisation;
  const projects = pluralise(locale, w.projectTemplates, projectTemplates);
  const reports = pluralise(locale, w.reportTemplates, reportTemplates);
  if (projectTemplates === 0 && reportTemplates === 0) return w.templatesNone;
  if (projectTemplates === 0) return interpolate(w.templatesNoProject, { reports });
  if (reportTemplates === 0) return interpolate(w.templatesNoReport, { projects });
  return interpolate(w.templatesLine, { projects, reports });
}
