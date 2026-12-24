import { interpolate, organisationPageWords, pluralise, type Locale } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';

export type Template = AppRouterOutputs['organisation']['projectTemplates']['templates'][number];

/** What a template holds, in one line: "22 tasks in 6 phases", or the tasks alone where none stands in a phase. */
export function holdsLine(locale: Locale, { tops, tasks }: Pick<Template['holds'], 'tops' | 'tasks'>): string {
  const w = organisationPageWords(locale).templates;
  const said = pluralise(locale, w.tasks, tasks);
  const phases = tops.filter(({ kind }) => kind === 'phase').length;
  return phases && tasks ? interpolate(w.tasksIn, { tasks: said, phases: pluralise(locale, w.phases, phases) }) : said;
}
