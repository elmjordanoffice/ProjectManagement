import type { ReactNode } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { teamPageWords } from '@almodeer/i18n';
import { useLook, Views } from '../kit';
import { useToView } from '../lib/toView';
import { useRegisterReach } from '../registers/data';
import { managesRegisters, viewsOffered } from '../registers/views';
import { useSession } from '../state/session';

/** The team, who answers for what, and whoever else has a stake. */
type PeopleView = 'team' | 'duties' | 'stakeholders';
const HREF: Record<PeopleView, string> = { team: '/plan/team', duties: '/plan/team?view=responsibilities', stakeholders: '/plan/stakeholders' };

/** Who does what: for whoever keeps it, and for the team and the sponsor once there is any of it to read. */
export function useDutiesOffered(): { offered: boolean; /** Whether the address asks for it: what isn't known of it matters only then. */ asked: boolean; waits: boolean; failed: { error: unknown; retry: () => void } | null } {
  const { view } = useLocalSearchParams<{ view?: string }>();
  const { projectRole } = useSession();
  const reach = useRegisterReach();
  const mayRead = projectRole === 'team' || projectRole === 'sponsor';
  const unheard = mayRead && !reach.data;
  return {
    offered: managesRegisters(projectRole) || (mayRead && reach.data?.views.responsibilities === true),
    asked: view === 'responsibilities',
    waits: unheard && !reach.error,
    failed: unheard && reach.error ? { error: reach.error, retry: () => void reach.refetch() } : null,
  };
}

/** The views of People that the person is offered, each at an address of its own, and at the row's other end what the page does. */
export function PeopleViews({ shown, end }: { shown: PeopleView; end?: ReactNode }) {
  const { locale, m } = useLook();
  const show = useToView();
  const { projectRole } = useSession();
  const reach = useRegisterReach();
  const duties = useDutiesOffered().offered;
  const stakeholders = viewsOffered('stakeholders', projectRole, reach.data?.views ?? null).length > 0;
  const w = teamPageWords(locale, '').views;
  const of = [
    { id: 'team' as const, words: w.team },
    ...(duties ? [{ id: 'duties' as const, words: w.duties }] : []),
    ...(stakeholders ? [{ id: 'stakeholders' as const, words: m.registerPages.pages.stakeholders }] : []),
  ];
  return <Views of={of} shown={shown} onShow={(id) => show(HREF[id])} end={end} />;
}
