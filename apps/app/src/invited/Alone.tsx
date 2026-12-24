import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { invitedPageWords, type Locale } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { Face } from '../drawings/marks';
import { Ground } from '../kit/Ground';
import { useLook } from '../kit/look';
import { Act, Acts, AtEnd } from '../kit/parts/Buttons';
import { Words } from '../kit/Words';
import { Logo } from '../shell/Logo';
import { useTheme } from '../theme/ThemeProvider';
import { initialsOf } from '../ui/initials';
import { domProps } from '../ui/web';

/** Two columns from here, counted in the reader's own size of letters. */
const BESIDE = 760;

/**
 * A page without the app round it, for somebody who isn't inside yet: the logo, whose account it is, and the page's other
 * language, since there are no settings to change it in. `who` is out while nobody's account is known.
 */
export function Alone({ who, children }: { who: string | null; children: ReactNode }) {
  const { c, layout, dir, locale } = useLook();
  const { setLocale } = useTheme();
  const phone = layout === 'phone';
  const side = phone ? 20 : 48;
  const other: Locale = locale === 'ar' ? 'en' : 'ar';
  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.paper }} contentContainerStyle={{ flexGrow: 1 }}>
      <View style={{ direction: dir, flexGrow: 1 }}>
        <View role="banner" style={{ paddingVertical: phone ? 12 : 20, paddingHorizontal: side, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <Logo width={(locale === 'ar' ? 104 : 168) * (phone ? 0.85 : 1)} />
          {who ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 }}>
              <Face initials={initialsOf(who)} side="you" size="small" />
              <Words as="note" weight="500" record style={{ flexShrink: 1 }}>
                {who}
              </Words>
            </View>
          ) : null}
        </View>
        <View role="main" style={{ width: '100%', maxWidth: 1120 + side * 2, alignSelf: 'center', paddingHorizontal: side, paddingTop: phone ? 16 : 40, paddingBottom: phone ? 40 : 64, gap: phone ? 40 : 56 }}>
          {children}
          <View {...domProps({ lang: other })} style={{ alignSelf: 'flex-start' }}>
            {/* It is written the other way, so its end is where this page's lines begin. */}
            <AtEnd>
              <Act small onPress={() => setLocale(other)}>
                {invitedPageWords(locale).language}
              </Act>
            </AtEnd>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

/** What is said and what can be done, with what it is about beside them. On a phone that stands between the two. */
export function Pair({ says, about, acts }: { says: ReactNode; about: ReactNode; acts: ReactNode }) {
  const { window, scale } = useLook();
  if (window.width / scale < BESIDE)
    return (
      <View style={{ gap: 28 }}>
        {says}
        {about}
        {acts}
      </View>
    );
  return (
    <View style={{ flexDirection: 'row', gap: 64 }}>
      <View style={{ flex: 1, minWidth: 0, gap: 32 }}>
        {says}
        {acts}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>{about}</View>
    </View>
  );
}

/** What can be done: beside each other, and on a phone under each other, the button as wide as the page. */
export function Ways({ children }: { children: ReactNode }) {
  const { layout } = useLook();
  return layout === 'phone' ? <View style={{ gap: 10 }}>{children}</View> : <Acts>{children}</Acts>;
}

/** What the page is about, on a ground of its own. */
export function Card({ children }: { children: ReactNode }) {
  const { layout } = useLook();
  return (
    <Ground of="quiet" style={{ borderRadius: corners.card, padding: layout === 'phone' ? 20 : 28 }}>
      {children}
    </Ground>
  );
}
