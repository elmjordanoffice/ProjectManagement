/**
 * Somebody's facts (UX-18), the same wherever their name is pressed: their part and their side, how to reach them, whether
 * they can sign in, what they owe and what their work waits for, and, for whoever plans the work, the eight weeks ahead of
 * them. Facts only: no score, no ranking, no count of what they have done, and nothing of the manager's private prompts.
 *
 * Each part is read under the reader's own access, so a client's representative is given somebody's part, side and address,
 * and nothing of the plan they can't open.
 */
import { useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { canTakeOffProject, managesOrganisation } from '@almodeer/domain';
import { commitmentPageWords, type CommitmentPageWords, type TeamPageWords } from '@almodeer/i18n';
import { Say } from '../commitments/page/Say';
import { landsLate, piecesOf, standing, type Piece } from '../commitments/page/view';
import { useCommitments, type CommitmentsData } from '../commitments/data';
import { Face } from '../drawings';
import { Act, Acts, AwaitedPanel, Facts, Lines, Loading, NotLoaded, Panel, Row, Rows, useCopy, useLook, Words } from '../kit';
import { useLooked } from '../lib/looked';
import { useTRPC } from '../lib/trpc';
import { WritePanel } from '../matters/WriteTo';
import { usePlan, useSeesPlan, type PlanSnapshot } from '../plan/data';
import { useTaskSheet } from '../plan/TaskSheet';
import { usePeople, useProject } from '../screens/hooks';
import { useSession } from '../state/session';
import { CorrectPanel } from '../team/CorrectPanel';
import { dayOf, guestSays, invitable, Make, stateOf } from '../team/Crew';
import { InvitationGone } from '../team/InvitationGone';
import { InvitationPanel } from '../team/InvitationPanel';
import { InvitePanel } from '../team/InvitePanel';
import { OffPanel } from '../team/OffPanel';
import { EIGHT, faceOf, useExpired, useInvitations, useTeamWords } from '../team/useTeam';
import { expiredOf, invitationOf, type Member, type Party } from '../team/view';
import { Weeks, WeeksHead } from '../team/Weeks';
import type { Workload } from '../tasks/weeks';
import { rolesOf } from './roleLine';

interface PersonPanelProps {
  personId: string;
  onClose: () => void;
}

const COMING = [{ kind: 'title' }, { kind: 'rows', count: 4 }] as const;

export function PersonPanel({ personId, onClose }: PersonPanelProps) {
  const { m } = useLook();
  const people = usePeople();
  const project = useProject();
  const w = useTeamWords(project.data?.today ?? '');
  const parties = people.data?.parties;
  const party = parties?.find((p) => p.people.some((x) => x.id === personId));
  const person = party?.people.find((x) => x.id === personId);
  const looked = useLooked(personId, parties ? !!person : null, people);
  if (!parties || !project.data) {
    const failed = [people, project].find((q) => q.error);
    return (
      <Panel open onClose={onClose} title={m.team.title}>
        {failed ? <NotLoaded error={failed.error} onRetry={() => void failed.refetch()} /> : <Loading blocks={COMING} />}
      </Panel>
    );
  }
  if (!person || !party) return <AwaitedPanel looked={looked} reading={people} title={m.team.title} gone={w.person.gone} blocks={COMING} onClose={onClose} />;
  return <Shown person={person} party={party} parties={parties} w={w} onClose={onClose} />;
}

function Shown({ person, party, parties, w, onClose }: { person: Member; party: Party; parties: readonly Party[]; w: TeamPageWords; onClose: () => void }) {
  const { m } = useLook();
  const { me, orgRole, project: here, projectRole } = useSession();
  const sees = useSeesPlan();
  const project = useProject();
  const invitations = useInvitations();
  const expired = useExpired();
  const { copy, byHand } = useCopy();
  const [beside, setBeside] = useState<{ what: 'invite' | 'correct' | 'off' | 'write' } | { what: 'invitation'; id: string } | null>(null);
  const invites = !!project.data?.can.invite && !here?.archivedOn;
  const edits = !!project.data?.can.manage && !here?.archivedOn;
  const owns = managesOrganisation(orgRole);
  const leaves = person.email !== me.user.email && canTakeOffProject(projectRole, person.projectRole);
  // Whoever may invite reads who was invited already: until that is there, nobody is said to have no way in, or invited again.
  const asks = invites && !person.hasAccount && !invitations.data;
  const sent = asks ? undefined : invitationOf(person, invitations.data ?? []);
  const late = asks ? null : expiredOf(person, expired.data ?? [], invitations.data ?? []);
  const { email } = person;
  const p = w.person;
  if (beside?.what === 'invite') return <InvitePanel parties={parties} start={person} again={late ?? undefined} adds={edits} w={w} onClose={onClose} onMade={(id) => setBeside({ what: 'invitation', id })} />;
  if (beside?.what === 'correct') return <CorrectPanel person={person} sent={sent ?? null} w={w} onBack={() => setBeside(null)} onOff={leaves ? () => setBeside({ what: 'off' }) : null} onClose={onClose} />;
  if (beside?.what === 'off') return <OffPanel person={person} sent={sent ?? null} w={w} onBack={() => setBeside({ what: 'correct' })} onClose={onClose} />;
  if (beside?.what === 'write') return <WritePanel to={faceOf(person, party.kind, me.user.email)} email={email!} back={{ words: person.name, onPress: () => setBeside(null) }} onClose={onClose} />;
  if (beside?.what === 'invitation') return <InvitationPanel id={beside.id} read={{ parties, me: me.user.email }} w={w} onClose={onClose} />;
  // Whether our own people can sign in isn't a guest's to be told; that somebody is gone from the project is.
  const none = late ? w.expiredOn(dayOf(late.expiresAt)) : person.onProject ? w.noAccount : m.registerPages.notOnProject;
  const shut = person.hasAccount || asks || (orgRole === 'guest' && person.onProject) ? null : sent ? stateOf(sent, w) : none;
  return (
    <Panel open onClose={onClose} title={person.name} named mark={<Face {...faceOf(person, party.kind, me.user.email)} size="medium" />} sub={<Facts of={rolesOf(m, person)} />}>
      <View style={{ gap: 30, paddingBottom: 16 }}>
        <View style={{ gap: 8 }}>
          <Lines
            of={[
              <Words key="party" record>
                {party.name}
              </Words>,
              email ? (
                <Words key="email" record="whole">
                  {email}
                </Words>
              ) : (
                p.noEmail
              ),
              ...(sent ? [shut] : (guestSays(person, owns, w) ?? [shut])),
            ]}
          />
          {asks && invitations.error ? <InvitationGone error={invitations.error} onRetry={() => void invitations.refetch()} /> : null}
          {asks && !invitations.error ? (
            <Loading blocks={[{ kind: 'title' }, { kind: 'button' }]} />
          ) : (
            <Acts>
              {shut && invites && (sent || invitable(person, owns)) ? (
                <Act small said={sent ? w.openOfOf(person.name) : late ? w.anewOfOf(person.name) : w.inviteOf(person.name)} onPress={() => setBeside(sent ? { what: 'invitation', id: sent.id } : { what: 'invite' })}>
                  {sent ? w.link.open : late ? w.link.anew : w.invite}
                </Act>
              ) : null}
              {email && email !== me.user.email ? (
                <Act small said={w.messageToOf(person.name)} onPress={() => setBeside({ what: 'write' })}>
                  {w.message}
                </Act>
              ) : null}
              {email ? (
                <Act small onPress={() => void copy(email, p.copied)}>
                  {p.copy}
                </Act>
              ) : null}
              {sees && party.kind !== 'internal' ? (
                <Act small href={`/plan/team/${party.id}`} before={onClose} said={w.actOf(w.theirPage, party.name)}>
                  {w.theirPage}
                </Act>
              ) : null}
              {owns && person.guestOnOurs && person.hasAccount ? <Make of={person} w={w} /> : null}
              {edits && person.onProject ? (
                <Act small said={w.correctOf(person.name)} onPress={() => setBeside({ what: 'correct' })}>
                  {w.correcting.act}
                </Act>
              ) : null}
            </Acts>
          )}
          {byHand}
        </View>
        {sees ? <Work person={person} ours={party.kind === 'internal'} w={w} onClose={onClose} /> : null}
      </View>
    </Panel>
  );
}

interface WorkProps {
  person: Member;
  /** On our own side, whose weeks alone are counted. */
  ours: boolean;
  w: TeamPageWords;
  onClose: () => void;
}

/** What they owe and wait for, and their weeks, for whoever sees the plan. */
function Work(props: WorkProps) {
  const plan = usePlan();
  const owed = useCommitments();
  const failed = [plan, owed].find((q) => q.isError && !q.data);
  if (failed) return <NotLoaded error={failed.error} onRetry={() => void failed.refetch()} />;
  if (!plan.data || !owed.data) return <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 3 }]} />;
  return <Read {...props} plan={plan.data} data={owed.data} />;
}

function Read({ person, ours, plan, data, w, onClose }: WorkProps & { plan: PlanSnapshot; data: CommitmentsData }) {
  const { locale } = useLook();
  const trpc = useTRPC();
  const tasks = useTaskSheet();
  const { projectRole, project } = useSession();
  const about = useProject();
  const manages = !!about.data?.can.manage;
  const cw = useMemo(() => commitmentPageWords(locale, data.today), [locale, data.today]);
  const pieces = useMemo(() => piecesOf(data, plan.tasks, { manages, dated: projectRole === 'sponsor' }), [data, plan.tasks, manages, projectRole]);
  // Everybody's weeks are the managers' to read, and a team member's their own: the server decides the same.
  const reads = manages || (plan.myPersonId === person.id && plan.myRole === 'team');
  const weeks = useQuery(trpc.tasks.workload.queryOptions({ projectId: project?.id ?? '', from: plan.today, weeks: EIGHT }, { enabled: reads }));
  const p = w.person;
  const open = (id: string) => {
    onClose();
    tasks.open(id);
  };
  const { now, later } = pieces.promises(person.id);
  const owes = [...now, ...later];
  const waits = data.commitments.filter((c) => !c.kept && c.waiting.includes(person.id) && !c.owners.some((o) => o.personId === person.id)).flatMap((c) => pieces.byId.get(c.taskId) ?? []);
  const words = new Map(data.commitments.map((c) => [c.taskId, c.owners.find((o) => o.personId === person.id)]));
  const list = (title: string, of: readonly Piece[], none: string, note: (piece: Piece) => ReactNode, above?: string | null) => (
    <Part title={title} above={above}>
      {of.length ? (
        <Rows label={title}>
          {of.map((piece) => (
            <Row key={piece.id} name={piece.name} plain note={note(piece)} open={{ onPress: () => open(piece.id) }} />
          ))}
        </Rows>
      ) : (
        <Words tone="mute">{none}</Words>
      )}
    </Part>
  );
  const row = weeks.data?.people.find((x) => x.personId === person.id);
  return (
    <>
      {list(
        p.owes,
        owes,
        p.noOwes,
        (piece) => <Lines of={[<Say key="stands" of={standing(cw, piece)} />, saying(cw, words.get(piece.id), reads)]} />,
        // Whoever can't sign in is never waited on for a check-in.
        owes.length && !person.hasAccount ? (data.canRecordFor ? p.recorded : p.told) : null,
      )}
      {list(p.waits, waits, p.noWaits, (piece) => (
        <Lines of={[piece.owners.length ? cw.names(piece.owners.map((o) => o.name)) : null, <Say key="stands" of={standing(cw, piece, { brief: true })} />]} />
      ))}
      {[...owes, ...waits].some((piece) => landsLate(cw, piece)) ? (
        <Words as="small" tone="mute">
          {cw.basisOfDays}
        </Words>
      ) : null}
      {weeks.data && row ? <Ahead of={weeks.data} row={row} plan={plan} w={w} onTask={open} /> : null}
      {ours && weeks.error && !weeks.data ? (
        <Part title={p.weeks}>
          <NotLoaded error={weeks.error} onRetry={() => void weeks.refetch()} />
        </Part>
      ) : null}
    </>
  );
}

type Own = CommitmentsData['commitments'][number]['owners'][number];
/** What they last said of it, and when: theirs and the managers' to read. */
const saying = (w: CommitmentPageWords, own: Own | undefined, reads: boolean): string | null => (reads && own?.confidence && own.checkedOn ? `${w.list.word}: ${w.word(own.confidence, own.checkedOn)}` : null);

function Part({ title, above, children }: { title: string; above?: string | null; children: ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <Words as="name" heading={3}>
        {title}
      </Words>
      {above ? (
        <Words as="note" tone="mute">
          {above}
        </Words>
      ) : null}
      {children}
    </View>
  );
}

/** The weeks ahead of them: the shape, then each week with its days. */
function Ahead({ of, row, plan, w, onTask }: { of: Workload; row: Workload['people'][number]; plan: PlanSnapshot; w: TeamPageWords; onTask: (id: string) => void }) {
  const { c } = useLook();
  const starts = of.weeks.map((x) => x.start);
  return (
    <Part title={w.person.weeks}>
      <WeeksHead of={of} w={w} />
      <Weeks of={row} starts={starts} tasks={plan.tasks} today={plan.today} w={w} onTask={onTask} />
      <View role="list" aria-label={w.weeksOf(row.name)} style={{ marginTop: 8 }}>
        {row.cells.map((cell, i) => (
          <View key={starts[i]} role="listitem" style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 7, borderTopWidth: i ? 1 : 0, borderColor: c.hair }}>
            <Words as="note" style={{ flexShrink: 1 }}>
              {w.weekOf(starts[i]!)}
            </Words>
            <Words as="note" tone={cell.assignedDays ? 'ink' : 'mute'} weight={cell.assignedDays > cell.capacityDays ? '600' : undefined}>
              {w.daysOf(cell.assignedDays, cell.capacityDays)}
            </Words>
          </View>
        ))}
      </View>
    </Part>
  );
}
