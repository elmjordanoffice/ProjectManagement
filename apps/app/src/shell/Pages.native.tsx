/**
 * The pages in the apps lie on each other, as the system's own do: the one a person came from stays as they left it, under the
 * one that is open, and comes back with Android's way back or as a finger pulls the open one aside from the edge of an iPhone.
 * The bars stand round all of them and stay where they are. So what a page tells the frame (its name, what scrolls it, whether
 * it has a light of its own) counts only while it is the open one, and it keeps the room it had while another lies over it. Each
 * has a ground of its own, the frame's once more, or the one beneath would be read through it on the way.
 */
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState, type ComponentProps, type ComponentRef, type ContextType, type ReactNode } from 'react';
import { Platform, View, type ScrollView } from 'react-native';
import { LocaleProvider, Stack, useIsFocused } from 'expo-router';
import type { InFrame } from '../kit/frame/contract';
import { PageInFrameContext, ToFrameContext, type PageInFrame, type ToFrame } from '../kit/frame/room';
import { SideLight } from '../kit/frame/SideLight';
import { Ground } from '../kit/Ground';
import { useLook } from '../kit/look';
import { stacked } from '../kit/stacked.native';
import { ShownPage } from '../lib/here.native';
import { pathOf } from '../lib/pathOf';
import { useSaysOpened } from '../phone/opened.native';
import { PageHost } from './PageHost';

type Room = Pick<ComponentProps<typeof PageHost>, 'scroller' | 'beside'>;
const RoomContext = createContext<Room>({ scroller: { current: null }, beside: false });

/** What the frame leaves to every page (`Shell`). */
export function PageRoom({ scroller, beside, children }: Room & { children: ReactNode }) {
  const room = useMemo(() => ({ scroller, beside }), [scroller, beside]);
  return <RoomContext.Provider value={room}>{children}</RoomContext.Provider>;
}

/** How many ask for something now, and the way to ask. */
function useAsked(): [boolean, () => () => void] {
  const [asked, setAsked] = useState(0);
  const [ask] = useState(() => () => {
    setAsked((n) => n + 1);
    return () => setAsked((n) => n - 1);
  });
  return [asked > 0, ask];
}

type Shown = NonNullable<ContextType<typeof ShownPage>>;

/** One page in its place, with a frame of its own to speak to. */
function Placed({ page, children }: { /** Null for what stands where a page would, and isn't one. */ page: Shown | null; children: ReactNode }) {
  useSaysOpened();
  const open = page?.open ?? true;
  const room = useContext(RoomContext);
  const to = useContext(ToFrameContext);
  const now = useContext(PageInFrameContext);
  const { appearance, layout } = useLook();
  const phone = layout === 'phone';
  const [had, setHad] = useState(now);
  if (open && had !== now) setHad(now);
  const [told, tell] = useState<InFrame | null>(null);
  const [cleared, clears] = useAsked();
  const [lit, lights] = useAsked();
  const [whole, stays] = useAsked();
  const [scroller] = useState<{ current: ComponentRef<typeof ScrollView> | null }>(() => ({ current: null }));

  // The frame leaves the head of the page to the page: this one, which may be another's by now, says below what it needs there.
  useLayoutEffect(() => to.clears(), [to]);
  useLayoutEffect(() => {
    if (!open) return;
    to.tell(told);
    return () => to.tell(null);
  }, [open, to, told]);
  useLayoutEffect(() => (open && lit ? to.lights() : undefined), [open, lit, to]);
  useLayoutEffect(() => (open && whole ? to.stays() : undefined), [open, whole, to]);
  // Whatever scrolls the open page goes back to its top by its space's tab.
  useEffect(() => {
    if (open) room.scroller.current = scroller.current;
  });

  const frame = open ? now : had;
  const inFrame = useMemo<PageInFrame>(() => ({ ...frame, page: told }), [frame, told]);
  const toFrame = useMemo<ToFrame>(() => ({ tell, scroller, clears, lights, stays, follow: to.follow }), [scroller, clears, lights, stays, to.follow]);
  return (
    <ShownPage.Provider value={page}>
      <PageInFrameContext.Provider value={inFrame}>
        <ToFrameContext.Provider value={toFrame}>
          <Ground of={(phone && told?.quiet) || (lit && appearance === 'light') ? 'quiet' : 'paper'} style={{ flex: 1 }}>
            {phone || lit ? null : <SideLight />}
            <View style={{ flex: 1, minHeight: 0, paddingTop: cleared ? 0 : frame.covered }}>
              <PageHost scroller={scroller} beside={room.beside}>
                {children}
              </PageHost>
            </View>
          </Ground>
        </ToFrameContext.Provider>
      </PageInFrameContext.Provider>
    </ShownPage.Provider>
  );
}

function Laid({ route, children }: { route: { name: string; params?: object | undefined }; children: ReactNode }) {
  const open = useIsFocused();
  const path = pathOf(route);
  const asked = route.params as Shown['asked'] | undefined;
  const page = useMemo<Shown>(() => ({ path, asked: asked ?? {}, open }), [path, asked, open]);
  return <Placed page={page}>{children}</Placed>;
}

/** What stands where a page would, and isn't one. */
export function NoPageOfItsOwn({ children }: { children: ReactNode }) {
  return <Placed page={null}>{children}</Placed>;
}

/** Tells whoever follows a link which page is open, and which lies under it. */
function Tells({ open, under }: { open: string | null; under: string | null }) {
  useLayoutEffect(() => {
    stacked.open = open;
    stacked.under = under;
  }, [open, under]);
  return null;
}

export function Pages({ children }: { children: (page: ReactNode) => ReactNode }) {
  const { dir, rtl, still } = useLook();
  // Android's own movement always comes from the right.
  const moves = Platform.OS === 'android' ? (rtl ? 'ios_from_left' : 'ios_from_right') : 'default';
  return (
    // A page is pulled aside from where its lines begin, which is the language's side and not always the phone's.
    <LocaleProvider direction={dir}>
      <Stack
        screenOptions={({ route, navigation }) => {
          const { routes } = navigation.getState() as { routes: { key: string; name: string; params?: { view?: string } }[] };
          // While it is being opened the router doesn't count it yet.
          const at = routes.findIndex(({ key }) => key === route.key);
          const path = pathOf(route);
          const under = routes[(at < 0 ? routes.length : at) - 1];
          // A space that its own tab opened lies beside the first page and not on it: nothing is pulled aside, and it comes from no side.
          const beside = path === stacked.byTab && at < 2;
          // Nor does the same page in another view.
          const turned = !!under && pathOf(under) === path && under.params?.view !== (route.params as { view?: string } | undefined)?.view;
          return {
            headerShown: false,
            contentStyle: { backgroundColor: 'transparent' },
            animation: still || beside || turned ? 'fade' : moves,
            gestureEnabled: !beside,
            // From the edge alone: in the middle of a page a finger that goes sideways moves a date, or turns a drawing.
            fullScreenGestureEnabled: false,
          };
        }}
        screenLayout={({ route, children: page }) => <Laid route={route}>{page}</Laid>}
        layout={({ state, children: pages }) => {
          const at = (place: number) => (state.routes[place] ? pathOf(state.routes[place]) : null);
          return (
            <>
              <Tells open={at(state.index)} under={at(state.index - 1)} />
              {children(pages)}
            </>
          );
        }}
      />
    </LocaleProvider>
  );
}
