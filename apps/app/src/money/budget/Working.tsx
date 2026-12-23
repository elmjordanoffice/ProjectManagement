import { View } from 'react-native';
import { COST_FORECAST_MIN_PERCENT } from '@almodeer/domain';
import { budgetDay, budgetPageWords, budgetSums, interpolate, slipShare, type BudgetWorked } from '@almodeer/i18n';
import { Heading, useLook, Words } from '../../kit';
import type { BudgetSeen } from './contract';

/** How the forecast is worked out, in sums a person can redo, and what both rest on. */
export function Working({ seen: { page, forecast, today } }: { seen: BudgetSeen }) {
  const { locale } = useLook();
  const { sums: w, tooEarly, waitsForCosts } = budgetPageWords(locale);
  const share = (percent: number | bigint) => slipShare(locale, Number(percent) / 100);
  const done = share((forecast.earnedShare ?? 0) * 100);
  const { pace, plan } = budgetSums(locale, forecast, page.digits);
  const forecasts = forecast.case === 'forecast';
  return (
    <View testID="budget-forecast">
      <Heading>{w.title}</Heading>
      <View style={{ marginTop: 14, gap: 18 }}>
        {forecasts && pace ? <Worked name={w.pace} sum={pace} /> : null}
        {forecasts ? <Worked name={w.plan} sum={plan} /> : null}
      </View>
      <View style={{ marginTop: forecasts ? 16 : 0, gap: 8 }}>
        {forecasts && !pace ? (
          <Words as="note" tone="mute">
            {w.same}
          </Words>
        ) : null}
        {forecasts ? null : <Words>{interpolate(forecast.case === 'no_costs' ? waitsForCosts : tooEarly, { percent: share(COST_FORECAST_MIN_PERCENT), done })}</Words>}
        <Words as="note" tone="mute">
          {forecasts && forecast.costsTo ? interpolate(pace ? w.rests : w.restsOne, { date: budgetDay(locale, forecast.costsTo, today), percent: done }) : w.restsNone}
        </Words>
      </View>
    </View>
  );
}

/** Figures and signs read from the left in both languages; the sum breaks only at a sign. */
function Worked({ name, sum: { parts, comes } }: { name: string; sum: BudgetWorked }) {
  const { rtl } = useLook();
  return (
    <View style={{ gap: 4 }}>
      <Words weight="500">{name}</Words>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 5, direction: 'ltr', justifyContent: rtl ? 'flex-end' : 'flex-start' }}>
        {parts.map((part) => (
          <Words key={part} as="note" tone="mute" figures piece>
            {`\u2066${part}\u2069`}
          </Words>
        ))}
        <Words as="note" tone="mute" figures piece>
          {'\u2066= '}
          <Words weight="600" tone="ink">
            {comes}
          </Words>
          {'\u2069'}
        </Words>
      </View>
    </View>
  );
}
