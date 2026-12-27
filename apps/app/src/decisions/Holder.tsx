import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Face } from '../drawings';
import { useLook, usePage, Words, type Person } from '../kit';

/** Who holds the question now: a face, their name, and what is said of them under it. */
export function Holder({ who, words, note }: { who: Pick<Person, 'initials' | 'side'>; words: string; note: ReactNode }) {
  const { scale } = useLook();
  // In large letters a narrow window has no room for a name beside its face.
  const apart = usePage().width / scale < 200;
  return (
    <View style={apart ? { alignItems: 'flex-start', gap: 8 } : { flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <Face size="large" initials={who.initials} side={who.side} />
      <View style={{ flexShrink: 1 }}>
        <Words as="name" heading={2}>
          {words}
        </Words>
        <Words as="note" tone="mute">
          {note}
        </Words>
      </View>
    </View>
  );
}
