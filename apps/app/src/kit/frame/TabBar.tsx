import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLook } from '../look';
import type { TabBarProps } from './contract';
import { DeputyButton } from './DeputyButton';
import { Glass } from './Glass';
import { Tab } from './Tabs';

/** The tab bar's height, and how far up from the window's foot it stands. */
const TAB_BAR = { height: 64, up: 18 } as const;

/** How far up a phone's page the tab bar reaches: what stands at the foot of a page stands over it. */
export function useTabBarTop(): number {
  return Math.max(TAB_BAR.up, useSafeAreaInsets().bottom) + TAB_BAR.height;
}

/** A phone's tab bar, with Deputy beside it. Knowledge is in the project menu, and a space's pages are reached from its home. One tab alone leads nowhere, so it isn't there. */
export function TabBar({ facts, opened, onOpen, scroller }: TabBarProps) {
  const { m, locale, still } = useLook();
  const insets = useSafeAreaInsets();
  const { spaces, here, needs, deputy } = facts;
  if (spaces.length < 2) return null;
  const arabic = locale === 'ar';
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', zIndex: 20, bottom: Math.max(TAB_BAR.up, insets.bottom), start: 16, end: 16, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Glass role="navigation" aria-label={m.nav.mainNavigation} radius={TAB_BAR.height / 2} style={{ flex: 1, height: TAB_BAR.height, flexDirection: 'row', paddingHorizontal: 6 }}>
        {spaces.map((space) => {
          const on = here.space === space.id;
          // On the space's own screen its tab goes back to the top.
          const top = on && !here.page && !here.inside;
          return (
            <Tab
              key={space.id}
              to={{ href: space.href, onPress: top ? () => scroller.current?.scrollTo({ y: 0, animated: !still }) : undefined }}
              words={space.words}
              icon={space.icon}
              on={on}
              current={top ? 'page' : on ? 'true' : undefined}
              count={space.id === 'today' ? needs : 0}
              line={arabic ? 19 : 16}
              countTop={6}
              ring="inside"
              style={() => ({ flex: 1, height: TAB_BAR.height, gap: arabic ? 0 : 2 })}
            />
          );
        })}
      </Glass>
      {deputy ? <DeputyButton form="dock" waiting={deputy.waiting} opened={opened} onOpen={onOpen} /> : null}
    </View>
  );
}
