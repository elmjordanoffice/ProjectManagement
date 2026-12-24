import { movement } from '@almodeer/tokens';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { web } from '../../ui/web';
import { useLook } from '../look';
import { Target } from '../Target';
import type { TabBarProps } from './contract';
import { DeputyButton } from './DeputyButton';
import { Glass, GlassRow } from './Glass';
import { TAB_BAR } from './room';
import { Tab } from './Tabs';

/** Between the bar's edge and the places in it. */
const PAD = 5;

/** In the round a name stands a little higher, where the dark behind it is wide enough to hold it whole. */
const NAME_UP = 5;

/**
 * A phone's tab bar, with Deputy beside it. Knowledge is in the project menu, and a space's pages are reached from its home. One tab alone leads nowhere,
 * so it isn't there. While the page has its room it is a round of the tab you are in, and a press on it opens it again; the
 * others stay where a screen reader and the keyboard find them, and the keyboard opens it by coming there.
 */
export function TabBar({ facts, opened, onOpen, scroller, small = false, onUnfold }: TabBarProps) {
  const { m, locale, still } = useLook();
  const insets = useSafeAreaInsets();
  const { spaces, here, needs, deputy } = facts;
  if (spaces.length < 2) return null;
  const arabic = locale === 'ar';
  const turns = (property: string) => web({ transitionProperty: property, transitionDuration: still ? '0ms' : `${movement.standard}ms`, transitionTimingFunction: `cubic-bezier(${movement.curve.join(', ')})` });
  return (
    <GlassRow apart={8} pointerEvents="box-none" style={{ position: 'absolute', zIndex: 20, bottom: Math.max(TAB_BAR.up, insets.bottom), start: 16, end: 16, alignItems: 'center', justifyContent: 'space-between' }}>
      <Glass role="navigation" aria-label={m.nav.mainNavigation} kind="tabs" radius={TAB_BAR.height / 2} style={[{ flexGrow: small ? 0 : 1, flexShrink: 1, flexBasis: TAB_BAR.height, height: TAB_BAR.height }, turns('flex-grow')]} inner={[{ flexDirection: 'row', padding: PAD, gap: small ? 0 : 2 }, turns('gap')]}>
        {spaces.map((space) => {
          const on = here.space === space.id;
          // On the space's own screen its tab goes back to the top. Another space's leads to where it was left.
          const top = on && !here.page && !here.inside;
          return (
            <Tab
              key={space.id}
              to={!on && space.last ? space.last : { href: space.href, onPress: top ? () => scroller.current?.scrollTo({ y: 0, animated: !still }) : undefined }}
              words={space.words}
              icon={space.icon}
              on={on}
              current={top ? 'page' : on ? 'true' : undefined}
              count={space.id === 'today' ? needs : 0}
              line={arabic ? 19 : 16}
              countTop={6}
              ring="inside"
              bar="tabs"
              style={() => [{ flexGrow: small && !on ? 0 : 1, flexShrink: 1, flexBasis: 0, minWidth: 0, opacity: small && !on ? 0 : 1, borderRadius: TAB_BAR.height / 2 - PAD, gap: arabic ? 0 : 2, paddingBottom: small ? NAME_UP : 0 }, turns('flex-grow, opacity, background-color')]}
            />
          );
        })}
        {small ? <Target aria-hidden tabIndex={-1} to={{ onPress: () => onUnfold?.() }} ring="none" style={{ position: 'absolute', inset: 0, borderRadius: TAB_BAR.height / 2 }} /> : null}
      </Glass>
      {deputy ? <DeputyButton form="dock" waiting={deputy.waiting} opened={opened} onOpen={onOpen} /> : null}
    </GlassRow>
  );
}
