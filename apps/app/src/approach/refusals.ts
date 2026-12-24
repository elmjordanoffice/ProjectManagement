import type { ApproachChoice } from '@almodeer/domain';
import type { Messages } from '@almodeer/i18n';
import { errorCode } from '../lib/trpc';

/**
 * Why the way of working wasn't changed, in words; none where the server gave no reason of its own. Sprints or continuous flow
 * over a plan that already holds tasks would move them to the backlog, which is said as what it is.
 */
export function whyNot(m: Messages, error: unknown, to?: ApproachChoice): string | undefined {
  const w = m.projects.settings;
  const code = errorCode(error) ?? '';
  if (code === 'notAllowed' || code === 'FORBIDDEN') return w.pmOnly;
  if (code === 'conversionNeeded') return to === 'sprints' || to === 'flow' ? w.refused.scheduleNeedsConversion : w.refused.conversionNeeded;
  const converting: Readonly<Record<string, string>> = m.flow.convert.errors;
  const words: Readonly<Record<string, string>> = { ...w.refused, ...converting, changedElsewhere: w.changedElsewhere };
  return words[code];
}
