/**
 * The frame round every signed-in page (docs/ui/house-style.md section 11) with what this app puts in it: the person's spaces
 * and pages, their projects, their account, Deputy and search, and the sheets that open from anywhere.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import type { ScrollView } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useGlobalSearchParams, usePathname } from '../lib/here';
import { ARRIVES, Frame, NoConnection, opening, useLook, type KeptFold, type Opened } from '../kit';
import { pressed } from '../kit/pressed';
import { local } from '../lib/local';
import { useOnline } from '../lib/query';
import { unkept } from '../lib/renew';
import { useTRPC } from '../lib/trpc';
import { PersonSheetHost, PersonSheetProvider } from '../people/PersonSheet';
import { PlanActionsProvider } from '../plan/actions';
import { TaskSheetProvider } from '../plan/TaskSheet';
import { UndoProvider } from '../state/history';
import { useSession } from '../state/session';
import { useGoesWithProject } from '../state/usePlace';
import { SendsWaiting } from '../task/SendsWaiting';
import { ReadOnlyContext, isWeb } from '../ui';
import { Account } from './Account';
import { Deputy } from './Deputy';
import { PAGE_HREF, useInOrganisation } from './nav';
import { PageRoom } from './Pages';
import { AboutPanel, AddDecision, AddRisk, ShortcutsPanel, usePartsAhead } from './parts';
import { Projects } from './Projects';
import { Search } from './Search';
import { ShellContext, type ShellControls } from './ShellContext';
import { usePagesAhead } from './ahead';
import { SearchEverywhere } from './everywhere';
import { useByPath } from './useByPath';
import { useDeputyWork } from './useDeputyWork';
import { useFrameFacts } from './useFrameFacts';
import { useNoteVisits } from './useLastPages';

const FOLD = 'sidebar';

/** The person's own fold, as this device keeps it. */
function useKeptFold(): [KeptFold | null, (fold: KeptFold) => void] {
  const [fold, setFold] = useState<KeptFold | null>(() => {
    const was = local.get(FOLD);
    return was === 'rail' || was === 'open' ? was : null;
  });
  return [
    fold,
    useCallback((to: KeptFold) => {
      local.set(FOLD, to);
      setFold(to);
    }, []),
  ];
}

/** What stands open over the page. A desktop keeps Deputy's panel open from page to page, and a new visit starts with it shut: it covers the end of the page, which nobody asked for yet. */
function useStanding() {
  const { layout } = useLook();
  const [now, setNow] = useState(ARRIVES);
  const latest = useRef(now);
  const open = useCallback(
    (what: Opened) => {
      latest.current = opening(latest.current, what, layout);
      setNow(latest.current);
    },
    [layout],
  );
  return { ...now, open };
}

/** "?" (or the Arabic "؟") lists every shortcut, unless it is being typed into a field or something is open over the page, or the person turned such keys off. */
function useHelpKey(on: boolean, show: () => void): void {
  useEffect(() => {
    if (!isWeb || !on) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.key !== '?' && e.key !== '؟') || e.metaKey || e.ctrlKey || e.altKey) return;
      const at = e.target as HTMLElement | null;
      const typing = !!at && (at.tagName === 'INPUT' || at.tagName === 'TEXTAREA' || at.isContentEditable);
      if (typing || document.querySelector('[aria-modal="true"]')) return;
      // One panel takes another's place, but not by a single key where words stand in it that are kept nowhere.
      if (document.querySelector('[role="dialog"]') && unkept()) return;
      e.preventDefault();
      pressed.byKey();
      show();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [on, show]);
}

/** Over the plan and the workload, which fill the window, Escape puts Deputy away from anywhere, unless something over it takes the key first. */
function useEscape(on: boolean, close: () => void): void {
  useEffect(() => {
    if (!isWeb || !on) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('[aria-modal="true"]')) close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [on, close]);
}

export function Shell({ children }: { children: ReactNode }) {
  const { m } = useLook();
  const { me, project } = useSession();
  const inOrganisation = useInOrganisation();
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const [sheet, setSheet] = useState<'about' | 'how' | 'shortcuts' | 'risk' | 'decision' | null>(null);
  const shut = () => setSheet(null);
  const showHelp = useCallback(() => setSheet('shortcuts'), []);
  useGoesWithProject(useCallback(() => setSheet((open) => (open === 'risk' || open === 'decision' ? null : open)), []));
  // Search and Deputy stand in the frame, which is inside what gives a page its way to them.
  const frame = useRef<(what: Opened) => void>(() => undefined);
  const toDeputy = () => {
    shut();
    frame.current('deputy');
  };
  const controls = useMemo<ShellControls>(
    () => ({
      openAbout: () => setSheet('about'),
      openShortcuts: showHelp,
      openSearch: () => frame.current('search'),
      scrollPage: (y, animated = true) => scroller.current?.scrollTo({ y, animated }),
    }),
    [showHelp],
  );
  useHelpKey(me.user.oneKeyShortcuts, showHelp);
  return (
    <ShellContext.Provider value={controls}>
      <ReadOnlyContext.Provider value={!!project?.archivedOn && !inOrganisation}>
        <UndoProvider keys>
          <PlanActionsProvider>
            <PersonSheetProvider>
              <TaskSheetProvider>
                <Framed scroller={scroller} frame={frame} onAdd={setSheet} onHow={() => setSheet('how')}>
                  {children}
                </Framed>
                {/* Asked for in Deputy's panel it takes that one's place, and leads back to it. */}
                <AboutPanel open={sheet === 'about' || sheet === 'how'} back={sheet === 'how' ? { words: m.deputy.title, onPress: toDeputy } : undefined} onClose={shut} />
                {sheet === 'shortcuts' ? <ShortcutsPanel open onClose={shut} /> : null}
                {sheet === 'risk' ? <AddRisk onClose={shut} /> : null}
                {sheet === 'decision' ? <AddDecision onClose={shut} /> : null}
                <PersonSheetHost />
                <SendsWaiting />
              </TaskSheetProvider>
            </PersonSheetProvider>
          </PlanActionsProvider>
        </UndoProvider>
      </ReadOnlyContext.Provider>
    </ShellContext.Provider>
  );
}

function Framed({ scroller, frame, onAdd, onHow, children }: { scroller: { current: ComponentRef<typeof ScrollView> | null }; frame: RefObject<(what: Opened) => void>; onAdd: (what: 'risk' | 'decision') => void; onHow: () => void; children: ReactNode }) {
  const { layout } = useLook();
  const trpc = useTRPC();
  const online = useOnline();
  const pathname = usePathname();
  const { view } = useGlobalSearchParams<{ view?: string }>();
  const [fold, keepFold] = useKeptFold();
  const { over, deputy, open } = useStanding();
  const [question, setQuestion] = useState<string | null>(null);
  const [sought, setSought] = useState<string | null>(null);
  const work = useDeputyWork();
  const facts = useFrameFacts(work.waiting);
  const byPath = useByPath();
  // From a phone's bar every space is one press away; beside a desktop's page, the pages of its own space are.
  const own = facts.spaces.find((space) => space.id === facts.here.space);
  const pagesOf = (space: (typeof facts.spaces)[number]) => space.pages.flatMap(({ href }) => href ?? []);
  const likely = layout === 'phone' || !own ? facts.spaces.map((space) => space.href) : pagesOf(own);
  // From Today the late days go along to the Schedule (`between.tsx`), so it is there before the first way to it is pressed.
  const crossed = own?.id === 'today' && facts.spaces.some((space) => pagesOf(space).includes(PAGE_HREF.schedule)) ? [PAGE_HREF.schedule] : [];
  usePagesAhead([...crossed, ...likely], usePartsAhead());
  const asks = useQuery(trpc.ask.offered.queryOptions()).data?.offered === true;

  const beside = deputy && facts.deputy !== null && layout === 'desktop';
  const fills = pathname === PAGE_HREF.schedule || (pathname === PAGE_HREF.tasks && view === 'workload');
  const close = useCallback(() => open(null), [open]);
  useEscape(beside && fills && !over, close);

  const openAnew = useCallback(
    (what: Opened) => {
      setQuestion(null);
      setSought(null);
      open(what);
    },
    [open],
  );
  useEffect(() => {
    frame.current = openAnew;
  }, [frame, openAnew]);
  useNoteVisits();
  const ask = useCallback(
    (words: string) => {
      setQuestion(words);
      open('search');
    },
    [open],
  );
  const everywhere = useCallback(
    (words: string) => {
      setQuestion(null);
      setSought(words);
      open('search');
    },
    [open],
  );
  return (
    <Frame
      facts={facts}
      kept={fold}
      onKept={keepFold}
      opened={over ?? (deputy && facts.deputy ? 'deputy' : null)}
      beside={beside}
      onOpen={openAnew}
      byPath={byPath}
      notice={online ? null : <NoConnection />}
      scroller={scroller}
      projects={<Projects onClose={close} />}
      account={<Account onClose={close} />}
      deputy={<Deputy work={work} page={facts.here.page} onAsk={asks ? ask : null} onHow={onHow} onClose={close} />}
      search={<Search first={question} sought={sought} onAdd={onAdd} onClose={close} />}
    >
      <SearchEverywhere.Provider value={everywhere}>
        <PageRoom scroller={scroller} beside={beside && !fills}>
          {children}
        </PageRoom>
      </SearchEverywhere.Provider>
    </Frame>
  );
}
