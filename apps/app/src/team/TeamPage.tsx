/**
 * Plan → Team and roles (docs/spaces-and-registers.md sections 3.3 and 6.1; docs/ui/pages/roles.md section 9): who is on the
 * project, on which side, and what is ahead of our own people; and, as its other view, who answers for each deliverable.
 * Everyone reads the people of the parties they see. The managers alone read everybody's weeks, and add people and companies
 * here; whoever else may invite does that here; and who does what is for the managers, the team and the sponsor.
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { firstName, names, type TeamPageWords } from '@almodeer/i18n';
import { Face } from '../drawings';
import { Acts, Brief, Either, Go, Heading, LargeThing, Loading, NotLoaded, Row, Rows, Second, useInFrame, useLook, Words } from '../kit';
import { usePersonSheet } from '../people/PersonSheet';
import { useTaskSheet } from '../plan/TaskSheet';
import { managesOrganisation } from '@almodeer/domain';
import { useRegisterReach } from '../registers/data';
import { managesRegisters } from '../registers/views';
import { useShut } from '../state/goOn';
import { useSession } from '../state/session';
import { Crew, invitable } from './Crew';
import { Duties } from './Duties';
import { AddPanel } from './AddPanel';
import { RenamePanel } from './CorrectPanel';
import { InvitationPanel } from './InvitationPanel';
import { InvitePanel } from './InvitePanel';
import { faceOf, useTeam, useTeamWords, type TeamMissed, type TeamRead } from './useTeam';
import { crewOf, invitationOf, stillOn, teamHeadline, tooMuch, type Member } from './view';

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
  return <Framed waiting top={error ? <NotLoaded error={error} onRetry={retry} /> : unheard ? <NotLoaded error={unheard.error} onRetry={unheard.retry} /> : <Loading blocks={[{ kind: 'large' }, { kind: 'rows', count: 6 }]} />} />;
}

export function Framed({ top, first, waiting, children }: { top: ReactNode; first?: ReactNode; waiting?: boolean; children?: ReactNode }) {
  const { m } = useLook();
  const back = { words: m.nav.spaces.plan, href: '/plan' };
  const name = m.team.title;
  useInFrame({ name, back });
  return (
    <Brief name={name} waiting={waiting} top={top} first={first}>
      {children}
    </Brief>
  );
}

/** How many of those with too much planned stand at the head; the rest say it on their own rows. */
const MOST = 3;

/** What is open beside the page. */
type Beside = { what: 'add' } | { what: 'invite'; of: Member | null } | { what: 'invitation'; id: string } | { what: 'rename'; of: string };

function Loaded({ read, missing, views: { offered, view } }: { read: TeamRead; missing: TeamMissed; views: Pick<ReturnType<typeof useTeamViews>, 'offered' | 'view'> }) {
  const { locale } = useLook();
  const router = useRouter();
  const w = useTeamWords(read.today);
  const people = usePersonSheet();
  const tasks = useTaskSheet();
  const { invite } = useLocalSearchParams<{ invite?: string }>();
  const [beside, setBeside] = useState<Beside | null>(null);
  const close = useShut(beside, setBeside);
  const { edits, invites } = read;
  const owns = managesOrganisation(useSession().orgRole);
  // A manager adds somebody, who may be invited with it. An owner or an administrator who doesn't run the project can only invite.
  const someone = useMemo((): Beside => (edits ? { what: 'add' } : { what: 'invite', of: null }), [edits]);
  const asked = !!invite && invites;
  useEffect(() => {
    if (!asked) return;
    setBeside(someone);
    router.setParams({ invite: undefined });
  }, [asked, router, someone]);
  const renamed = beside?.what === 'rename' ? read.parties.find((p) => p.id === beside.of) : undefined;

  const crew = crewOf(read.parties);
  // Who can't sign in yet is said to whoever can bring them in, and who has too much planned to the managers.
  const shut = invites ? read.parties.flatMap(stillOn).filter((x) => !x.hasAccount) : [];
  const over = tooMuch(read.parties, read.weeks).slice(0, MOST);
  const waits = { shut: shut.length, over: over.length };
  // Whoever hasn't been invited yet: the page's one action is theirs, and the next one's after it.
  const next = shut.find((x) => invitationOf(x, read.invitations) === null && invitable(x, owns)) ?? null;
  const tools = (
    <Tools
      w={w}
      offered={offered}
      view={view}
      onView={(to) => router.push(HREF[to])}
      someone={invites ? { words: edits ? w.adding.title : w.inviteSomeone, leads: view === 'team' && crew.people < 2, onPress: () => setBeside(someone) } : null}
    />
  );
  const led = crew.people > 1 && (waits.shut > 0 || waits.over > 0);
  return (
    <>
      {view === 'duties' ? (
        <Duties read={read} w={w} tools={tools} />
      ) : (
        <Framed
          top={
            <>
              <LargeThing says={teamHeadline({ locale, today: read.today }, read.parties, waits)} line={led ? w.crewOf(crew.people, crew.parties) : undefined} />
              {tools}
            </>
          }
          first={
            led ? (
              <View style={{ gap: 24 }}>
                {shut.length ? (
                  <View style={{ gap: 14 }}>
                    <Words style={{ maxWidth: 640 }}>{names(locale, shut.map((x) => firstName(x.name)))}</Words>
                    {next ? (
                      <Acts>
                        <Go onPress={() => setBeside({ what: 'invite', of: next })}>{w.inviteOf(firstName(next.name))}</Go>
                      </Acts>
                    ) : null}
                  </View>
                ) : null}
                {over.length ? (
                  <View>
                    {/* The headline says it where nobody waits to be let in. */}
                    {shut.length ? <Heading size="name">{w.many}</Heading> : null}
                    <Rows label={w.many}>
                      {over.map(({ person, over: how }) => (
                        <Row key={person.id} face={<Face {...faceOf(person, 'internal', read.me)} size="small" />} name={person.name} note={w.overOf(how)} open={{ onPress: () => people.open(person.id) }} />
                      ))}
                    </Rows>
                  </View>
                ) : null}
              </View>
            ) : null
          }
        >
          <Crew
            read={read}
            missing={missing}
            told={new Set(led ? over.map(({ person }) => person.id) : [])}
            w={w}
            acts={{
              person: people.open,
              invite: (of) => setBeside({ what: 'invite', of }),
              invitation: ({ id }) => setBeside({ what: 'invitation', id }),
              rename: ({ id }) => setBeside({ what: 'rename', of: id }),
              task: tasks.open,
            }}
          />
        </Framed>
      )}
      {beside?.what === 'add' ? <AddPanel parties={read.parties} w={w} onClose={close} onAdded={({ invitationId: id }) => (id ? setBeside({ what: 'invitation', id }) : close())} /> : null}
      {renamed ? <RenamePanel key={renamed.id} party={renamed} w={w} onClose={close} /> : null}
      {beside?.what === 'invite' ? (
        <InvitePanel key={beside.of?.id ?? 'new'} parties={read.parties} start={beside.of} adds={edits} w={w} onClose={close} onMade={(id) => setBeside({ what: 'invitation', id })} />
      ) : null}
      {beside?.what === 'invitation' ? <InvitationPanel key={beside.id} id={beside.id} read={read} w={w} onClose={close} /> : null}
    </>
  );
}

/** The two views, and bringing somebody onto the project. */
function Tools({ w, offered, view, onView, someone }: { w: TeamPageWords; offered: readonly TeamView[]; view: TeamView; onView: (to: TeamView) => void; someone: { words: string; leads: boolean; onPress: () => void } | null }) {
  const Button = someone?.leads ? Go : Second;
  if (offered.length < 2 && !someone) return null;
  return (
    <View style={{ marginTop: 24, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 24, rowGap: 16 }}>
      {offered.length > 1 ? <Either label={w.views.label} ways={offered.map((id) => ({ id, words: w.views[id] }))} chosen={view} onChoose={onView} /> : <View />}
      {someone ? <Button onPress={someone.onPress}>{someone.words}</Button> : null}
    </View>
  );
}
