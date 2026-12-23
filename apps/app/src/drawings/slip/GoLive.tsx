import { useState } from 'react';
import { View } from 'react-native';
import Svg from 'react-native-svg';
import { dayNumber, goLiveLine } from '@almodeer/charts';
import { slipBasis, slipByDay, slipDated, slipDue, slipLive, slipWords, type SlipBit } from '@almodeer/i18n';
import { useLook } from '../../kit/look';
import { Words } from '../../kit/Words';
import { Shapes } from '../Shapes';
import type { GoLiveProps } from './contract';

/** Go-live's days as its small line's words give them, the contract's first. Days that are one are said once. */
function useGoLive({ today, due, lands, metOn }: GoLiveProps): SlipBit[][] {
  const { locale } = useLook();
  const at = { locale, today };
  const contract: SlipBit[] = [{ words: slipDue(at, due, true) }, { words: ` ${slipBasis(locale, ['due'], true)}` }];
  if (metOn) return [contract, slipLive(at, metOn, true)];
  if (!lands.pace) return [contract, [{ words: slipWords(locale).tooEarly }]];
  if (!due.or && lands.pace === due.on) return slipByDay(due.on, { plan: null, pace: lands.pace }).map((day) => slipDated(at, day.on, day.of, { brief: true }));
  return [contract, slipDated(at, lands.pace, ['pace'], { brief: true, late: lands.pace > due.on })];
}

/** Go-live's small line, at the head of the sidebar, with its two dates in words under it. */
export function GoLiveLine(props: GoLiveProps) {
  const { rtl } = useLook();
  const { start, today, due, lands, metOn } = props;
  const [width, setWidth] = useState(0);
  const lines = useGoLive(props);
  const day = (on: string | null | undefined) => (on ? dayNumber(on) : null);
  const { under, over, height } = goLiveLine({ start: dayNumber(start), today: dayNumber(today), due: dayNumber(due.on), or: day(due.or), pace: day(lands.pace), live: day(metOn) }, width);
  return (
    <View onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))} style={{ alignSelf: 'stretch' }}>
      <View aria-hidden style={{ height, transform: rtl ? [{ scaleX: -1 }] : undefined }}>
        {width > 0 ? (
          <Svg width={width} height={height}>
            <Shapes of={[...under, ...over]} />
          </Svg>
        ) : null}
      </View>
      <View style={{ marginTop: 8 }}>
        {lines.map((bits, i) => {
          const late = bits.some((bit) => bit.late);
          // The day that isn't the contract's is the one to read, and all of it is red once it is past.
          return (
            <Words key={i} as="small" weight={bits.some((bit) => bit.strong) ? '500' : '400'} tone={late ? 'lateInk' : bits.some((bit) => bit.strong) ? 'ink' : 'mute'}>
              {bits.map((bit) => bit.words).join('')}
            </Words>
          );
        })}
      </View>
    </View>
  );
}

/** The same in one line, under the project's name in a phone's bar: the forecast where there is one, and the contract's date until then. */
export function GoLiveWords(props: GoLiveProps) {
  const { locale } = useLook();
  const { metOn, lands } = props;
  const [contract, now] = useGoLive(props);
  const bits = metOn || lands.pace ? (now ?? contract!) : contract!;
  const late = bits.some((bit) => bit.late);
  const words = bits.map((bit) => bit.words).join('');
  return (
    <Words as="small" weight="400" tone="mute">
      {metOn ? null : `${slipWords(locale).goLive} `}
      {late ? (
        <Words weight="500" tone="lateInk">
          {words}
        </Words>
      ) : (
        words
      )}
    </Words>
  );
}
