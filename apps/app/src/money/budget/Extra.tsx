import { View } from 'react-native';
import { budgetExtra, isolate } from '@almodeer/i18n';
import { WorthBars } from '../../drawings';
import { Act, useLook, Words } from '../../kit';
import type { BudgetLine, BudgetPage } from './contract';

/** The lines compared here; the full table has every one. */
const MOST = 4;

const by = (line: BudgetLine) => BigInt(line.spentMinor) - BigInt(line.earnedMinor);
const begun = (line: BudgetLine) => line.spentMinor !== '0' || line.earnedMinor !== '0';

/** The lines that have cost something or whose work has begun, the most beyond its work's worth first. */
export const startedOf = (lines: readonly BudgetLine[]): BudgetLine[] => lines.filter(begun).sort((a, b) => Number(by(b) - by(a)));

/** Where the extra comes from: each line that has started, what it cost beside what its work is worth, the most beyond it first. */
export function Extra({ page, tableHref }: { page: BudgetPage; tableHref: string }) {
  const { locale, m } = useLook();
  const started = startedOf(page.lines);
  const shown = started.slice(0, MOST);
  const most = Math.max(...shown.map((line) => Math.max(Number(line.spentMinor), Number(line.earnedMinor))));
  return (
    <View>
      <View style={{ marginTop: 12, gap: 26 }}>
        {shown.map((line) => {
          const { done, says, late, worth, said } = budgetExtra(locale, line, page);
          return (
            <View key={line.id}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 16, rowGap: 2, marginBottom: 10 }}>
                <Words weight="600" style={{ flexShrink: 1 }}>
                  {`${isolate(line.name)} `}
                  <Words as="note" weight="400" tone="mute">
                    {done}
                  </Words>
                </Words>
                <Words as="note" weight={late ? '600' : '400'} tone={late ? 'lateInk' : 'ink'} style={{ flexShrink: 1 }}>
                  {says}
                </Words>
              </View>
              <WorthBars spent={Number(line.spentMinor)} worth={Number(line.earnedMinor)} most={most} said={said} />
              <Words as="small" tone="mute" style={{ marginTop: 6 }}>
                {worth}
              </Words>
            </View>
          );
        })}
      </View>
      {started.length > shown.length ? (
        <View style={{ marginTop: 14 }}>
          <Act small href={tableHref}>
            {m.money.budget.fullTable}
          </Act>
        </View>
      ) : null}
    </View>
  );
}
