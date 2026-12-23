/**
 * The stage a project is in, said as what it is (decision E167): the management stage, which a manager sets
 * on Report → Stages. Nothing works it out from the work, which can be under way while the stage is still
 * Starting up, so no page says "The project is in Starting up" as if it were a fact about the work.
 */
import { formatNumber, interpolate, type Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';

const words = (locale: Locale) => (locale === 'ar' ? ar : en);

/**
 * "Management stage: Starting up", and for those who see the stage's readiness how much of it is ready:
 * "Management stage: Starting up. 7 of 7 readiness items are ready."
 */
export function managementStage(locale: Locale, stage: keyof typeof en.stages, readiness: { ready: number; total: number } | null = null): string {
  const m = words(locale);
  const name = m.stages[stage];
  if (!readiness || readiness.total === 0) return interpolate(m.stagesPage.stated, { stage: name });
  return interpolate(m.stagesPage.statedWithReadiness, { stage: name, ready: formatNumber(locale, readiness.ready), total: formatNumber(locale, readiness.total) });
}
