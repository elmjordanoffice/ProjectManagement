/**
 * Every page as it stands in the frame. A page of the new look says its name (`useInFrame`) and lays itself out: it gets the
 * whole width. Any other keeps the column it was made for, which starts where the sidebar or the rail leaves off.
 */
import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { ScrollView, View, type ViewStyle } from 'react-native';
import { Redirect, usePathname, type Href } from 'expo-router';
import { newProjectPageWords } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { ArchivedBanner, useArchivedLine } from '../archive/ArchivedBanner';
import { Ground, NotLoaded, UnderTheBar, useClearOfHead, useKeptClear, useLook, usePageInFrame, useTabBarTop, useUnderBar } from '../kit';
import { inKnowledge } from '../knowledge/place';
import { ORGANISATION_HOME, orgPageOf } from '../organisation/pages';
import { useSession } from '../state/session';
import { BarActionsContext, PageSkeleton, PageTitleContext, useDocumentTitle, web, type BarAction } from '../ui';
import { stayHere, useComing, usePageCode } from './ahead';
import { Coming } from './Coming';
import { PageMissing } from './Missing';
import { PAGE_HREF, PAGES, sectionFor, SPACE_LOOK, useAllProjectsShown } from './nav';
import { inOrganisation, LANDING, needsProject, NEW_PROJECT, outsideProjects, spaceHomeOf } from './navOrder';
import { ACTIONS, PageActions } from './PageActions';
import { usePagePlace } from './usePlaces';

/** The one column every list and working page sits in on a wide screen (UX-61). */
const PAGE_WIDTH = 1320;
/** From this width Deputy's panel stands beside a page of the old look, which makes room for it; narrower, it stands over the page's end. */
const ROOM_FOR_PANEL = 1280;
const PANEL_ROOM = 456;

/** A page made for reading is narrower: a meeting brief, and a file kept in the archive. */
function readingWidth(pathname: string): number {
  if (pathname.startsWith(`${PAGE_HREF.today}/brief/`)) return 960;
  if (pathname.startsWith(`${PAGE_HREF.documents}/`)) return 1080;
  return PAGE_WIDTH;
}

/** The window's title: the page's own name, or what the navigation calls the place, and the project it belongs to. */
function useTitle(name: string | null, back: string | undefined): void {
  const { locale, m } = useLook();
  const { project } = useSession();
  const pathname = usePathname();
  const section = sectionFor(pathname);
  const home = spaceHomeOf(pathname);
  const organisation = inOrganisation(pathname);
  const area = orgPageOf(pathname);
  const all = useAllProjectsShown();
  // All of the person's projects, their own settings, the organisation's pages, Knowledge and a new project belong to no open project.
  const outside = all || pathname === '/settings' || organisation || inKnowledge(pathname) || pathname === NEW_PROJECT;
  const place = section
    ? PAGES[section].label(m)
    : home
      ? SPACE_LOOK[home].label(m)
      : pathname === '/settings' || pathname === '/settings/project'
        ? m.settings.title
        : organisation
          ? area
            ? m.projects.organisation.pages[area]
            : m.projects.organisation.title
          : inKnowledge(pathname)
            ? m.knowledge.title
            : pathname === NEW_PROJECT
              ? newProjectPageWords(locale).title
              : undefined;
  // A section's own page is titled as the navigation names it; a page inside one, or in none, by its own name, once it has one. A page behind
  // a section's own is at the same address with more after it, and its way back says so: Planning, behind Stages. The organisation's pages
  // are named the same way: Projects, and a project behind it by its name.
  const inside = section ? pathname !== PAGES[section].href || back?.split('?')[0] === pathname : organisation && !area && pathname !== ORGANISATION_HOME;
  useDocumentTitle(all ? m.todayAll.allProjects : inside ? (name ?? place) : (place ?? name), outside ? undefined : project?.name, m.common.appName);
}

export function PageHost({ scroller, beside, children }: {
  /** Whatever scrolls the page, shared with the frame. */
  scroller: RefObject<ComponentRef<typeof ScrollView> | null>;
  /** Deputy's panel stands open on a desktop. */
  beside: boolean;
  children: ReactNode;
}) {
  const { appearance, columns, layout, window } = useLook();
  const tabBar = useTabBarTop();
  const { project, projectsFailed, projectsLoading } = useSession();
  const pathname = usePathname();
  const coming = useComing(pathname);
  const code = usePageCode(pathname);
  const told = usePageInFrame();
  const archived = useArchivedLine() !== null;
  const host = useRef<ComponentRef<typeof ScrollView>>(null);
  const [name, setName] = useState<string | null>(null);
  // The buttons a page hands over on a phone, by the part of the page that put them there.
  const [actions, setActions] = useState<Record<string, BarAction[]>>({});
  const put = useCallback(
    (owner: string, given: BarAction[] | null) =>
      setActions((all) => {
        if (!given && !(owner in all)) return all;
        const { [owner]: _, ...rest } = all;
        return given ? { ...all, [owner]: given } : rest;
      }),
    [],
  );
  useTitle(told?.name ?? name, told?.back?.href);
  usePagePlace(scroller, project?.id);
  // A page of the new look scrolls itself; the rest are scrolled here.
  useEffect(() => {
    if (!told && !scroller.current) scroller.current = host.current;
  }, [told, scroller]);

  const phone = layout === 'phone';
  const buttons = phone && !told ? Object.values(actions).flat() : [];
  // A page of the old look starts clear of a phone's bar here, and of its own buttons where it has them; both stand over it once it scrolls.
  const head = useClearOfHead(!told);
  const kept = useKeptClear();
  const under = useUnderBar();
  // The plan fills the window and scrolls inside its own grid and timeline.
  const fills = !phone && pathname === PAGE_HREF.schedule;
  const whole: ViewStyle = { flex: 1, minHeight: 0 };
  const room: ViewStyle = {
    paddingStart: phone ? space[4] : columns.start,
    paddingEnd: phone ? space[4] : beside && !fills && window.width >= ROOM_FOR_PANEL ? PANEL_ROOM : layout === 'tablet' ? space[6] : space[8],
    paddingTop: phone ? head + (buttons.length ? ACTIONS : 0) + space[2] : space[8],
    // The last row of a phone's page scrolls clear of its tab bar.
    paddingBottom: phone ? tabBar + space[8] : fills ? space[3] : space[16],
  };
  const ground = told || appearance === 'dark' ? 'paper' : 'quiet';
  return (
    <Ground of={ground} style={whole}>
      <PageActions actions={buttons} top={head} />
      <ScrollView
        ref={host}
        style={told || fills ? web({ overflow: 'hidden' }) : kept}
        contentContainerStyle={told ? whole : fills ? [whole, room] : room}
      >
        <View style={told || fills ? whole : { width: '100%', maxWidth: PAGE_WIDTH }}>
          {/* Over a page of the new look, which scrolls itself, the archive's line stands still, so both start under the bar. */}
          <UnderTheBar
            held={!!told && archived}
            still={
              told && archived ? (
                <View style={{ paddingStart: columns.start, paddingEnd: columns.end }}>
                  <ArchivedBanner />
                </View>
              ) : null
            }
            add={buttons.length ? ACTIONS : 0}
          >
            {told ? null : <ArchivedBanner />}
            <View style={told || fills ? whole : { width: '100%', maxWidth: readingWidth(pathname) }}>
              <PageTitleContext.Provider value={setName}>
                <BarActionsContext.Provider value={phone ? put : null}>
                  {/* A page waits for the person's projects: until then their role is unknown, and a page that offers itself by role would send them elsewhere. */}
                  {projectsLoading ? (
                    <PageSkeleton rows={3} />
                  ) : projectsFailed && !outsideProjects(pathname) ? (
                    // Nobody is told that they have no project, or sent elsewhere for it, because the list didn't come.
                    <NotLoaded error={projectsFailed.error} onRetry={projectsFailed.retry} />
                  ) : !project && needsProject(pathname) ? (
                    <Redirect href={LANDING as Href} />
                  ) : code.there ? (
                    children
                  ) : code.lost ? (
                    <PageMissing lost={code.lost} onRetry={code.again} />
                  ) : null}
                </BarActionsContext.Provider>
              </PageTitleContext.Provider>
            </View>
          </UnderTheBar>
        </View>
      </ScrollView>
      {coming && !projectsLoading ? <Coming over={host} of={ground} room={{ ...room, paddingTop: phone ? under + space[2] : space[8] }} onBack={coming === 'press' ? stayHere : null} /> : null}
    </Ground>
  );
}
