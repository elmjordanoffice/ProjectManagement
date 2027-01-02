import type { AppRouterOutputs } from '@almodeer/server/router';
import { Received, Shut, Waiting } from '@/invited/InvitedPage';
import { INVITED, reads } from '../answers/p3Team';
import { usePressed } from '../pressed';
import { Refused, served, type Answers } from '../served';

/** What somebody finds behind an invitation's link, before any of the app is theirs. */
type Me = NonNullable<AppRouterOutputs['me']['get']>;
type Pending = Me['pending'][number];

const base = reads()['me.get'] as Me;
const invitation: Pending = {
  id: INVITED,
  orgId: base.organisations[0]!.id,
  orgName: 'Sarab Systems',
  projectId: 'qpp',
  projectName: 'Qamar patient portal',
  orgRole: 'member',
  projectRole: 'team',
  invitedByName: 'Layla Haddad',
  expiresAt: new Date('2027-03-24T09:00:00Z'),
};
const dana: Me = { user: { ...base.user, name: 'Dana Yassin', email: 'dana@sarab.example' }, organisations: [], pending: [invitation] };
const elsewhere: Me = { ...dana, organisations: base.organisations };
const guest: Pending = { ...invitation, orgRole: 'guest', projectRole: 'client_rep' };
const organisation: Pending = { ...invitation, id: '01a2a6bf-0000-7000-8000-0000000000a3', projectId: null, projectName: null, projectRole: null, orgName: 'Bayan Hosting', invitedByName: 'Rami Nasser' };

const NONE: readonly RegExp[] = [];
const alone = (Page: () => React.ReactNode, over: Answers = {}, press = NONE) =>
  served({ at: `/invite/${INVITED}`, outside: true, answers: { ...reads(), ...over } }, function Alone() {
    usePressed(press);
    return <Page />;
  });
const join = [/^Join the project$|^الانضمام إلى المشروع$/];

export default {
  received: alone(() => <Received me={elsewhere} invitation={invitation} />),
  receivedFirst: alone(() => <Received me={dana} invitation={invitation} />),
  receivedClient: alone(() => <Received me={dana} invitation={guest} />),
  receivedOrganisation: alone(() => <Received me={dana} invitation={organisation} />),
  staysGuest: alone(() => <Received me={elsewhere} invitation={invitation} />, { 'invitations.accept': new Refused('notAllowed', 403) }, join),
  justEnded: alone(() => <Received me={elsewhere} invitation={invitation} />, { 'invitations.accept': new Refused('notFound', 404) }, join),
  notJoined: alone(() => <Received me={elsewhere} invitation={invitation} />, { 'invitations.accept': new Refused('INTERNAL_SERVER_ERROR') }, join),
  waiting: alone(() => <Waiting me={dana} />),
  waitingSeveral: alone(() => <Waiting me={{ ...dana, pending: [invitation, organisation] }} />),
  shut: alone(() => <Shut me={elsewhere} back={`/invite/${INVITED}`} />),
  withdrawn: alone(() => <Shut me={elsewhere} back={`/invite/${INVITED}`} over="withdrawn" />),
  unconfirmed: alone(() => <Shut me={{ ...elsewhere, user: { ...elsewhere.user, emailVerified: false } }} back={`/invite/${INVITED}`} />),
};
