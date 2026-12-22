import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGlobalSearchParams, usePathname } from 'expo-router';
import { radius, space } from '@almodeer/tokens';
import { local } from '../lib/local';
import { useOnline } from '../lib/query';
import { ORG_PAGE_HREF } from '../organisation/pages';
import { inKnowledge } from '../knowledge/place';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { PlanActionsProvider } from '../plan/actions';
import { TaskSheetProvider } from '../plan/TaskSheet';
import { ArchivedBanner } from '../archive/ArchivedBanner';
import { PersonSheetHost, PersonSheetProvider } from '../people/PersonSheet';
import { BarActionsContext, Canvas, OfflineBanner, PageSkeleton, PageTitleContext, Press, ReadOnlyContext, Text, domProps, isWeb, useDocumentTitle, type BarAction } from '../ui';
import { AboutSheet } from './About';
import { CommandPalette } from './CommandPalette';
import { DeputyPanel, DeputySheet } from './Deputy';
import { isLanding, namesProjectOpen, PAGE_HREF, PAGES, SPACE_LOOK, sectionFor, useInOrganisation } from './nav';
import { spaceHomeOf } from './navOrder';
import { NAV_BAR_HEIGHT, NavBar } from './NavBar';
import { ShellContext, type ShellControls } from './ShellContext';
import { ShortcutsSheet } from './Shortcuts';
import { NewProjectSheet } from '../newProject/NewProjectSheet';
import { Sidebar } from './Sidebar';
import { SpacePages } from './SpacePages';
import { ContextSwitcher } from './Switchers';
import { TAB_BAR_HEIGHT, TabBar } from './TabBar';

/** The one column every list and working page sits in on a wide screen (UX-61). */
const PAGE_WIDTH = 1320;

/**
 * A page made for reading is narrower: a plan of the plan set with its second opinion beside it, a
 * meeting brief, and a contract. It starts at the column's edge, like every other page.
 */
function readingWidth(pathname: string): number | null {
  if (pathname.startsWith(`${PAGE_HREF.plans}/`)) return 1240;
  if (pathname.startsWith(`${PAGE_HREF.today}/brief/`)) return 960;
  if (pathname.startsWith(`${PAGE_HREF.documents}/`) && pathname !== `${PAGE_HREF.documents}/review`) return 1080;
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

/** How far a page scrolls before its large title has gone under the phone's navigation bar. */
const LARGE_TITLE_GONE = 40;

/**
 * The frame around every signed-in screen, on the lit canvas, with the four spaces as its
 * navigation (docs/design-system.md section 8). Desktop: the floating sidebar (which folds to a
 * rail), the page, and the Deputy panel. Tablet: the labelled rail, which opens over the page, the
 * current space's sub-page row, and Deputy as a sheet. Phone: as an iOS app, each screen under its
 * own navigation bar with a large title that collapses as the page scrolls, and the tab bar of
 * spaces with Deputy beside it; a space's pages are listed on its home.
 */
export function Shell({ children }: { children: ReactNode }) {
  const t = useTheme();
  const session = useSession();
  const inOrganisation = useInOrganisation();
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
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  // The buttons pages put in the phone's navigation bar, by the page part that put them there.
  const [barActions, setBarActions] = useState<Record<string, BarAction[]>>({});
  const [collapsed, setCollapsed] = useState(false);
  const putInBar = useCallback(
    (owner: string, actions: BarAction[] | null) =>
      setBarActions((was) => {
        if (!actions && !(owner in was)) return was;
        const next = { ...was };
        if (actions) next[owner] = actions;
        else delete next[owner];
        return next;
      }),
    [],
  );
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
      openNewProject: () => setNewProjectOpen(true),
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
  const home = spaceHomeOf(pathname);
  const sectionName = current
    ? PAGES[current].label(t.m)
    : home
      ? SPACE_LOOK[home].label(t.m)
      : accountSettings
        ? t.m.settings.title
        : pathname === '/settings/project'
          ? t.m.projectSettings.title
          : pathname === '/organisation' || pathname.startsWith('/organisation/')
            ? t.m.projects.organisation.title
            : inKnowledge(pathname)
              ? t.m.knowledge.title
              : pathname === '/projects/new'
              ? t.m.projects.newProject.title
              : undefined;
  // A section's own page is titled by the section, as the navigation names it. A page inside a
  // section (a document, a brief, a plan) by its heading, once it has one.
  const inside = current !== null && pathname !== PAGES[current].href;
  // The person's own settings, the organisation's pages and a new project belong to no open project.
  // Knowledge is the organisation's, outside any project, too (docs/knowledge-and-archive.md section 3.1).
  const outsideProject = accountSettings || pathname === '/organisation' || pathname.startsWith('/organisation/') || inKnowledge(pathname) || pathname === '/projects/new';
  useDocumentTitle(inside ? (pageName ?? sectionName) : sectionName, outsideProject ? undefined : session.project?.name, t.m.common.appName);

  // A new page starts at its top, with its large title showing, and the tablet sidebar closes once you have chosen.
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
    setCollapsed(false);
    setTabletSidebar(false);
  }, [pathname]);

  const phone = t.layout === 'phone';
  // The page's side margin on desktop is the plan's too, so titles start at one place on a laptop (UX-61).
  const margin = phone ? space[4] : t.layout === 'tablet' ? space[6] : space[8];
  // The plan fills the window and scrolls inside its own grid and timeline.
  const fullBleed = !phone && pathname === PAGE_HREF.schedule;
  // Every other page sits in one column; a page made for reading is narrower but starts at the same edge.
  const pageWidth = readingWidth(pathname) ?? PAGE_WIDTH;
  // On the full-width working pages, the plan and the workload, Deputy opens over the page instead of
  // pushing it aside, so the timeline and the weeks keep their width (UX-47).
  const deputyOver = t.layout === 'desktop' && (fullBleed || (pathname === PAGE_HREF.tasks && search.view === 'workload'));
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

  // Pages hand their heading up for the document title (usePageTitle), and on a phone their buttons, which the navigation bar shows.
  // A page waits for the person's projects: until then their role on the open project is unknown, and a page that
  // offers itself by role would send them elsewhere before it is known (a deep link to a register opened Plan's home).
  const page = (
    <PageTitleContext.Provider value={setPageName}>
      <BarActionsContext.Provider value={phone ? putInBar : null}>{session.projectsLoading ? <PageSkeleton rows={3} /> : children}</BarActionsContext.Provider>
    </PageTitleContext.Provider>
  );
  const tabBarTop = insets.bottom + space[2] + TAB_BAR_HEIGHT;
  // The bar's small title: Today is named as its tab is; another page by its heading, or by its name.
  const barTitle = isLanding(pathname) ? SPACE_LOOK.today.label(t.m) : (pageName ?? sectionName);
  const main = fullBleed ? (
    <View
      role="main"
      nativeID="main"
      {...domProps({ id: 'main', tabIndex: -1 })}
      style={{ flex: 1, minWidth: 0, minHeight: 0, paddingHorizontal: inset, paddingBottom: space[3] }}
    >
      <ArchivedBanner />
      {page}
    </View>
  ) : (
    <View role="main" nativeID="main" {...domProps({ id: 'main', tabIndex: -1 })} style={{ flex: 1, minWidth: 0 }}>
      <ScrollView
        ref={scroll}
        // On a phone the large title collapses into the navigation bar once it has scrolled under it.
        onScroll={phone ? (e) => setCollapsed(e.nativeEvent.contentOffset.y > LARGE_TITLE_GONE) : undefined}
        scrollEventThrottle={16}
        contentContainerStyle={{
          paddingHorizontal: margin,
          paddingTop: phone ? NAV_BAR_HEIGHT : space[4],
          // On a phone the last row scrolls clear of the tab bar.
          paddingBottom: phone ? tabBarTop + space[8] : space[16],
        }}
      >
        <View
          style={{ width: '100%', maxWidth: PAGE_WIDTH, alignSelf: 'center' }}
          // Measured on the page itself, so a scroll bar's width is taken into account too.
          onLayout={(e) => setColumnStart(Math.round(e.nativeEvent.layout.x))}
        >
          {/*
            On a phone the project's name, which opens the projects and organisations to switch to, sits over Today's large title,
            and over Organisation → Projects where an owner or admin with no project lands in Today's place (docs/delivery-and-agile.md section 4.7).
            For a person with two or more projects it sits over the homes of Plan, Run and Report too, so a space's home is never in doubt
            about which project it shows (docs/one-today.md section 4.4).
          */}
          {phone && (namesProjectOpen(pathname, session.held.offered) || (!session.projectsLoading && !session.project && pathname === ORG_PAGE_HREF.projects)) ? <ContextSwitcher variant="line" /> : null}
          <View style={{ width: '100%', maxWidth: pageWidth, alignSelf: 'flex-start' }}>
            <ArchivedBanner />
            {page}
          </View>
        </View>
      </ScrollView>
    </View>
  );
  // Deputy lives in the sidebar and the rail, so the toolbar holds the project's name alone (docs/design-system.md section 8.2).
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
    </View>
  );
  // The current space's sub-pages under the toolbar: always on a tablet, and on a desktop while the
  // sidebar is folded to the rail, because the open sidebar lists them.
  const pagesRow = <SpacePages inset={{ start: inset, end: margin }} style={{ paddingBottom: space[2] }} />;

  return (
    <ShellContext.Provider value={controls}>
      <ReadOnlyContext.Provider value={!!session.project?.archivedOn && !inOrganisation}>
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
                  {rail ? pagesRow : null}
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
                  {pagesRow}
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
                {/* The navigation bar comes before the page, so its back button and main action are reached first; it is drawn over the page's top. */}
                <NavBar collapsed={collapsed} title={barTitle} actions={Object.values(barActions).flat()} />
                {main}
                <TabBar />
                <DeputySheet open={deputyOpen} onClose={toggleDeputy} />
              </View>
            )}
            <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
            <AboutSheet open={aboutOpen} onClose={() => setAboutOpen(false)} />
            {shortcutsOpen ? <ShortcutsSheet open onClose={() => setShortcutsOpen(false)} /> : null}
            <NewProjectSheet open={newProjectOpen} onClose={() => setNewProjectOpen(false)} />
            <PersonSheetHost />
          </View>
          </TaskSheetProvider>
        </PersonSheetProvider>
      </PlanActionsProvider>
      </ReadOnlyContext.Provider>
    </ShellContext.Provider>
  );
}
