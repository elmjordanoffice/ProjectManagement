import { useId, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { usePathname } from 'expo-router';
import { CHROME_MAX_FONT_SCALE, identityFor, partyColor, radius, space } from '@almodeer/tokens';
import { formatNumber, pluralise } from '@almodeer/i18n';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import {
  Badge,
  Description,
  Dot,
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
  type IconComponent,
  type PressRef,
  type PressState,
} from '../ui';
import { CaretLeftIcon, CaretUpDownIcon, MagnifyingGlassIcon, MoonIcon } from '../ui/icons';
import { AccountMenu } from './AccountMenu';
import { useNavBadges, type NavBadge } from './badges';
import { sectionFor, useNav } from './nav';
import { useShell } from './ShellContext';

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

/** A small dot at an icon's top corner: in the rail, the page has something waiting. Its count is in the row's name. */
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

/**
 * A navigation row: icon and label with any badge beside it; in the rail, the icon with its name
 * under it and a dot for a badge. Touch screens cannot hover, so the rail never hides the page
 * names behind a tooltip. The row is named by the page's name alone, and a badge's meaning is read
 * after it ("4 waiting for your decision"), so the count is never a bare number.
 */
function NavRow({
  icon,
  label,
  href,
  selected,
  badge,
  rail,
  onNavigate,
}: {
  icon: IconComponent;
  label: string;
  href: string;
  selected: boolean;
  badge?: NavBadge;
  rail: boolean;
  onNavigate?: () => void;
}) {
  const t = useTheme();
  const describedBy = useId();
  const glyph = <Icon icon={icon} size={20} weight={selected ? 'fill' : 'regular'} color={selected ? t.c.onAccent : t.c.inkMuted} />;
  const look = rowLook(t, selected, false);
  return (
    <PressLink
      href={href}
      onPress={onNavigate}
      aria-current={selected ? 'page' : undefined}
      {...domProps({ 'aria-describedby': badge ? describedBy : undefined })}
      // A blue ring inside the orange row would be hard to see, so the current row's ring sits outside it.
      ring={selected ? 'outer' : 'inner'}
      style={
        rail
          ? (state: PressState) => [
              look(state),
              { flexDirection: 'column', justifyContent: 'center', gap: 2, height: undefined, minHeight: 48, paddingHorizontal: 2, paddingVertical: space[1] + 2, borderRadius: radius.m - 2 },
            ]
          : look
      }
    >
      {rail ? (
        <>
          <View>
            {glyph}
            {badge ? <BadgeDot strong={badge.strong} /> : null}
          </View>
          <Text
            variant="caption"
            weight={selected ? '600' : '500'}
            tone={selected ? 'onAccent' : 'muted'}
            align="center"
            numberOfLines={2}
            maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
            style={{ alignSelf: 'stretch' }}
          >
            {label}
          </Text>
        </>
      ) : (
        <>
          {glyph}
          <Text variant="body" weight={selected ? '600' : '500'} tone={selected ? 'onAccent' : 'primary'} style={{ flex: 1 }} numberOfLines={1}>
            {label}
          </Text>
          {badge ? (
            <View aria-hidden>
              <Badge count={badge.count} strong={badge.strong} />
            </View>
          ) : null}
        </>
      )}
      {badge ? <Description id={describedBy}>{badge.label}</Description> : null}
    </PressLink>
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
              <View style={{ flexDirection: 'row', gap: 2 }}>
                <Kbd>{MOD_KEY}</Kbd>
                <Kbd>K</Kbd>
              </View>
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

function ProjectRows({ rail, onNavigate, onExpand }: { rail: boolean; onNavigate?: () => void; onExpand?: () => void }) {
  const t = useTheme();
  const s = useSession();
  if (s.projects.length === 0) return null;
  // The rail keeps its tooltips inside the sidebar, so it cannot scroll: it shows the first few
  // projects, always including the current one, and a button that opens the full list.
  let shown = s.projects;
  if (rail && s.projects.length > RAIL_PROJECTS) {
    shown = s.projects.slice(0, RAIL_PROJECTS);
    const current = s.projects.find((p) => p.id === s.project?.id);
    if (current && !shown.includes(current)) shown = [...shown.slice(0, RAIL_PROJECTS - 1), current];
  }
  const hidden = s.projects.length - shown.length;
  return (
    <View style={{ gap: 2 }}>
      <SectionLabel rail={rail}>{t.m.shell.projects}</SectionLabel>
      {shown.map((p) => {
        const selected = p.id === s.project?.id;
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
                  <Dot color={identityFor(p.id)} size={selected ? 10 : 8} />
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
 * The floating sidebar: the organisation, search, the pages this person's role is offered in its
 * order with a badge where something needs their action, their projects, the appearance switch
 * and the account. Collapses to a rail of icons, each with its page's name.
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
  const section = sectionFor(usePathname());
  const nav = useNav();
  const badges = useNavBadges();
  const width = rail ? RAIL_WIDTH : SIDEBAR_WIDTH;
  const edgeHit = t.touch ? 44 : 28;
  const links = (
    <View role="navigation" aria-label={t.m.nav.mainNavigation} style={{ gap: 2 }}>
      <SectionLabel rail={rail}>{t.m.nav.projectSections}</SectionLabel>
      {nav.pages.map((item) => (
        <NavRow
          key={item.key}
          icon={item.icon}
          label={item.label(t.m)}
          href={item.href}
          selected={item.key === section}
          rail={rail}
          onNavigate={onNavigate}
          badge={badges[item.key]}
        />
      ))}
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
          // With a name under each icon, the pages can outgrow a short window (a tablet on its side), so they scroll.
          <ScrollView style={{ flexGrow: 0, flexShrink: 1, minHeight: 0 }} showsVerticalScrollIndicator={false}>
            {links}
          </ScrollView>
        ) : (
          links
        )}
        {rail ? (
          <>
            <ProjectRows rail onNavigate={onNavigate} onExpand={onToggleRail} />
            <View style={{ flex: 1 }} />
          </>
        ) : (
          // A long project list scrolls here, so the appearance switch and the account stay in place.
          <ScrollView style={{ flex: 1, minHeight: 0 }} showsVerticalScrollIndicator={false}>
            <ProjectRows rail={false} onNavigate={onNavigate} />
          </ScrollView>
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
