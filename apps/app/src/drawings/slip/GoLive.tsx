import { useState } from 'react';
import { View } from 'react-native';
import Svg from 'react-native-svg';
import { dayNumber, goLiveLine } from '@almodeer/charts';
import { goLiveDays, slipText, slipWords, type SlipBit } from '@almodeer/i18n';
import { useLook } from '../../kit/look';
import { Words } from '../../kit/Words';
import { Shapes } from '../Shapes';
import type { GoLiveProps } from './contract';

/** One of go-live's days with what it rests on. The day that isn't the contract's is the one to read, and all of it is red once it is past. */
export function GoLiveDay({ of }: { of: readonly SlipBit[] }) {
  const late = of.some((bit) => bit.late);
  const strong = of.some((bit) => bit.strong);
  return (
    <Words as="small" weight={strong ? '500' : '400'} tone={late ? 'lateInk' : strong ? 'ink' : 'mute'}>
      {slipText(of)}
    </Words>
  );
}

/** Go-live's small line, at the head of the sidebar, with its two dates in words under it. */
export function GoLiveLine(props: GoLiveProps) {
  const { locale, rtl } = useLook();
  const { start, today, due, lands, metOn, untold } = props;
  const [width, setWidth] = useState(0);
  const day = (on: string | null | undefined) => (on ? dayNumber(on) : null);
  const { under, over, height } = goLiveLine({ start: day(start), today: dayNumber(today), due: dayNumber(due.on), or: day(due.or), pace: day(lands?.pace), live: day(metOn), untold }, width);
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
        {goLiveDays({ locale, today }, due, lands, metOn).map((bits, i) => (
          <GoLiveDay key={i} of={bits} />
        ))}
      </View>
    </View>
  );
}

/** The same in one line, under the project's name in a phone's bar: the forecast where there is one, and the contract's date until then. `brief` where the way back takes the room its name needs. */
export function GoLiveWords({ today, due, metOn, lands, brief = false }: GoLiveProps & { brief?: boolean }) {
  const { locale } = useLook();
  const [contract, now] = goLiveDays({ locale, today }, due, lands, metOn);
  const bits = metOn || lands?.pace ? (now ?? contract!) : contract!;
  const late = bits.some((bit) => bit.late);
  const words = slipText(bits);
  return (
    <Words as="small" weight="400" tone="mute">
      {metOn || brief ? null : `${slipWords(locale).goLive} `}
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
