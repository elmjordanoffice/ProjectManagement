import { useEffect } from 'react';
import { usePersonSheet } from '@/people/PersonSheet';
import TablePage from '@/team/TablePage';
import { TeamPage } from '@/team/TeamPage';
import { administrator, deliverables, gaps, guestOnOurs, invitationFor, letters, nobodyYet, people, personOf, reads, type Reader } from '../answers/p3Team';
import { finished } from '../answers/p3Risks';
import { usePressed } from '../pressed';
import { Refused, served, type Answers } from '../served';

/** People: the team, who does what, one person's panel and the invitation, as each person who may finds them. */
interface Of {
  who?: Reader;
  params?: Record<string, string>;
  press?: readonly RegExp[];
  /** Whose panel stands open. */
  person?: string;
  over?: Answers;
}
const NONE: readonly RegExp[] = [];

const page = ({ who = 'layla', params = {}, press = NONE, person, over }: Of = {}) =>
  served({ at: '/plan/team', params, answers: { ...reads(who), ...over } }, function Page() {
    const { open } = usePersonSheet();
    useEffect(() => {
      if (person) open(personOf(person).id);
    }, [open]);
    usePressed(press);
    return <TeamPage />;
  });
const duties = (of: Of = {}) => page({ ...of, params: { view: 'responsibilities', ...of.params } });
const table = ({ who = 'layla', over }: Of = {}) => served({ at: '/plan/team/table', answers: { ...reads(who), ...over } }, TablePage);

const dana = personOf('Dana Yassin');
const made: Answers = { 'invitations.list': [invitationFor(dana)] };
const waiting: Answers = {
  'invitations.list': [invitationFor(dana, { handedOn: new Date('2027-03-08T09:00:00Z') }), invitationFor({ email: 'nadia@qamar-health.example' }, { id: '01a2a6bf-0000-7000-8000-0000000000a2', orgRole: 'guest', projectRole: 'client_rep', partyId: people.parties.find((p) => p.kind === 'client')!.id, partyName: 'Qamar Health Cluster' })],
};
/** What stands beside the people didn't come: who was invited, and the weeks ahead. */
const partly: Answers = { 'invitations.list': new Refused('INTERNAL_SERVER_ERROR'), 'tasks.workload': new Refused('INTERNAL_SERVER_ERROR') };
/** Everybody has an account, so nobody is left to invite. */
const everyone: Answers = { 'projects.people': { parties: people.parties.map((p) => ({ ...p, people: p.people.map((x) => ({ ...x, hasAccount: true })) })) } };
/** Yousef was removed: his work is still his by name, he isn't counted, and he can be invited again. */
const removed: Answers = {
  'projects.people': { parties: people.parties.map((p) => ({ ...p, people: p.people.map((x) => (x.name === 'Yousef Karim' ? { ...x, hasAccount: false, onProject: false, projectRole: null } : x)) })) },
};
/** What is written of Dana is saved, and read again as it was written. */
const corrects = (): Answers => {
  let now = dana;
  return {
    // A save waits until all that is read from the plan was read again.
    ...Object.fromEntries(['plans.list', 'kickoff.state', 'status.read'].map((name) => [name, new Refused('FORBIDDEN', 403)])),
    'briefs.list': [],
    'commitments.drafts': [],
    'projects.people': () => ({ parties: people.parties.map((p) => ({ ...p, people: p.people.map((x) => (x.id === dana.id ? now : x)) })) }),
    'team.correct': ({ name, roleTitle, email }: { name: string; roleTitle: string | null; email: string | null }) => {
      now = { ...now, name, roleTitle, email, version: now.version + 1 };
      return { version: now.version, withdrew: false };
    },
  };
};
/** Two people answer for the handbook, and nobody for the training. */
const unsettled: Answers = {
  'matrix.letters': {
    ...letters.layla,
    letters: letters.layla.letters.filter((l) => !(l.subject === 'Training materials' && l.letter === 'A')).map((l) => (l.subject === 'Operations handbook' && l.letter === 'R' ? { ...l, letter: 'A' as const } : l)),
  },
  'gaps.list': { ...gaps, open: gaps.open.filter((g) => ['Training materials', 'Operations handbook'].includes(String(g.params['name']))) },
};
/** Somebody said that nobody has to answer for the training. Taking that back is refused once, and then the server goes by its own name for it. */
const waived = (): Answers => {
  const [one] = gaps.open.filter((g) => g.params['name'] === 'Training materials');
  let [refused, stands] = [false, true];
  const again = ({ key }: { key: string }) => {
    if (!refused) return ((refused = true), new Refused('INTERNAL_SERVER_ERROR'));
    const reopened = Number(key === one!.key && stands);
    if (reopened) stands = false;
    return { reopened };
  };
  return {
    'matrix.letters': { ...letters.layla, letters: letters.layla.letters.filter((l) => !(l.subject === 'Training materials' && l.letter === 'A')) },
    'gaps.list': () => ({ ...gaps, open: stands ? [] : [one!], dismissed: stands ? [{ ...one!, reason: 'No one needed', dismissedBy: 'Layla Haddad', dismissedOn: '2027-03-10' }] : [] }),
    'gaps.reopen': again,
  };
};
const drafts: Answers = { ...nobodyYet, 'matrix.letters': { ...letters.layla, letters: [], drafts: letters.layla.letters.slice(0, 6).map((l) => ({ ...l, state: 'draft' as const })) } };
/** A letter on something that is no longer in the contract: it is read, and can't be opened. */
const gone: Answers = { 'matrix.letters': { ...letters.layla, letters: letters.layla.letters.map((l) => (l.subject === 'Training materials' ? { ...l, subjectKey: 'deliverable:gone', subject: 'Printed user guides' } : l)) } };
const training = /^Training materials/;
/** Sami worked with us as a guest of the organisation until that ended, and Yousef still does. */
const shutOut = guestOnOurs('Sami Odeh', { projectRole: null });
const stands = guestOnOurs('Yousef Karim', {});
const ANOTHER = /^Another company|^شركة أخرى/;
const SIGNS = /^Yes$|^نعم$/;
const correct = (name: string) => new RegExp(`^(Correct the details of|تصحيح البيانات:) \\u2068?${name.replace(' ', '\\s')}\\u2069?$`);

export default {
  manager: page(),
  invited: page({ over: waiting }),
  removed: page({ over: removed }),
  everyone: page({ over: everyone }),
  finished: page({ over: finished }),
  member: page({ who: 'yousef' }),
  sponsor: page({ who: 'omar' }),
  client: page({ who: 'salma' }),
  loading: page({ over: { 'projects.people': undefined } }),
  failed: page({ over: { 'projects.people': new Refused('INTERNAL_SERVER_ERROR') } }),
  failedPartly: page({ over: partly }),

  person: page({ person: 'Tariq Habib' }),
  personRemoved: page({ person: 'Yousef Karim', over: removed }),
  personOwn: page({ who: 'yousef', person: 'Yousef Karim' }),
  personClient: page({ person: 'Salma Rahman' }),
  personForClient: page({ who: 'salma', person: 'Layla Haddad' }),
  personInvited: page({ person: 'Dana Yassin', over: waiting }),
  personWaits: page({ person: 'Dana Yassin', over: { 'invitations.list': undefined } }),
  personFailed: page({ person: 'Dana Yassin', over: partly }),

  personShutOut: page({ person: 'Sami Odeh', over: shutOut }),
  personShutOutAdmin: page({ person: 'Sami Odeh', over: { ...administrator, ...shutOut } }),
  personGuest: page({ person: 'Yousef Karim', over: stands }),
  personGuestAdmin: page({ person: 'Yousef Karim', over: { ...administrator, ...stands } }),

  adding: page({ params: { invite: '1' } }),
  addingMissing: page({ params: { invite: '1' }, press: [/^Add them$|^إضافته$/] }),
  addingCompany: page({ params: { invite: '1' }, press: [ANOTHER] }),
  addingInvited: page({ params: { invite: '1' }, press: [/^Sarab Systems/, SIGNS] }),
  addingCompanyInvited: page({ params: { invite: '1' }, press: [ANOTHER, SIGNS] }),
  correcting: page({ person: 'Dana Yassin', press: [correct('Dana Yassin')], over: waiting }),
  corrected: page({ person: 'Dana Yassin', over: corrects() }),
  correctingOwn: page({ person: 'Yousef Karim', press: [correct('Yousef Karim')] }),
  renaming: page({ press: [/^Change the company’s name: |^تغيير اسم الشركة: /] }),

  administrator: page({ over: administrator }),
  inviting: page({ params: { invite: '1' }, over: administrator }),
  invitingMissing: page({ params: { invite: '1' }, press: [/^Make the invitation$|^إنشاء الدعوة$/], over: administrator }),
  invitingDana: page({ press: [/^Invite \u2068?Dana\sYassin\u2069?$|^دعوة \u2068?Dana\sYassin\u2069?$/] }),
  link: page({ over: made, press: [/^Invitation for \u2068?Dana\sYassin\u2069?$|^رابط دعوة \u2068?Dana\sYassin\u2069?$/] }),

  duties: duties(),
  dutiesOpen: duties({ press: [training] }),
  dutiesStart: duties({ over: nobodyYet }),
  dutiesUnsettled: duties({ over: unsettled }),
  dutiesWaived: duties({ over: waived() }),
  dutiesDrafts: duties({ over: drafts }),
  dutiesChange: duties({ press: [training, /^Change who does what: |^تغيير توزيع العمل: /] }),
  dutiesNone: duties({ over: { ...nobodyYet, 'registerPages.deliverables': { ...deliverables!, deliverables: [] }, 'gaps.list': { ...gaps, open: [] } } }),
  dutiesMember: duties({ who: 'yousef' }),
  dutiesSponsor: duties({ who: 'omar' }),

  table: table(),
  tableGone: table({ over: gone }),
  tableStart: table({ over: nobodyYet }),
  tableMember: table({ who: 'yousef' }),
  tableClient: table({ who: 'salma' }),
};
