import { Fragment, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { corner, placeColours } from '@almodeer/tokens';
import { frameWords, interpolate, projectCount, spokenCount } from '@almodeer/i18n';
import { Face } from '../../drawings/marks';
import { GoLiveLine, GoLiveRoom } from '../../drawings/slip/GoLive';
import { Tooltip } from '../../ui';
import { Icon, type IconComponent } from '../../ui/Icon';
import { CaretUpDownIcon, MagnifyingGlassIcon, SidebarSimpleIcon } from '../../ui/icons';
import { domProps, isWeb, web } from '../../ui/web';
import type { Press } from '../hand';
import { lined } from '../edge';
import { useLook } from '../look';
import { Target } from '../Target';
import { Words } from '../Words';
import { headOf, headSaid } from './around';
import type { FrameFacts, PageLink, SidebarProps, Space } from './contract';
import { DeputyButton } from './DeputyButton';
import { SIDE_GROWS } from './fold';
import { Glass } from './Glass';
import { Heard, heardAs } from '../Heard';
import { Keys } from './Keys';
import { useOpener } from './openers';
import { useSamePlace } from './samePlace';
import { CountBadge } from './Tabs';

export const SEARCH_KEYS = 'Meta+K Control+K';
export const FOLD_KEYS = 'Meta+Backslash Control+Backslash';

/** How wide the sidebar is. */
export const SIDE = 236;

/** The corner of the sidebar and the rail, and of a row in them: each is a pill. */
export const BAR_RADIUS = 30;
/** How high a space's row is and a page's under it, and the same in a window too low for them all, where a mouse or a trackpad chooses between them. */
const USUAL = { row: 44, sub: 32 };
const CLOSE = { row: 36, sub: 28 };
/** In a window lower than this the rows stand closer, so that fewer of a space's pages are out of sight. */
const LOW = 800;

function useRowSizes() {
  const { touch, window } = useLook();
  return !touch && window.height < LOW ? CLOSE : USUAL;
}

/** Less than at its start, so the longest of the pages' names stands on one line. */
const SUB_END = 6;

/** From this text size on the word Search has the field to itself: beside its keys it would break. */
const KEYS_GO = 1.15;

/** The rows fade out where there are more of them than can be seen, so none is cut through. */
const FADE = 24;
/** However low the window, the open space's pages keep room for this many of them, and the whole sidebar scrolls instead. */
const FEWEST = 3;
/** So little of a row can be out of sight and nothing of its words is. */
const NOTHING = 6;

/** The sidebar in a window 1200 high, with the same 12 over and under it. In a higher one Deputy would stand far from everything else. */
export const TALLEST = 1200 - 2 * 12;

/**
 * The floating sidebar of a desktop: the project with its dates, search, the four spaces with the open one's pages, Knowledge,
 * Deputy and the person. All but the pages always stand: the pages scroll in the room that is left to them. Deputy and the person
 * stay at the foot even in a window too low for the rest, which then scrolls as a whole. It is as high as its window, up to one of
 * 1200.
 */
export function Sidebar({ facts, opened, onOpen, onFold }: SidebarProps) {
  const { c, m } = useLook();
  const { spaces, others, here } = facts;
  const bar = useSamePlace();
  const { rows, under } = useRows(`${here.space} ${here.page}`);
  return (
    <Glass ref={bar} role="navigation" aria-label={m.nav.mainNavigation} kind="side" radius={BAR_RADIUS} style={{ position: 'absolute', zIndex: 20, top: 12, bottom: 12, start: 12, width: SIDE, maxHeight: TALLEST }}>
      <ScrollView
        {...rows}
        style={[{ flex: 1 }, faded(false, under)]}
        // A native list measures itself by this, and there all of it scrolls together.
        contentContainerStyle={[{ padding: 12, paddingTop: 10, paddingBottom: 0 }, web({ maxHeight: '100%' })]}
      >
        <Head facts={facts} opened={opened} onOpen={onOpen} />
        <Tools opened={opened} onOpen={onOpen} onFold={onFold} />
        {spaces.map((space, i) => (
          <Fragment key={space.id}>
            {i === 1 && facts.around?.kind === 'projects' && facts.around.open ? <Whose name={facts.around.open} /> : null}
            <Pages space={space} facts={facts} />
          </Fragment>
        ))}
        {others.map((place) => (
          <View key={place.id} style={{ marginTop: spaces.length ? 12 : 0 }}>
            <Row to={{ href: place.href }} words={place.words} icon={place.icon} open={here.space === place.id} on={here.space === place.id} inside={here.inside} />
          </View>
        ))}
        {/* The air over the foot goes before any page does. */}
        <View style={{ height: FADE, flexShrink: 1000 }} />
      </ScrollView>
      <View style={{ marginHorizontal: 12, paddingTop: 7, paddingBottom: 12, gap: 6, borderTopWidth: 1, borderColor: under ? c.hair : 'transparent' }}>
        {facts.deputy ? <DeputyButton form="row" waiting={facts.deputy.waiting} opened={opened} onOpen={onOpen} /> : null}
        <Account facts={facts} opened={opened} onOpen={onOpen} />
      </View>
    </Glass>
  );
}

/** Rows that may be more than their room shows. The one a person is on, which `here` tells apart, is brought into sight. */
function useRows(here: string) {
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const reach = useRef({ room: 0, all: 0, at: 0 });
  const [beyond, setBeyond] = useState({ over: false, under: false });
  const measure = (part: Partial<typeof reach.current>) => {
    const { room, all, at } = Object.assign(reach.current, part);
    // In a browser the sidebar's own rows can reach past what holds them.
    const under = Math.max(all, isWeb ? (ref.current as unknown as HTMLElement).scrollHeight : 0) - at - room > NOTHING;
    const over = at > NOTHING;
    setBeyond((was) => (was.over === over && was.under === under ? was : { over, under }));
  };
  // The rows are scrolled by hand: in some browsers `scrollIntoView` also moves the place the keyboard starts from, and the first
  // Tab would miss the way past the bars.
  useEffect(() => {
    if (!isWeb) return;
    const room = ref.current as unknown as HTMLElement;
    const row = room.querySelector('[aria-current]')?.getBoundingClientRect();
    if (!row) return;
    const { top, bottom } = room.getBoundingClientRect();
    room.scrollTop += Math.min(row.top - (top + FADE), Math.max(0, row.bottom - (bottom - FADE)));
  }, [here]);
  return {
    ...beyond,
    rows: {
      ref,
      showsVerticalScrollIndicator: false,
      scrollEventThrottle: 32,
      onLayout: (e: LayoutChangeEvent) => measure({ room: e.nativeEvent.layout.height }),
      onContentSizeChange: (_: number, all: number) => measure({ all }),
      onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => measure({ at: e.nativeEvent.contentOffset.y }),
    },
  };
}

/** Rows that fade out at an edge there are more behind. */
function faded(over: boolean, under: boolean) {
  const mask = `linear-gradient(${over ? 'transparent' : '#000'}, #000 ${FADE}px calc(100% - ${FADE}px), ${under ? 'transparent' : '#000'})`;
  return web({ maskImage: mask, WebkitMaskImage: mask, scrollPaddingBlock: FADE });
}

function Head({ facts: { around }, opened, onOpen }: Pick<SidebarProps, 'facts' | 'opened' | 'onOpen'>) {
  const { c, locale, m } = useLook();
  const opener = useOpener('projects');
  if (!around) return <View aria-hidden style={{ height: 16, width: 150, margin: 13, borderRadius: 6, backgroundColor: c.fill }} />;
  const { words, record } = headOf(around, m);
  const count = around.kind === 'project' ? null : around.count;
  const dates = around.kind === 'project' ? around.goLive : null;
  const coming = around.kind === 'project' && !!around.coming;
  const heard = heardAs(headSaid(around, locale, m, true));
  return (
    <Target
      ref={opener}
      to={{ onPress: () => onOpen(opened === 'projects' ? null : 'projects') }}
      ring="inside"
      aria-label={heard.label}
      aria-expanded={opened === 'projects'}
      {...domProps({ 'aria-haspopup': 'menu' })}
      style={({ hovered }) => ({ paddingTop: 10, paddingHorizontal: 12, paddingBottom: 12, borderRadius: 20, ...corner, backgroundColor: hovered ? c.hover : undefined })}
    >
      {heard.words}
      <View aria-hidden style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flexShrink: 1 }}>
          <Words record={record} tight weight="600" grows={SIDE_GROWS}>
            {words}
          </Words>
        </View>
        <Icon icon={CaretUpDownIcon} weight="bold" size={14} color={c.ink} />
      </View>
      {count === null ? null : (
        <View aria-hidden style={{ marginTop: 2 }}>
          <Words as="small" weight="400" tone="mute">
            {projectCount(locale, count)}
          </Words>
        </View>
      )}
      {dates || coming ? (
        <View aria-hidden style={{ marginTop: 12 }}>
          {dates ? <GoLiveLine {...dates} /> : <GoLiveRoom />}
        </View>
      ) : null}
    </Target>
  );
}

function Tools({ opened, onOpen, onFold }: Pick<SidebarProps, 'opened' | 'onOpen' | 'onFold'>) {
  const { c, m, scale, touch } = useLook();
  const opener = useOpener('search');
  const height = touch ? 44 : 40;
  return (
    <View style={{ flexDirection: 'row', gap: 6, marginTop: 4, marginBottom: 8 }}>
      <Target
        ref={opener}
        to={{ onPress: () => onOpen('search') }}
        aria-expanded={opened === 'search'}
        {...domProps({ 'aria-haspopup': 'dialog', 'aria-keyshortcuts': SEARCH_KEYS })}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: height, paddingHorizontal: 14, borderRadius: height / 2, backgroundColor: c.field }}
      >
        <Icon icon={MagnifyingGlassIcon} color={c.mute} />
        <View style={{ flex: 1 }}>
          <Words as="note" tone="mute" grows={SIDE_GROWS}>
            {m.nav.search}
          </Words>
        </View>
        {scale < KEYS_GO ? <Keys of={SEARCH_KEYS} /> : null}
      </Target>
      <Target to={{ onPress: onFold }} aria-label={m.shell.collapseSidebar} aria-expanded {...domProps({ 'aria-keyshortcuts': FOLD_KEYS })} style={{ width: height, height, alignItems: 'center', justifyContent: 'center' }}>
        {({ hovered, named }) => (
          <>
            <Icon icon={SidebarSimpleIcon} directional color={hovered ? c.ink : c.mute} />
            <Tooltip label={m.shell.collapseSidebar} shortcut={FOLD_KEYS} show={named} />
          </>
        )}
      </Target>
    </View>
  );
}

/** Over Plan, Run and Report while Today is every project's: which project those three still open. */
function Whose({ name }: { name: string }) {
  const { c, locale } = useLook();
  return (
    <View style={{ marginTop: 14, paddingTop: 8, paddingHorizontal: 10, paddingBottom: 2, borderTopWidth: 1, borderColor: c.hair }}>
      <Heard>{frameWords(locale).openProject}</Heard>
      <Words record as="small" tone="mute">
        {name}
      </Words>
    </View>
  );
}

/** A space, and under it, while it is open, its pages. */
function Pages({ space, facts: { here, needs } }: { space: Space; facts: FrameFacts }) {
  const { m } = useLook();
  const open = here.space === space.id;
  const pages = open ? space.pages : [];
  const under = pages.length > 0;
  return (
    <>
      <Row to={{ href: space.href }} words={space.words} icon={space.icon} open={open} on={open && !here.page} inside={here.inside} count={space.id === 'today' ? needs : 0} />
      {under ? (
        <Room name={interpolate(m.nav.pagesIn, { space: space.words })} here={here.page} fewest={Math.min(pages.length, FEWEST)}>
          {pages.map((page) => (
            <View key={page.id} role="listitem">
              <SubRow page={page} on={here.page === page.id} inside={here.inside} />
            </View>
          ))}
        </Room>
      ) : null}
    </>
  );
}

/** The open space's pages, in the room that is left between the places. A line stands at an edge there are more pages behind. */
function Room({ name, here, fewest, children }: { name: string; here: string | undefined; fewest: number; children: ReactNode }) {
  const { c } = useLook();
  const { sub } = useRowSizes();
  const { rows, over, under } = useRows(`${here}`);
  const line = (more: boolean) => <View style={{ height: 1, marginStart: 46, marginEnd: SUB_END, backgroundColor: more ? c.hair : undefined }} />;
  return (
    <View style={{ flexShrink: 1, minHeight: fewest * sub, marginBottom: 8 }}>
      {line(over)}
      <ScrollView {...rows} style={[{ flexGrow: 0 }, faded(over, under)]}>
        <View role="list" aria-label={name}>
          {children}
        </View>
      </ScrollView>
      {line(under)}
    </View>
  );
}

function Row({ to, words, icon, open, on, inside, count = 0 }: { to: Press; words: string; icon: IconComponent; open: boolean; on: boolean; inside: boolean | undefined; count?: number }) {
  const { appearance, c, firm, locale } = useLook();
  const { row } = useRowSizes();
  const place = placeColours(appearance, 'side', firm);
  const heard = heardAs(count ? spokenCount(locale, 'today', count) : null);
  return (
    <Target
      to={to}
      ring="inside"
      aria-current={on ? (inside ? 'true' : 'page') : undefined}
      aria-label={heard.label}
      style={({ hovered }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: row, paddingHorizontal: 14, borderRadius: row / 2, ...corner, backgroundColor: on ? place.ground : hovered ? c.hover : undefined, ...(on ? lined(3) : null) })}
    >
      <Icon icon={icon} weight={open ? 'fill' : 'regular'} color={on ? place.words : c.ink} />
      {heard.words}
      <View aria-hidden={heard.hidden} style={{ flex: 1 }}>
        <Words tight weight={open ? '600' : '500'} grows={SIDE_GROWS} style={on ? { color: place.words } : null}>
          {words}
        </Words>
      </View>
      {count ? <CountBadge>{count}</CountBadge> : null}
    </Target>
  );
}

function SubRow({ page, on, inside }: { page: PageLink; on: boolean; inside: boolean | undefined }) {
  const { appearance, c, firm, touch } = useLook();
  const { sub } = useRowSizes();
  const place = placeColours(appearance, 'side', firm);
  const words: ReactNode = (
    <Words as="note" record={page.record} weight={on ? '600' : '500'} tone="mute" grows={SIDE_GROWS} style={on ? { color: place.words } : null}>
      {page.words}
    </Words>
  );
  return (
    <Target
      to={page}
      ring="inside"
      aria-current={on ? (inside ? 'true' : 'page') : undefined}
      style={({ hovered }) => ({ minHeight: touch ? 44 : sub, justifyContent: 'center', paddingVertical: sub === CLOSE.sub ? 2 : 4, marginStart: 32, paddingStart: 14, paddingEnd: SUB_END, borderRadius: sub / 2, ...corner, backgroundColor: on ? place.ground : hovered ? c.hover : undefined, ...(on ? lined(3) : null) })}
    >
      {words}
    </Target>
  );
}

function Account({ facts: { me, invited }, opened, onOpen }: Pick<SidebarProps, 'facts' | 'opened' | 'onOpen'>) {
  const { c, locale } = useLook();
  const opener = useOpener('account');
  const heard = heardAs(invited ? `${me.name}${locale === 'ar' ? '، ' : ', '}${invited}` : null);
  return (
    <Target
      ref={opener}
      to={{ onPress: () => onOpen(opened === 'account' ? null : 'account') }}
      ring="inside"
      aria-label={heard.label}
      aria-expanded={opened === 'account'}
      {...domProps({ 'aria-haspopup': 'menu' })}
      style={({ hovered }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4, paddingHorizontal: 8, borderRadius: USUAL.row / 2, backgroundColor: hovered ? c.hover : undefined })}
    >
      <View aria-hidden>
        <MyFace me={me} invited={invited} />
      </View>
      {heard.words}
      <View aria-hidden={heard.hidden} style={{ flex: 1 }}>
        <Words record as="note" weight="600" grows={SIDE_GROWS}>
          {me.name}
        </Words>
      </View>
      <Icon icon={CaretUpDownIcon} weight="bold" size={14} color={c.mute} />
    </Target>
  );
}

/** The person's own face, with a dot while an invitation waits for them. */
export function MyFace({ me, invited }: Pick<FrameFacts, 'me' | 'invited'>) {
  const { c } = useLook();
  return (
    <View>
      <Face initials={me.initials} side={me.side} photo={me.photo} size="small" />
      {invited ? <View style={{ position: 'absolute', top: -1, end: -1, width: 10, height: 10, borderRadius: 5, backgroundColor: c.ink, boxShadow: `0px 0px 0px 2.5px ${c.raised}` }} /> : null}
    </View>
  );
}
