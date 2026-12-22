import { Text } from 'react-native';
import { domProps, web } from '../../ui/web';
import type { Press } from '../hand';
import { useLook } from '../look';
import { Target } from '../Target';
import { Words } from '../Words';

/** The underlined words of the frame's own few actions. */
export function Act({ to, words, said, chosen }: { to: Press; words: string; said?: string; /** One of several, and the one that holds. */ chosen?: boolean }) {
  const { c, rtl } = useLook();
  return (
    <Target to={to} aria-label={said} {...domProps({ 'aria-pressed': chosen })} style={{ minHeight: 44, minWidth: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
      {({ hovered }) => (
        <Words as="note" weight="600">
          <Text style={[{ textDecorationLine: 'underline', textDecorationColor: hovered ? c.ink : c.control }, web({ textDecorationThickness: '1.5px', textUnderlineOffset: rtl ? '7px' : '5px' })]}>{words}</Text>
        </Words>
      )}
    </Target>
  );
}
