import { View } from 'react-native';
import { healthPageWords, interpolate, moneyText, slipSum } from '@almodeer/i18n';
import { WorthBars } from '../drawings';
import { useLook, Words } from '../kit';
import type { BudgetSummary } from './contract';

/** What the work cost beside what it is worth, each figure at its own bar. How the project ends if costs carry on is one of the measures. */
export function Money({ budget: { forecast: f, money } }: { budget: BudgetSummary }) {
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
    <View testID="health-budget" style={{ marginTop: 8 }}>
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
    </View>
  );
}
