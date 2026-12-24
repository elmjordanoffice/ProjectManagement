import { useCallback, useMemo, type ReactNode } from 'react';
import { View } from 'react-native';
import { budgetAmounts, budgetIn, isolate } from '@almodeer/i18n';
import { useLook, Words } from '../../kit';
import type { BudgetPage } from './contract';

type Write = (minor: string | bigint) => string;

/** How the page's sums are written: one table's alike, and one by itself with its currency, to its last digit. */
export function useSums(page: Pick<BudgetPage, 'digits' | 'currency' | 'lines' | 'costs'>): { table: Write; exact: Write } {
  const { locale } = useLook();
  const { digits, currency, lines, costs } = page;
  const table = useMemo(() => budgetAmounts(locale, digits, [...lines.flatMap((line) => [line.plannedMinor, line.spentMinor]), ...costs.map((cost) => cost.amountMinor)]), [locale, digits, lines, costs]);
  const exact = useCallback<Write>((minor) => budgetIn(locale, budgetAmounts(locale, digits, [minor])(minor), currency), [locale, digits, currency]);
  return { table, exact };
}

/** A sum at the end of a row. */
export function Amount({ children }: { children: string }) {
  return (
    <Words as="note" weight="600" figures piece>
      {isolate(children)}
    </Words>
  );
}

export interface SaidOf {
  name: string;
  value: ReactNode;
  note?: string;
  late?: boolean;
  /** What it is, rather than how much. */
  quiet?: boolean;
}

/** What a thing is, name by name, with its value at the end of each line. */
export function Said({ of, under }: { of: readonly SaidOf[]; under?: ReactNode }) {
  const { c } = useLook();
  return (
    <View style={{ gap: 10 }}>
      <View role="list">
        {of.map(({ name, value, note, late, quiet }, i) => (
          <View key={name} role="listitem" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: typeof value === 'string' ? 'baseline' : 'center', justifyContent: 'space-between', columnGap: 16, rowGap: 2, paddingVertical: typeof value === 'string' ? 10 : 0, borderTopWidth: i ? 1 : 0, borderColor: c.hair }}>
            <View style={{ flexShrink: 1 }}>
              <Words as="note" tone="mute">
                {name}
              </Words>
              {note ? (
                <Words as="small" tone="mute">
                  {note}
                </Words>
              ) : null}
            </View>
            {typeof value === 'string' ? (
              <Words as={quiet ? 'note' : 'body'} weight={quiet ? '400' : '600'} tone={late ? 'lateInk' : 'ink'} align="end" figures={!quiet} style={{ flexShrink: 1 }}>
                {value}
              </Words>
            ) : (
              value
            )}
          </View>
        ))}
      </View>
      {under}
    </View>
  );
}
