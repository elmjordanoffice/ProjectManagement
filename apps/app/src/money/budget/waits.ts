import { COST_FORECAST_MIN_PERCENT } from '@almodeer/domain';
import { slipShare, type Locale } from '@almodeer/i18n';

const LIMIT = Number(COST_FORECAST_MIN_PERCENT) / 100;

/** What a forecast waits for, and how much of it there is: work worth less than the limit is never said to have reached it. */
export const budgetWaits = (locale: Locale, { earnedShare }: { earnedShare: number | null }): { percent: string; done: string } => ({
  percent: slipShare(locale, LIMIT),
  done: slipShare(locale, earnedShare ?? 0, LIMIT),
});
