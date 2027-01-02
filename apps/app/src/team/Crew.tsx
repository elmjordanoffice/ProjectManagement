import type { ReactNode } from 'react';
import { View } from 'react-native';
import { managesOrganisation } from '@almodeer/domain';
import type { TeamPageWords } from '@almodeer/i18n';
import { Face } from '../drawings';
import { Act, AtEnd, Band, Facts, Lines, NotLoaded, Row, Rows, useLook, usePage, Words } from '../kit';
import { WriteTo } from '../matters/WriteTo';
import { ORG_PAGE_HREF } from '../organisation/pages';
import { rolesOf } from '../people/roleLine';
import { useSession } from '../state/session';
import { weeksOf } from '../tasks/weeks';
import { faceOf, peopleOn, sideWords, type TeamMissed, type TeamRead } from './useTeam';
import { expiredOf, inOrder, invitationOf, stillOn, strangers, type Expired, type Invitation, type Member, type Party } from './view';
import { NothingPlanned, Weeks, WeeksHead } from './Weeks';

export interface CrewActs {
  /** Opens somebody's own facts. */
  person: (id: string) => void;
  /** `again`: the one that ran out unused, whose address, part and side the new one begins with. */
  invite: (person: Member | null, again?: Expired) => void;
  invitation: (of: Invitation) => void;
  /** Puts a company's name right. */
  rename: (party: Party) => void;
  task: (id: string) => void;
}

interface CrewProps {
  read: TeamRead;
  missing: TeamMissed;
  /** Of whom the page's head has said that their weeks are too full, by their ids. */
  told: ReadonlySet<string>;
  w: TeamPageWords;
  acts: CrewActs;
}

/** The three columns of our side, in the parts of twelve: who, their weeks, what can be done. */
const PARTS = [5, 5, 2].map((of) => `${(of / 12) * 100}%` as const);

/** What somebody's part is, and whether they can sign in: ours to know, never a guest's, and nothing where it isn't known whether they were invited. Whoever was removed is said to be gone, until they are invited again. */
export function useAbout(read: TeamRead, w: TeamPageWords) {
  const { m } = useLook();
  const owns = managesOrganisation(useSession().orgRole);
  return (person: Member, part: string | null = null): ReactNode => {
    const roles = rolesOf(m, person);
    const sent = invitationOf(person, read.invitations);
    const late = expiredOf(person, read.expired, read.invitations);
    const none = late ? w.expiredOn(dayOf(late.expiresAt)) : person.onProject ? w.noAccount : m.registerPages.notOnProject;
    const shut = person.hasAccount || sent === undefined || (read.guest && person.onProject) ? null : sent ? stateOf(sent, w) : none;
    return <Lines of={[roles.length ? <Facts key="roles" of={roles} /> : null, part, ...(sent ? [shut] : (guestSays(person, owns, w) ?? [shut]))]} />;
  };
}

/** Of a guest of the organisation who was put on our own side, where none may be: how it stands, and the way to put it right, which is an owner's or an administrator's. */
export const guestSays = (person: Member, owns: boolean, w: TeamPageWords): string[] | null =>
  !person.guestOnOurs ? null : person.hasAccount ? [w.guests.still, ...(owns ? [] : [w.guests.ask])] : [w.guests.ended, owns ? w.guests.invite : w.guests.ask];

/** Where an owner or an administrator makes a guest who is still on our side a member: among the organisation's people, by inviting them there. */
export const Make = ({ of, w }: { of: Member; w: TeamPageWords }) => (
  <Act small href={ORG_PAGE_HREF.members} said={w.makeOfOf(of.name)}>
    {w.guests.make}
  </Act>
);

/** Whether inviting somebody would let them in: a manager's invitation leaves a guest one, and none comes onto our side. */
export const invitable = (person: Member, owns: boolean): boolean => owns || !person.guestOnOurs;

/** How an invitation stands: its link was handed on, or it is only ready. */
export const stateOf = (of: Invitation, w: TeamPageWords): string => (of.handedOn ? w.invitedOf(dayOf(of.handedOn), dayOf(new Date())) : w.link.notSent);
/** The day a moment falls on, where the reader is. */
export const dayOf = (at: Date): string => `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`;

/** What can be done about somebody: write to them, invite them, or look at their invitation. */
export function Way({ of, read, w, acts }: Pick<CrewProps, 'read' | 'w'> & { acts: Pick<CrewActs, 'invite' | 'invitation'>; of: Member }) {
  const owns = managesOrganisation(useSession().orgRole);
  if (of.email === read.me)
    return (
      <Words as="note" tone="mute">
        {w.you}
      </Words>
    );
  const sent = invitationOf(of, read.invitations);
  const late = expiredOf(of, read.expired, read.invitations);
  if (of.guestOnOurs && of.hasAccount && owns) return <Make of={of} w={w} />;
  if (read.invites && !of.hasAccount && sent !== undefined && (sent || invitable(of, owns)))
    return (
      <Act small landing={`person:${of.id}`} said={sent ? w.openOfOf(of.name) : late ? w.anewOfOf(of.name) : w.inviteOf(of.name)} onPress={() => (sent ? acts.invitation(sent) : acts.invite(of, late ?? undefined))}>
        {sent ? w.link.open : late ? w.link.anew : w.invite}
      </Act>
    );
  const { email } = of;
  const party = read.parties.find((p) => p.people.some((one) => one.id === of.id));
  return email && party ? (
    <WriteTo to={faceOf(of, party.kind, read.me)} email={email}>
      {(write) => (
        <Act small said={w.messageToOf(of.name)} onPress={write}>
          {w.message}
        </Act>
      )}
    </WriteTo>
  ) : null;
}

/** The people of the project, our own side first with the weeks ahead of them, then whoever we work with. */
export function Crew(props: CrewProps) {
  const { read, missing } = props;
  const others = read.parties.filter((p) => p.kind !== 'internal');
  const ours = read.parties.filter((p) => p.kind === 'internal');
  const unnamed = strangers(read.invitations ?? [], read.parties);
  const late = strangers(read.expired, read.parties);
  return (
    <>
      {ours.map((party) => (
        <Band key={party.id}>
          <Ours party={party} {...props} />
        </Band>
      ))}
      {unnamed.length || late.length || missing.invitations ? (
        <Band>
          <Unnamed of={unnamed} late={late} missing={missing.invitations} w={props.w} acts={props.acts} />
        </Band>
      ) : null}
      {others.map((party, i) => (
        <Band key={party.id} size={others.length > 2 ? 'half' : i ? 'beside' : 'lead'}>
          <Theirs party={party} {...props} />
        </Band>
      ))}
    </>
  );
}

function PartyName({ party, side, beside }: { party: Party; side: string; beside: boolean }) {
  return (
    <View style={beside ? { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 24 } : { gap: 2 }}>
      <Words as="title" heading={2} landing record style={beside ? { flexShrink: 1 } : undefined}>
        {party.name}
      </Words>
      <Words as="note" tone="mute">
        {side}
      </Words>
    </View>
  );
}

function Ours({ party, read, missing, told, w, acts }: CrewProps & { party: Party }) {
  const { c, layout, locale, scale } = useLook();
  const { width } = usePage();
  const about = useAbout(read, w);
  const people = inOrder(party.people);
  const { weeks, plan } = read;
  const planned = weeks && plan && weeks.people.length ? { of: weeks, tasks: plan.tasks } : null;
  // Three columns wherever the weeks keep a shape beside a name; else they stand under it.
  const columns = layout !== 'phone' && scale < 1.4 && width >= 600;
  const side = peopleOn(locale, w, sideWords(w, party, read.parties, read.guest), stillOn(party).length);
  const byPerson = new Map(weeks?.people.map((p) => [p.personId, p]));
  const starts = weeks?.weeks.map((x) => x.start) ?? [];
  // Where the weeks stand under the names, their dates stand over the first that are drawn.
  const firstDrawn = people.find((p) => weeksOf(byPerson.get(p.id) ?? { cells: [] }).some((week) => week.days > 0))?.id;
  return (
    <View>
      <PartyName party={party} side={side} beside={columns} />
      {planned && columns ? (
        <View style={{ flexDirection: 'row', marginTop: 10 }}>
          <View style={{ width: PARTS[0] }} />
          <View style={{ width: PARTS[1] }}>
            <WeeksHead of={planned.of} w={w} />
          </View>
        </View>
      ) : null}
      {missing.weeks ? <WeeksGone of={missing.weeks} w={w} /> : null}
      {people.length ? (
        <View role="list" aria-label={party.name} style={{ marginTop: 6 }}>
          {people.map((person, i) => {
            const row = (end: ReactNode) => (
              <Row face={<Face {...faceOf(person, party.kind, read.me)} size="small" />} name={person.name} note={about(person)} open={{ onPress: () => acts.person(person.id) }} {...(end ? { end } : null)} />
            );
            const way = <Way of={person} read={read} w={w} acts={acts} />;
            const load = byPerson.get(person.id);
            // Whoever has no task isn't among the weeks the server counts.
            const ahead = !planned ? null : load ? <Weeks of={load} starts={starts} tasks={planned.tasks} today={read.today} told={told.has(person.id)} w={w} onTask={acts.task} /> : <NothingPlanned w={w} />;
            return (
              <View key={person.id} role="listitem" style={[{ borderTopWidth: i ? 1 : 0, borderColor: c.hair }, columns && planned ? { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 } : null]}>
                {columns && planned ? (
                  <>
                    <View style={{ width: PARTS[0], paddingEnd: 24 }}>{row(null)}</View>
                    <View style={{ width: PARTS[1], paddingVertical: 10 }}>{ahead}</View>
                    <View style={{ width: PARTS[2] }}>
                      <AtEnd>{way}</AtEnd>
                    </View>
                  </>
                ) : (
                  <>
                    {row(way)}
                    {ahead ? (
                      <View style={{ paddingStart: 48, paddingBottom: 14, gap: 8 }}>
                        {planned && person.id === firstDrawn ? <WeeksHead of={planned.of} w={w} /> : null}
                        {ahead}
                      </View>
                    ) : null}
                  </>
                )}
              </View>
            );
          })}
        </View>
      ) : (
        <Nobody w={w} />
      )}
      {planned ? (
        <Words as="note" tone="mute" style={{ marginTop: 16 }}>
          {w.weeks.foot}
        </Words>
      ) : null}
      {read.edits ? (
        <View style={{ marginTop: 14, alignItems: 'flex-start' }}>
          <Act small said={w.renameOfOf(party.name)} onPress={() => acts.rename(party)}>
            {w.correcting.rename}
          </Act>
        </View>
      ) : null}
    </View>
  );
}

const Nobody = ({ w }: { w: TeamPageWords }) => (
  <Words tone="mute" style={{ marginTop: 12 }}>
    {w.nobody}
  </Words>
);

/** A client or a vendor: who they are, and the way to their own page. How much work they have is theirs. */
function Theirs({ party, read, w, acts }: CrewProps & { party: Party }) {
  const { locale } = useLook();
  const about = useAbout(read, w);
  const people = inOrder(party.people);
  return (
    <View>
      <PartyName party={party} side={peopleOn(locale, w, sideWords(w, party, read.parties, read.guest), stillOn(party).length)} beside={false} />
      {people.length ? (
        <View style={{ marginTop: 8 }}>
          <Rows label={party.name}>
            {people.map((person) => (
              <Row
                key={person.id}
                face={<Face {...faceOf(person, party.kind, read.me)} size="small" />}
                name={person.name}
                note={about(person)}
                open={{ onPress: () => acts.person(person.id) }}
                end={<Way of={person} read={read} w={w} acts={acts} />}
              />
            ))}
          </Rows>
        </View>
      ) : (
        <Nobody w={w} />
      )}
      {read.sees ? (
        <View style={{ marginTop: 14, alignItems: 'flex-start' }}>
          <Act small href={`/plan/team/${party.id}`} said={w.actOf(w.theirPage, party.name)}>
            {w.theirPage}
          </Act>
        </View>
      ) : null}
    </View>
  );
}

/** In the place of the weeks ahead, where they couldn't be read. */
const WeeksGone = ({ of, w }: { of: NonNullable<TeamMissed['weeks']>; w: TeamPageWords }) => (
  <View style={{ marginTop: 14 }}>
    <Words as="note" tone="mute">
      {w.person.weeks}
    </Words>
    <NotLoaded error={of.error} onRetry={of.retry} />
  </View>
);

/** Invitations to people the project doesn't name yet. They stand here until somebody opens one. */
function Unnamed({ of, late, missing, w, acts }: Pick<CrewProps, 'w' | 'acts'> & { of: readonly Invitation[]; /** Those that ran out unused. */ late: readonly Expired[]; missing: TeamMissed['invitations'] }) {
  const { m } = useLook();
  return (
    <View style={{ maxWidth: 820 }}>
      <Words as="title" heading={2} landing>
        {w.waiting}
      </Words>
      {missing ? <NotLoaded error={missing.error} onRetry={missing.retry} /> : null}
      <View style={{ marginTop: 8 }}>
        <Rows label={w.waiting}>
          {of.map((one) => (
            <Row
              key={one.id}
              name={one.email}
              note={<Facts of={[m.projectRoles[one.projectRole], one.partyName ? <Words key="party" record>{one.partyName}</Words> : null, stateOf(one, w)]} />}
              open={{ onPress: () => acts.invitation(one) }}
              landing={`invitation:${one.id}`}
            />
          ))}
          {late.map((one) => (
            <Row
              key={one.id}
              name={one.email}
              note={<Facts of={[m.projectRoles[one.projectRole], one.partyName ? <Words key="party" record>{one.partyName}</Words> : null, w.expiredOn(dayOf(one.expiresAt))]} />}
              end={
                <Act small said={w.anewOfOf(one.email)} landing={`invitation:${one.id}`} onPress={() => acts.invite(null, one)}>
                  {w.link.anew}
                </Act>
              }
            />
          ))}
        </Rows>
      </View>
    </View>
  );
}
