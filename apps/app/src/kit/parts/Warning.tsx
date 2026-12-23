import { View } from 'react-native';
import type { StyleName } from '@almodeer/tokens';
import { Icon } from '../../ui/Icon';
import { WarningCircleIcon } from '../../ui/icons';
import { useLook } from '../look';

/** The mark before the words of something that went wrong: on the middle of their first line, however tall the language makes it. */
export function Warning({ beside, size }: { beside: StyleName; size: number }) {
  const { c, letters, scale } = useLook();
  return (
    <View style={{ height: letters(beside).lineHeight, justifyContent: 'center' }}>
      <Icon icon={WarningCircleIcon} weight="fill" size={size * Math.min(scale, 1.6)} color={c.lateInk} />
    </View>
  );
}
