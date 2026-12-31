import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Face } from '../../drawings';
import { Words, type Person } from '../../kit';

/** What a panel is about: whose piece it is, its name, and how it stands in a line. */
export function PieceHead({ who, name, state }: { who: Person | null; name: string; state: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 }}>
      <Face size="small" side={who?.side ?? 'none'} {...(who ? { initials: who.initials } : null)} />
      <View style={{ flexShrink: 1 }}>
        <Words weight="600" record="whole">
          {name}
        </Words>
        <Words as="note">{state}</Words>
      </View>
    </View>
  );
}
