import { useId, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { CHROME_MAX_FONT_SCALE, projectIdentity, partyColor, radius, space } from '@almodeer/tokens';
import { formatNumber, interpolate, pluralise } from '@almodeer/i18n';
import { kept, personKey } from '../lib/kept';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import {
  Badge,
  DeputyStone,
  Description,
  Dot,
  GlowFrame,
  IconButton,
  Icon,
  Kbd,
  Material,
  MenuItem,
  MenuSection,
  Popover,
  Press,
  PressLink,
  Switch,
  Text,
  Tooltip,
  domProps,
  isWeb,
  web,
  type PressRef,
  type PressState,
} from '../ui';
import { BookOpenTextIcon, BuildingsIcon, CaretDownIcon, CaretLeftIcon, CaretRightIcon, CaretUpDownIcon, MagnifyingGlassIcon, MoonIcon, PlusIcon, StackIcon } from '../ui/icons';
import { ORGANISATION_HOME } from '../organisation/pages';
import { KNOWLEDGE_HOME } from '../knowledge/place';
import { useCreateAccess } from '../newProject/data';
import { useScrollFade } from '../ui/scrollFade';
import { AccountMenu } from './AccountMenu';
import { useNavBadges, type NavBadge } from './badges';
import { currentness, SPACES, type Section, type Space } from './navOrder';
import { spaceSignal, useAllProjectsShown, useCurrentPlace, useInKnowledge, useInOrganisation, useNav, type PageItem, type SpaceItem } from './nav';
import { NavMarkerFill, useNavMarker, type NavMarker } from './NavMarker';
import { useShell } from './ShellContext';
import { useDeputyWork } from './useDeputyWork';

export const MOD_KEY = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform ?? '') ? '⌘' : 'Ctrl';

export const SIDEBAR_WIDTH = 264;
/** Wide enough for each page's name under its icon. */
export const RAIL_WIDTH = 96;

/** In the rail, a label floats beside the icon on hover or keyboard focus. */
function Tip({ label, show }: { label: string; show: boolean }) {
  const t = useTheme();
  if (!isWeb || !show) return null;
  return (
    <View
      aria-hidden
      pointerEvents="none"
      style={{
        position: 'absolute',
        start: '100%',
        top: '50%',
        marginStart: space[3],
        transform: [{ translateY: -15 }],
        zIndex: 20,
      }}
    >
      <View
        style={{
          paddingHorizontal: space[3],
          height: 30,
          justifyContent: 'center',
          borderRadius: radius.s,
          backgroundColor: t.c.button,
          boxShadow: '0 6px 18px rgba(0,0,0,0.25)',
        }}
      >
        <Text variant="footnote" weight="600" tone="onButton" numberOfLines={1} style={web({ whiteSpace: 'nowrap' })}>
          {label}
        </Text>
      </View>
    </View>
  );
}

/** A row on the sidebar's glass. The current page is marked with the accent, as the current tab and segment are. */
function rowLook(t: ReturnType<typeof useTheme>, selected: boolean, rail: boolean) {
  return ({ hovered, pressed }: PressState) => ({
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: rail ? ('center' as const) : ('flex-start' as const),
    gap: space[3],
    height: rail ? 44 : 38,
    width: rail ? 44 : undefined,
    alignSelf: rail ? ('center' as const) : undefined,
    paddingHorizontal: rail ? 0 : space[3],
    borderRadius: rail ? radius.m - 2 : radius.s + 2,
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: selected ? (hovered || pressed ? t.c.accentHover : t.c.accent) : hovered || pressed ? t.c.glassHover : 'transparent',
  });
}

/** A small dot at an icon's top corner: in the rail, something in the space waits for the person. What it is, is in the row's description. */
function BadgeDot({ strong }: { strong: boolean }) {
  const t = useTheme();
  return (
    <View
      aria-hidden
      style={{
        position: 'absolute',
        top: -3,
        end: -5,
        width: 10,
        height: 10,
        borderRadius: 5,
        borderWidth: 2,
        borderColor: t.c.card,
        backgroundColor: strong ? t.c.button : t.c.inkMuted,
      }}
    />
  );
}

/** What waits in a space, beside its name in the open sidebar: Today's count, or a dot for a space whose sub-page has one. */
function SignalMark({ badge, dot }: { badge?: NavBadge; dot: boolean }) {
  const t = useTheme();
  if (badge)
    return (
      <View aria-hidden>
        <Badge count={badge.count} strong={badge.strong} />
      </View>
    );
  if (!dot) return null;
  return <View aria-hidden style={{ width: 8, height: 8, borderRadius: 4, marginHorizontal: space[1], backgroundColor: t.c.inkMuted }} />;
}

/** The spaces whose sub-pages the open sidebar lists, as the person last chose them. */
function readOpen(raw: string | null): Partial<Record<Space, boolean>> {
  try {
    const value: unknown = raw ? JSON.parse(raw) : {};
    if (!value || typeof value !== 'object') return {};
    return Object.fromEntries(Object.entries(value).filter(([k, v]) => SPACES.includes(k as Space) && typeof v === 'boolean'));
  } catch {
    return {};
  }
}

/**
 * Which spaces list their sub-pages in the open sidebar: the one that holds the open page, unless
 * the person closed it, and any other they opened. Their choices are kept for them on this device.
 */
function useOpenSpaces(current: Space | null) {
  const s = useSession();
  const key = personKey(s.me.user.id, 'sidebar.spaces');
  const [chosen, setChosen] = useState(() => readOpen(kept.get(key)));
  const isOpen = (space: Space) => chosen[space] ?? space === current;
  const toggle = (space: Space) => {
    const next = { ...chosen, [space]: !isOpen(space) };
    setChosen(next);
    kept.set(key, JSON.stringify(next));
  };
  return { isOpen, toggle };
}

/**
 * A sub-page in the open sidebar: its name alone, under its space's name, with its count where
 * something there needs the person's action. The current page is filled with the accent.
 */
function SubPageRow({ page, badge, onNavigate }: { page: PageItem; badge?: NavBadge; onNavigate?: () => void }) {
  const t = useTheme();
  const place = useCurrentPlace();
  const describedBy = useId();
  const current = place.section === page.key;
  return (
    <PressLink
      href={page.href}
      onPress={onNavigate}
      aria-current={currentness(place.pathname, page.href, current)}
      {...domProps({ 'aria-describedby': badge ? describedBy : undefined })}
      ring={current ? 'outer' : 'inner'}
      style={(state) => [rowLook(t, current, false)(state), { height: t.touch ? 44 : 34, paddingStart: SUB_INDENT }]}
    >
      <Text variant="footnote" weight={current ? '600' : '500'} tone={current ? 'onAccent' : 'primary'} style={{ flex: 1 }} numberOfLines={1}>
        {page.label(t.m)}
      </Text>
      {badge ? (
        <View aria-hidden>
          <Badge count={badge.count} strong={badge.strong} />
        </View>
      ) : null}
      {badge ? <Description id={describedBy}>{badge.label}</Description> : null}
    </PressLink>
  );
}

/** Sub-pages start under their space's name: past the row's padding, the icon and the gap. */
const SUB_INDENT = space[3] + 20 + space[3];

/**
 * A space in the open sidebar. Its name opens the space; its chevron opens or closes the list of
 * its sub-pages without leaving the page. While its list is open the current sub-page carries the
 * accent; while it is closed, or for Today, which is a page itself, the space does.
 */
function SpaceGroup({
  item,
  open,
  onToggle,
  badges,
  onNavigate,
}: {
  item: SpaceItem;
  open: boolean;
  onToggle: () => void;
  badges: Partial<Record<Section, NavBadge>>;
  onNavigate?: () => void;
}) {
  const t = useTheme();
  const place = useCurrentPlace();
  const listId = useId();
  const describedBy = useId();
  const holds = place.space === item.key;
  const listed = item.pages.length > 0;
  // On the space's own home there is no sub-page to carry the accent, so the space does. A space whose
  // address is one of its sub-pages (Report, whose home is Stages until step 3c) leaves the accent to
  // that sub-page while its list is open, so one place is orange; the space keeps its bold name and
  // filled icon.
  const homeIsPage = item.pages.some((p) => p.href === item.href);
  // A page of the space with no row of its own (the rehearsal room) leaves no sub-page to carry the accent, so the space does.
  const rowless = place.section === null && place.pathname !== item.href;
  const marked = holds && (!listed || !open || (place.pathname === item.href && !homeIsPage) || rowless);
  const signal = spaceSignal(item, badges);
  const label = item.label(t.m);
  const pagesLabel = interpolate(t.m.nav.pagesIn, { space: label });
  const chevron = t.touch ? 44 : 32;
  return (
    <View style={{ gap: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
        <PressLink
          href={item.href}
          onPress={onNavigate}
          aria-current={marked ? currentness(place.pathname, item.href, true) : undefined}
          {...domProps({ 'aria-describedby': signal.badge || signal.dot ? describedBy : undefined })}
          // A blue ring inside the orange row would be hard to see, so the current row's ring sits outside it.
          ring={marked ? 'outer' : 'inner'}
          style={(state) => [rowLook(t, marked, false)(state), { flex: 1, height: t.touch ? 44 : 38 }]}
        >
          <Icon icon={item.icon} size={20} weight={holds ? 'fill' : 'regular'} color={marked ? t.c.onAccent : holds ? t.c.ink : t.c.inkMuted} />
          <Text variant="body" weight={holds ? '600' : '500'} tone={marked ? 'onAccent' : 'primary'} style={{ flex: 1 }} numberOfLines={1}>
            {label}
          </Text>
          <SignalMark badge={signal.badge} dot={signal.dot} />
          {signal.badge || signal.dot ? <Description id={describedBy}>{signal.badge ? signal.badge.label : t.m.nav.badges.inSpace}</Description> : null}
        </PressLink>
        {listed ? (
          <Press
            role="button"
            aria-label={pagesLabel}
            aria-expanded={open}
            {...domProps({ 'aria-controls': open ? listId : undefined })}
            onPress={onToggle}
            ring="inner"
            style={({ hovered, pressed }) => ({
              width: chevron,
              height: chevron,
              borderRadius: radius.s + 2,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: hovered || pressed ? t.c.glassHover : 'transparent',
            })}
          >
            {({ hovered, focusVisible }) => (
              <>
                <Icon icon={open ? CaretDownIcon : CaretRightIcon} size={14} weight="bold" directional={!open} color={t.c.inkMuted} />
                <Tooltip label={pagesLabel} show={hovered || focusVisible} />
              </>
            )}
          </Press>
        ) : null}
      </View>
      {listed && open ? (
        <View nativeID={listId} role="list" aria-label={pagesLabel} style={{ gap: 2 }}>
          {item.pages.map((page) => (
            <View key={page.key} role="listitem">
              <SubPageRow page={page} badge={badges[page.key]} onNavigate={onNavigate} />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/**
 * A space in the rail: its icon with its name under it, because touch screens cannot hover for a
 * tooltip, and a dot when something in it waits for the person. The current space is filled with
 * the accent, which slides to the new space.
 */
function RailSpace({ item, marker, badges, onNavigate }: { item: SpaceItem; marker: NavMarker; badges: Partial<Record<Section, NavBadge>>; onNavigate?: () => void }) {
  const t = useTheme();
  const place = useCurrentPlace();
  const describedBy = useId();
  const holds = place.space === item.key;
  const signal = spaceSignal(item, badges);
  const waits = signal.badge || signal.dot;
  return (
    <PressLink
      href={item.href}
      onPress={onNavigate}
      aria-current={currentness(place.pathname, item.href, holds)}
      {...domProps({ 'aria-describedby': waits ? describedBy : undefined })}
      ring={holds ? 'outer' : 'inner'}
      onLayout={(e) => marker.report(item.key, e.nativeEvent.layout)}
      style={(state) => [
        rowLook(t, holds && !marker.carried, false)(state),
        holds && marker.carried ? { backgroundColor: 'transparent' } : null,
        { flexDirection: 'column', justifyContent: 'center', gap: 2, height: undefined, minHeight: 48, paddingHorizontal: 2, paddingVertical: space[1] + 2, borderRadius: radius.m - 2 },
      ]}
    >
      <View>
        <Icon icon={item.icon} size={20} weight={holds ? 'fill' : 'regular'} color={holds ? t.c.onAccent : t.c.inkMuted} />
        {waits ? <BadgeDot strong={!!signal.badge?.strong} /> : null}
      </View>
      <Text
        variant="caption"
        weight={holds ? '600' : '500'}
        tone={holds ? 'onAccent' : 'muted'}
        align="center"
        numberOfLines={2}
        maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
        style={{ alignSelf: 'stretch' }}
      >
        {item.label(t.m)}
      </Text>
      {waits ? <Description id={describedBy}>{signal.badge ? signal.badge.label : t.m.nav.badges.inSpace}</Description> : null}
    </PressLink>
  );
}

/**
 * The Organisation area as the current place (docs/delivery-and-agile.md section 4.7), in the spaces'
 * stead while it is open: one row marked with the accent, leading to the area's own address. Its pages
 * are the row of links under its title.
 */
function OrganisationPlace({ rail, onNavigate }: { rail: boolean; onNavigate?: () => void }) {
  const t = useTheme();
  const place = useCurrentPlace();
  const label = t.m.projects.organisation.title;
  return (
    <PressLink
      href={ORGANISATION_HOME}
      onPress={onNavigate}
      aria-current={currentness(place.pathname, ORGANISATION_HOME, true)}
      ring="outer"
      style={(state) => [
        rowLook(t, true, false)(state),
        rail
          ? { flexDirection: 'column', justifyContent: 'center', gap: 2, height: undefined, minHeight: 48, paddingHorizontal: 2, paddingVertical: space[1] + 2, borderRadius: radius.m - 2 }
          : { height: t.touch ? 44 : 38 },
      ]}
    >
      <Icon icon={BuildingsIcon} size={20} weight="fill" color={t.c.onAccent} />
      <Text
        variant={rail ? 'caption' : 'body'}
        weight="600"
        tone="onAccent"
        align={rail ? 'center' : undefined}
        numberOfLines={rail ? 2 : 1}
        maxFontSizeMultiplier={rail ? CHROME_MAX_FONT_SCALE : undefined}
        style={rail ? { alignSelf: 'stretch' } : { flex: 1 }}
      >
        {label}
      </Text>
    </PressLink>
  );
}

/**
 * Knowledge (docs/knowledge-and-archive.md section 3.4; decision E78), below the spaces and Deputy and
 * set apart from them by a rule, since it is the organisation's and not the project's: the
 * organisation's lessons and its Library. Marked with the accent while it is the current place.
 * Offered to members of the organisation, never to a guest.
 */
function KnowledgeRow({ rail, onNavigate }: { rail: boolean; onNavigate?: () => void }) {
  const t = useTheme();
  const s = useSession();
  const here = useInKnowledge();
  if (!s.orgRole || s.orgRole === 'guest') return null;
  const label = t.m.knowledge.nav.knowledge;
  return (
    <PressLink
      href={KNOWLEDGE_HOME}
      onPress={onNavigate}
      aria-current={here ? 'page' : undefined}
      ring={here ? 'outer' : 'inner'}
      style={(state) => [
        rowLook(t, here, false)(state),
        rail
          ? { flexDirection: 'column', justifyContent: 'center', gap: 2, height: undefined, minHeight: 48, paddingHorizontal: 2, paddingVertical: space[1] + 2, borderRadius: radius.m - 2 }
          : { height: t.touch ? 44 : 38 },
      ]}
    >
      <Icon icon={BookOpenTextIcon} size={20} weight={here ? 'fill' : 'regular'} color={here ? t.c.onAccent : t.c.ink} />
      <Text
        variant={rail ? 'caption' : 'body'}
        weight={here ? '600' : '500'}
        tone={here ? 'onAccent' : 'primary'}
        align={rail ? 'center' : undefined}
        numberOfLines={rail ? 2 : 1}
        maxFontSizeMultiplier={rail ? CHROME_MAX_FONT_SCALE : undefined}
        style={rail ? { alignSelf: 'stretch' } : { flex: 1 }}
      >
        {label}
      </Text>
    </PressLink>
  );
}

/**
 * Deputy, below the spaces, with its orange stone and glow edge (docs/design-system.md sections 6.3
 * and 8.2): it opens and closes the Deputy panel, and counts what Deputy has ready for the person.
 */
function DeputyRow({ rail }: { rail: boolean }) {
  const t = useTheme();
  const shell = useShell();
  const describedBy = useId();
  const { waiting } = useDeputyWork();
  const glow = (hovered: boolean) => `0 6px 20px rgba(255,95,26,${hovered ? 0.3 : 0.16})`;
  const count = waiting > 0 ? <Badge count={waiting} strong /> : null;
  // Named by its visible label, as on the phone's tab bar; the count and the keys drawn on it are read apart.
  return (
    <Press
      role="button"
      aria-expanded={shell.deputyOpen}
      aria-keyshortcuts="Meta+J Control+J"
      {...domProps({ 'aria-describedby': waiting > 0 ? describedBy : undefined })}
      onPress={shell.toggleDeputy}
      pressScale
      style={({ hovered }) =>
        rail
          ? { alignSelf: 'center', alignItems: 'center', gap: 2, paddingVertical: space[1], borderRadius: radius.m }
          : { alignSelf: 'stretch', borderRadius: radius.s + 4, boxShadow: glow(hovered) }
      }
    >
      {({ hovered }) => (
        <>
          {rail ? (
            <>
              <View style={{ borderRadius: 22, boxShadow: glow(hovered) }}>
                <GlowFrame radius={22} fill={t.c.card} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                  <DeputyStone size={20} />
                </GlowFrame>
                {count ? (
                  <View aria-hidden style={{ position: 'absolute', top: -6, end: -10, borderRadius: radius.pill, borderWidth: 2, borderColor: t.c.card }}>
                    {count}
                  </View>
                ) : null}
              </View>
              <Text variant="caption" weight="500" tone="muted" align="center" maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}>
                {t.m.nav.deputy}
              </Text>
            </>
          ) : (
            <GlowFrame
              radius={radius.s + 4}
              fill={t.c.card}
              style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], height: t.touch ? 44 : 40, paddingHorizontal: space[3] }}
            >
              <DeputyStone size={18} />
              <Text variant="body" weight="600" style={{ flex: 1 }} numberOfLines={1}>
                {t.m.nav.deputy}
              </Text>
              {count ? <View aria-hidden>{count}</View> : null}
              {t.touch ? null : (
                <View aria-hidden style={{ flexDirection: 'row', gap: 2 }}>
                  <Kbd>{MOD_KEY}</Kbd>
                  <Kbd>J</Kbd>
                </View>
              )}
            </GlowFrame>
          )}
          {waiting > 0 ? <Description id={describedBy}>{pluralise(t.locale, t.m.deputy.badge, waiting)}</Description> : null}
        </>
      )}
    </Press>
  );
}

function SectionLabel({ children, rail }: { children: string; rail: boolean }) {
  const t = useTheme();
  if (rail)
    return (
      <View
        aria-hidden
        style={{
          height: 1,
          marginHorizontal: space[4],
          marginVertical: space[2],
          backgroundColor: t.c.cardEdge,
        }}
      />
    );
  return (
    <Text
      variant="caption"
      weight="600"
      tone="muted"
      style={[
        {
          paddingHorizontal: space[3],
          paddingTop: space[2],
          paddingBottom: space[1],
        },
        t.locale === 'en' ? { textTransform: 'uppercase', letterSpacing: 0.8 } : null,
      ]}
    >
      {children}
    </Text>
  );
}

/** The organisation: a coloured tile with its initial and its name; a menu when there are several. */
function OrgHeader({ rail }: { rail: boolean }) {
  const t = useTheme();
  const s = useSession();
  const anchor = useRef<PressRef>(null);
  const [open, setOpen] = useState(false);
  const name = (o: { name: string; kind: 'company' | 'personal' }) => (o.kind === 'personal' ? t.m.account.personal : o.name);
  const many = s.me.organisations.length > 1;
  const tile = (
    <View
      aria-hidden
      style={{
        width: 40,
        height: 40,
        borderRadius: radius.s + 2,
        borderCurve: 'continuous',
        backgroundColor: partyColor.internal,
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.25), 0 4px 12px rgba(0,0,0,0.18)',
      }}
    >
      <Text variant="headline" weight="700" tone="inherit" style={{ color: '#FFFFFF' }} display autoDirection maxFontSizeMultiplier={1.2}>
        {name(s.org).trim().charAt(0).toUpperCase()}
      </Text>
    </View>
  );
  const body = rail ? null : (
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text variant="headline" numberOfLines={1} autoDirection>
        {name(s.org)}
      </Text>
      {/* A client or vendor is a guest in the supplier's organisation: to them it is the project team, not theirs. */}
      <Text variant="caption" tone="muted" numberOfLines={1}>
        {s.orgRole === 'guest' ? t.m.account.projectTeam : t.m.account.organisation}
      </Text>
    </View>
  );
  if (!many) {
    return (
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space[3],
          paddingHorizontal: rail ? 0 : space[1],
          justifyContent: rail ? 'center' : 'flex-start',
        }}
      >
        {tile}
        {body}
      </View>
    );
  }
  return (
    <>
      <Press
        ref={anchor}
        role="button"
        aria-label={rail ? `${t.m.account.organisation}: ${name(s.org)}` : undefined}
        aria-haspopup="menu"
        aria-expanded={open}
        onPress={() => setOpen(true)}
        style={({ hovered }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: space[3],
          padding: space[1],
          borderRadius: radius.m,
          justifyContent: rail ? 'center' : 'flex-start',
          backgroundColor: hovered ? t.c.glassHover : 'transparent',
        })}
      >
        {({ hovered, focusVisible }) => (
          <>
            {tile}
            {body}
            {/* On the rail the tile stands alone, so its name shows on hover and focus (UX-34). */}
            {rail ? <Tip label={name(s.org)} show={hovered || focusVisible} /> : <Icon icon={CaretUpDownIcon} size={16} color={t.c.inkMuted} />}
          </>
        )}
      </Press>
      <Popover open={open} onClose={() => setOpen(false)} anchor={anchor} label={t.m.account.organisation} width={260}>
        <View role="menu" aria-label={t.m.account.organisation}>
          <MenuSection>
            {s.me.organisations.map((o) => (
              <MenuItem
                key={o.id}
                label={name(o)}
                checked={o.id === s.org.id}
                onPress={() => {
                  setOpen(false);
                  s.setOrg(o.id);
                }}
              />
            ))}
          </MenuSection>
        </View>
      </Popover>
    </>
  );
}

function SearchRow({ rail }: { rail: boolean }) {
  const t = useTheme();
  const shell = useShell();
  return (
    <Press
      role="button"
      aria-label={rail ? t.m.nav.search : undefined}
      aria-keyshortcuts="Meta+K Control+K"
      onPress={shell.openPalette}
      ring="inner"
      style={({ hovered }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: rail ? 'center' : 'flex-start',
        gap: space[2],
        height: rail ? 44 : 38,
        width: rail ? 44 : undefined,
        alignSelf: rail ? 'center' : undefined,
        paddingHorizontal: rail ? 0 : space[3],
        borderRadius: rail ? radius.m - 2 : radius.pill,
        borderWidth: 1,
        borderColor: t.c.glassSelectedEdge,
        backgroundColor: hovered ? t.c.glassSelected : t.c.glassHover,
      })}
    >
      {({ hovered, focusVisible }) => (
        <>
          <Icon icon={MagnifyingGlassIcon} size={rail ? 20 : 16} color={t.c.inkMuted} />
          {rail ? null : (
            <>
              <Text variant="footnote" tone="muted" style={{ flex: 1 }} numberOfLines={1}>
                {t.m.nav.search}
              </Text>
              {/* Keys are hinted only where there is a keyboard to press them, not on a touch screen. */}
              {t.touch ? null : (
                <View style={{ flexDirection: 'row', gap: 2 }}>
                  <Kbd>{MOD_KEY}</Kbd>
                  <Kbd>K</Kbd>
                </View>
              )}
            </>
          )}
          <Tip label={t.m.nav.search} show={rail && (hovered || focusVisible)} />
        </>
      )}
    </Press>
  );
}

/** How many project dots the rail shows before a "+n" button that opens the full sidebar. */
const RAIL_PROJECTS = 6;

/**
 * "New project" «مشروع جديد» beside the PROJECTS heading, as a "+" (docs/delivery-and-agile.md section
 * 4.1): offered only to those the organisation lets create one.
 */
function NewProjectButton({ rail, onNavigate }: { rail: boolean; onNavigate?: () => void }) {
  const t = useTheme();
  const shell = useShell();
  const label = t.m.projects.newProject.title;
  const open = () => {
    onNavigate?.();
    shell.openNewProject();
  };
  if (!rail) return <IconButton icon={PlusIcon} label={label} size={t.touch ? 44 : 28} onPress={open} />;
  return (
    <Press role="button" aria-label={label} onPress={open} ring="inner" style={(state) => [rowLook(t, false, rail)(state), { height: 44 }]}>
      {({ hovered, focusVisible }) => (
        <>
          <View style={{ width: 20, alignItems: 'center' }}>
            <Icon icon={PlusIcon} size={16} color={t.c.inkMuted} />
          </View>
          <Tip label={label} show={hovered || focusVisible} />
        </>
      )}
    </Press>
  );
}

/**
 * "All my projects" «كل مشاريعي», the first row of the projects list for a person with a role on two or
 * more projects (docs/one-today.md section 4.1): it opens Today across them, and is marked while Today shows it.
 */
function AllProjectsRow({ rail, onNavigate }: { rail: boolean; onNavigate?: () => void }) {
  const t = useTheme();
  const s = useSession();
  const shown = useAllProjectsShown();
  const label = t.m.todayAll.allProjects;
  return (
    <Press
      role="button"
      aria-current={shown ? 'true' : undefined}
      aria-label={rail ? label : undefined}
      onPress={() => {
        s.chooseAllProjects();
        onNavigate?.();
      }}
      ring="inner"
      style={(state) => [rowLook(t, false, rail)(state), { height: rail ? 44 : 34 }]}
    >
      {({ hovered, focusVisible }) => (
        <>
          <View style={{ width: 20, alignItems: 'center' }}>
            <Icon icon={StackIcon} size={16} weight={shown ? 'fill' : 'regular'} color={shown ? t.c.ink : t.c.inkMuted} />
          </View>
          {rail ? null : (
            <Text variant="footnote" weight={shown ? '600' : '400'} tone={shown ? 'primary' : 'muted'} style={{ flex: 1 }} numberOfLines={1}>
              {label}
            </Text>
          )}
          <Tip label={label} show={rail && (hovered || focusVisible)} />
        </>
      )}
    </Press>
  );
}

function ProjectRows({ rail, onNavigate, onExpand }: { rail: boolean; onNavigate?: () => void; onExpand?: () => void }) {
  const t = useTheme();
  const s = useSession();
  const inOrganisation = useInOrganisation();
  const inKnowledge = useInKnowledge();
  const allShown = useAllProjectsShown();
  const access = useCreateAccess();
  const creates = access.data?.canCreate === true;
  const [showArchived, setShowArchived] = useState(false);
  if (s.projects.length === 0 && !creates) return null;
  // In the Organisation area and in Knowledge no project is the current place, so none is marked as one; nor while Today shows All my projects.
  const currentId = inOrganisation || inKnowledge || allShown ? null : s.project?.id;
  // Archived projects sit under their own row, folded until opened (docs/knowledge-and-archive.md section
  // 10.4); the open one stays in place, so the person always sees where they are.
  const listed = s.projects.filter((p) => !p.archivedOn || p.id === currentId);
  const archived = s.projects.filter((p) => p.archivedOn && p.id !== currentId);
  // The rail keeps its tooltips inside the sidebar, so it cannot scroll: it shows the first few
  // projects, always including the current one, and a button that opens the full list.
  let shown = rail ? s.projects : listed;
  if (rail && s.projects.length > RAIL_PROJECTS) {
    shown = s.projects.slice(0, RAIL_PROJECTS);
    const current = s.projects.find((p) => p.id === s.project?.id);
    if (current && !shown.includes(current)) shown = [...shown.slice(0, RAIL_PROJECTS - 1), current];
  }
  const hidden = rail ? s.projects.length - shown.length : 0;
  return (
    <View style={{ gap: 2 }}>
      {rail ? (
        <SectionLabel rail={rail}>{t.m.shell.projects}</SectionLabel>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <SectionLabel rail={rail}>{t.m.shell.projects}</SectionLabel>
          </View>
          {creates ? <NewProjectButton rail={false} onNavigate={onNavigate} /> : null}
        </View>
      )}
      {s.held.offered ? <AllProjectsRow rail={rail} onNavigate={onNavigate} /> : null}
      {/* Someone on no project yet who may start one sees that there is none, not an empty heading. */}
      {!rail && s.projects.length === 0 ? (
        <Text variant="footnote" tone="muted" style={{ paddingHorizontal: space[3], paddingVertical: space[1] }}>
          {t.m.shell.noProject}
        </Text>
      ) : null}
      {[...shown, ...(!rail && showArchived ? archived : [])].map((p) => {
        const selected = p.id === currentId;
        return (
          <Press
            key={p.id}
            role="button"
            aria-current={selected ? 'true' : undefined}
            aria-label={rail ? p.name : undefined}
            onPress={() => {
              s.setProject(p.id);
              onNavigate?.();
            }}
            ring="inner"
            style={(state) => [rowLook(t, false, rail)(state), { height: rail ? 44 : 34 }]}
          >
            {({ hovered, focusVisible }) => (
              <>
                <View style={{ width: 20, alignItems: 'center' }}>
                  <Dot color={projectIdentity(p.identity)} size={selected ? 10 : 8} />
                </View>
                {rail ? null : (
                  <>
                    <Text
                      variant="footnote"
                      weight={selected ? '600' : '400'}
                      tone={selected ? 'primary' : 'muted'}
                      style={{ flex: 1 }}
                      numberOfLines={1}
                      autoDirection
                    >
                      {p.name}
                    </Text>
                    <Text variant="caption" tone="muted" lang="en">
                      {p.code}
                    </Text>
                  </>
                )}
                <Tip label={p.name} show={rail && (hovered || focusVisible)} />
              </>
            )}
          </Press>
        );
      })}
      {!rail && archived.length > 0 ? (
        <Press
          role="button"
          aria-expanded={showArchived}
          onPress={() => setShowArchived((v) => !v)}
          ring="inner"
          style={(state) => [rowLook(t, false, rail)(state), { height: 34 }]}
        >
          <View style={{ width: 20, alignItems: 'center' }}>
            <Icon icon={showArchived ? CaretDownIcon : CaretRightIcon} size={12} color={t.c.inkMuted} />
          </View>
          <Text variant="footnote" tone="muted" style={{ flex: 1 }}>
            {`${t.m.archive.switcher.archived} (${formatNumber(t.locale, archived.length)})`}
          </Text>
        </Press>
      ) : null}
      {creates && rail ? <NewProjectButton rail onNavigate={onNavigate} /> : null}
      {hidden > 0 && onExpand ? (
        <Press
          role="button"
          aria-label={pluralise(t.locale, t.m.shell.moreProjects, hidden)}
          onPress={onExpand}
          ring="inner"
          style={(state) => [rowLook(t, false, rail)(state), { height: 44 }]}
        >
          {({ hovered, focusVisible }) => (
            <>
              <View style={{ width: 20, alignItems: 'center' }}>
                <Text variant="caption" weight="600" tone="muted" tabular>
                  {`+${formatNumber(t.locale, hidden)}`}
                </Text>
              </View>
              <Tip label={pluralise(t.locale, t.m.shell.moreProjects, hidden)} show={hovered || focusVisible} />
            </>
          )}
        </Press>
      ) : null}
    </View>
  );
}

/**
 * The floating sidebar (docs/design-system.md section 8.2): the organisation, search, the person's
 * spaces with the sub-pages of the open ones, Deputy, their projects, the appearance switch and the
 * account. Folds to a rail of the spaces, each with its name under its icon.
 */
export function Sidebar({
  rail = false,
  onToggleRail,
  onNavigate,
}: {
  rail?: boolean;
  onToggleRail?: () => void;
  onNavigate?: () => void;
}) {
  const t = useTheme();
  const place = useCurrentPlace();
  const { spaces } = useNav();
  const badges = useNavBadges();
  const open = useOpenSpaces(place.space);
  const inOrganisation = useInOrganisation();
  const inKnowledge = useInKnowledge();
  const outside = inOrganisation || inKnowledge;
  const marker = useNavMarker(rail && !outside && place.space && spaces.some((s) => s.key === place.space) ? place.space : null, 'y');
  const width = rail ? RAIL_WIDTH : SIDEBAR_WIDTH;
  const edgeHit = t.touch ? 44 : 28;
  // The middle fades out at an end that still hides rows, so a heading the foot cuts reads as more below.
  const fade = useScrollFade({ horizontal: false });
  // Deputy sits in the navigation below the spaces, as it sits among the tabs on a phone. In the full
  // sidebar it is held under the scrolling spaces, so Plan's many sub-pages never push it under the
  // fade at the foot: the spaces scroll above it, and it is always whole.
  const deputy = (
    <View style={{ marginTop: rail ? space[2] : 0 }}>
      <DeputyRow rail={rail} />
    </View>
  );
  const links = (
    // Measured unfolded too: a box that is given its onLayout only later, on folding, is never measured on the web, and the mark would have no track.
    <View role="navigation" aria-label={t.m.nav.mainNavigation} style={{ gap: 2 }} onLayout={marker.onTrackLayout}>
      {inOrganisation ? (
        // Outside any project: the area is the current place, and no project's space or Deputy is offered from it.
        <OrganisationPlace rail={rail} onNavigate={onNavigate} />
      ) : inKnowledge ? null : (
        <>
          {rail ? <NavMarkerFill marker={marker} radius={radius.m - 2} /> : null}
          {spaces.map((item) =>
            rail ? (
              <RailSpace key={item.key} item={item} marker={marker} badges={badges} onNavigate={onNavigate} />
            ) : (
              <SpaceGroup key={item.key} item={item} open={open.isOpen(item.key)} onToggle={() => open.toggle(item.key)} badges={badges} onNavigate={onNavigate} />
            ),
          )}
          {rail ? deputy : null}
        </>
      )}
      {inOrganisation ? null : (
        <View style={{ marginTop: inKnowledge ? 0 : rail ? space[2] : space[3], paddingTop: inKnowledge ? 0 : rail ? space[2] : space[3], borderTopWidth: inKnowledge ? 0 : 1, borderTopColor: t.c.cardEdge }}>
          <KnowledgeRow rail={rail} onNavigate={onNavigate} />
        </View>
      )}
    </View>
  );
  return (
    <Material
      variant="floating"
      level={3}
      borderRadius={radius.xl}
      style={[
        { flex: 1, width },
        web({
          transitionProperty: 'width',
          transitionDuration: t.prefs.reduceMotion ? '0ms' : '260ms',
          transitionTimingFunction: 'cubic-bezier(.2,.8,.2,1)',
        }),
      ]}
    >
      <View
        style={{
          flex: 1,
          paddingHorizontal: rail ? space[1] : space[3],
          paddingTop: space[4],
          paddingBottom: space[3],
          gap: rail ? space[3] : space[4],
        }}
      >
        <OrgHeader rail={rail} />
        <SearchRow rail={rail} />
        {rail ? (
          <>
            {/* The spaces can outgrow a short window (a tablet on its side), so they scroll. */}
            <ScrollView style={{ flexGrow: 0, flexShrink: 1, minHeight: 0 }} showsVerticalScrollIndicator={false}>
              {links}
            </ScrollView>
            <ProjectRows rail onNavigate={onNavigate} onExpand={onToggleRail} />
            <View style={{ flex: 1 }} />
          </>
        ) : (
          // The spaces with their sub-pages, Deputy and the projects scroll as one, so an open space with
          // many sub-pages never squeezes the projects to a cut heading; the appearance switch and the
          // account stay in place at the foot.
          <>
            <ScrollView style={[{ flex: 1, minHeight: 0 }, fade.style]} contentContainerStyle={{ gap: space[4] }} showsVerticalScrollIndicator={false} {...fade.props}>
              {links}
              <ProjectRows rail={false} onNavigate={onNavigate} />
            </ScrollView>
            {inOrganisation || inKnowledge ? null : deputy}
          </>
        )}
        <Switch
          label={t.m.shell.darkAppearance}
          icon={MoonIcon}
          compact={rail}
          value={t.appearance === 'dark'}
          onChange={(dark) => t.setAppearancePref(dark ? 'dark' : 'light')}
        />
        <View
          style={{
            height: 1,
            backgroundColor: t.c.cardEdge,
            marginHorizontal: rail ? space[2] : 0,
          }}
        />
        <AccountMenu variant={rail ? 'rail' : 'card'} />
      </View>
      {onToggleRail ? (
        <Press
          role="button"
          aria-label={rail ? t.m.shell.expandSidebar : t.m.shell.collapseSidebar}
          aria-expanded={!rail}
          aria-keyshortcuts="Meta+Backslash Control+Backslash"
          onPress={onToggleRail}
          // The round button stays 28 wide; on a touch screen the area that takes the tap around it is a fingertip wide (UX-53).
          style={{
            position: 'absolute',
            top: space[5] + 6 - (edgeHit - 28) / 2,
            end: -14 - (edgeHit - 28) / 2,
            width: edgeHit,
            height: edgeHit,
            borderRadius: edgeHit / 2,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {({ hovered, focusVisible }) => (
            <>
              <View
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: hovered ? t.c.button : t.c.card,
                  borderWidth: 1,
                  borderColor: t.c.cardEdge,
                  boxShadow: '0 2px 8px rgba(0,0,0,0.16)',
                }}
              >
                <View style={{ transform: [{ rotate: rail ? '180deg' : '0deg' }] }}>
                  <Icon icon={CaretLeftIcon} size={14} weight="bold" directional color={hovered ? t.c.onButton : t.c.ink} />
                </View>
              </View>
              <Tooltip label={rail ? t.m.shell.expandSidebar : t.m.shell.collapseSidebar} shortcut="Meta+Backslash Control+Backslash" show={hovered || focusVisible} />
            </>
          )}
        </Press>
      ) : null}
    </Material>
  );
}
