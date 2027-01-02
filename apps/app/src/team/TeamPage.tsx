/**
 * Plan → People (docs/spaces-and-registers.md sections 3.3 and 6.1; docs/ui/pages/roles.md section 9): who is on the
 * project, on which side, and what is ahead of our own people; and, as its other view, who answers for each deliverable.
 * Everyone reads the people of the parties they see. The managers alone read everybody's weeks, and add people and companies
 * here; whoever else may invite does that here; and who does what is for the managers, the team and the sponsor.
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { firstName, names } from '@almodeer/i18n';
import { Face } from '../drawings';
import { Acts, Brief, Go, Heading, LargeThing, Loading, NotLoaded, Row, Rows, Second, useInFrame, useLook, Words } from '../kit';
import { usePersonSheet } from '../people/PersonSheet';
import { useTaskSheet } from '../plan/TaskSheet';
import { managesOrganisation } from '@almodeer/domain';
import { useShut } from '../state/goOn';
import { useSession } from '../state/session';
import { Crew, invitable } from './Crew';
import { Duties } from './Duties';
import { AddPanel } from './AddPanel';
import { RenamePanel } from './CorrectPanel';
import { InvitationPanel } from './InvitationPanel';
import { InvitePanel } from './InvitePanel';
import { PeopleViews, useDutiesOffered } from './PeopleViews';
import { faceOf, useTeam, useTeamWords, type TeamMissed, type TeamRead } from './useTeam';
import { crewOf, expiredOf, headWaits, invitationOf, teamHeadline, type Expired, type Member } from './view';

export function TeamPage() {
  const { read, missing, error, retry } = useTeam();
  const duties = useDutiesOffered();
  const unheard = duties.asked ? duties.failed : null;
  const view = duties.asked && duties.offered ? 'duties' : 'team';
  if (read && !unheard && !(duties.asked && duties.waits)) return <Loaded read={read} missing={missing} view={view} />;
  return <Framed waiting views={<PeopleViews shown={view} />} top={error ? <NotLoaded error={error} onRetry={retry} /> : unheard ? <NotLoaded error={unheard.error} onRetry={unheard.retry} /> : <Loading blocks={[{ kind: 'large' }, { kind: 'rows', count: 6 }]} />} />;
}

export function Framed({ top, views, first, waiting, children }: { top: ReactNode; views: ReactNode; first?: ReactNode; waiting?: boolean; children?: ReactNode }) {
  const { m } = useLook();
  const back = { words: m.nav.spaces.plan, href: '/plan' };
  const name = m.team.title;
  useInFrame({ name, back });
  return (
    <Brief name={name} waiting={waiting} top={top} views={views} first={first}>
      {children}
    </Brief>
  );
}

/** What is open beside the page. */
type Beside = { what: 'add' } | { what: 'invite'; of: Member | null; again?: Expired | undefined } | { what: 'invitation'; id: string } | { what: 'rename'; of: string };

function Loaded({ read, missing, view }: { read: TeamRead; missing: TeamMissed; view: 'team' | 'duties' }) {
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
  const { shut, over } = headWaits(read);
  const waits = { shut: shut.length, over: over.length };
  // Whoever hasn't been invited yet: the page's one action is theirs, and the next one's after it.
  const next = shut.find((x) => invitationOf(x, read.invitations) === null && invitable(x, owns)) ?? null;
  const Bring = view === 'team' && crew.people < 2 ? Go : Second;
  const views = <PeopleViews shown={view} end={invites ? <Bring onPress={() => setBeside(someone)}>{edits ? w.adding.title : w.inviteSomeone}</Bring> : undefined} />;
  const led = crew.people > 1 && (waits.shut > 0 || waits.over > 0);
  return (
    <>
      {view === 'duties' ? (
        <Duties read={read} w={w} views={views} />
      ) : (
        <Framed
          top={<LargeThing says={teamHeadline({ locale, today: read.today }, read.parties, waits)} line={led ? w.crewOf(crew.people, crew.parties) : undefined} />}
          views={views}
          first={
            led ? (
              <View style={{ gap: 24 }}>
                {shut.length ? (
                  <View style={{ gap: 14 }}>
                    <Words style={{ maxWidth: 640 }}>{names(locale, shut.map((x) => firstName(x.name)))}</Words>
                    {next ? (
                      <Acts>
                        <Go onPress={() => setBeside({ what: 'invite', of: next, again: expiredOf(next, read.expired, read.invitations) ?? undefined })}>{w.inviteOf(firstName(next.name))}</Go>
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
              invite: (of, again) => setBeside({ what: 'invite', of, again }),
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
        <InvitePanel key={beside.of?.id ?? beside.again?.id ?? 'new'} parties={read.parties} start={beside.of} again={beside.again} adds={edits} w={w} onClose={close} onMade={(id) => setBeside({ what: 'invitation', id })} />
      ) : null}
      {beside?.what === 'invitation' ? <InvitationPanel key={beside.id} id={beside.id} read={read} w={w} onClose={close} /> : null}
    </>
  );
}
