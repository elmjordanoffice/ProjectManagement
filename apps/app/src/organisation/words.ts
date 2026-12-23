/**
 * The Organisation area's sentences (docs/delivery-and-agile.md section 4.7), each stating what the
 * page holds, composed from counts code made. Arabic counts take their plural forms.
 */
import { interpolate, pluralise, type Locale, type Messages } from '@almodeer/i18n';

/** "4 members, 2 guests." */
export function membersSentence(locale: Locale, m: Messages, members: number, guests: number): string {
  const w = m.projects.organisation;
  return interpolate(w.membersLine, { members: pluralise(locale, w.members, members), guests: pluralise(locale, w.guests, guests) });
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
