import { useRef, useState, type ComponentRef } from 'react';
import { View } from 'react-native';
import Svg, { G } from 'react-native-svg';
import { dayNumber, goLiveLine, type Shape } from '@almodeer/charts';
import { goLiveDays, ownDay, slipText, slipWords, type SlipBit } from '@almodeer/i18n';
import { useLook } from '../../kit/look';
import { Words } from '../../kit/Words';
import { Measured } from '../../ui/Measured';
import { domProps } from '../../ui/web';
import { Shapes } from '../Shapes';
import type { GoLiveProps } from './contract';
import { useTravels, type Part } from './useTravels';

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

/** How high the line is drawn. */
const LINE = 16;

/** Go-live's small line, at the head of the sidebar, with its two dates in words under it. */
export function GoLiveLine(props: GoLiveProps) {
  const { locale, rtl, still } = useLook();
  const { start, today, due, lands, metOn, untold, unread } = props;
  const [width, setWidth] = useState(0);
  const day = (on: string | null | undefined) => (on ? dayNumber(on) : null);
  const line = goLiveLine({ start: day(start), today: dayNumber(today), due: dayNumber(ownDay(due)), or: day(due.or), pace: day(lands?.pace), live: day(metOn), untold }, width);
  const { under, over, height } = line;
  const box = useRef<ComponentRef<typeof View>>(null);
  useTravels(box, line, width, still);
  const parts: Record<Part, Shape[]> = { far: under.filter((shape) => shape.line === 'late'), near: [...under.filter((shape) => shape.line !== 'late'), ...over.filter((shape) => !shape.line)], stones: over.filter((shape) => shape.line) };
  return (
    <Measured onSize={(size) => setWidth(Math.floor(size.width))} style={{ alignSelf: 'stretch' }}>
      <View ref={box} aria-hidden style={{ height, transform: rtl ? [{ scaleX: -1 }] : undefined }}>
        {width > 0 ? (
          <Svg width={width} height={height}>
            {(['far', 'near', 'stones'] as const).map((part) => (
              <G key={part} {...domProps({ 'data-part': part })}>
                <Shapes of={parts[part]} />
              </G>
            ))}
          </Svg>
        ) : null}
      </View>
      <View style={{ marginTop: 8 }}>
        {goLiveDays({ locale, today }, due, lands, metOn, unread).map((bits, i) => (
          <GoLiveDay key={i} of={bits} />
        ))}
      </View>
    </Measured>
  );
}

/** The room that line and its two dates will take, while they are on their way. */
export function GoLiveRoom() {
  const { c, letters } = useLook();
  return (
    <View style={{ height: LINE + 8 + 2 * letters('small').lineHeight, paddingTop: LINE / 2 - 2 }}>
      <View style={{ height: 4, borderRadius: 2, backgroundColor: c.fill }} />
    </View>
  );
}

/** The same in one line, under the project's name in a phone's bar: the forecast where there is one, and the contract's date until then. `brief` where the way back takes the room its name needs. */
export function GoLiveWords({ today, due, metOn, lands, unread, brief = false }: GoLiveProps & { brief?: boolean }) {
  const { locale } = useLook();
  // One line has room for one day: the contract's own, where that is a day off.
  const [contract, now] = goLiveDays({ locale, today }, due.off ? { on: ownDay(due) } : due, lands, metOn, unread);
  const bits = metOn || lands?.pace ? (now ?? contract!) : contract!;
  const late = bits.some((bit) => bit.late);
  const words = slipText(bits);
  return (
    <Words as="small" weight="400" tone="mute">
      {metOn || brief || unread ? null : `${slipWords(locale).goLive} `}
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
