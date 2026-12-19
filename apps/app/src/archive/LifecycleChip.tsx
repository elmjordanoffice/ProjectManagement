/**
 * A lifecycle in words, never in colour (docs/knowledge-and-archive.md section 4.1): a neutral chip
 * with its word; Signed and Approved carry a small check, Replaced is struck through, Draft is outlined.
 * None of these needs attention, so none carries a status colour (principle 6).
 */
import { View } from 'react-native';
import { radius, space } from '@almodeer/tokens';
import type { FileLifecycle } from '@almodeer/domain';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, Text } from '../ui';
import { CheckIcon } from '../ui/icons';

export function LifecycleChip({ lifecycle }: { lifecycle: FileLifecycle }) {
  const t = useTheme();
  const outlined = lifecycle === 'draft';
  const checked = lifecycle === 'signed' || lifecycle === 'approved';
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: 4,
        paddingHorizontal: space[2],
        minHeight: 22,
        borderRadius: radius.xs,
        backgroundColor: outlined ? 'transparent' : t.c.fill,
        borderWidth: outlined ? 1 : 0,
        borderColor: t.c.controlLine,
      }}
    >
      {checked ? <Icon icon={CheckIcon} size={12} color={t.c.ink} /> : null}
      <Text variant="caption" weight="600" style={lifecycle === 'replaced' ? { textDecorationLine: 'line-through' } : undefined}>
        {t.m.archive.lifecycle[lifecycle]}
      </Text>
    </View>
  );
}
