import { View } from 'react-native';
import { keyMark, type KeyMark } from '@almodeer/charts/draw/keyMark';
import { partsWords } from '@almodeer/i18n';
import { useLook } from '../kit/look';
import { Words } from '../kit/Words';
import { Picture } from './marks';
import { Shapes } from './Shapes';

/** Between a key's mark and its word, and from one of them to the next. */
const KEY = { mark: 6, next: 14 };

/**
 * What the marks of a line of days mean, four at most and each named once, where no words beside them say it. The rows
 * themselves are heard in words, so a screen reader passes the key over. `room` leaves out the last of them where they
 * would need a second line; `wide` is how long a word is.
 */
export function MarksKey({ of, room }: { of: readonly KeyMark[]; room?: { width: number; wide: (words: string) => number } }) {
  const { locale, scale } = useLook();
  const words = partsWords(locale).key;
  const long = (one: KeyMark) => keyMark(one).width * scale + KEY.mark + (room?.wide(words[one]) ?? 0) + 1;
  let left = room?.width ?? Infinity;
  const shown = of.slice(0, 4).filter((one, i) => (left -= long(one) + (i ? KEY.next : 0)) >= 0);
  return (
    <View aria-hidden style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: KEY.next, rowGap: 2 }}>
      {shown.map((one) => {
        const { width, height, shapes } = keyMark(one);
        return (
          <View key={one} style={{ flexDirection: 'row', alignItems: 'center', gap: KEY.mark }}>
            <Picture width={width * scale} height={height * scale} of={[width, height]} said={undefined}>
              <Shapes of={shapes} />
            </Picture>
            <Words as="small" tone="mute" piece>
              {words[one]}
            </Words>
          </View>
        );
      })}
    </View>
  );
}
