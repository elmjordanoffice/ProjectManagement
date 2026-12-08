/**
 * "Kept 4, dropped 1" (docs/spaces-and-registers.md section 8): how many of Deputy's drafts of one
 * kind passed the checks and how many were dropped, from its latest run that drafted that kind. For
 * the managers only, who alone read drafts; a hand-written test answer says so beside it.
 */
import { View } from 'react-native';
import { formatNumber, interpolate } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { DeputyStone, Status, Text } from '../ui';
import { useDraftingState, type DraftKind } from './data';

export function KeptDropped({ kind }: { kind: DraftKind }) {
  const t = useTheme();
  const state = useDraftingState();
  const data = state.data?.visible ? state.data : null;
  const counts = data?.counts[kind];
  if (!data || !counts) return null;
  const words = { kept: formatNumber(t.locale, counts.kept), dropped: formatNumber(t.locale, counts.dropped) };
  return (
    <View testID={`kept-dropped-${kind}`} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[1] }}>
        <DeputyStone size={10} />
        <Text variant="caption" tone="muted" tabular>
          {interpolate(t.m.drafting.keptDropped, words)}
        </Text>
      </View>
      {/* In the warning tone of every hand-written answer, so a test answer is never read as Deputy's work. */}
      {data.deputy.handWritten ? <Status tone="amber" label={t.m.drafting.handWritten} /> : null}
    </View>
  );
}
