import { useId, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { runsProject } from '@almodeer/domain';
import { interpolate } from '@almodeer/i18n';
import { CHROME_MAX_FONT_SCALE, glass, motion, radius, space } from '@almodeer/tokens';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Description, Icon, MenuItem, MenuSection, Popover, Press, PressLink, Spinner, Text, domProps, web, type BarAction, type PressRef } from '../ui';
import { CaretDownIcon, CaretLeftIcon, MagnifyingGlassIcon } from '../ui/icons';
import { AccountMenu } from './AccountMenu';
import { isLanding, phoneParent, type SpaceNav } from './navOrder';
import { PAGES, SPACE_LOOK, useCurrentPlace, useNav } from './nav';
import { useShell } from './ShellContext';

/** The height of an iOS navigation bar, under the status bar. */
export const NAV_BAR_HEIGHT = 44;

/** A button at the bar's trailing end: its icon alone, or its name as text, tinted with the accent. */
function BarButton({ action }: { action: BarAction }) {
  const t = useTheme();
  const anchor = useRef<PressRef>(null);
  const [open, setOpen] = useState(false);
  const describedBy = useId();
  const tint = t.c.accentInk;
  const menu = action.menu;
  const busy = !!action.busy;
  return (
    <>
      <Press
        ref={anchor}
        role="button"
        // An icon alone needs a name; a text button is named by its text.
        aria-label={action.icon ? action.label : undefined}
        // While what it started is still running, a second press would start it again.
        aria-busy={busy || undefined}
        disabled={busy}
        aria-haspopup={menu ? 'menu' : undefined}
        aria-expanded={menu ? open : undefined}
        {...domProps({ 'aria-describedby': menu ? describedBy : undefined })}
        onPress={() => (menu ? setOpen(true) : action.onPress?.())}
        ring="inner"
        style={({ pressed }) => ({
          minWidth: 44,
          height: 44,
          paddingHorizontal: action.icon ? 0 : space[2],
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: space[1],
          borderRadius: radius.pill,
          opacity: pressed ? 0.5 : 1,
        })}
      >
        <View style={{ opacity: busy ? 0 : 1 }}>
          {action.icon ? (
            <Icon icon={action.icon} size={24} color={tint} />
          ) : (
            <Text variant="body" maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE} numberOfLines={1} style={{ color: tint, maxWidth: 180 }}>
              {action.label}
            </Text>
          )}
        </View>
        {busy ? (
          <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
            <Spinner color={tint} />
          </View>
        ) : null}
        {menu ? <Icon icon={CaretDownIcon} size={14} weight="bold" color={tint} /> : null}
        {menu ? <Description id={describedBy}>{t.m.nav.views}</Description> : null}
      </Press>
      {menu ? (
        <Popover open={open} onClose={() => setOpen(false)} anchor={anchor} label={t.m.nav.views}>
          <View role="menu" aria-label={t.m.nav.views}>
            <MenuSection>
              {menu.map((choice) => (
                <MenuItem
                  key={choice.key}
                  label={choice.label}
                  checked={!!choice.checked}
                  onPress={() => {
                    setOpen(false);
                    choice.onPress();
                  }}
                />
              ))}
            </MenuSection>
          </View>
        </Popover>
      ) : null}
    </>
  );
}

/**
 * The title with each of its numbers, and each name set apart in another direction, held whole. Where the
 * title is cut short, the browser cuts it at the line's end edge, letter by letter, so a cut that falls in a
 * number would leave part of it to be read as another: "10 March" cut to "1…", and in Arabic, where that edge
 * meets the number's first digit, «10 مارس» cut to «0…». An English name in an Arabic title meets that edge
 * with its first letters, so «… إلى Qamar Health Cluster» was cut to «…luster»: held whole, it is shown entire
 * or left out, and the title is cut at the end of its reading order.
 */
function wholeNumbers(title: string): ReactNode[] {
  return title.split(/(\u2068[^\u2068\u2069]*\u2069|\d+(?:[.,:/]\d+)*)/).map((part, i) =>
    i % 2 === 1 ? (
      <Text key={i} variant="headline" tone="inherit" maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE} style={web({ display: 'inline-block' })}>
        {part}
      </Text>
    ) : (
      part
    ),
  );
}

/** The least room the small title keeps in the bar before the back button gives up its words. */
const TITLE_ROOM = 120;
/** The back button with its chevron alone. */
const CHEVRON_ONLY = 36;

/**
 * The phone's navigation bar, as iOS draws it (docs/redesign.md section 4, as the owner revised it):
 * over the page's large title, the back button at the leading edge on a pushed screen ("‹ Plan",
 * mirrored in Arabic) and the page's buttons at the trailing edge, tinted with the accent: search on
 * a space's own screen, and the person's account on Today. Once the large title has scrolled under
 * it, the bar turns to glass with the title small in its middle; where the buttons leave it too little
 * room there, it moves off centre into the room between them, and is cut short within that room,
 * never drawn over them. Where even that is too little, the back button keeps its chevron alone,
 * still named for the page it returns to. It is the screen's banner, before the page in reading and focus order, so its back button and
 * main action come first.
 */
export function NavBar({ collapsed, title, actions }: { collapsed: boolean; title: string | undefined; actions: BarAction[] }) {
  const t = useTheme();
  const shell = useShell();
  const place = useCurrentPlace();
  const nav = useNav();
  const { projectRole } = useSession();
  const spaces: SpaceNav[] = nav.spaces.map((s) => ({ key: s.key, href: s.href, home: s.home, pages: s.pages.map((p) => p.key) }));
  const parent = phoneParent(place.pathname, spaces, runsProject(projectRole));
  const back = parent
    ? parent.kind === 'space'
      ? SPACE_LOOK[parent.space].label(t.m)
      : parent.kind === 'organisation'
        ? parent.page
          ? t.m.projects.organisation.pages[parent.page]
          : t.m.projects.organisation.title
        : parent.kind === 'knowledge'
          ? t.m.knowledge.title
          : parent.kind === 'rowless'
            ? t.m.rehearsal.title
            : PAGES[parent.section].label(t.m)
    : null;
  // A space's own screen: its tab leads here.
  const own = !parent && nav.spaces.some((s) => s.href === place.pathname);
  const solid = t.prefs.reduceTransparency || t.prefs.moreContrast;
  const fade = { transitionProperty: 'opacity', transitionDuration: `${t.prefs.reduceMotion ? 0 : motion.quick.duration}ms` };
  // The bar's width and the room each end's buttons take, as drawn, so the small title sits between them.
  const [bar, setBar] = useState(0);
  const [lead, setLead] = useState(0);
  const [trail, setTrail] = useState(0);
  const gap = space[3];
  const shown = !!title && collapsed;
  // The small title sits in the bar's middle while it has its room there; else it moves off centre into
  // the room between the buttons; and only where that is still too little does the back button give up
  // its words for its chevron alone.
  const centred = Math.max(lead, trail) + gap;
  const between = (leading: number) => bar - (leading + gap) - (trail + gap);
  const chevronOnly = !!(parent && back) && shown && bar > 0 && bar - 2 * centred < TITLE_ROOM && between(lead) < TITLE_ROOM;
  const insets =
    bar - 2 * centred >= TITLE_ROOM ? { start: centred, end: centred } : { start: (chevronOnly ? CHEVRON_ONLY : lead) + gap, end: trail + gap };
  return (
    <View role="banner" style={{ position: 'absolute', top: 0, start: 0, end: 0, height: NAV_BAR_HEIGHT, zIndex: 5 }} onLayout={(e) => setBar(Math.floor(e.nativeEvent.layout.width))}>
      {/* The glass appears once content scrolls beneath the bar; until then the bar is the page's own top. */}
      <View
        aria-hidden
        style={[
          {
            position: 'absolute',
            inset: 0,
            opacity: collapsed ? 1 : 0,
            backgroundColor: solid ? t.c.raised : glass.tint[t.appearance],
            borderBottomWidth: 0.5,
            borderBottomColor: t.c.line,
          },
          web({ ...fade, backdropFilter: solid ? undefined : `blur(${glass.blur}px) saturate(${glass.saturate}%)`, WebkitBackdropFilter: solid ? undefined : `blur(${glass.blur}px) saturate(${glass.saturate}%)` }),
        ]}
      />
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space[2] }}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', minWidth: 0 }}>
          {parent && back ? (
            <PressLink
              href={parent.href}
              aria-label={interpolate(t.m.nav.back, { page: back })}
              ring="inner"
              onLayout={(e) => {
                // Measured with its words only, so the chevron alone does not set the room they need.
                if (!chevronOnly) setLead(Math.ceil(e.nativeEvent.layout.width));
              }}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 2, height: 44, paddingEnd: chevronOnly ? 0 : space[2], borderRadius: radius.pill, opacity: pressed ? 0.5 : 1, maxWidth: '100%' })}
            >
              <Icon icon={CaretLeftIcon} size={24} weight="bold" directional color={t.c.accentInk} />
              {chevronOnly ? null : (
                <Text variant="body" numberOfLines={1} maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE} style={{ color: t.c.accentInk, flexShrink: 1 }}>
                  {back}
                </Text>
              )}
            </PressLink>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center' }} onLayout={(e) => setTrail(Math.ceil(e.nativeEvent.layout.width))}>
          {actions.map((a) => (
            <BarButton key={a.key} action={a} />
          ))}
          {own ? <BarButton action={{ key: 'search', label: t.m.nav.search, icon: MagnifyingGlassIcon, onPress: shell.openPalette }} /> : null}
          {isLanding(place.pathname) ? <AccountMenu variant="rail" /> : null}
        </View>
      </View>
      {/* The page's title, small in the middle once its large title has scrolled away. The large title is the heading; this repeats it for the eye only. */}
      <View aria-hidden pointerEvents="none" style={[{ position: 'absolute', top: 0, bottom: 0, ...insets, alignItems: 'center', justifyContent: 'center', opacity: collapsed ? 1 : 0 }, web(fade)]}>
        {/* In its own direction, so an English title on an Arabic page loses its end to the ellipsis, never its start. */}
        <Text variant="headline" numberOfLines={1} maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE} autoDirection>
          {wholeNumbers(title ?? '')}
        </Text>
      </View>
    </View>
  );
}
