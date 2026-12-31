import { useState } from 'react';
import { View } from 'react-native';
import { healthPageWords, pluralise } from '@almodeer/i18n';
import { marks } from '@almodeer/tokens';
import { Stone } from '../drawings';
import { Act, Lands, useLook, useRest, Words } from '../kit';
import type { checkedOf } from './compose';
import { Bits } from './Bits';

/** Every check of an area, with how it stands: what is wrong and what is fine, and behind one press what nothing says yet. */
export function Checked({ of, label }: { of: ReturnType<typeof checkedOf>; label: string }) {
  const { locale, scale } = useLook();
  const [all, setAll] = useState(false);
  const rest = useRest();
  const silent = of.filter(({ state }) => state === 'none');
  // Folding one line behind another says no less, and where nothing is recorded at all that is what the page has to say.
  const folds = !all && silent.length > 1 && silent.length < of.length;
  const shown = folds ? of.filter(({ state }) => state !== 'none') : of;
  const list = (
    <View role="list" aria-label={label}>
      {shown.map(({ key, state, words }) => (
        <Lands key={key} at={`measure:${key}`} role="listitem" style={{ flexDirection: 'row', alignItems: 'baseline', gap: 18, paddingVertical: 9 }}>
          {/* One column, whichever stone it is. */}
          <View style={{ width: marks.stone.flat[0] * scale }}>
            <Stone state={state} />
          </View>
          <Words tone={state === 'none' ? 'mute' : 'ink'} style={{ flex: 1 }}>
            <Bits of={words} />
          </Words>
        </Lands>
      ))}
    </View>
  );
  if (!folds) return list;
  const more = pluralise(locale, healthPageWords(locale).unread, silent.length);
  return (
    <View>
      {list}
      <Act small onPress={() => rest(`measure:${silent[0]!.key}`, () => setAll(true))}>
        {more}
      </Act>
    </View>
  );
}
