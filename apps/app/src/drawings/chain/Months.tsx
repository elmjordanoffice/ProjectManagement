import type { ReactNode } from 'react';
import { View } from 'react-native';
import { layMonths } from '@almodeer/charts';
import { formatDate, formatNumber } from '@almodeer/i18n';
import { Heard } from '../../kit/Heard';
import { useLook } from '../../kit/look';
import { Words } from '../../kit/Words';
import { Drawing } from '../Drawing';
import { Shapes } from '../Shapes';
import type { MonthsProps } from './contract';
import { placed, useAxisWords, useWorkRoom } from './shared';

/** Every commitment as a stone in its month, today between what was due and what is to come. */
export function Months({ today, said, items, contract }: MonthsProps) {
  const { locale } = useLook();
  const axis = useAxisWords(today);
  const roomOf = useWorkRoom();
  const monthName = (month: string) => formatDate(locale, `${month}-01`, 'month');
  return (
    <Drawing
      said={said}
      draw={(room) => {
        const laid = layMonths(roomOf(room), { today, items, contract: [...contract.keys()], monthName });
        const count = (month: string, state: string) => items.filter((x) => x.on.startsWith(month) && x.state === state).length;
        const rows = laid.places.some((p) => p.key.startsWith('name:') && !p.silent);
        const words = (key: string): ReactNode => {
          const [kind, month = '', state = ''] = key.split(':');
          if (kind === 'name')
            return rows ? (
              <Words as="note" weight="500" piece>
                {monthName(month)}
              </Words>
            ) : (
              <Words as="small" tone="mute" piece>
                {monthName(month)}
              </Words>
            );
          if (kind === 'count')
            return (
              <Words as="note" figures weight={state === 'late' ? '600' : undefined} tone={state === 'late' ? 'lateInk' : 'ink'} piece>
                {formatNumber(locale, count(month, state))}
              </Words>
            );
          const own = contract.get(month);
          if (kind === 'own')
            return (
              own && (
                <View style={{ flexDirection: 'row' }}>
                  <Heard>{own.heard}</Heard>
                  <Words as="small" tone="mute" piece>
                    {own.words}
                  </Words>
                </View>
              )
            );
          return axis(key);
        };
        return { height: laid.height, over: <Shapes of={laid.shapes} />, labels: placed(laid.places, words) };
      }}
    />
  );
}
