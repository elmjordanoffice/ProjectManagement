import type { ReactNode } from 'react';
import { View } from 'react-native';
import { costMonths } from '@almodeer/domain';
import { budgetMonth, budgetPageWords, currencyName, interpolate } from '@almodeer/i18n';
import { Figure, Second, Third, Tile, TileActs, TrackBars, useLook, Words } from '../../kit';
import type { BudgetOpen, BudgetSeen } from './contract';
import { monthsBehind } from './leads';
import { useSums } from './sums';

/** The months that are over and have no costs, in words. */
export function useBehind(seen: BudgetSeen): string | null {
  const { locale } = useLook();
  const behind = monthsBehind(seen);
  if (!behind) return null;
  const [from, to] = [behind.from, behind.to].map((month) => budgetMonth(locale, month, seen.today));
  return from === to ? to! : interpolate(budgetPageWords(locale).costs.span, { from: from!, to: to! });
}

/** The months drawn on the tile. Every one stands on the page behind it. */
const MONTHS = 3;

/** What is spent so far with its last months, and the two ways costs come in. */
export function CostsTile({ seen, open, enters, fits, href, told }: { seen: BudgetSeen; open: (what: BudgetOpen) => void; /** The lead tile hasn't got the two ways already. */ enters: boolean; /** It stands beside many lines. */ fits: boolean; href: string; told: ReactNode }) {
  const { locale, m } = useLook();
  const { page, today, readOnly } = seen;
  const { costs: w, tiles } = budgetPageWords(locale);
  const { table } = useSums(page);
  const behind = useBehind(seen);
  const { months } = costMonths(page.costs, { today });
  const shown = months.slice(0, MONTHS);
  // Each month's bar is its part of the sum over them. What came back later can leave that sum under a month's own.
  const whole = Math.max(1, Number(page.spentMinor), ...shown.map((month) => Number(month.totalMinor)));
  return (
    <Tile size="beside" fits={fits} name={tiles.costs} under={behind && enters ? interpolate(tiles.behind, { months: behind }) : undefined} open={shown.length ? { href, words: tiles.costsAll } : undefined}>
      {shown.length ? (
        <>
          <Figure size="sum" value={table(page.spentMinor)} unit={currencyName(locale, page.currency, table(page.spentMinor))} />
          <Words as="note" tone="mute" style={{ marginTop: 4, marginBottom: 8 }}>
            {tiles.soFar}
          </Words>
        </>
      ) : null}
      <TrackBars none={w.none} rows={shown.map(({ month, totalMinor }) => ({ id: month, name: budgetMonth(locale, month, today), amount: table(totalMinor), share: Math.max(0, Number(totalMinor)) / whole }))} />
      {readOnly || !enters ? null : (
        <TileActs>
          <Second onPress={() => open({ is: 'import' })}>{m.money.budget.importCosts}</Second>
          <Third onPress={() => open({ is: 'newCost' })}>{m.money.budget.addCost}</Third>
        </TileActs>
      )}
      {told ? <View style={{ marginTop: 12 }}>{told}</View> : null}
    </Tile>
  );
}
