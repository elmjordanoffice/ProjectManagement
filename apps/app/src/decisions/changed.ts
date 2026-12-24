import { calendarDaysBetween } from '@almodeer/domain';
import { formatDate, heldUpText, interpolate, type Locale, type Messages } from '@almodeer/i18n';
import type { DecisionPage } from '../money/data';

type Change = NonNullable<DecisionPage['changed']>[number];

/** What has changed since it was decided, a sentence for each. What the drawing over them already says of the question's own task is left out. */
export function changesSaid(m: Messages, locale: Locale, changed: readonly Change[], drawn: string | null): string[] {
  const w = m.money.decisions.changes;
  const day = (on: string | null) => (on ? formatDate(locale, on, 'medium') : '');
  return changed.flatMap((c) => {
    const name = c.name ?? '';
    switch (c.kind) {
      case 'fact':
        return [interpolate(c.state === 'gone' ? w.factGone : w.factChanged, { name })];
      case 'due':
        return [c.to ? interpolate(w.dueMoved, { name, from: day(c.from), to: day(c.to) }) : interpolate(w.dueGone, { name })];
      case 'task':
        return [c.to ? interpolate(w.taskMoved[c.field], { name, from: day(c.from), to: day(c.to) }) : interpolate(w.taskCleared, { name, field: m.money.decisions.fields[c.field] })];
      case 'taskGone':
        return [w.taskGone];
      case 'passed':
        return c.taskId === drawn ? [] : [interpolate(w.passed[c.field], { name, date: day(c.on) })];
      case 'heldUp':
        return c.taskId === drawn ? [] : [interpolate(w.heldUp, { name, reason: heldUpText(locale, c.heldUpBy) ?? '' })];
    }
  });
}

/** What holds the question's own task up, where something does. */
export function heldBy(locale: Locale, changed: readonly Change[], taskId: string | null): string | null {
  const found = changed.find((c) => (c.kind === 'passed' || c.kind === 'heldUp') && c.taskId === taskId);
  return found && 'heldUpBy' in found ? heldUpText(locale, found.heldUpBy) : null;
}

/** How many days past its date a piece of work is that isn't done. */
export const lateBy = (of: { due: string | null; doneOn: string | null }, today: string): number => (of.due && !of.doneOn && of.due < today ? calendarDaysBetween(of.due, today) : 0);
