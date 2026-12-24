import { useCallback, type ReactNode } from 'react';
import { View } from 'react-native';
import { isolate } from '@almodeer/i18n';
import { Words } from '../../kit';
import { Gauge, useWidths } from '../../kit/parts/Gauge';

export interface AmountLook {
  bold?: boolean;
  late?: boolean;
  /** In the letters of the page's text, not of its notes. */
  body?: boolean;
}

const Written = ({ words, bold = false, late = false, body = false }: AmountLook & { words: string }) => (
  <Words as={body ? 'body' : 'note'} weight={bold ? '600' : '400'} tone={late ? 'lateInk' : 'ink'} align="end" figures piece>
    {isolate(words)}
  </Words>
);

/** One column of amounts at the end of rows that stand apart: as wide as its widest, so that units stand under units in both languages. */
export function useColumn(amounts: readonly string[], widest: AmountLook = { bold: true, body: true }): { gauge: ReactNode; amount: (words: string, look?: AmountLook) => ReactNode } {
  const { widths, measure } = useWidths(1);
  const width = widths?.[0];
  const amount = useCallback((words: string, look?: AmountLook) => <View style={{ minWidth: width, direction: 'ltr', alignItems: 'flex-end' }}><Written words={words} {...look} /></View>, [width]);
  const all = (
    <View>
      {amounts.map((words, i) => (
        <Written key={i} words={words} {...widest} />
      ))}
    </View>
  );
  return { gauge: <Gauge measure={measure} of={[all]} />, amount };
}
