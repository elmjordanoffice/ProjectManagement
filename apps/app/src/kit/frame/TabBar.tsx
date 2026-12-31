import { useRef, useState } from 'react';
import { movement } from '@almodeer/tokens';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { web } from '../../ui/web';
import { useLook } from '../look';
import { Target, type TargetNode } from '../Target';
import type { TabBarProps } from './contract';
import { DeputyButton } from './DeputyButton';
import { Flows } from './Flows';
import { Glass, GlassRow } from './Glass';
import { TAB_BAR } from './room';
import { Tab } from './Tabs';

/** Between the bar's edge and the places in it, and between two of them. */
const PAD = 5;
const GAP = 2;
/** Between the window's sides and the bars, and between the bar and Deputy's round. */
const SIDE = 16;
const APART = 8;

/** In the round a name stands a little higher, where the dark behind it is wide enough to hold it whole. */
const NAME_UP = 5;

/** What a name keeps on both sides together: on the dark, which is round at its ends, in the round, and beside another name. */
const ROOM = { on: 16, round: 8, off: 2 } as const;

/**
 * A phone's tab bar, with Deputy beside it. Knowledge is in the project menu, and a space's pages are reached from its home. One tab alone leads nowhere,
 * so it isn't there. While the page has its room it is a round of the tab you are in, and a press on it opens it again; the
 * others stay where a screen reader and the keyboard find them, and the keyboard opens it by coming there.
 */
export function TabBar({ facts, opened, onOpen, scroller, small: folded = false, onUnfold }: TabBarProps) {
  const { m, locale, still, window } = useLook();
  const insets = useSafeAreaInsets();
  const { spaces, here, needs: waiting, deputy } = facts;
  const bar = useRef<TargetNode>(null);
  // Knowledge, a person's page or settings are in no tab: folded, the bar would be a round with nothing in it, so it stays open there.
  const small = folded && spaces.some(({ id }) => id === here.space);
  // On a narrow phone with large letters some names need more than an even share.
  const [wide, setWide] = useState<Partial<Record<string, number>>>({});
  if (spaces.length < 2) return null;
  const arabic = locale === 'ar';
  const even = (window.width - 2 * SIDE - (deputy ? APART + TAB_BAR.height : 0) - 2 * PAD - (spaces.length - 1) * GAP) / spaces.length;
  /** How wide a tab has to be for its name. */
  const needs = (id: string) => (wide[id] ?? 0) + ROOM[here.space === id ? 'on' : 'off'];
  const tight = spaces.some(({ id }) => needs(id) > even);
  const turns = (property: string) => web({ transitionProperty: property, transitionDuration: still ? '0ms' : `${movement.standard}ms`, transitionTimingFunction: `cubic-bezier(${movement.curve.join(', ')})` });
  return (
    <GlassRow apart={APART} pointerEvents="box-none" style={{ position: 'absolute', zIndex: 20, bottom: Math.max(TAB_BAR.up, insets.bottom), start: SIDE, end: SIDE, alignItems: 'center', justifyContent: 'space-between' }}>
      <Glass ref={bar} role="navigation" aria-label={m.nav.mainNavigation} kind="tabs" radius={TAB_BAR.height / 2} style={[{ flexGrow: small ? 0 : 1, flexShrink: 1, flexBasis: Math.max(TAB_BAR.height, (wide[here.space ?? ''] ?? 0) + ROOM.round + 2 * PAD), height: TAB_BAR.height }, turns('flex-grow'), web({ touchAction: 'pan-y' })]} inner={[{ flexDirection: 'row', padding: PAD, gap: small ? 0 : GAP }, turns('gap')]}>
        {spaces.map((space) => {
          const on = here.space === space.id;
          // On the space's own screen its tab goes back to the top. Another space's leads to where it was left.
          const top = on && !here.page && !here.inside;
          return (
            <Tab
              key={space.id}
              to={!on && space.last ? space.last : { href: space.href, tab: true, before: top ? () => scroller.current?.scrollTo({ y: 0, animated: !still }) : undefined }}
              words={space.words}
              icon={space.icon}
              on={on}
              current={top ? 'page' : on ? 'true' : undefined}
              count={space.id === 'today' ? waiting : 0}
              line={arabic ? 19 : 16}
              countTop={6}
              ring="inside"
              bar="tabs"
              onWide={(width) => setWide((all) => (Math.abs((all[space.id] ?? 0) - width) > 0.5 ? { ...all, [space.id]: width } : all))}
              style={() => [{ flexGrow: small && !on ? 0 : 1, flexShrink: 1, flexBasis: 0, minWidth: tight && !small ? needs(space.id) : 0, opacity: small && !on ? 0 : 1, borderRadius: TAB_BAR.height / 2 - PAD, gap: arabic ? 0 : 2, paddingBottom: small ? NAME_UP : 0 }, turns('flex-grow, min-width, opacity, background-color')]}
            />
          );
        })}
        {small ? <Target aria-hidden tabIndex={-1} to={{ onPress: () => onUnfold?.() }} ring="none" style={{ position: 'absolute', inset: 0, borderRadius: TAB_BAR.height / 2 }} /> : null}
      </Glass>
      <Flows bar={bar} on={here.space} small={small} still={still} />
      {deputy ? <DeputyButton form="dock" waiting={deputy.waiting} opened={opened} onOpen={onOpen} /> : null}
    </GlassRow>
  );
}
