import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Face } from '../drawings';
import { Words, type Person } from '../kit';

/** Who holds the question now: a face, their name, and what is said of them under it. */
export function Holder({ who, words, note }: { who: Pick<Person, 'initials' | 'side'>; words: string; note: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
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
