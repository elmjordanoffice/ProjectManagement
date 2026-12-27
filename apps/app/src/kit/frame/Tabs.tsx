import type { ReactNode } from 'react';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { BAR_GROWS, placeColours } from '@almodeer/tokens';
import { spokenCount } from '@almodeer/i18n';
import { Icon, type IconComponent } from '../../ui/Icon';
import { isWeb } from '../../ui/web';
import type { Press } from '../hand';
import { useLook } from '../look';
import { Target } from '../Target';
import { Words } from '../Words';
import { heardAs } from '../Heard';

/** What a place is known by in a bar: its icon over its name. */
interface SignProps {
  words: string;
  icon: IconComponent;
  on: boolean;
  /** The height of the name's line, before it grows. */
  line: number;
  /** Its letters stand a little closer, where a long name has little room. Arabic letters join, and keep their places. */
  close?: boolean;
  /** The most the name grows by. */
  grows?: number;
  /** The place you are in is a dark pill on either; in dark its grey depends on the bar's own. */
  bar: 'side' | 'tabs';
  /** Told how wide its name is. */
  onWide?: (width: number) => void;
}

/** A space on the rail or in a phone's tab bar: its icon over its name, which stops growing before the bar would. */
export function Tab({ to, current, count = 0, countTop, ring, style, ...sign }: SignProps & {
  to: Press;
  /** `page` on its own page, `true` on one inside it. */
  current: 'page' | 'true' | undefined;
  count?: number;
  countTop: number;
  ring: 'inside' | 'around';
  style: (hovered: boolean) => StyleProp<ViewStyle>;
}) {
  const { appearance, firm, locale } = useLook();
  const { on, bar } = sign;
  const heard = heardAs(count ? spokenCount(locale, 'today', count) : null);
  return (
    <Target to={to} ring={ring} aria-current={current} aria-label={heard.label} style={({ hovered }) => [{ alignItems: 'center', justifyContent: 'center', }, style(hovered && !on), on ? { backgroundColor: placeColours(appearance, bar, firm).ground } : null]}>
      <Sign {...sign} hidden={heard.hidden}>
        {heard.words}
      </Sign>
      {count ? <Count top={countTop}>{count}</Count> : null}
    </Target>
  );
}

/** The sign alone, for whoever isn't to be pressed. `children` are what a screen reader hears in the place of its name. */
export function Sign({ words, icon, on, line, close, grows = BAR_GROWS, bar, onWide, hidden, children }: SignProps & { hidden?: boolean; children?: ReactNode }) {
  const { appearance, c, firm, locale, scale } = useLook();
  const here = placeColours(appearance, bar, firm);
  return (
    <>
      <Icon icon={icon} size={24} weight={on ? 'fill' : 'regular'} color={on ? here.words : c.mute} />
      {children}
      <View aria-hidden={hidden} onLayout={onWide ? (e) => onWide(e.nativeEvent.layout.width) : undefined}>
        <Words as="small" align="center" weight={on ? '600' : '500'} tone="mute" grows={grows} style={{ lineHeight: line * (isWeb ? Math.min(scale, grows) : 1), ...(close && locale === 'en' ? { letterSpacing: -0.26 * Math.min(scale, grows) } : null), ...(on ? { color: here.words } : null) }}>
          {words}
        </Words>
      </View>
    </>
  );
}

/** Today's number on its icon. The link's own words say what it counts. */
function Count({ top, children }: { top: number; children: ReactNode }) {
  return (
    <View {...(isWeb ? { dataSet: { count: '' } } : null)} style={{ position: 'absolute', top, start: '50%', marginStart: 7 }}>
      <CountBadge>{children}</CountBadge>
    </View>
  );
}

/** How many things need the person: a small round in the brand's orange, the one there is in the bars. */
export function CountBadge({ children }: { children: ReactNode }) {
  const { c, letters } = useLook();
  return (
    <View aria-hidden pointerEvents="none" style={{ minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: c.accent, alignItems: 'center' }}>
      <Text allowFontScaling={false} style={{ fontFamily: letters('small', { weight: '600', script: 'en' }).fontFamily, fontSize: 13, lineHeight: 20, color: c.onAccent }}>
        {children}
      </Text>
    </View>
  );
}
