import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { invitedPageWords, type Locale } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { Face } from '../drawings/marks';
import { Ground } from '../kit/Ground';
import { useLook } from '../kit/look';
import { PageGround } from '../kit/PageGround';
import { Act, Acts, AtEnd } from '../kit/parts/Buttons';
import { useTiled } from '../kit/tiles/look';
import { ToolTile } from '../kit/tiles/Tile';
import { useHeadRoom } from '../kit/tiles/TilePage';
import { Words } from '../kit/Words';
import { Logo } from '../shell/Logo';
import { useTurns } from '../theme/useTurns';
import { initialsOf } from '../ui/initials';
import { domProps } from '../ui/web';

/** Two columns on the tile from here, counted in the reader's own size of letters. */
const BESIDE = 760;
/** As wide as the page's tiles are read across. */
const MOST = 1120;
/** What a wide tile keeps round its words. */
const PAD = 32;
const sideOf = (phone: boolean) => (phone ? 12 : 48);

/**
 * A page without the app round it, for somebody who isn't inside yet: the logo, whose account it is, and the page's other
 * language, since there are no settings to change it in. `who` is out while nobody's account is known.
 */
export function Alone({ who, children }: { who: string | null; children: ReactNode }) {
  const { layout, dir, locale } = useLook();
  const { setLocale } = useTurns();
  const { top, bottom } = useSafeAreaInsets();
  const phone = layout === 'phone';
  const side = sideOf(phone);
  const other: Locale = locale === 'ar' ? 'en' : 'ar';
  return (
    <PageGround>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, paddingTop: top, paddingBottom: bottom }}>
        <View style={{ direction: dir, flexGrow: 1 }}>
          <View role="banner" style={{ paddingVertical: phone ? 12 : 16, paddingHorizontal: phone ? 20 : side, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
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
          <View role="main" style={{ width: '100%', maxWidth: MOST + side * 2, alignSelf: 'center', paddingHorizontal: side, paddingTop: phone ? 4 : 12, paddingBottom: phone ? 40 : 64, gap: phone ? 16 : 20 }}>
            {children}
            <OnGround>
              <View {...domProps({ lang: other })} style={{ alignSelf: 'flex-start' }}>
                {/* It is written the other way, so its end is where this page's lines begin. */}
                <AtEnd>
                  <Act small onPress={() => setLocale(other)}>
                    {invitedPageWords(locale).language}
                  </Act>
                </AtEnd>
              </View>
            </OnGround>
          </View>
        </View>
      </ScrollView>
    </PageGround>
  );
}

/** What stands on the ground between the tiles starts a little inside their edge, as every page's head does. */
export function OnGround({ children }: { children: ReactNode }) {
  const { sides } = useHeadRoom();
  return <View style={{ paddingHorizontal: sides }}>{children}</View>;
}

/** One tile: what is said and what can be done, with what it is about beside them. On a phone that stands between the two. */
export function Pair({ says, about, acts }: { says: ReactNode; about: ReactNode; acts: ReactNode }) {
  const { layout, scale, window } = useLook();
  const { space } = useTiled();
  const phone = layout === 'phone';
  const pad = phone ? space.pad : PAD;
  const beside = window.width / scale >= BESIDE;
  return (
    <ToolTile width={Math.min(MOST, window.width - sideOf(phone) * 2) - pad * 2} pad={pad} style={{ borderRadius: space.radius, paddingVertical: pad, flexDirection: beside ? 'row' : 'column', gap: beside ? 40 : 24 }}>
      {beside ? (
        <View style={{ flex: 1, minWidth: 0, gap: 28 }}>
          {says}
          {acts}
        </View>
      ) : (
        says
      )}
      {beside ? <View style={{ flex: 1, minWidth: 0 }}>{about}</View> : about}
      {beside ? null : acts}
    </ToolTile>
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
