import { View } from 'react-native';
import { healthMoneyEnds, healthPageWords, interpolate, moneyText, slipSum, type HealthAt } from '@almodeer/i18n';
import { WorthBars } from '../drawings';
import { useLook, Words } from '../kit';
import type { BudgetSummary } from './contract';
import { Bits } from './Bits';

/** What the work cost beside what it is worth, each figure at its own bar, and how the project ends if the rest costs the same way. */
export function Money({ at, budget: { forecast: f, money } }: { at: HealthAt; budget: BudgetSummary }) {
  const { locale } = useLook();
  const w = healthPageWords(locale).money;
  const [spent, worth] = [f.spentMinor, f.earnedMinor].map((minor) => slipSum(locale, minor, money.digits, money.currency)) as [string, string];
  const figure = (words: string, sum: string) => (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 16 }}>
      <Words>{words}</Words>
      <Words weight="600" figures piece>
        {sum}
      </Words>
    </View>
  );
  return (
    <View testID="health-budget" style={{ marginTop: 18 }}>
      {figure(w.spent, spent)}
      <View style={{ marginVertical: 8 }}>
        <WorthBars
          spent={Number(f.spentMinor)}
          worth={Number(f.earnedMinor)}
          most={Math.max(Number(f.spentMinor), Number(f.earnedMinor))}
          said={interpolate(w.said, { spent: moneyText(locale, f.spentMinor, money), worth: moneyText(locale, f.earnedMinor, money) })}
        />
      </View>
      {figure(w.worth, worth)}
      {f.forecastOver && f.overMinor ? (
        <Words as="note" tone="mute" style={{ marginTop: 14, maxWidth: 560 }}>
          <Bits of={healthMoneyEnds(at, f.overMinor)} />
        </Words>
      ) : null}
    </View>
  );
}
