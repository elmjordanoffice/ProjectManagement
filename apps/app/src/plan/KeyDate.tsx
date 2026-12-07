/**
 * The Overview's date column: the milestone that carries the contract's finish date, such as
 * Go-live, named for what it is, with the date the plan gives it. People who do not see the plan get
 * the contract's date alone, never the internal forecast (the server returns nothing for them).
 */
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { formatDate, interpolate } from '@almodeer/i18n';
import { useTRPC } from '../lib/trpc';
import { useTheme } from '../theme/ThemeProvider';
import { Text } from '../ui';
import { useSeesPlan } from './data';

export function KeyDateColumn({ projectId, finishesOn }: { projectId: string; finishesOn: string }) {
  const t = useTheme();
  const trpc = useTRPC();
  const sees = useSeesPlan();
  const key = useQuery(trpc.plan.keyDate.queryOptions({ projectId }, { enabled: sees })).data ?? null;
  // On a phone no word is smaller than 13 points.
  const small = t.layout === 'phone' ? 'footnote' : 'caption';
  return (
    <View style={{ gap: 2, alignItems: 'flex-end', flexShrink: 1 }} testID="overview-key-date">
      <Text variant={small} tone="muted" autoDirection>
        {key ? interpolate(t.m.overview.keyDue, { name: key.name }) : t.m.overview.contractDate}
      </Text>
      <Text variant="footnote" weight="600" tabular>
        {formatDate(t.locale, key?.deadline ?? finishesOn, 'long')}
      </Text>
      {key ? (
        <Text variant={small} tabular tone={key.late ? 'danger' : 'muted'}>
          {interpolate(t.m.overview.keyPlanned, { date: formatDate(t.locale, key.planned, 'long') })}
        </Text>
      ) : null}
    </View>
  );
}
