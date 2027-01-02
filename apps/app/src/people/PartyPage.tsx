/**
 * A party's page (docs/ui/pages/roles.md section 10): what each side owes the other on one line of time, the people there and
 * what they can read. The manager has it open on a call with them, so the sidebar folds and the frame gives the contract's
 * date alone.
 *
 * What is owed comes from the plan, so the page is for whoever sees it; anyone else who comes by its address is told that it
 * isn't shared with them. Who may read a document, what was last heard and the message are the managers'.
 */
import { useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import type { CallBrief } from '@almodeer/domain';
import { commitmentPageWords, dayWords, partsWords, partyPageWords, slipDue, type PartyPageWords, type TeamPageWords } from '@almodeer/i18n';
import { useCommitments } from '../commitments/data';
import { piecesOf } from '../commitments/page/view';
import { Face, Sides, type SidesPiece } from '../drawings';
import { Act, Acts, Awaited, BackTo, Band, Brief, Col, Cols, Heading, LargeThing, ListPanel, Loading, MessageButton, Nothing, NotLoaded, NotShared, Row, Rows, Second, useInFrame, useLook, Words } from '../kit';
import { useLooked } from '../lib/looked';
import { useTRPC } from '../lib/trpc';
import { WriteTo } from '../matters/WriteTo';
import { usePlan, usePlanLive, useSeesPlan } from '../plan/data';
import { useTaskSheet } from '../plan/TaskSheet';
import { useDocuments, usePeople, useProject, useReadableContract } from '../screens/hooks';
import { useShut } from '../state/goOn';
import { useSession } from '../state/session';
import { AddPanel } from '../team/AddPanel';
import { RenamePanel } from '../team/CorrectPanel';
import { useAbout, Way } from '../team/Crew';
import { InvitationGone } from '../team/InvitationGone';
import { InvitationPanel } from '../team/InvitationPanel';
import { InvitePanel } from '../team/InvitePanel';
import { faceOf, sideWords, useTeam, useTeamWords, type TeamMissed, type TeamRead } from '../team/useTeam';
import { inOrder, speaksFor, type Expired, type Member, type Party } from '../team/view';
import { openOf } from '../today/call/useCall';
import { useClientLetter } from '../today/letter';
import { answeredBefore, clausesOf, forLetter, questionKeyOf } from '../today/manager/asking';
import { LetterPanel } from '../today/Panels';
import { partyHeadline, sidesOf } from './partyView';
import { usePersonSheet } from './PersonSheet';

const TEAM = '/plan/team';
const COMING = [{ kind: 'large' }, { kind: 'drawing', height: 300 }, { kind: 'button' }] as const;

export default function PartyPage() {
  const { m } = useLook();
  const sees = useSeesPlan();
  if (sees) return <Theirs />;
  return <Framed name={m.team.title} waiting top={<NotShared back={{ words: m.team.title, href: TEAM }} />} />;
}

function Framed({ name, beside, top, first, waiting, children }: { name: string; beside?: string; top: ReactNode; first?: ReactNode; waiting?: boolean; children?: ReactNode }) {
  const { m } = useLook();
  const back = { words: m.team.title, href: TEAM };
  useInFrame({ name, back, shared: true });
  return (
    <Brief name={name} beside={beside} back={<BackTo {...back} />} top={top} first={first} waiting={waiting}>
      {children}
    </Brief>
  );
}

function Theirs() {
  const { locale, m } = useLook();
  const { partyId } = useLocalSearchParams<{ partyId: string }>();
  const { read, missing, error, retry } = useTeam({ ahead: false });
  const project = useProject();
  const plan = usePlan();
  const owed = useCommitments();
  usePlanLive();
  const failed = [plan, owed].find((q) => q.isError && !q.data);
  const people = usePeople();
  const party = read?.parties.find((p) => p.id === partyId);
  const looked = useLooked(partyId, read && !!party, people);
  const today = read?.today ?? '';
  const w = useMemo(() => partyPageWords(locale, today), [locale, today]);
  const trpc = useTRPC();
  const { project: open } = useSession();
  const of = { projectId: open!.id };
  const manages = !!read?.manages;
  // What the message would ask, and what was last heard: the page is drawn once both are known, so nothing in it moves or changes under a press.
  const call = useQuery(trpc.briefs.forCall.queryOptions(of, { enabled: manages && party?.kind === 'client' }));
  const words = useQuery(trpc.notHeard.lastWords.queryOptions(of, { enabled: manages }));
  if (party?.kind === 'internal') return <Redirect href={TEAM} />;
  if (looked === 'gone') return <Framed name={m.team.title} waiting top={<Nothing words={w.gone} start={{ words: m.team.title, href: TEAM }} />} />;
  if (read && !party) return <Framed name={m.team.title} waiting top={<Awaited looked={looked} reading={people} blocks={COMING} />} />;
  if (!read || !party || !plan.data || !owed.data || !project.data || call.isLoading || words.isLoading)
    return (
      <Framed
        name={party?.name ?? m.team.title}
        waiting
        top={error || failed ? <NotLoaded error={error ?? failed!.error} onRetry={() => (error ? retry() : void failed!.refetch())} /> : <Loading blocks={COMING} />}
      />
    );
  const heard = words.data ? w.quietOf(words.data.parties.find((p) => p.id === party.id)?.on ?? null) : null;
  return <Shown party={party} read={read} missing={missing.invitations} w={w} from={project.data.startsOn ?? null} heard={heard} call={call.data ?? null} owed={{ data: owed.data, tasks: plan.data.tasks }} />;
}

type Beside = { what: 'list' | 'letter' | 'add' | 'rename' } | { what: 'invite'; of: Member | null; again?: Expired | undefined } | { what: 'invitation'; id: string };

interface ShownProps {
  party: Party;
  read: TeamRead;
  /** The invitations, where they couldn't be read. */
  missing: TeamMissed['invitations'];
  w: PartyPageWords;
  /** The project's first day. */
  from: string | null;
  /** When they were last heard from, for the managers. */
  heard: string | null;
  /** What the contract leaves open for the client, for the managers. */
  call: CallBrief | null;
  owed: { data: Parameters<typeof piecesOf>[0]; tasks: Parameters<typeof piecesOf>[1] };
}

function Shown({ party, read, missing, w, from, heard, call, owed: { data, tasks } }: ShownProps) {
  const { layout, locale } = useLook();
  const { today, manages } = read;
  const tw = useTeamWords(today);
  const task = useTaskSheet();
  const [beside, setBeside] = useState<Beside | null>(null);
  const close = useShut(beside, setBeside);
  // The client's name is one of the project's own details, which its project manager alone changes.
  const project = useProject();
  const renames = read.edits && (party.kind !== 'client' || !!project.data?.can.editDetails);
  const cw = useMemo(() => commitmentPageWords(locale, today), [locale, today]);
  // Our own lateness is said against the plan alone: whose word it was, and what they think of it, isn't for this page.
  const { between, pieces } = useMemo(() => {
    const all = piecesOf(data, tasks, { manages: false, dated: true });
    const one = all.parties.find((p) => p.id === party.id) ?? null;
    return { between: one, pieces: one ? sidesOf(one, all.byId, w, cw) : [] };
  }, [data, tasks, party.id, w, cw]);
  const phone = layout === 'phone';
  const start = from ?? [...pieces].sort((a, b) => a.due.on.localeCompare(b.due.on))[0]?.due.on ?? today;
  const drawing = pieces.length ? (
    <View style={{ marginTop: phone ? 28 : 0 }}>
      {/* What they owe stands over the line, as the page says it first. */}
      <Sides today={today} from={start} label={w.betweenOf(party.name)} mine={w.theirs} theirs={w.ours} pieces={pieces.map((p) => ({ ...p, mine: !p.mine }))} onList={() => setBeside({ what: 'list' })} />
    </View>
  ) : null;
  const ways = <Ways party={party} manages={manages} edits={read.edits} call={call} w={w} open={beside?.what === 'letter'} onLetter={() => setBeside({ what: 'letter' })} onClose={close} {...(pieces.length ? { onList: () => setBeside({ what: 'list' }) } : null)} />;
  return (
    <>
      <Framed
        name={party.name}
        beside={sideWords(tw, party, read.parties, read.guest)}
        top={<LargeThing says={partyHeadline({ locale, today }, between)} line={heard} />}
        first={
          drawing || read.edits || (manages && speaksFor(party)?.email) ? (
            <>
              {phone ? ways : drawing}
              {phone ? drawing : ways}
            </>
          ) : null
        }
      >
        <Band>
          <Cols apart={44}>
            <Col of={7} narrow={7} air={manages}>
              <People
                party={party}
                read={read}
                missing={missing}
                w={w}
                tw={tw}
                onInvite={(of, again) => setBeside({ what: 'invite', of, again })}
                onInvitation={(id) => setBeside({ what: 'invitation', id })}
                {...(read.edits ? { onAdd: () => setBeside({ what: 'add' }) } : null)}
                {...(renames ? { onRename: () => setBeside({ what: 'rename' }) } : null)}
              />
            </Col>
            {manages ? (
              <Col of={5} narrow={5}>
                <Reads partyId={party.id} w={w} />
              </Col>
            ) : null}
          </Cols>
        </Band>
      </Framed>
      <ListPanel open={beside?.what === 'list'} onClose={close} title={party.name} groups={listed(pieces, w, (due) => slipDue({ locale, today }, due, true), task.open)} />
      {beside?.what === 'invite' ? <InvitePanel key={beside.of?.id ?? 'new'} parties={read.parties} start={beside.of} again={beside.again} adds={read.edits} w={tw} onClose={close} onMade={(id) => setBeside({ what: 'invitation', id })} /> : null}
      {beside?.what === 'add' ? <AddPanel key={party.id} parties={read.parties} from={party} w={tw} onClose={close} onAdded={({ invitationId: id }) => (id ? setBeside({ what: 'invitation', id }) : close())} /> : null}
      {beside?.what === 'rename' ? <RenamePanel key={party.id} party={party} w={tw} onClose={close} /> : null}
      {beside?.what === 'invitation' ? <InvitationPanel key={beside.id} id={beside.id} read={read} w={tw} onClose={close} /> : null}
    </>
  );
}

const STATE = { risk: 'risk', late: 'late', mute: 'open' } as const;

function listed(pieces: readonly SidesPiece[], w: PartyPageWords, dueOf: (due: SidesPiece['due']) => string, open: (id: string) => void) {
  const side = (mine: boolean) =>
    pieces
      .filter((p) => p.mine === mine)
      .sort((a, b) => a.due.on.localeCompare(b.due.on))
      .map(({ id, name, due, done, stands }) => ({ id, name, note: stands?.words, state: done ? ('done' as const) : STATE[stands?.tone ?? 'mute'], open: { onPress: () => open(id) }, end: <Words as="note" piece>{dueOf(due)}</Words> }));
  return [
    { id: 'theirs', title: w.theirs, items: side(false) },
    { id: 'ours', title: w.ours, items: side(true) },
  ].filter((group) => group.items.length);
}

/** What the manager does from here: write to them, prepare the talk, and read the drawing as a list. */
function Ways({ party, manages, edits, call, w, open, onLetter, onClose, onList }: { party: Party; manages: boolean; edits: boolean; call: CallBrief | null; w: PartyPageWords; open: boolean; onLetter: () => void; onClose: () => void; onList?: () => void }) {
  const { layout, locale } = useLook();
  const { me } = useSession();
  const phone = layout === 'phone';
  const client = party.kind === 'client';
  const spoken = speaksFor(party);
  const name = w.messageOf(sideOfTheirs(party), spoken?.name ?? '');
  const acts = [
    edits ? (
      <Act key="call" href={client ? '/today/brief/call' : '/today?brief=new'}>
        {client ? w.call : w.meeting}
      </Act>
    ) : null,
    onList ? (
      <Act key="list" onPress={onList}>
        {partsWords(locale).asList}
      </Act>
    ) : null,
  ];
  const message = edits && call?.questions.length ? (
    <Asking call={call} name={name} wide={phone} open={open} onOpen={onLetter} onClose={onClose} />
  ) : manages && spoken?.email ? (
    <WriteTo to={faceOf(spoken, party.kind, me.user.email)} email={spoken.email}>
      {(write) => (
        <Second wide={phone} onPress={write}>
          {name}
        </Second>
      )}
    </WriteTo>
  ) : null;
  return (
    <View style={{ marginTop: phone || !onList ? 0 : 28, ...(phone ? { gap: 10 } : { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 24, rowGap: 12 }) }}>
      {message}
      <Acts>{acts}</Acts>
    </View>
  );
}

const sideOfTheirs = (party: Party) => (party.kind === 'internal' ? 'client' : party.kind);

/** The message that asks the client what the contract leaves open: the same draft as Today's, from the same questions. */
function Asking({ call, name, wide, open, onOpen, onClose }: { call: CallBrief; name: string; wide: boolean; open: boolean; onOpen: () => void; onClose: () => void }) {
  const { locale } = useLook();
  const { me, project } = useSession();
  const { today } = call;
  const language = useReadableContract()?.language ?? locale;
  const theirs = useMemo(() => dayWords(language, today), [language, today]);
  const letter = useClientLetter({
    projectId: project!.id,
    projectName: project!.name,
    today,
    from: me.user.name,
    to: call.for,
    language,
    questions: [
      ...call.questions.map((q) => ({ key: q.key, ...forLetter(language, theirs, openOf(q)) })),
      ...answeredBefore(call.answered, call.questions).map((a) => ({ key: questionKeyOf(a.questionId), text: a.text, clauses: clausesOf(language, a.clauses), neededBy: null, answer: a.answer })),
    ],
  });
  return (
    <>
      <MessageButton
        name={name}
        step={letter.step}
        as="go"
        wide={wide}
        onDraft={() => {
          letter.draft();
          onOpen();
        }}
        onRead={onOpen}
        onUndo={letter.back}
      />
      <LetterPanel letter={letter} open={open} onClose={onClose} />
    </>
  );
}

interface PeopleProps extends Pick<ShownProps, 'party' | 'read' | 'missing' | 'w'> {
  tw: TeamPageWords;
  onInvite: (of: Member | null, again?: Expired) => void;
  onInvitation: (id: string) => void;
  /** For whoever changes who is on the project. */
  onAdd?: () => void;
  onRename?: () => void;
}

function People({ party, read, missing, w, tw, onInvite, onInvitation, onAdd, onRename }: PeopleProps) {
  const person = usePersonSheet();
  const about = useAbout(read, tw);
  const people = inOrder(party.people);
  const spoken = speaksFor(party);
  return (
    <View>
      <Heading>{w.people}</Heading>
      {people.length ? (
        <Rows label={w.people}>
          {people.map((one) => (
            <Row
              key={one.id}
              face={<Face {...faceOf(one, party.kind, read.me)} size="medium" />}
              name={one.name}
              note={about(one, one === spoken && people.length > 1 ? w.speaks[sideOfTheirs(party)] : null)}
              open={{ onPress: () => person.open(one.id) }}
              end={<Way of={one} read={read} w={tw} acts={{ invite: onInvite, invitation: ({ id }) => onInvitation(id) }} />}
            />
          ))}
        </Rows>
      ) : (
        <Words tone="mute">{tw.nobody}</Words>
      )}
      {/* Whether they can sign in stands beside each name, and that alone is what didn't come. */}
      {missing && people.some((one) => !one.hasAccount) ? <InvitationGone error={missing.error} onRetry={missing.retry} /> : null}
      {onAdd || onRename ? (
        <View style={{ marginTop: 14 }}>
          <Acts>
            {onAdd ? (
              <Act small said={tw.addFromOf(party.name)} onPress={onAdd}>
                {tw.adding.title}
              </Act>
            ) : null}
            {onRename ? (
              <Act small said={tw.renameOfOf(party.name)} onPress={onRename}>
                {tw.correcting.rename}
              </Act>
            ) : null}
          </Acts>
        </View>
      ) : null}
    </View>
  );
}

/** The documents shared with them. Who may read a document is the managers' decision, so they alone see it. */
function Reads({ partyId, w }: { partyId: string; w: PartyPageWords }) {
  const { m } = useLook();
  const documents = useDocuments();
  const shared = documents.data?.filter((d) => d.sharedWithParties?.includes(partyId));
  return (
    <View>
      <Heading>{w.reads}</Heading>
      {!shared ? (
        documents.error ? (
          <NotLoaded error={documents.error} onRetry={() => void documents.refetch()} />
        ) : (
          <Loading blocks={[{ kind: 'rows', count: 2 }]} />
        )
      ) : shared.length ? (
        <Rows label={w.reads}>
          {shared.map((d) => (
            <Row key={d.id} name={d.title} note={m.documentKinds[d.kind]} open={{ href: `/plan/documents/${d.id}` }} />
          ))}
        </Rows>
      ) : (
        <Nothing words={w.nothing} start={{ words: w.documents, href: '/plan/documents' }} />
      )}
    </View>
  );
}
