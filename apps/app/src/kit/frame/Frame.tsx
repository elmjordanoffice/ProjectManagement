import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { View, type ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { corners } from '@almodeer/tokens';
import { letterOf } from '../../ui/keys';
import { domProps, isWeb, web } from '../../ui/web';
import { Ground } from '../Ground';
import { LookProvider, useLook } from '../look';
import { pressed } from '../pressed';
import { Target } from '../Target';
import { Words } from '../Words';
import { AskingDeputy } from './asking';
import type { ByPath, FrameProps, InFrame, Opened, Scroller } from './contract';
import { DeputyButton } from './DeputyButton';
import { barForm, isFolded } from './fold';
import { BehindGlass, OverThePage } from './Glass';
import { MovedContext, OpenersContext, useOpeners } from './openers';
import { PageBar, useHeadLine } from './PageBar';
import { Rail } from './Rail';
import { PageInFrameContext, ToFrameContext, type PageInFrame, type ToFrame } from './room';
import { Sidebar } from './Sidebar';
import { SideLight } from './SideLight';
import { StoneGoes } from './StoneGoes';
import { TabBar } from './TabBar';
import { TOP_BAR, VEIL } from './TopBar';
import { useFolding } from './useFolding';
import { useKeysRoom } from './useKeysRoom';

/** The page in its sidebar, its rail or its two bars, by the window's class and the person's own fold; and over it what its buttons open. */
export function Frame(props: FrameProps) {
  const { kept, onKept, opened, beside = false, onOpen, facts, byPath = null, scroller } = props;
  const { layout, touch, scale } = useLook();
  const [told, tell] = useState<InFrame | null>(null);
  const page: ByPath | null = told ?? byPath;
  const own = useRef<ComponentRef<typeof ScrollView>>(null);
  // A page read beside someone else, or one that needs the whole width. A press on the fold there holds for that visit, and
  // changes nothing the person chose for the rest.
  const shared = (page?.shared ?? false) || (page?.wide ?? false);
  const [visit, setVisit] = useState<boolean | null>(null);
  const [was, setWas] = useState(shared);
  if (was !== shared) {
    setWas(shared);
    setVisit(null);
  }
  const folded = isFolded({ layout, touch, scale, shared, kept, visit });
  const fold = useCallback(() => {
    if (shared) setVisit(!folded);
    else onKept(folded ? 'open' : 'rail');
  }, [shared, folded, onKept]);
  const toggle = useCallback((what: Exclude<Opened, null>) => onOpen(opened === what ? null : what), [onOpen, opened]);
  const deputy = facts.deputy !== null;
  const ask = useMemo(() => (deputy ? () => onOpen('deputy') : null), [deputy, onOpen]);

  useEffect(() => {
    if (!isWeb) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      const key = letterOf(e);
      if (key === 'k' || (key === 'j' && deputy)) {
        pressed.byKey();
        toggle(key === 'k' ? 'search' : 'deputy');
      } else if (key === '\\' && layout === 'desktop') fold();
      else return;
      e.preventDefault();
    };
    // Heard on the way down, so that they work while the cursor is in a field.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [toggle, fold, deputy, layout]);

  return (
    <LookProvider railed={folded} alone={page?.alone === 'always'}>
      <AskingDeputy onOpen={ask}>
        <Inside {...props} beside={beside} page={page} told={told} tell={tell} scroller={scroller ?? own} folded={folded} onFold={fold} />
      </AskingDeputy>
    </LookProvider>
  );
}

function Inside({ facts, opened, beside, onOpen, projects, account, deputy, search, notice, children, page, told, tell, scroller, folded, onFold }: FrameProps & { page: ByPath | null; told: InFrame | null; tell: ToFrame['tell']; scroller: Scroller; folded: boolean; onFold: () => void }) {
  const insets = useSafeAreaInsets();
  const { appearance, layout, window, scale, dir, keyboard, still } = useLook();
  const phone = layout === 'phone';
  const bare = page?.alone === 'always' || (phone && !!page?.alone);
  const openers = useOpeners();
  const panel = opened === 'deputy' || beside;
  const moved = useKeyboardBack(opened, openers);
  const line = useHeadLine(facts, page);
  const apart = phone && barForm({ width: window.width, scale }) === 'name';
  // A line over everything keeps clear of the window's top itself; without one, a phone's page starts there and passes under the bar.
  const inset = phone && !notice ? insets.top : 0;
  const [bar, setBar] = useState(TOP_BAR + inset);
  const covered = phone && !bare ? bar : 0;
  const [cleared, setCleared] = useState(0);
  const clears = useCallback(() => {
    setCleared((n) => n + 1);
    return () => setCleared((n) => n - 1);
  }, []);
  const waiting = facts.deputy?.waiting ?? null;
  const dock = useMemo(() => (bare && waiting !== null ? <DeputyButton form="dock" waiting={waiting} opened={opened} onOpen={onOpen} /> : null), [bare, waiting, opened, onOpen]);
  // Over the keys of a phone it would stand on what is being written.
  const writing = useKeysRoom(phone).open;
  const [staying, setStaying] = useState(0);
  const stays = useCallback(() => {
    setStaying((n) => n + 1);
    return () => setStaying((n) => n - 1);
  }, []);
  const [lit, setLit] = useState(0);
  const lights = useCallback(() => {
    setLit((n) => n + 1);
    return () => setLit((n) => n - 1);
  }, []);
  // Whatever hangs from the bar at the head goes with it: its veil too, which ends a little under it.
  const { away, small, unfold, follow } = useFolding(phone && !bare && !staying && !keyboard && !opened, covered + VEIL);
  const inFrame = useMemo<PageInFrame>(() => ({ page: told, line: apart ? line : null, covered, inset, dock, away }), [told, apart, line, covered, inset, dock, away]);
  const toFrame = useMemo<ToFrame>(() => ({ tell, scroller, clears, follow, stays, lights }), [tell, scroller, clears, follow, stays, lights]);
  const bars = { facts, opened, onOpen };
  return (
    <OpenersContext.Provider value={openers}>
      <MovedContext.Provider value={moved}>
        <Ground of={(phone && page?.quiet) || (lit && appearance === 'light') ? 'quiet' : 'paper'} style={{ flex: 1, direction: dir, paddingTop: insets.top - inset }}>
          <SkipLink />
          {notice ? <View style={{ paddingHorizontal: 20 }}>{notice}</View> : null}
          <View style={{ flex: 1, minHeight: 0 }}>
            <OverThePage>
              <PageInFrameContext.Provider value={inFrame}>
                {bare ? null : phone ? (
                  <PageBar {...bars} page={page} height={bar} onHeight={setBar} small={small} />
                ) : (
                  <>
                    {lit ? null : <SideLight />}
                    {folded ? <Rail {...bars} shared={page?.shared} lit={!!lit} onUnfold={layout === 'desktop' ? onFold : undefined} /> : <Sidebar {...bars} onFold={onFold} />}
                  </>
                )}
                <ToFrameContext.Provider value={toFrame}>
                  <BehindGlass>
                    <View role="main" nativeID="main" {...domProps({ id: 'main', tabIndex: -1 })} style={[{ flex: 1, minWidth: 0, minHeight: 0, paddingTop: cleared ? 0 : covered }, web({ outlineStyle: 'none' })]}>
                      {children}
                    </View>
                  </BehindGlass>
                </ToFrameContext.Provider>
              </PageInFrameContext.Provider>
              {phone && !bare && !writing ? <TabBar {...bars} scroller={scroller} small={small} onUnfold={unfold} /> : null}
            </OverThePage>
            <StoneGoes open={!!(panel && facts.deputy)} phone={phone} still={still} />
            {panel && facts.deputy ? (
              <View {...domProps({ 'data-over': 'deputy' })} pointerEvents="box-none" style={{ position: 'absolute', inset: 0, zIndex: 30 }}>
                {deputy}
              </View>
            ) : null}
          </View>
          {opened === 'projects' ? projects : null}
          {opened === 'account' ? account : null}
          {opened === 'search' ? search : null}
        </Ground>
      </MovedContext.Provider>
    </OpenersContext.Provider>
  );
}

const MODAL = '[aria-modal="true"]';

/**
 * Whatever opens gives the keyboard back when it closes: to what had it before, and if that is gone, to the button it
 * opens from. A page that took the keyboard for itself keeps it. Says whether anything was opened yet.
 */
function useKeyboardBack(opened: Opened, openers: ReturnType<typeof useOpeners>) {
  // What had the keyboard last on the page, and what while Deputy's panel stood beside it with nothing over the two.
  const had = useRef<{ page: HTMLElement | null; panel: HTMLElement | null }>({ page: null, panel: null });
  const before = useRef(opened);
  const moved = useRef(false);
  useEffect(() => {
    if (!isWeb) return;
    const keep = (e: FocusEvent) => {
      const on = e.target as HTMLElement;
      if (on.closest(MODAL)) return;
      if (before.current === 'deputy') had.current.panel = on;
      else if (!before.current && !on.closest('[data-over]')) had.current.page = on;
    };
    document.addEventListener('focusin', keep);
    moved.current = true;
    return () => document.removeEventListener('focusin', keep);
  }, []);
  useLayoutEffect(() => {
    const was = before.current;
    before.current = opened;
    if (!isWeb || !was || was === opened) return;
    const onto = opened === null ? had.current.page : opened === 'deputy' && was !== 'deputy' ? had.current.panel : undefined;
    if (onto === undefined) return;
    const now = document.activeElement;
    if (now && now !== document.body && !now.closest(opened ? MODAL : `${MODAL}, [data-over]`)) return;
    const to = onto?.isConnected ? onto : (openers[was].current as unknown as HTMLElement | null);
    to?.focus({ preventScroll: true });
  }, [opened, openers]);
  return moved;
}

/** The first stop of the keyboard on every page: past the bars, to the page itself. */
function SkipLink() {
  const { c, m, float } = useLook();
  const [on, setOn] = useState(false);
  if (!isWeb) return null;
  return (
    <Target
      to={{ href: '#main', before: () => document.getElementById('main')?.focus() }}
      onFocus={() => setOn(true)}
      onBlur={() => setOn(false)}
      style={{ position: 'absolute', zIndex: 40, top: 12, start: 12, minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderRadius: corners.choice, backgroundColor: c.raised, boxShadow: float, opacity: on ? 1 : 0, transform: [{ translateY: on ? 0 : -80 }] }}
    >
      <Words tight weight="600">
        {m.nav.skipToContent}
      </Words>
    </Target>
  );
}

