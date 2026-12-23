import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { corners } from '@almodeer/tokens';
import { frameWords, interpolate, pluralise, spokenCount } from '@almodeer/i18n';
import { Face } from '../../drawings/marks';
import { GoLiveLine } from '../../drawings/slip/GoLive';
import { Tooltip } from '../../ui';
import { Icon, type IconComponent } from '../../ui/Icon';
import { CaretUpDownIcon, MagnifyingGlassIcon, SidebarSimpleIcon } from '../../ui/icons';
import { domProps } from '../../ui/web';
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

export const SEARCH_KEYS = 'Meta+K Control+K';
export const FOLD_KEYS = 'Meta+Backslash Control+Backslash';

/** How wide the sidebar is. */
export const SIDE = 236;

/** A space with more pages than this has room between their groups. A shorter list needs none. */
const MANY = 8;

/** Where a person stands: a bar in the brand's orange at the row's start. */
function Here({ start }: { start: number }) {
  const { c } = useLook();
  return <View aria-hidden style={{ position: 'absolute', start, top: '50%', marginTop: -9, width: 4, height: 18, borderRadius: 2, backgroundColor: c.accent }} />;
}

/** The floating sidebar of a desktop: the project with its dates, search, the four spaces with the open one's pages, Knowledge, Deputy and the person. */
export function Sidebar({ facts, opened, onOpen, onFold }: SidebarProps) {
  const { m } = useLook();
  const { spaces, others, here } = facts;
  const bar = useSamePlace();
  return (
    <Glass ref={bar} role="navigation" aria-label={m.nav.mainNavigation} kind="side" radius={corners.card} style={{ position: 'absolute', zIndex: 20, top: 12, bottom: 12, start: 12, width: SIDE, maxHeight: 900 }}>
      <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, padding: 10 }}>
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
        <View style={{ marginTop: 'auto', paddingTop: 10, gap: 6 }}>
          {facts.deputy ? <DeputyButton form="row" waiting={facts.deputy.waiting} opened={opened} onOpen={onOpen} /> : null}
          <Account facts={facts} opened={opened} onOpen={onOpen} />
        </View>
      </ScrollView>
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
  const heard = heardAs(headSaid(around, locale, m, true));
  return (
    <Target
      ref={opener}
      to={{ onPress: () => onOpen(opened === 'projects' ? null : 'projects') }}
      ring="inside"
      aria-label={heard.label}
      aria-expanded={opened === 'projects'}
      {...domProps({ 'aria-haspopup': 'menu' })}
      style={({ hovered }) => ({ paddingTop: 10, paddingHorizontal: 10, paddingBottom: 11, borderRadius: corners.field, backgroundColor: hovered ? c.hover : undefined })}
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
            {pluralise(locale, frameWords(locale).projects, count)}
          </Words>
        </View>
      )}
      {dates ? (
        <View aria-hidden style={{ marginTop: 12 }}>
          <GoLiveLine {...dates} />
        </View>
      ) : null}
    </Target>
  );
}

function Tools({ opened, onOpen, onFold }: Pick<SidebarProps, 'opened' | 'onOpen' | 'onFold'>) {
  const { c, m, touch } = useLook();
  const opener = useOpener('search');
  const height = touch ? 44 : 36;
  return (
    <View style={{ flexDirection: 'row', gap: 6, marginTop: 4, marginBottom: 8 }}>
      <Target
        ref={opener}
        to={{ onPress: () => onOpen('search') }}
        aria-expanded={opened === 'search'}
        {...domProps({ 'aria-haspopup': 'dialog', 'aria-keyshortcuts': SEARCH_KEYS })}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: height, paddingHorizontal: 10, borderRadius: corners.field, backgroundColor: c.field }}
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
        {({ hovered, focused }) => (
          <>
            <Icon icon={SidebarSimpleIcon} directional color={hovered ? c.ink : c.mute} />
            <Tooltip label={m.shell.collapseSidebar} shortcut={FOLD_KEYS} show={hovered || focused} />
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
  const { c, locale, touch } = useLook();
  const heard = heardAs(count ? spokenCount(locale, 'today', count) : null);
  return (
    <Target
      to={to}
      ring="inside"
      aria-current={on ? (inside ? 'true' : 'page') : undefined}
      aria-label={heard.label}
      style={({ hovered }) => ({ flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: touch ? 44 : 38, paddingHorizontal: 10, borderRadius: corners.field, backgroundColor: on ? c.here : hovered ? c.hover : undefined })}
    >
      {on ? <Here start={0} /> : null}
      <Icon icon={icon} weight={open ? 'fill' : 'regular'} color={c.ink} />
      {heard.words}
      <View aria-hidden={heard.hidden} style={{ flex: 1 }}>
        <Words tight weight={on ? '600' : '500'} grows={SIDE_GROWS}>
          {words}
        </Words>
      </View>
      {count ? (
        <View aria-hidden>
          <Words as="small" weight="600">
            {count}
          </Words>
        </View>
      ) : null}
    </Target>
  );
}

function SubRow({ page, on, inside }: { page: PageLink; on: boolean; inside: boolean | undefined }) {
  const { c, touch } = useLook();
  const words: ReactNode = (
    <Words as="note" record={page.record} weight={on ? '600' : '500'} tone={on ? 'ink' : 'mute'} grows={SIDE_GROWS}>
      {page.words}
    </Words>
  );
  return (
    <Target
      to={page}
      ring="inside"
      aria-current={on ? (inside ? 'true' : 'page') : undefined}
      style={({ hovered }) => ({ minHeight: touch ? 44 : 29, justifyContent: 'center', paddingVertical: page.record ? 4 : 0, paddingStart: 41, paddingEnd: 10, borderRadius: corners.field, backgroundColor: on ? c.here : hovered ? c.hover : undefined })}
    >
      {on ? <Here start={23} /> : null}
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
      style={({ hovered }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4, paddingHorizontal: 8, borderRadius: corners.field, backgroundColor: hovered ? c.hover : undefined })}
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
