import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGlobalSearchParams, usePathname } from 'expo-router';
import { pluralise } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { local } from '../lib/local';
import { useOnline } from '../lib/query';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { PlanActionsProvider } from '../plan/actions';
import { TaskSheetProvider } from '../plan/TaskSheet';
import { PersonSheetHost, PersonSheetProvider } from '../people/PersonSheet';
import { Badge, Canvas, DeputyStone, Description, GlowFrame, IconButton, Kbd, OfflineBanner, PageTitleContext, Press, Text, domProps, isWeb, useDocumentTitle } from '../ui';
import { MagnifyingGlassIcon } from '../ui/icons';
import { AboutSheet } from './About';
import { AccountMenu } from './AccountMenu';
import { CommandPalette } from './CommandPalette';
import { DeputyPanel, DeputySheet } from './Deputy';
import { useDeputyWork } from './useDeputyWork';
import { PAGES, sectionFor } from './nav';
import { ShellContext, useShell, type ShellControls } from './ShellContext';
import { ShortcutsSheet } from './Shortcuts';
import { MOD_KEY, Sidebar } from './Sidebar';
import { ContextSwitcher } from './Switchers';
import { TAB_BAR_HEIGHT, TabBar } from './TabBar';

/** The one column every list and working page sits in on a wide screen (UX-61). */
const PAGE_WIDTH = 1320;

/**
 * A page made for reading is narrower: a plan of the plan set with its second opinion beside it, a
 * meeting brief, and a contract. It starts at the column's edge, like every other page.
 */
function readingWidth(pathname: string): number | null {
  if (pathname.startsWith('/plans/')) return 1240;
  if (pathname.startsWith('/overview/brief/')) return 960;
  if (pathname.startsWith('/documents/') && pathname !== '/documents/review') return 1080;
  return null;
}

/** Moves keyboard focus past the navigation to the page itself. First stop for keyboard users. */
function SkipLink() {
  const t = useTheme();
  const [focused, setFocused] = useState(false);
  if (!isWeb) return null;
  return (
    <Press
      role="link"
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onPress={() => document.getElementById('main')?.focus()}
      style={{
        position: 'absolute',
        top: space[2],
        start: space[2],
        zIndex: 10,
        paddingHorizontal: space[4],
        paddingVertical: space[2],
        borderRadius: radius.pill,
        backgroundColor: t.c.button,
        opacity: focused ? 1 : 0,
        transform: [{ translateY: focused ? 0 : -80 }],
      }}
    >
      <Text variant="body" weight="600" tone="onButton">
        {t.m.nav.skipToContent}
      </Text>
    </Press>
  );
}

/** Opens Deputy; a count shows only when something Deputy prepared waits for the person (UX-16). */
function DeputyToggle() {
  const t = useTheme();
  const shell = useShell();
  const { waiting } = useDeputyWork();
  return (
    <Press
      role="button"
      aria-expanded={shell.deputyOpen}
      aria-keyshortcuts="Meta+J Control+J"
      {...domProps({ 'aria-describedby': waiting > 0 ? 'deputy-waiting' : undefined })}
      onPress={shell.toggleDeputy}
      pressScale
      style={({ hovered }) => ({
        borderRadius: radius.pill,
        boxShadow: `0 6px 20px rgba(255,95,26,${hovered ? 0.32 : 0.18})`,
      })}
    >
      <GlowFrame
        radius={20}
        fill={t.c.card}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space[2],
          height: 37,
          paddingHorizontal: space[4],
        }}
      >
        <DeputyStone size={16} />
        <Text variant="footnote" weight="600">
          {t.m.nav.deputy}
        </Text>
        {waiting > 0 ? <Badge count={waiting} strong /> : null}
        {t.layout === 'desktop' ? (
          <View style={{ flexDirection: 'row', gap: 2 }}>
            <Kbd>{MOD_KEY}</Kbd>
            <Kbd>J</Kbd>
          </View>
        ) : null}
      </GlowFrame>
      {waiting > 0 ? <Description id="deputy-waiting">{pluralise(t.locale, t.m.deputy.badge, waiting)}</Description> : null}
    </Press>
  );
}

/**
 * The frame around every signed-in screen, on the lit canvas. Desktop: the floating sidebar (which
 * folds to a rail), the page, and the Deputy panel. Tablet: the rail, which opens over the page,
 * and Deputy as a sheet. Phone: a top bar and the floating tab bar.
 */
export function Shell({ children }: { children: ReactNode }) {
  const t = useTheme();
  const session = useSession();
  const insets = useSafeAreaInsets();
  const online = useOnline();
  const pathname = usePathname();
  const search = useGlobalSearchParams<{ view?: string }>();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [deputyOpen, setDeputyOpen] = useState(() => local.get('deputyPanel') === 'open');
  const [rail, setRail] = useState(() => local.get('sidebar') === 'rail');
  const [tabletSidebar, setTabletSidebar] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [pageName, setPageName] = useState<string | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const toggleDeputy = useCallback(() => {
    setDeputyOpen((open) => {
      if (t.layout === 'desktop') local.set('deputyPanel', open ? null : 'open');
      return !open;
    });
  }, [t.layout]);

  const toggleSidebar = useCallback(() => {
    if (t.layout === 'tablet') setTabletSidebar((v) => !v);
    else
      setRail((v) => {
        local.set('sidebar', v ? null : 'rail');
        return !v;
      });
  }, [t.layout]);

  const controls = useMemo<ShellControls>(
    () => ({
      openPalette: () => setPaletteOpen(true),
      deputyOpen,
      toggleDeputy,
      openAbout: () => setAboutOpen(true),
      openShortcuts: () => setShortcutsOpen(true),
      scrollPage: (y, animated = true) => scroll.current?.scrollTo({ y, animated }),
    }),
    [deputyOpen, toggleDeputy],
  );

  useEffect(() => {
    if (!isWeb) return;
    const onKey = (e: KeyboardEvent) => {
      // "?" (or the Arabic "؟") lists every shortcut, unless it is being typed into a field or another panel is open.
      if ((e.key === '?' || e.key === '؟') && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const target = e.target as HTMLElement | null;
        const typing = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
        if (!typing && !document.querySelector('[aria-modal="true"]')) {
          e.preventDefault();
          setShortcutsOpen(true);
        }
        return;
      }
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (key === 'j') {
        e.preventDefault();
        toggleDeputy();
      } else if (key === '\\') {
        e.preventDefault();
        toggleSidebar();
      }
    };
    // Capture phase, so shortcuts work while the cursor is in a text field.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [toggleDeputy, toggleSidebar]);

  const current = sectionFor(pathname);
  // The settings pages are not in the navigation; the person's own Settings belong to no project.
  const accountSettings = pathname === '/settings';
  const sectionName = current ? PAGES[current].label(t.m) : accountSettings ? t.m.settings.title : pathname === '/settings/project' ? t.m.projectSettings.title : undefined;
  // A section's own page is titled by the section, as the navigation names it. A page inside a
  // section (a document, a brief, a plan) by its heading, once it has one.
  const inside = current !== null && pathname !== PAGES[current].href;
  useDocumentTitle(inside ? (pageName ?? sectionName) : sectionName, accountSettings ? undefined : session.project?.name, t.m.common.appName);

  // A new page starts at its top, and the tablet sidebar closes once you have chosen.
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
    setTabletSidebar(false);
  }, [pathname]);

  const phone = t.layout === 'phone';
  // The page's side margin on desktop is the plan's too, so titles start at one place on a laptop (UX-61).
  const margin = phone ? space[4] : t.layout === 'tablet' ? space[6] : space[8];
  // The plan fills the window and scrolls inside its own grid and timeline.
  const fullBleed = !phone && (pathname === '/plan' || pathname.startsWith('/plan/'));
  // Every other page sits in one column; a page made for reading is narrower but starts at the same edge.
  const pageWidth = readingWidth(pathname) ?? PAGE_WIDTH;
  // On the full-width working pages, the plan and the workload, Deputy opens over the page instead of
  // pushing it aside, so the timeline and the weeks keep their width (UX-47).
  const deputyOver = t.layout === 'desktop' && (fullBleed || (pathname.startsWith('/tasks') && search.view === 'workload'));
  // Where the page's column starts, so the path line above the title starts there too.
  const [columnStart, setColumnStart] = useState<number>(margin);
  const inset = fullBleed ? (t.layout === 'tablet' ? space[4] : margin) : columnStart;

  useEffect(() => {
    if (!isWeb || !deputyOpen || !deputyOver) return;
    // Over the page, Escape puts Deputy away, unless a dialog or menu above it takes the key first.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('[aria-modal="true"]')) return;
      toggleDeputy();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [deputyOpen, deputyOver, toggleDeputy]);

  // Pages hand their heading up for the document title (usePageTitle).
  const page = <PageTitleContext.Provider value={setPageName}>{children}</PageTitleContext.Provider>;
  const main = fullBleed ? (
    <View
      role="main"
      nativeID="main"
      {...domProps({ id: 'main', tabIndex: -1 })}
      style={{ flex: 1, minWidth: 0, minHeight: 0, paddingHorizontal: inset, paddingBottom: space[3] }}
    >
      {page}
    </View>
  ) : (
    <View role="main" nativeID="main" {...domProps({ id: 'main', tabIndex: -1 })} style={{ flex: 1, minWidth: 0 }}>
      <ScrollView
        ref={scroll}
        contentContainerStyle={{
          paddingHorizontal: margin,
          paddingTop: phone ? space[2] : space[4],
          paddingBottom: phone ? TAB_BAR_HEIGHT + insets.bottom + space[10] : space[16],
        }}
      >
        <View
          style={{ width: '100%', maxWidth: PAGE_WIDTH, alignSelf: 'center' }}
          // Measured on the page itself, so a scroll bar's width is taken into account too.
          onLayout={(e) => setColumnStart(Math.round(e.nativeEvent.layout.x))}
        >
          <View style={{ width: '100%', maxWidth: pageWidth, alignSelf: 'flex-start' }}>{page}</View>
        </View>
      </ScrollView>
    </View>
  );
  const toolbar = (start: ReactNode) => (
    <View
      style={{
        height: 60,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[2],
        paddingStart: inset,
        paddingEnd: space[6],
      }}
    >
      {start}
      {deputyOpen && t.layout === 'desktop' ? null : <DeputyToggle />}
    </View>
  );

  return (
    <ShellContext.Provider value={controls}>
      <PlanActionsProvider>
        <PersonSheetProvider>
          <TaskSheetProvider>
          <View style={{ flex: 1, backgroundColor: t.c.canvas, paddingTop: insets.top }}>
            <Canvas />
            <SkipLink />
            {online ? null : <OfflineBanner />}
            {t.layout === 'desktop' ? (
              <View style={{ flex: 1, flexDirection: 'row' }}>
                <View style={{ padding: space[3], paddingEnd: 0, zIndex: 2 }}>
                  <Sidebar rail={rail} onToggleRail={toggleSidebar} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  {toolbar(<ContextSwitcher variant="crumb" />)}
                  {main}
                </View>
                {deputyOpen ? (
                  <View style={deputyOver ? { position: 'absolute', top: 0, bottom: 0, end: 0, padding: space[3], zIndex: 3 } : { padding: space[3], paddingStart: 0 }}>
                    <DeputyPanel onClose={toggleDeputy} />
                  </View>
                ) : null}
              </View>
            ) : t.layout === 'tablet' ? (
              <View style={{ flex: 1, flexDirection: 'row' }}>
                <View style={{ padding: space[3], paddingEnd: 0, zIndex: 2 }}>
                  <Sidebar rail onToggleRail={toggleSidebar} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  {toolbar(<ContextSwitcher variant="crumb" />)}
                  {main}
                </View>
                {tabletSidebar ? (
                  <>
                    <Press
                      aria-hidden
                      tabIndex={-1}
                      onPress={() => setTabletSidebar(false)}
                      style={{
                        position: 'absolute',
                        inset: 0,
                        backgroundColor: t.c.scrim,
                        zIndex: 3,
                      }}
                    />
                    <View
                      style={{
                        position: 'absolute',
                        top: space[3],
                        bottom: space[3],
                        start: space[3],
                        zIndex: 4,
                      }}
                    >
                      <Sidebar onToggleRail={toggleSidebar} onNavigate={() => setTabletSidebar(false)} />
                    </View>
                  </>
                ) : null}
                <DeputySheet open={deputyOpen} onClose={toggleDeputy} />
              </View>
            ) : (
              <View style={{ flex: 1 }}>
                <View
                  style={{
                    height: 56,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space[1],
                    paddingHorizontal: space[4],
                  }}
                >
                  <ContextSwitcher />
                  <IconButton icon={MagnifyingGlassIcon} label={t.m.nav.search} onPress={controls.openPalette} />
                  <AccountMenu variant="compact" />
                </View>
                {main}
                <TabBar />
                <DeputySheet open={deputyOpen} onClose={toggleDeputy} />
              </View>
            )}
            <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
            <AboutSheet open={aboutOpen} onClose={() => setAboutOpen(false)} />
            {shortcutsOpen ? <ShortcutsSheet open onClose={() => setShortcutsOpen(false)} /> : null}
            <PersonSheetHost />
          </View>
          </TaskSheetProvider>
        </PersonSheetProvider>
      </PlanActionsProvider>
    </ShellContext.Provider>
  );
}
