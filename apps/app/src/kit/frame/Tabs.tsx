import type { ReactNode } from 'react';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { BAR_GROWS } from '@almodeer/tokens';
import { spokenCount } from '@almodeer/i18n';
import { Icon, type IconComponent } from '../../ui/Icon';
import { isWeb } from '../../ui/web';
import type { Press } from '../hand';
import { useLook } from '../look';
import { Target } from '../Target';
import { Words } from '../Words';
import { heardAs } from '../Heard';

/** A space on the rail or in a phone's tab bar: its icon over its name, which stops growing before the bar would. */
export function Tab({ to, words, icon, on, current, count = 0, line, grows = BAR_GROWS, countTop, ring, lit = false, style }: {
  to: Press;
  words: string;
  icon: IconComponent;
  on: boolean;
  /** `page` on its own page, `true` on one inside it. */
  current: 'page' | 'true' | undefined;
  count?: number;
  /** The height of the name's line, before it grows. */
  line: number;
  /** The most the name grows by. */
  grows?: number;
  countTop: number;
  ring: 'inside' | 'around';
  /** The place you are in is a lit patch with its icon in the brand's orange and its name in ink. Without it, both are in the orange of words. */
  lit?: boolean;
  style: (hovered: boolean) => StyleProp<ViewStyle>;
}) {
  const { c, locale, scale } = useLook();
  const heard = heardAs(count ? spokenCount(locale, 'today', count) : null);
  return (
    <Target to={to} ring={ring} aria-current={current} aria-label={heard.label} style={({ hovered }) => [{ alignItems: 'center', justifyContent: 'center', backgroundColor: lit && on ? c.here : undefined }, style(hovered)]}>
      <Icon icon={icon} size={24} weight={on ? 'fill' : 'regular'} color={!on ? c.mute : lit ? c.accent : c.accentInk} />
      {heard.words}
      <View aria-hidden={heard.hidden}>
        <Words as="small" align="center" weight={on ? '600' : '500'} tone={!on ? 'mute' : lit ? 'ink' : 'accentInk'} grows={grows} style={{ lineHeight: line * (isWeb ? Math.min(scale, grows) : 1) }}>
          {words}
        </Words>
      </View>
      {count ? <Count top={countTop}>{count}</Count> : null}
    </Target>
  );
}

/** Today's number on its icon. The link's own words say what it counts. */
function Count({ top, children }: { top: number; children: ReactNode }) {
  const { c, letters } = useLook();
  return (
    <View aria-hidden pointerEvents="none" style={{ position: 'absolute', top, start: '50%', marginStart: 7, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: c.ink, alignItems: 'center' }}>
      <Text allowFontScaling={false} style={{ fontFamily: letters('small', { weight: '600', script: 'en' }).fontFamily, fontSize: 13, lineHeight: 20, color: c.paper }}>
        {children}
      </Text>
    </View>
  );
}
