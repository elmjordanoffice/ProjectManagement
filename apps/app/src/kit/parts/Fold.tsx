import { useCallback, useState, type ComponentRef } from 'react';
import { View, type ViewProps } from 'react-native';
import { partsWords } from '@almodeer/i18n';
import { useLook } from '../look';
import { Act } from './Buttons';
import { land, usePlace } from './landing';
import { useGrows } from './Unfolds';

/** A group shows this many before the rest fold. */
export const FOLD = 10;

/**
 * Draws the rest of a list, whose button then goes, and puts the keyboard on the first row that came, by its key. Without it the
 * keyboard falls to the heading over the list, and every row that was read already is gone through again.
 */
export function useRest(): (first: string | undefined, show: () => void) => void {
  const grows = useGrows();
  return useCallback(
    (first, show) => {
      grows(show);
      if (first !== undefined) land(first);
    },
    [grows],
  );
}

/** A row, or a part that a press brings, as a place for the keyboard: on the first thing that can be pressed in it, or else on all of it. */
export function Lands({ at, ...view }: ViewProps & { at: string | undefined }) {
  return <View ref={usePlace<ComponentRef<typeof View>>(at, { inside: true })} {...view} />;
}

/** What a group shows of itself, and the button for the rest. A press on it puts the keyboard on the first that was folded, by its key. */
export function useFold<T extends { id: string }>(items: readonly T[], whole: boolean, keyOf: (id: string) => string) {
  const { locale } = useLook();
  const [all, setAll] = useState(false);
  const rest = useRest();
  if (all || whole || items.length <= FOLD) return { shown: items, more: null };
  const more = (
    <Act
      small
      onPress={() => rest(keyOf(items[FOLD]!.id), () => setAll(true))}
    >
      {partsWords(locale).more(items.length - FOLD)}
    </Act>
  );
  return { shown: items.slice(0, FOLD), more };
}
