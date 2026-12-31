import { useId } from 'react';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { corner, glow, stoneGround, stoneLight, tileColours } from '@almodeer/tokens';
import { frameWords, spokenCount } from '@almodeer/i18n';
import { DeputyStone } from '../../ui/DeputyStone';
import { domProps, isWeb } from '../../ui/web';
import { edge } from '../edge';
import { useLook } from '../look';
import { Target } from '../Target';
import { Words } from '../Words';
import type { FrameActions } from './contract';
import { SIDE_GROWS } from './fold';
import { Glass } from './Glass';
import { heardAs } from '../Heard';
import { Keys } from './Keys';
import { useOpener } from './openers';
import { TAB_BAR } from './room';
import { stoneMark } from './stoneMark';

export const DEPUTY_KEYS = 'Meta+J Control+J';

/** How wide the brand's edge is. */
const EDGE = 1.5;
const EDGE_RADIUS = 22;

/** The dot of a round one stands with its middle on the circle's own edge, up at the line's end, in a thin ring of the glass. */
const DOT = 10;
const RING = 2;
const onEdge = (size: number) => (size / 2) * (1 - Math.SQRT1_2) - DOT / 2;

/** The brand's own edge, which Deputy's row alone has: the glow behind, from yellow at the line's start to red at its end, and the ground laid over all but its rim. */
function Edge() {
  const { appearance, c, firm, rtl } = useLook();
  const id = useId();
  // In dark the row is a plain patch: the stone is the colour there is.
  if (appearance === 'dark') return <View aria-hidden pointerEvents="none" style={[{ position: 'absolute', inset: 0, borderRadius: EDGE_RADIUS, ...corner, backgroundColor: tileColours('dark').soft }, firm ? edge(c.control) : null]} />;
  return (
    <View aria-hidden pointerEvents="none" style={{ position: 'absolute', inset: 0 }}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1={rtl ? 1 : 0} y1="0.5" x2={rtl ? 0 : 1} y2="0.5">
            {glow.map((colour, i) => (
              <Stop key={colour} offset={i / (glow.length - 1)} stopColor={colour} />
            ))}
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" rx={EDGE_RADIUS} fill={`url(#${id})`} />
      </Svg>
      <View style={{ position: 'absolute', inset: EDGE, borderRadius: EDGE_RADIUS - EDGE, ...corner, backgroundColor: c.raised }} />
    </View>
  );
}

/**
 * Deputy's button: a row at the sidebar's foot, a round on the rail, and beside a phone's tab bar a round of glass of its own.
 * While something waits it has a dot; how many is said aloud and in its panel, so that no second number stands beside Today's.
 */
export function DeputyButton({ form, waiting, opened, onOpen }: { form: 'row' | 'rail' | 'dock'; waiting: number } & FrameActions) {
  const { appearance, c, lift, locale } = useLook();
  const opener = useOpener('deputy');
  const open = opened === 'deputy';
  const row = form === 'row';
  const size = form === 'dock' ? TAB_BAR.height : 52;
  // On the rail it stands out as a patch lighter than the glass, which in dark a raised ground isn't.
  const stands = appearance === 'dark' ? c.here : c.raised;
  const said = spokenCount(locale, 'deputy', waiting);
  // The round ones show no words, so they have a label.
  const heard = heardAs(waiting ? said : null);
  const button = (
    <Target
      ref={opener}
      to={{ onPress: () => onOpen(open ? null : 'deputy') }}
      aria-label={row ? heard.label : said}
      aria-expanded={open}
      gives={!row}
      {...domProps({ 'aria-keyshortcuts': DEPUTY_KEYS })}
      style={
        row
          ? { minHeight: 44, paddingHorizontal: 14.5, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: EDGE_RADIUS }
          : { width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', ...(form === 'rail' ? { backgroundColor: stands, boxShadow: lift } : { backgroundImage: (isWeb ? stoneLight : stoneGround)[appearance] }) }
      }
    >
      {row ? <Edge /> : null}
      <View {...stoneMark('home')}>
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
      ) : null}
    </Target>
  );
  if (row) return button;
  return (
    <View>
      {form === 'dock' ? (
        <Glass kind="tabs" radius={size / 2} style={{ width: size, height: size }}>
          {button}
        </Glass>
      ) : (
        button
      )}
      {waiting ? <View pointerEvents="none" style={{ position: 'absolute', top: onEdge(size), end: onEdge(size), width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: c.ink, boxShadow: `0px 0px 0px ${RING}px ${c.glassPlain}` }} /> : null}
    </View>
  );
}
