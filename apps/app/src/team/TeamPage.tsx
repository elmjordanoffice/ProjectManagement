/**
 * Plan → Team and roles (docs/spaces-and-registers.md sections 3.3 and 6.1; docs/ui/pages/roles.md section 9): who is on the
 * project, on which side, and what is ahead of our own people; and, as its other view, who answers for each deliverable.
 * Everyone reads the people of the parties they see. The managers alone read everybody's weeks, whoever may invite does it
 * here, and who does what is for the managers, the team and the sponsor.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import type { TeamPageWords } from '@almodeer/i18n';
import { Brief, Either, Go, LargeThing, Loading, NotLoaded, Second, useInFrame, useLook, Words } from '../kit';
import { usePersonSheet } from '../people/PersonSheet';
import { useTaskSheet } from '../plan/TaskSheet';
import { useRegisterReach } from '../registers/data';
import { managesRegisters } from '../registers/views';
import { useShut } from '../state/goOn';
import { useSession } from '../state/session';
import { Crew } from './Crew';
import { Duties } from './Duties';
import { InvitationPanel } from './InvitationPanel';
import { InvitePanel } from './InvitePanel';
import { useTeam, useTeamWords, type TeamMissed, type TeamRead } from './useTeam';
import { stillOn, teamHeadline, type Member } from './view';

export type TeamView = 'team' | 'duties';
const HREF: Record<TeamView, Href> = { team: '/plan/team', duties: '/plan/team?view=responsibilities' };

/** The views somebody is offered: who does what for whoever keeps it, and for the team and the sponsor once there is any of it to read. */
export function useTeamViews(): { offered: TeamView[]; view: TeamView; /** Whether duties are asked for: what isn't known of them matters only then. */ asked: boolean; waits: boolean; failed: { error: unknown; retry: () => void } | null } {
  const { view } = useLocalSearchParams<{ view?: string }>();
  const { projectRole } = useSession();
  const reach = useRegisterReach();
  const mayRead = projectRole === 'team' || projectRole === 'sponsor';
  const reads = managesRegisters(projectRole) || (mayRead && reach.data?.views.responsibilities === true);
  const asked = view === 'responsibilities';
  const unheard = mayRead && !reach.data;
  return { offered: reads ? ['team', 'duties'] : ['team'], view: asked && reads ? 'duties' : 'team', asked, waits: unheard && !reach.error, failed: unheard && reach.error ? { error: reach.error, retry: () => void reach.refetch() } : null };
}

export function TeamPage() {
  const { read, missing, error, retry } = useTeam();
  const views = useTeamViews();
  const unheard = views.asked ? views.failed : null;
  if (read && !unheard && !(views.asked && views.waits)) return <Loaded read={read} missing={missing} views={views} />;
  return <Framed top={error ? <NotLoaded error={error} onRetry={retry} /> : unheard ? <NotLoaded error={unheard.error} onRetry={unheard.retry} /> : <Loading blocks={[{ kind: 'large' }, { kind: 'rows', count: 6 }]} />} />;
}

export function Framed({ top, end, children }: { top: ReactNode; end?: ReactNode; children?: ReactNode }) {
  const { m } = useLook();
  const back = { words: m.nav.spaces.plan, href: '/plan' };
  const name = m.team.title;
  useInFrame({ name, back });
  return (
    <Brief name={name} end={end} top={top}>
      {children}
    </Brief>
  );
}

/** What is open beside the page. */
type Beside = { what: 'invite'; of: Member | null } | { what: 'invitation'; id: string };

function Loaded({ read, missing, views: { offered, view } }: { read: TeamRead; missing: TeamMissed; views: Pick<ReturnType<typeof useTeamViews>, 'offered' | 'view'> }) {
  const { locale } = useLook();
  const router = useRouter();
  const w = useTeamWords(read.today);
  const people = usePersonSheet();
  const tasks = useTaskSheet();
  const { invite } = useLocalSearchParams<{ invite?: string }>();
  const [beside, setBeside] = useState<Beside | null>(null);
  const close = useShut(beside, setBeside);
  const asked = !!invite && read.invites;
  useEffect(() => {
    if (!asked) return;
    setBeside({ what: 'invite', of: null });
    router.setParams({ invite: undefined });
  }, [asked, router]);

  const shut = read.guest ? 0 : read.parties.reduce((n, p) => n + stillOn(p).filter((x) => !x.hasAccount).length, 0);
  const alone = read.parties.every((p) => p.kind === 'internal') && read.parties.reduce((n, p) => n + stillOn(p).length, 0) < 2;
  const invitation = beside?.what === 'invitation' ? (read.invitations?.find((i) => i.id === beside.id) ?? null) : null;
  const tools = (leads: boolean) => (
    <Tools
      w={w}
      offered={offered}
      view={view}
      onView={(to) => router.push(HREF[to])}
      invite={read.invites ? { leads, onPress: () => setBeside({ what: 'invite', of: null }) } : null}
    />
  );
  const end = shut ? (
    <Words as="note" tone="mute">
      {w.shutOf(shut)}
    </Words>
  ) : null;
  return (
    <>
      {view === 'duties' ? (
        <Duties read={read} w={w} end={end} tools={tools(false)} />
      ) : (
        <Framed
          end={end}
          top={
            <>
              <LargeThing says={teamHeadline({ locale, today: read.today }, read.parties)} />
              {tools(shut > 0 || alone)}
            </>
          }
        >
          <Crew
            read={read}
            missing={missing}
            w={w}
            acts={{
              person: people.open,
              invite: (of) => setBeside({ what: 'invite', of }),
              invitation: ({ id }) => setBeside({ what: 'invitation', id }),
              task: tasks.open,
            }}
          />
        </Framed>
      )}
      {beside?.what === 'invite' ? (
        <InvitePanel parties={read.parties} start={beside.of} w={w} onClose={close} onMade={(id) => setBeside({ what: 'invitation', id })} />
      ) : null}
      {beside?.what === 'invitation' ? <InvitationPanel key={beside.id} of={invitation} read={read} w={w} onClose={close} /> : null}
    </>
  );
}

/** The two views, and inviting somebody. It is what the page leads with while somebody can't sign in; on the other view the open question is. */
function Tools({ w, offered, view, onView, invite }: { w: TeamPageWords; offered: readonly TeamView[]; view: TeamView; onView: (to: TeamView) => void; invite: { leads: boolean; onPress: () => void } | null }) {
  const Button = invite?.leads ? Go : Second;
  if (offered.length < 2 && !invite) return null;
  return (
    <View style={{ marginTop: 24, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 24, rowGap: 16 }}>
      {offered.length > 1 ? <Either label={w.views.label} ways={offered.map((id) => ({ id, words: w.views[id] }))} chosen={view} onChoose={onView} /> : <View />}
      {invite ? <Button onPress={invite.onPress}>{w.inviteSomeone}</Button> : null}
    </View>
  );
}
