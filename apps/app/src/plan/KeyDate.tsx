/**
 * The project card's date column: the milestone that carries the contract's finish date, such as Go-live,
 * named for what it is, with its contract date and when it is expected, each date with what it rests on; a
 * finished one, the day it was done. People who do not see the plan get the contract's date alone, never
 * the internal forecast (the server returns nothing for them).
 */
import { View } from 'react-native';
import type { Finish } from '@almodeer/domain';
import { finishLine, formatDate, interpolate } from '@almodeer/i18n';
import { useTheme } from '../theme/ThemeProvider';
import { Text } from '../ui';
import { finishTone } from './finish';

export function KeyDateColumn({ finish, finishesOn }: { finish: Finish | null; finishesOn: string }) {
  const t = useTheme();
  const key = finish?.key ?? null;
  // On a phone no word is smaller than 13 points.
  const small = t.layout === 'phone' ? 'footnote' : 'caption';
  return (
    <View style={{ gap: 2, alignItems: 'flex-end', flexShrink: 1 }} testID="overview-key-date">
      <Text variant={small} tone="muted" autoDirection>
        {key ? interpolate(t.m.overview.keyDue, { name: key.name }) : t.m.overview.contractDate}
      </Text>
      <Text variant="footnote" weight="600" tabular>
        {formatDate(t.locale, finish?.contract?.date ?? finishesOn, 'long')}
      </Text>
      {/* The card's own headline says how a finished project ended, so it is not said twice. */}
      {key && finish && !finish.finished ? (
        <Text variant={small} tabular tone={finishTone(finish) === 'red' ? 'danger' : 'muted'}>
          {finishLine(t.locale, finish)}
        </Text>
      ) : null}
    </View>
  );
}
