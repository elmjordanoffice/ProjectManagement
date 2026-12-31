import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { corner, placeColours } from '@almodeer/tokens';
import { frameWords, interpolate, projectCount, spokenCount } from '@almodeer/i18n';
import { Face } from '../../drawings/marks';
import { GoLiveLine, GoLiveRoom } from '../../drawings/slip/GoLive';
import { Tooltip } from '../../ui';
import { Icon, type IconComponent } from '../../ui/Icon';
import { CaretUpDownIcon, MagnifyingGlassIcon, SidebarSimpleIcon } from '../../ui/icons';
import { domProps, isWeb, web } from '../../ui/web';
import type { Press } from '../hand';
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
const ROW = 44;
const SUB_ROW = 32;
/** Less than at its start, so the longest of the pages' names, "What the sponsor sees", stands on one line. */
const SUB_END = 6;

/** A space with more pages than this has room between their groups. A shorter list needs none. */
const MANY = 8;

/** The pages fade out before the foot, so no row is cut through. */
const FADE = 24;
const FADED = `linear-gradient(#000 calc(100% - ${FADE}px), transparent)`;

/**
 * The floating sidebar of a desktop: the project with its dates, search, the four spaces with the open one's pages, Knowledge,
 * Deputy and the person. Deputy and the person stand at its foot in a window of any height; what is over them scrolls.
 */
export function Sidebar({ facts, opened, onOpen, onFold }: SidebarProps) {
  const { c, m } = useLook();
  const { spaces, others, here } = facts;
  const bar = useSamePlace();
  // The line over the foot says that there is more under it than can be seen.
  const [more, setMore] = useState(false);
  const reach = useRef({ room: 0, all: 0, at: 0 });
  const measure = (part: Partial<typeof reach.current>) => {
    const { room, all, at } = Object.assign(reach.current, part);
    setMore(all - at - room > FADE);
  };
  // The page a person is on is never one of the rows that are scrolled away. The rows are scrolled by hand: in some browsers
  // `scrollIntoView` also moves the place the keyboard starts from, and the first Tab would miss the way past the bars.
  const rows = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    if (!isWeb) return;
    const room = rows.current as unknown as HTMLElement | null;
    const row = room?.querySelector('[aria-current]')?.getBoundingClientRect();
    if (!room || !row) return;
    const { top, bottom } = room.getBoundingClientRect();
    room.scrollTop += Math.min(row.top - top, Math.max(0, row.bottom - (bottom - FADE)));
  }, [here.space, here.page]);
  return (
    <Glass ref={bar} role="navigation" aria-label={m.nav.mainNavigation} kind="side" radius={BAR_RADIUS} style={{ position: 'absolute', zIndex: 20, top: 12, bottom: 12, start: 12, width: SIDE, maxHeight: 900 }}>
      <ScrollView
        ref={rows}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={32}
        onLayout={(e) => measure({ room: e.nativeEvent.layout.height })}
        onContentSizeChange={(_, all) => measure({ all })}
        onScroll={(e) => measure({ at: e.nativeEvent.contentOffset.y })}
        style={[{ flex: 1 }, web({ maskImage: FADED, WebkitMaskImage: FADED, scrollPaddingBottom: FADE })]}
        contentContainerStyle={{ padding: 12, paddingTop: 10, paddingBottom: FADE }}
      >
        <Head facts={facts} opened={opened} onOpen={onOpen} />
        <Tools opened={opened} onOpen={onOpen} onFold={onFold} />
        {spaces.map((space, i) => (
          <View key={space.id}>
            {i === 1 && facts.around?.kind === 'projects' && facts.around.open ? <Whose name={facts.around.open} /> : null}
            <Pages space={space} facts={facts} />
          </View>
        ))}
        {others.map((place) => (
          <View key={place.id} style={{ marginTop: spaces.length ? 12 : 0 }}>
            <Row to={{ href: place.href }} words={place.words} icon={place.icon} open={here.space === place.id} on={here.space === place.id} inside={here.inside} />
          </View>
        ))}
      </ScrollView>
      <View style={{ marginHorizontal: 12, paddingTop: 7, paddingBottom: 12, gap: 6, borderTopWidth: 1, borderColor: more ? c.hair : 'transparent' }}>
        {facts.deputy ? <DeputyButton form="row" waiting={facts.deputy.waiting} opened={opened} onOpen={onOpen} /> : null}
        <Account facts={facts} opened={opened} onOpen={onOpen} />
      </View>
    </Glass>
  );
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
  const { c, m, touch } = useLook();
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
        <Keys of={SEARCH_KEYS} />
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

/** A space, and under it, while it is open, its pages in their groups. */
function Pages({ space, facts: { here, needs } }: { space: Space; facts: FrameFacts }) {
  const { m } = useLook();
  const open = here.space === space.id;
  const pages = open ? space.groups : [];
  const many = space.groups.flat().length > MANY;
  const under = pages.length > 0;
  return (
    <View style={{ marginBottom: under ? 8 : 0 }}>
      <Row to={{ href: space.href }} words={space.words} icon={space.icon} open={open} on={open && !here.page} inside={here.inside} count={space.id === 'today' ? needs : 0} />
      {under ? (
        <View role="list" aria-label={interpolate(m.nav.pagesIn, { space: space.words })}>
          {pages.map((group, i) => (
            <View key={group[0]?.id} style={{ marginTop: many && i > 0 ? 7 : 0 }}>
              {group.map((page) => (
                <View key={page.id} role="listitem">
                  <SubRow page={page} on={here.page === page.id} inside={here.inside} />
                </View>
              ))}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Row({ to, words, icon, open, on, inside, count = 0 }: { to: Press; words: string; icon: IconComponent; open: boolean; on: boolean; inside: boolean | undefined; count?: number }) {
  const { appearance, c, firm, locale } = useLook();
  const place = placeColours(appearance, 'side', firm);
  const heard = heardAs(count ? spokenCount(locale, 'today', count) : null);
  return (
    <Target
      to={to}
      ring="inside"
      aria-current={on ? (inside ? 'true' : 'page') : undefined}
      aria-label={heard.label}
      style={({ hovered }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: ROW, paddingHorizontal: 14, borderRadius: ROW / 2, ...corner, backgroundColor: on ? place.ground : hovered ? c.hover : undefined })}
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
      style={({ hovered }) => ({ minHeight: touch ? 44 : SUB_ROW, justifyContent: 'center', paddingVertical: 4, marginStart: 32, paddingStart: 14, paddingEnd: SUB_END, borderRadius: SUB_ROW / 2, ...corner, backgroundColor: on ? place.ground : hovered ? c.hover : undefined })}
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
      style={({ hovered }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4, paddingHorizontal: 8, borderRadius: ROW / 2, backgroundColor: hovered ? c.hover : undefined })}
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
