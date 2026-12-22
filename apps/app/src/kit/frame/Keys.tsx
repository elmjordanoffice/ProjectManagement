import { Text } from 'react-native';
import { BAR_GROWS } from '@almodeer/tokens';
import { shortcutText } from '../../ui/keys';
import { domProps, isWeb } from '../../ui/web';
import { useLook } from '../look';

/** A shortcut beside what it opens, as it is printed on the keyboard. There is none where the screen is worked by a finger, nor where larger text needs the room. */
export function Keys({ of }: { of: string }) {
  const { c, letters, scale, touch } = useLook();
  if (!isWeb || touch || scale > BAR_GROWS) return null;
  return (
    <Text aria-hidden {...domProps({ dir: 'ltr' })} style={[letters('small', { script: 'en' }), { color: c.mute }]}>
      {shortcutText(of).replaceAll('+', ' ')}
    </Text>
  );
}
