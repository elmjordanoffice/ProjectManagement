import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { stoneWidth } from '@almodeer/charts';
import { partsWords } from '@almodeer/i18n';
import { marks, movement } from '@almodeer/tokens';
import { Stone } from '../../drawings/marks';
import { useLook } from '../look';
import { Words } from '../Words';
import type { StripProps } from './contract';
import { useLeaving } from './leaving';

/** How something settled leaves, in 250 ms; where less motion is asked for it only fades. */
function useGoing() {
  const { still } = useLook();
  return { transitionProperty: still ? ['opacity' as const] : ['opacity' as const, 'marginEnd' as const], transitionDuration: still ? movement.reducedFade : movement.standard };
}

/** What needs this person: how many matters, and a stone for each in the page's order. At none it is gone. */
export function Strip({ matters }: StripProps) {
  const { locale, layout, scale } = useLook();
  const held = useLeaving(matters);
  const going = useGoing();
  if (!matters.length) return null;
  const gap = marks.stone.gap * scale;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', columnGap: 12, minHeight: 44 }}>
      <Words as={layout === 'phone' ? 'note' : 'body'} weight="500">
        {partsWords(locale).needs(matters.length)}
      </Words>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginEnd: -gap }}>
        {held.map(({ item, leaving }) => (
          <Animated.View key={item.id} style={[{ paddingEnd: gap, opacity: leaving ? 0 : 1, marginEnd: leaving ? -(stoneWidth(item.state) * scale + gap) : 0 }, going]}>
            <Stone state={item.state} />
          </Animated.View>
        ))}
      </View>
    </View>
  );
}
