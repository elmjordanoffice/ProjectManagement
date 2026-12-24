import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useLook, Words } from '../kit';

/** What is known of something, a line each: what it is, quietly, and its value at the end of the line, or under it where one of them is long. */
export function Pairs({ of }: { of: readonly { label: string; value: ReactNode; under?: ReactNode }[] }) {
  const { c } = useLook();
  return (
    <View role="list" style={{ alignSelf: 'stretch' }}>
      {of.map(({ label, value, under }, i) => (
        <View key={label} role="listitem" style={{ paddingVertical: 7, borderTopWidth: i ? 1 : 0, borderTopColor: c.hair }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 16 }}>
            <Words tone="mute" style={{ flexShrink: 0 }}>
              {label}
            </Words>
            <Words weight="500" style={{ flexShrink: 1 }}>
              {value}
            </Words>
          </View>
          {under}
        </View>
      ))}
    </View>
  );
}
