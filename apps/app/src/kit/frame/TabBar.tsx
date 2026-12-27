import { useRef, useState } from 'react';
import { View } from 'react-native';
import { movement, placeColours } from '@almodeer/tokens';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { web } from '../../ui/web';
import { useLook } from '../look';
import { Target, type TargetNode } from '../Target';
import type { TabBarProps } from './contract';
import { DeputyButton } from './DeputyButton';
import { Flows } from './Flows';
import { Glass, GlassRow } from './Glass';
import { TAB_BAR } from './room';
import { Sign, Tab } from './Tabs';

/** Between the bar's edge and the places in it, and between two of them. */
const PAD = 5;
const GAP = 2;
/** Between the window's sides and the bars, and between the bar and Deputy's round. */
const SIDE = 16;
const APART = 8;

/** In the round a name stands a little higher, where the dark behind it is wide enough to hold it whole. */
const NAME_UP = 5;

/** What a name keeps on both sides together: on the dark, which is round at its ends, in the round, in one that a longer name has made oval, and beside another name. */
const ROOM = { on: 16, round: 8, oval: 20, off: 2 } as const;

/**
 * A phone's tab bar, with Deputy beside it. Knowledge is in the project menu, and a space's pages are reached from its home. One tab alone leads nowhere,
 * so it isn't there. While the page has its room it is a round of the place you are in, and a press on it opens it again; the
 * tabs stay where a screen reader and the keyboard find them, and the keyboard opens it by coming there. Knowledge has its sign
 * in the round though it has no tab. On a page of no place, such as Settings, the round has the first place's, which its way
 * back leads to, and not as the place you are in.
 */
export function TabBar({ facts, opened, onOpen, scroller, small = false, onUnfold }: TabBarProps) {
  const { appearance, firm, m, locale, still, window } = useLook();
  const insets = useSafeAreaInsets();
  const { spaces, others, here, needs: waiting, deputy } = facts;
  const bar = useRef<TargetNode>(null);
  // On a narrow phone with large letters some names need more than an even share.
  const [wide, setWide] = useState<Partial<Record<string, number>>>({});
  if (spaces.length < 2) return null;
  const arabic = locale === 'ar';
  const beyond = others.find((place) => place.id === here.space);
  const tabless = spaces.some((space) => space.id === here.space) ? null : (beyond ?? spaces[0]!);
  const named = 2 * PAD + (wide[tabless?.id ?? here.space ?? ''] ?? 0);
  const folded = named + ROOM.round > TAB_BAR.height ? named + ROOM.oval : TAB_BAR.height;
  const line = arabic ? 19 : 16;
  const gap = arabic ? 0 : 2;
  const measured = (id: string) => (width: number) => setWide((all) => (Math.abs((all[id] ?? 0) - width) > 0.5 ? { ...all, [id]: width } : all));
  const even = (window.width - 2 * SIDE - (deputy ? APART + TAB_BAR.height : 0) - 2 * PAD - (spaces.length - 1) * GAP) / spaces.length;
  /** How wide a tab has to be for its name. */
  const needs = (id: string) => (wide[id] ?? 0) + ROOM[here.space === id ? 'on' : 'off'];
  const tight = spaces.some(({ id }) => needs(id) > even);
  const turns = (property: string) => web({ transitionProperty: property, transitionDuration: still ? '0ms' : `${movement.standard}ms`, transitionTimingFunction: `cubic-bezier(${movement.curve.join(', ')})` });
  return (
    <GlassRow apart={APART} pointerEvents="box-none" style={{ position: 'absolute', zIndex: 20, bottom: Math.max(TAB_BAR.up, insets.bottom), start: SIDE, end: SIDE, alignItems: 'center', justifyContent: 'space-between' }}>
      <Glass ref={bar} role="navigation" aria-label={m.nav.mainNavigation} kind="tabs" radius={TAB_BAR.height / 2} style={[{ flexGrow: small ? 0 : 1, flexShrink: 1, flexBasis: folded, height: TAB_BAR.height }, turns('flex-grow'), web({ touchAction: 'pan-y' })]} inner={[{ flexDirection: 'row', padding: PAD, gap: small ? 0 : GAP }, turns('gap')]}>
        {spaces.map((space) => {
          const on = here.space === space.id;
          // On the space's own screen its tab goes back to the top. Another space's leads to where it was left.
          const top = on && !here.page && !here.inside;
          return (
            <Tab
              key={space.id}
              to={!on && space.last ? space.last : { href: space.href, before: top ? () => scroller.current?.scrollTo({ y: 0, animated: !still }) : undefined }}
              words={space.words}
              icon={space.icon}
              on={on}
              current={top ? 'page' : on ? 'true' : undefined}
              count={space.id === 'today' ? waiting : 0}
              line={line}
              countTop={6}
              ring="inside"
              bar="tabs"
              onWide={measured(space.id)}
              style={() => [{ flexGrow: small && !on ? 0 : 1, flexShrink: 1, flexBasis: 0, minWidth: tight && !small ? needs(space.id) : 0, opacity: small && !on ? 0 : 1, borderRadius: TAB_BAR.height / 2 - PAD, gap, paddingBottom: small ? NAME_UP : 0 }, turns('flex-grow, min-width, opacity, background-color')]}
            />
          );
        })}
        {tabless ? (
          <View aria-hidden pointerEvents="none" style={[{ position: 'absolute', inset: PAD, alignItems: 'center', justifyContent: 'center', gap, paddingBottom: NAME_UP, borderRadius: TAB_BAR.height / 2 - PAD, backgroundColor: beyond ? placeColours(appearance, 'tabs', firm).ground : undefined, opacity: small ? 1 : 0 }, turns('opacity')]}>
            <Sign words={tabless.words} icon={tabless.icon} on={!!beyond} line={line} bar="tabs" onWide={measured(tabless.id)} />
          </View>
        ) : null}
        {small ? <Target aria-hidden tabIndex={-1} to={{ onPress: () => onUnfold?.() }} ring="none" style={{ position: 'absolute', inset: 0, borderRadius: TAB_BAR.height / 2 }} /> : null}
      </Glass>
      <Flows bar={bar} on={here.space} small={small} still={still} />
      {deputy ? <DeputyButton form="dock" waiting={deputy.waiting} opened={opened} onOpen={onOpen} /> : null}
    </GlassRow>
  );
}
