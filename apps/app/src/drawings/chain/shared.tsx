import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { View } from 'react-native';
import { useSharedValue, withDelay, withTiming, Easing, ReduceMotion } from 'react-native-reanimated';
import { isoOfDay, type WorkPlace, type WorkRoom } from '@almodeer/charts';
import { chainWords, formatDate, names, type ChainWords, type Locale } from '@almodeer/i18n';
import { growthOf, movement, styleOf } from '@almodeer/tokens';
import type { Day, Person } from '../../kit/hand';
import { useLook } from '../../kit/look';
import { useTell } from '../../kit/parts/tell';
import { Words } from '../../kit/Words';
import type { Label, Room } from '../Drawing';

/** What the drawings of people and work share in the app: their words, their room, and the ways a change is shown and heard. */

export function useChainWords(today: Day): ChainWords {
  const { locale } = useLook();
  return useMemo(() => chainWords(locale, today), [locale, today]);
}

/** The room a drawing gives, with the height of a line in the reader's own size. */
export function useWorkRoom(): (room: Room) => WorkRoom {
  const { locale, layout, scale } = useLook();
  return useMemo(() => {
    const line = (name: 'note' | 'small') => styleOf(name, locale, layout).line * growthOf(name, scale);
    const [note, small] = [line('note'), line('small')];
    return (room) => ({ ...room, note, small });
  }, [locale, layout, scale]);
}

/** Puts words to the places of a layout. A place whose words are null isn't drawn. */
export function placed(places: readonly WorkPlace[], words: (key: string) => ReactNode, silent?: (key: string) => boolean): Label[] {
  return places.flatMap((place) => {
    const said = words(place.key);
    return said === null || said === undefined ? [] : [{ ...place, ...(silent?.(place.key) ? { silent: true } : {}), words: said }];
  });
}

/** The words of an axis and of today, which every drawing has alike; `undefined` for a key that isn't one of them. */
export function useAxisWords(today: Day): (key: string) => ReactNode {
  const { locale } = useLook();
  const say = useChainWords(today);
  return (key) => {
    if (key === 'today')
      return (
        <Words as="small" weight="600" tone="today" piece>
          {say.today}
        </Words>
      );
    if (key.startsWith('month:'))
      return (
        <Words as="small" tone="mute" piece>
          {formatDate(locale, key.slice(6), 'month')}
        </Words>
      );
    return undefined;
  };
}

/** A month's name as a layout asks for it, by a day in it. */
export const monthOf = (locale: Locale) => (day: number) => formatDate(locale, isoOfDay(day), 'month');

/** Every one of them by name; a page is never told "and two others". */
export function useNames(): (who: readonly Person[]) => string {
  const { locale } = useLook();
  return (who) => names(locale, who.map((p) => p.name));
}

/** Words of a list's end: the date, and how it stands under it. */
export function DateEnd({ on, lines }: { on: string | null; lines: readonly { words: string; late?: boolean }[] }) {
  return (
    <View style={{ alignItems: 'flex-end' }}>
      {on === null ? null : (
        <Words as="note" weight="600" piece align="end">
          {on}
        </Words>
      )}
      {lines.map(({ words, late }) => (
        <Words key={words} as="note" tone={late ? 'lateInk' : 'mute'} align="end">
          {words}
        </Words>
      ))}
    </View>
  );
}

/**
 * Says what changed in a picture to someone who can't see it change, once it has settled. It says nothing when the
 * picture first comes: that is read with the page.
 */
export function useToldChange(words: string): void {
  const { still } = useLook();
  const tell = useTell();
  const said = useRef(words);
  useEffect(() => {
    if (words === said.current) return;
    const settled = setTimeout(
      () => {
        said.current = words;
        tell(words);
      },
      still ? 0 : movement.bend,
    );
    return () => clearTimeout(settled);
  }, [words, still, tell]);
}

const CURVE = Easing.bezier(...movement.curve);
/** The old words are gone in 100 ms, and the new ones are there when the marks arrive. */
const WORDS = { out: 100, in: 150 } as const;

/**
 * The movement of a change that is tried: `at` goes from 0 to 1 as the marks travel, and each state's words go out and
 * come in at their own places. It can be turned back at any moment, from wherever it is, and goes straight to its end
 * where less motion is asked for.
 */
export function useTried(tried: boolean) {
  const { still } = useLook();
  const at = useSharedValue(tried ? 1 : 0);
  const now = useSharedValue(tried ? 0 : 1);
  const then = useSharedValue(tried ? 1 : 0);
  useEffect(() => {
    const [comes, goes] = tried ? [then, now] : [now, then];
    if (still) {
      at.set(tried ? 1 : 0);
      comes.set(1);
      goes.set(0);
      return;
    }
    const never = ReduceMotion.Never;
    at.set(withTiming(tried ? 1 : 0, { duration: movement.bend, easing: CURVE, reduceMotion: never }));
    goes.set(withTiming(0, { duration: WORDS.out, reduceMotion: never }));
    comes.set(withDelay(movement.bend - WORDS.in, withTiming(1, { duration: WORDS.in, reduceMotion: never }), never));
  }, [tried, still, at, now, then]);
  return { at, now, then };
}
