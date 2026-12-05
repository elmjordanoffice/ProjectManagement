import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import type { OrgRole, ProjectRole } from '@almodeer/domain';
import type { AppRouterOutputs as Outputs } from '@almodeer/server/router';
import { authClient } from '../lib/auth';
import { local } from '../lib/local';
import { clearLocalData } from '../lib/query';
import { setRequestOrg, useTRPC } from '../lib/trpc';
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
  setProject: (id: string) => void;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<Session | null>(null);

/** Marks that the person has just signed in, so the language and appearance they chose are kept. */
export function markJustSignedIn(): void {
  local.set('justSignedIn', '1');
}

function pickOrg(me: Me): Organisation {
  const stored = local.get('org');
  return (
    me.organisations.find((o) => o.id === stored) ??
    me.organisations.find((o) => o.kind === 'company') ??
    me.organisations[0]!
  );
}

export function SessionProvider({ me, children }: { me: Me; children: ReactNode }) {
  const trpc = useTRPC();
  const qc = useQueryClient();
  const router = useRouter();
  const theme = useTheme();
  const org = useMemo(() => pickOrg(me), [me]);
  // Requests carry the organisation from the first render, before any query runs.
  setRequestOrg(org.id);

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

  const projectsQuery = useQuery(trpc.projects.list.queryOptions());
  const projects = useMemo(() => projectsQuery.data ?? [], [projectsQuery.data]);
  const storedProject = local.get(`project:${org.id}`);
  const project = projects.find((p) => p.id === storedProject) ?? projects[0] ?? null;

  const setOrg = useCallback(
    (id: string) => {
      if (id === org.id) return;
      local.set('org', id);
      setRequestOrg(id);
      // Answers belong to one organisation: drop everything but the person's own account.
      qc.removeQueries({ predicate: (q) => JSON.stringify(q.queryKey[0]) !== JSON.stringify(['me', 'get']) });
      void qc.invalidateQueries(trpc.me.get.queryFilter());
      router.replace('/');
    },
    [org.id, qc, router, trpc],
  );

  const setProject = useCallback(
    (id: string) => {
      local.set(`project:${org.id}`, id);
      void qc.invalidateQueries(trpc.projects.list.queryFilter());
      router.replace('/');
    },
    [org.id, qc, router, trpc],
  );

  const signOut = useCallback(async () => {
    await authClient.signOut();
    setRequestOrg(null);
    await clearLocalData();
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
