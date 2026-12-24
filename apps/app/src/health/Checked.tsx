import { View } from 'react-native';
import { marks } from '@almodeer/tokens';
import { Stone } from '../drawings';
import { useLook, Words } from '../kit';
import type { checkedOf } from './compose';
import { Bits } from './Bits';

/** Every check of an area, with how it stands: what is wrong, what is fine, and what nothing says. */
export function Checked({ of, label }: { of: ReturnType<typeof checkedOf>; label: string }) {
  const { scale } = useLook();
  return (
    <View role="list" aria-label={label}>
      {of.map(({ key, state, words }) => (
        <View key={key} role="listitem" style={{ flexDirection: 'row', alignItems: 'baseline', gap: 18, paddingVertical: 9 }}>
          {/* One column, whichever stone it is. */}
          <View style={{ width: marks.stone.flat[0] * scale }}>
            <Stone state={state} />
          </View>
          <Words tone={state === 'none' ? 'mute' : 'ink'} style={{ flex: 1 }}>
            <Bits of={words} />
          </Words>
        </View>
      ))}
    </View>
  );
}
