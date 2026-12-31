import { useEffect } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWaited } from '../kit/longWait';
import { useLook } from '../kit/look';
import { PageGround } from '../kit/PageGround';
import { useTell } from '../kit/parts/tell';
import { useTiled } from '../kit/tiles/look';
import { ToolTile } from '../kit/tiles/Tile';
import { Logo } from './Logo';

/** A screen reader hears that the app is loading once it has taken this long. An app that opens at once says nothing. */
const HEARD_AFTER = 1000;

/** What shows while the app starts: the logo on the ground every page has, nothing else. */
export function Launch() {
  const { locale, m } = useLook();
  const { loading } = m.common;
  const tell = useTell();
  const slow = useWaited(HEARD_AFTER);
  useEffect(() => {
    if (!slow) return;
    tell(loading);
    return () => tell('');
  }, [slow, loading, tell]);
  return (
    <PageGround>
      <View role="progressbar" accessible aria-label={loading} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Logo width={locale === 'ar' ? 140 : 200} />
      </View>
    </PageGround>
  );
}

/** What stands in the place of the whole app, on one tile under the logo: it couldn't be opened, or it waits for the person. */
export function Centered({ children }: { children: React.ReactNode }) {
  return (
    <PageGround>
      <InTheMiddle>{children}</InTheMiddle>
    </PageGround>
  );
}

const MOST = 560;

function InTheMiddle({ children }: { children: React.ReactNode }) {
  const { dir, layout, locale, window } = useLook();
  const { space } = useTiled();
  const { top, bottom } = useSafeAreaInsets();
  const phone = layout === 'phone';
  const side = phone ? 12 : 24;
  const pad = phone ? space.pad : 32;
  const across = Math.min(MOST, window.width - side * 2);
  return (
    <ScrollView role="main" style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 24 + top, paddingBottom: 24 + bottom, direction: dir }}>
      <View style={{ width: across, gap: 24 }}>
        <View style={{ paddingHorizontal: 8 }}>
          <Logo width={locale === 'ar' ? 112 : 176} />
        </View>
        <ToolTile width={across - pad * 2} pad={pad} style={{ borderRadius: space.radius, paddingVertical: pad }}>
          {children}
        </ToolTile>
      </View>
    </ScrollView>
  );
}
