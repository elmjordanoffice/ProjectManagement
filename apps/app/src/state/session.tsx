import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import type { OrgRole, ProjectRole } from '@almodeer/domain';
import type { AppRouterOutputs as Outputs } from '@almodeer/server/router';
import { authClient } from '../lib/auth';
import { local } from '../lib/local';
import { actIn, clearLocalData } from '../lib/query';
import { setRequestOrg, useTRPC } from '../lib/trpc';
import { Launch } from '../shell/Launch';
import { landingFor } from '../shell/navOrder';
import { useTheme } from '../theme/ThemeProvider';

export type Me = NonNullable<Outputs['me']['get']>;
export type ProjectSummary = Outputs['projects']['list'][number];
export type Organisation = Me['organisations'][number];

export interface Session {
  me: Me;
  org: Organisation;
  orgRole: OrgRole;
  setOrg: (id: string) => void;
  projects: ProjectSummary[];
  projectsLoading: boolean;
  project: ProjectSummary | null;
  projectRole: ProjectRole | null;
  /** Makes a project the current one and opens Today, or, with `stay`, keeps the page open (a page that already shows that project). */
  setProject: (id: string, opts?: { stay?: boolean }) => void;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<Session | null>(null);

/** Marks that the person has just signed in, so the language and appearance they chose are kept. */
export function markJustSignedIn(): void {
  local.set('justSignedIn', '1');
}

/** Ends the session on the server and forgets everything this device kept for the person. */
export async function endSession(): Promise<void> {
  await authClient.signOut();
  setRequestOrg(null);
  await clearLocalData();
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
  const [chosenOrg, setChosenOrg] = useState(() => local.get('org'));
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
  const chooseOrg = useCallback((id: string) => {
    local.set('org', id);
    // Forgets the old organisation's answers before anything is asked in the new one.
    actIn(id);
    setActingFor(id);
    setChosenOrg(id);
  }, []);

  const savePrefs = useMutation(trpc.me.updatePreferences.mutationOptions());
  const synced = useRef(false);
  useEffect(() => {
    if (synced.current || !me.user) return;
    synced.current = true;
    if (local.get('justSignedIn')) {
      local.set('justSignedIn', null);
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

/** The session inside one organisation: its projects, and the one open. */
function OrgSession({ me, org, chooseOrg, children }: { me: Me; org: Organisation; chooseOrg: (id: string) => void; children: ReactNode }) {
  const trpc = useTRPC();
  const router = useRouter();
  const [chosenProjects, setChosenProjects] = useState<Record<string, string>>({});
  const projectsQuery = useQuery(trpc.projects.list.queryOptions());
  const projects = useMemo(() => projectsQuery.data ?? [], [projectsQuery.data]);
  const storedProject = chosenProjects[org.id] ?? local.get(`project:${org.id}`);
  const project = projects.find((p) => p.id === storedProject) ?? projects[0] ?? null;

  const setOrg = useCallback(
    (id: string) => {
      if (id === org.id) return;
      chooseOrg(id);
      router.replace('/');
    },
    [org.id, chooseOrg, router],
  );

  const setProject = useCallback(
    (id: string, opts?: { stay?: boolean }) => {
      local.set(`project:${org.id}`, id);
      setChosenProjects((chosen) => ({ ...chosen, [org.id]: id }));
      // A project chosen opens on its Today, in the role held there; the organisation's leaders land on the portfolio only on signing in.
      if (!opts?.stay) router.replace(landingFor(projects.find((p) => p.id === id)?.myRole ?? null));
    },
    [org.id, router, projects],
  );

  const signOut = useCallback(async () => {
    await endSession();
    router.replace('/sign-in');
  }, [router]);

  const value = useMemo<Session>(
    () => ({
      me,
      org,
      orgRole: org.role,
      setOrg,
      projects,
      projectsLoading: projectsQuery.isPending,
      project,
      projectRole: project?.myRole ?? null,
      setProject,
      signOut,
    }),
    [me, org, setOrg, projects, projectsQuery.isPending, project, setProject, signOut],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const s = useContext(SessionContext);
  if (!s) throw new Error('useSession outside SessionProvider');
  return s;
}
