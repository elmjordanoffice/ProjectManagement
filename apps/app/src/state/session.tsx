import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import type { OrgRole, ProjectRole } from '@almodeer/domain/roles';
import { heldProjects } from '@almodeer/domain/today';
import type { AppRouterOutputs as Outputs } from '@almodeer/server/router';
import { allowVibration } from '../kit/vibrate';
import { signOutOnServer } from '../lib/auth';
import { lastProject, lastScope, theirOrg } from '../lib/choice';
import { kept, keptKey } from '../lib/kept';
import { actIn, clearLocalData } from '../lib/query';
import { tab } from '../lib/tab';
import { openOrg, setRequestOrg, useTRPC } from '../lib/trpc';
import { justSignedIn } from '../lib/wayIn';
import { Launch } from '../shell/Launch';
import { landingFor, todayHref, type TodayFacts, type TodayScope } from '../shell/navOrder';
import { useTheme } from '../theme/ThemeProvider';

export type Me = NonNullable<Outputs['me']['get']>;
export type ProjectSummary = Outputs['projects']['list'][number];
export type Organisation = Me['organisations'][number];

export interface Session {
  me: Me;
  org: Organisation;
  orgRole: OrgRole;
  /** Opens another organisation, on its first page or at the address `to`. */
  setOrg: (id: string, to?: Href) => void;
  projects: ProjectSummary[];
  projectsLoading: boolean;
  /** The projects couldn't be read, with why and the way to read them again. Until then nobody knows whether the person has any: `projects` is empty, which says nothing. */
  projectsFailed: { error: unknown; retry: () => void } | null;
  project: ProjectSummary | null;
  projectRole: ProjectRole | null;
  /**
   * Makes a project the current one and opens its Today, scoping Today to it; or, with `stay`, keeps the
   * page open (a page that already shows that project, or a line of All my projects that opens a page of
   * its project) and Today's scope as it was.
   */
  setProject: (id: string, opts?: { stay?: boolean }) => void;
  /**
   * The projects that count towards All my projects, those the person holds a role on that are not
   * archived, whether it is offered (two or more), and whether they are sponsor on every one of them
   * (docs/one-today.md section 3; decisions E132 and E134).
   */
  held: { projects: ProjectSummary[]; offered: boolean; sponsorOnly: boolean };
  /** Today's scope: the tab's own, which opens on the one last chosen on this device in the organisation; All my projects the first time (docs/one-today.md section 4.2). Only Today reads it. */
  todayScope: TodayScope;
  /** Where Today opens: in its scope, for the project open (navOrder's todayHref). */
  todayHref: string;
  /** Chooses All my projects and opens it; the project open stays as it was (docs/one-today.md section 4.1). */
  chooseAllProjects: () => void;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<Session | null>(null);

/** How long signing out waits for the server. After that it is finished later (`lib/auth.ts`), and this device forgets the person all the same. */
const SIGN_OUT_MS = 3000;

/** Ends the session on the server and forgets everything this device kept for the person. Every tab hears of it and goes to sign-in (`app/(app)/_layout.tsx`). */
export async function endSession(): Promise<void> {
  await Promise.race([signOutOnServer().catch(() => undefined), new Promise((late) => setTimeout(late, SIGN_OUT_MS))]);
  setRequestOrg(null);
  await clearLocalData({ signedOut: true });
}

/** The organisation to open: the one chosen last, else the first company, else the personal one. */
function pickOrg(me: Me, chosen: string | null): Organisation {
  return (
    me.organisations.find((o) => o.id === chosen) ??
    me.organisations.find((o) => o.kind === 'company') ??
    me.organisations[0]!
  );
}

export function SessionProvider({ me, children }: { me: Me; children: ReactNode }) {
  const trpc = useTRPC();
  const theme = useTheme();
  // The choice is held in state as well as on the device, so choosing re-renders at once. A
  // refetched account that has not changed keeps the same object, so nothing derived from it
  // alone would ever see a new choice.
  const userId = me.user.id;
  const [chosenOrg, setChosenOrg] = useState(() => tab.get(HERE.org(userId)) ?? kept.get(theirOrg(userId)));
  const org = useMemo(() => pickOrg(me, chosenOrg), [me, chosenOrg]);
  // Pages open only once this tab's requests act in the organisation and the answers it holds are
  // that organisation's (actIn). Choosing one does both at once. Opening the app, even with answers
  // already kept for this organisation, or falling back when the chosen one is no longer open to
  // the person, does them here, before anything is shown.
  const [actingFor, setActingFor] = useState<string | null>(null);
  useLayoutEffect(() => {
    if (actingFor === org.id) return;
    actIn(org.id);
    setActingFor(org.id);
  }, [actingFor, org.id]);
  const chooseOrg = useCallback(
    (id: string) => {
      kept.set(theirOrg(userId), id);
      // Forgets the old organisation's answers before anything is asked in the new one.
      actIn(id);
      setActingFor(id);
      setChosenOrg(id);
    },
    [userId],
  );

  useEffect(() => tab.set(HERE.org(userId), org.id), [userId, org.id]);
  useEffect(() => allowVibration(me.user.vibration), [me.user.vibration]);

  const savePrefs = useMutation(trpc.me.updatePreferences.mutationOptions());
  const synced = useRef(false);
  useEffect(() => {
    if (synced.current || !me.user) return;
    synced.current = true;
    if (justSignedIn()) {
      savePrefs.mutate({ locale: theme.locale, appearance: theme.appearancePref });
    } else {
      if (me.user.locale !== theme.locale) theme.setLocale(me.user.locale);
      if (me.user.appearance !== theme.appearancePref) theme.setAppearancePref(me.user.appearance);
    }
  }, [me.user, savePrefs, theme]);

  // Later changes are saved to the account so they follow the person to other devices.
  const last = useRef({ locale: theme.locale, appearance: theme.appearancePref });
  useEffect(() => {
    if (!synced.current) return;
    if (last.current.locale === theme.locale && last.current.appearance === theme.appearancePref) return;
    last.current = { locale: theme.locale, appearance: theme.appearancePref };
    savePrefs.mutate({ locale: theme.locale, appearance: theme.appearancePref });
  }, [theme.locale, theme.appearancePref, savePrefs]);

  if (actingFor !== org.id) return <Launch />;
  return (
    <OrgSession me={me} org={org} chooseOrg={chooseOrg}>
      {children}
    </OrgSession>
  );
}

/** What the tab holds to itself (`lib/tab.ts`): its organisation, and what it has open in each. */
const HERE = { org: (userId: string) => keptKey(userId, 'here', 'org'), choices: (userId: string) => keptKey(userId, 'here', 'choices') };

/** The project open in an organisation, and Today's scope there. */
interface Choice {
  project: string | null;
  scope: TodayScope;
}

/** What the person last chose there on this device, in whichever tab. */
const lastChosen = (userId: string, orgId: string): Choice => ({ project: kept.get(lastProject(userId, orgId)), scope: kept.get(lastScope(userId, orgId)) === 'project' ? 'project' : 'all' });

/**
 * This tab's own choices, by organisation. It opens on what was chosen last on this device and keeps to that: what is chosen in
 * another tab is for the tabs opened after it, since a form that stands open here saves into the project this tab is on. A tab
 * that is loaded again finds its own choices.
 */
function useChoice(userId: string, orgId: string): [Choice, (change: Partial<Choice>) => void] {
  const [chosen, setChosen] = useState<Record<string, Choice>>(() => {
    const was = tab.get(HERE.choices(userId));
    return was === null ? { [orgId]: lastChosen(userId, orgId) } : (JSON.parse(was) as Record<string, Choice>);
  });
  useEffect(() => tab.set(HERE.choices(userId), JSON.stringify(chosen)), [userId, chosen]);
  const here = chosen[orgId] ?? lastChosen(userId, orgId);
  if (!chosen[orgId]) setChosen({ ...chosen, [orgId]: here });
  const choose = useCallback((change: Partial<Choice>) => setChosen((all) => ({ ...all, [orgId]: { ...(all[orgId] ?? lastChosen(userId, orgId)), ...change } })), [userId, orgId]);
  return [here, choose];
}

/** The session inside one organisation: its projects, and the one open. */
function OrgSession({ me, org, chooseOrg, children }: { me: Me; org: Organisation; chooseOrg: (id: string) => void; children: ReactNode }) {
  const trpc = useTRPC();
  const router = useRouter();
  const [chosen, choose] = useChoice(me.user.id, org.id);
  const projectsQuery = useQuery(trpc.projects.list.queryOptions());
  const projects = useMemo(() => projectsQuery.data ?? [], [projectsQuery.data]);
  const { refetch } = projectsQuery;
  const failure = projectsQuery.data ? null : projectsQuery.error;
  const projectsFailed = useMemo(() => failure && { error: failure, retry: () => void refetch() }, [failure, refetch]);
  const project = projects.find((p) => p.id === chosen.project) ?? projects[0] ?? null;
  // Opened on the first of them, for want of a choice, it stays on that one too when another comes to stand before it.
  if (project && chosen.project === null) choose({ project: project.id });
  const held = useMemo(() => {
    const h = heldProjects(projects);
    return { projects: h.held, offered: h.offered, sponsorOnly: h.offered && h.sponsorOnly };
  }, [projects]);
  const todayScope = chosen.scope;
  const keepScope = useCallback(
    (scope: TodayScope) => {
      kept.set(lastScope(me.user.id, org.id), scope);
      choose({ scope });
    },
    [me.user.id, org.id, choose],
  );
  const facts = useMemo<TodayFacts>(() => ({ offered: held.offered, scope: todayScope, sponsorOnly: held.sponsorOnly }), [held, todayScope]);

  const setOrg = useCallback(
    (id: string, to: Href = '/') => {
      // Whichever is open at the press, also of a message that was said in another.
      if (id === openOrg()) return;
      chooseOrg(id);
      router.replace(to);
    },
    [chooseOrg, router],
  );

  const setProject = useCallback(
    (id: string, opts?: { stay?: boolean }) => {
      kept.set(lastProject(me.user.id, org.id), id);
      choose({ project: id });
      if (opts?.stay) return;
      // A project chosen opens on its Today, in the role held there, and Today is scoped to it; the organisation's leaders land on the portfolio only on signing in.
      keepScope('project');
      router.replace(landingFor(projects.find((p) => p.id === id)?.myRole ?? null, null, { ...facts, scope: 'project' }, id));
    },
    [me.user.id, org.id, router, projects, choose, keepScope, facts],
  );

  const chooseAllProjects = useCallback(() => {
    keepScope('all');
    router.replace(todayHref(project?.myRole ?? null, { ...facts, scope: 'all' }, project?.id ?? null) as Href);
  }, [keepScope, router, project, facts]);

  const value = useMemo<Session>(
    () => ({
      me,
      org,
      orgRole: org.role,
      setOrg,
      projects,
      projectsLoading: projectsQuery.isPending,
      projectsFailed,
      project,
      projectRole: project?.myRole ?? null,
      setProject,
      held,
      todayScope,
      todayHref: todayHref(project?.myRole ?? null, facts, project?.id ?? null),
      chooseAllProjects,
      signOut: endSession,
    }),
    [me, org, setOrg, projects, projectsQuery.isPending, projectsFailed, project, setProject, held, todayScope, facts, chooseAllProjects],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

/**
 * A part of the page that acts on one of the person's projects other than the one open: a sheet
 * opened from a line of All my projects (docs/one-today.md section 4.3). Inside it every hook reads
 * that project and the role the person holds there; the project open, which Plan, Run and Report
 * show, does not change. A project the person no longer holds leaves the session as it is.
 */
export function InProject({ projectId, children }: { projectId: string | null; children: ReactNode }) {
  const outer = useSession();
  const project = projectId ? (outer.projects.find((p) => p.id === projectId) ?? null) : null;
  const value = useMemo<Session>(() => (project ? { ...outer, project, projectRole: project.myRole } : outer), [outer, project]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

/** The session, or null where nobody is signed in, as on a link that opens without an account. */
export const useSessionIfAny = (): Session | null => useContext(SessionContext);

export function useSession(): Session {
  const s = useContext(SessionContext);
  if (!s) throw new Error('useSession outside SessionProvider');
  return s;
}
