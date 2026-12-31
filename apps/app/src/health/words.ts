import { healthDatesTitle, healthMoneyTitle, healthPageWords, healthTitle, type HealthAt } from '@almodeer/i18n';
import type { Press } from '../kit';
import { datesOf, type Area } from './compose';
import type { HealthActs, HealthSeen } from './contract';
import type { Opens } from './targets';

/** What an area comes to in one sentence: what is wrong in it, or that it is in order, or what isn't recorded. */
export function titleOf(at: HealthAt, { budget }: Pick<HealthSeen, 'budget'>, area: Area): string {
  if (area.little) return healthPageWords(at.locale).feeds[area.feed].says.replace('{yet}', at.running ? healthPageWords(at.locale).yet : '');
  const dates = datesOf(area).length;
  if (dates) return healthDatesTitle(at, dates);
  const more = budget ? budget.forecast.spentMinor - budget.forecast.earnedMinor : 0n;
  if (area.lead?.key === 'forecast_over' && more > 0n) return healthMoneyTitle(at, more);
  return healthTitle(at, area.domain, area.lead);
}

/** What a press leads to: a task beside the page, or a page. */
export const useOpens = (acts: HealthActs) => (opens: Opens): Press => ('task' in opens ? { onPress: () => acts.task(opens.task, opens.part) } : { href: opens.href });
