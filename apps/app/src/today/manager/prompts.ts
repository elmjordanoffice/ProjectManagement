import { interpolate, pluralise, type Locale, type Messages } from '@almodeer/i18n';
import type { PeoplePrompt } from '../../commitments/data';
import { day, taskNames } from '../../plan/format';
import { overloadText } from '../../visuals/names';

/** Why someone may need a word, and a way to begin it. Both are the project manager's alone. */
export function promptWords(locale: Locale, m: Messages, { facts: f }: PeoplePrompt, taskName: (id: string) => string): { reason: string; opening: string } {
  const p = m.peoplePrompts;
  if (f.kind === 'overloaded') {
    const more = f.weeks.length > 1 ? ` ${pluralise(locale, p.overloadedMore, f.weeks.length - 1)}` : '';
    const asked = f.taskIds.slice(0, 3).map(taskName);
    // The question offers a choice, so the names are joined with "or" ("أم" in Arabic) before the question mark.
    return { reason: overloadText({ locale, m }, p.overloaded, f.weeks[0]!) + more, opening: pluralise(locale, p.openings.overloaded, asked.length, { tasks: taskNames(locale, asked, 'or') }) };
  }
  if (f.kind === 'quiet') {
    return {
      reason: pluralise(locale, p.quiet, f.taskIds.length, { date: day(locale, f.lastCheckedOn) }),
      opening: interpolate(p.openings.quiet, { task: taskName(f.taskIds[0] ?? '') }),
    };
  }
  if (f.reason === 'lowered') {
    const words = { task: taskName(f.taskId), level: m.confidence[f.confidence], date: day(locale, f.checkedOn) };
    return { reason: f.previous ? interpolate(p.loweredFrom, { ...words, previous: m.confidence[f.previous] }) : interpolate(p.lowered, words), opening: p.openings.lowered };
  }
  return { reason: pluralise(locale, p.overdue, f.taskIds.length, { tasks: taskNames(locale, f.taskIds.map(taskName)) }), opening: p.openings.overdue };
}
