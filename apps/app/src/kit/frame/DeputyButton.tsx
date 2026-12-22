import { useId } from 'react';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { corner, corners, glow } from '@almodeer/tokens';
import { frameWords, spokenCount } from '@almodeer/i18n';
import { DeputyStone } from '../../ui/DeputyStone';
import { domProps } from '../../ui/web';
import { useLook } from '../look';
import { Target } from '../Target';
import { Words } from '../Words';
import type { FrameActions } from './contract';
import { SIDE_GROWS } from './fold';
import { heardAs } from './Heard';
import { Keys } from './Keys';
import { useOpener } from './openers';

export const DEPUTY_KEYS = 'Meta+J Control+J';

/** The brand's own edge, which Deputy's button alone has: the glow behind, and the ground laid over all but its rim. */
function Edge({ width, radius, tilt }: { width: number; radius: number; /** How far the glow leans, as a part of the button's height. A long button's hardly does. */ tilt: number }) {
  const { c } = useLook();
  const id = useId();
  return (
    <View aria-hidden pointerEvents="none" style={{ position: 'absolute', inset: 0 }}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1={0.5 - tilt} x2="1" y2={0.5 + tilt}>
            {glow.map((colour, i) => (
              <Stop key={colour} offset={i / (glow.length - 1)} stopColor={colour} />
            ))}
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" rx={radius} fill={`url(#${id})`} />
      </Svg>
      <View style={{ position: 'absolute', inset: width, borderRadius: radius - width, ...corner, backgroundColor: c.raised }} />
    </View>
  );
}

/**
 * Deputy's button: a row at the sidebar's foot, a round on the rail, a larger one beside a phone's tab bar. While something
 * waits it has a dot; how many is said aloud and in its panel, so that no second number stands beside Today's.
 */
export function DeputyButton({ form, waiting, opened, onOpen }: { form: 'row' | 'rail' | 'dock'; waiting: number } & FrameActions) {
  const { c, locale, float, touch } = useLook();
  const opener = useOpener('deputy');
  const open = opened === 'deputy';
  const row = form === 'row';
  const size = form === 'dock' ? 64 : 52;
  const said = spokenCount(locale, 'deputy', waiting);
  // The round ones show no words, so they have a label.
  const heard = heardAs(waiting ? said : null);
  return (
    <Target
      ref={opener}
      to={{ onPress: () => onOpen(open ? null : 'deputy') }}
      aria-label={row ? heard.label : said}
      aria-expanded={open}
      gives={!row}
      {...domProps({ 'aria-keyshortcuts': DEPUTY_KEYS })}
      style={
        row
          ? { minHeight: touch ? 44 : 42, paddingHorizontal: 14.5, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: corners.choice }
          : { width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', ...(form === 'dock' ? { boxShadow: float } : null) }
      }
    >
      <Edge width={row ? 1.5 : 2} radius={row ? corners.choice : size / 2} tilt={row ? 0 : 0.1} />
      <View>
        <DeputyStone size={row ? 18 : form === 'dock' ? 28 : 24} />
      </View>
      {row ? (
        <>
          {heard.words}
          <View aria-hidden={heard.hidden} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9 }}>
            <Words tight weight="600" grows={SIDE_GROWS}>
              {frameWords(locale).deputyName}
            </Words>
            {waiting ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.ink }} /> : null}
          </View>
          <Keys of={DEPUTY_KEYS} />
        </>
      ) : waiting ? (
        <View style={{ position: 'absolute', top: 3, end: 5, width: 10, height: 10, borderRadius: 5, backgroundColor: c.ink, boxShadow: `0px 0px 0px 2.5px ${c.raised}` }} />
      ) : null}
    </Target>
  );
}
