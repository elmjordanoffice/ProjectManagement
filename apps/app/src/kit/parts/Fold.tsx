import { useState } from 'react';
import { partsWords } from '@almodeer/i18n';
import { useLook } from '../look';
import { Act } from './Buttons';
import { land } from './landing';
import { useGrows } from './Unfolds';

/** A group shows this many before the rest fold. */
export const FOLD = 10;

/** What a group shows of itself, and the button for the rest. A press on it puts the keyboard on the first that was folded, by its key. */
export function useFold<T extends { id: string }>(items: readonly T[], whole: boolean, keyOf: (id: string) => string) {
  const { locale } = useLook();
  const [all, setAll] = useState(false);
  const grows = useGrows();
  if (all || whole || items.length <= FOLD) return { shown: items, more: null };
  const more = (
    <Act
      small
      onPress={() => {
        grows(() => setAll(true));
        land(keyOf(items[FOLD]!.id));
      }}
    >
      {partsWords(locale).more(items.length - FOLD)}
    </Act>
  );
  return { shown: items.slice(0, FOLD), more };
}
