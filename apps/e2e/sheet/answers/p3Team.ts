/** What the demo project's server said on 10 March 2027 of who is on it, who does what and what each side owes, for the stories of Team and roles, a party and an invitation. */
import type { AppRouterOutputs } from '@almodeer/server/router';
import type { Answers } from '../served';
import captured from './p3-team.json';
import today from './p1-today.json';
import { readBy } from './p3Decisions';
import { as } from './p3Risks';

type Out = AppRouterOutputs;
type Runs = 'layla' | 'yousef' | 'omar';
export type Reader = Runs | 'hana' | 'salma';
type Letters = Out['matrix']['letters'];
type People = Out['projects']['people'];
export type Member = People['parties'][number]['people'][number];
export type Invitation = Out['invitations']['list'][number];

const told = captured as unknown as {
  people: People;
  salmaPeople: People;
  deliverables: Out['registerPages']['deliverables'];
  letters: Record<Runs, Letters>;
  gaps: Out['gaps']['list'];
  workload: Record<'layla' | 'yousef', Out['tasks']['workload']>;
  drafting: Out['drafting']['state'];
  reach: Record<Runs | 'salma', Out['registerPages']['reach']>;
};

export const QAMAR = '01a2309e-2fb8-726a-9fa9-80a6771b47b7';
export const BAYAN = '01a2309e-33a0-79e5-a2ca-a14df9f98f9f';
export const { people, letters, gaps, deliverables, workload } = told;
export const personOf = (name: string): Member => people.parties.flatMap((p) => p.people).find((p) => p.name === name)!;

export const INVITED = '01a2a6bf-0000-7000-8000-0000000000a1';
const project = today['projects.get'] as unknown as NonNullable<Out['projects']['get']>;
const roles = { layla: 'manager', hana: 'co_manager', yousef: 'team', omar: 'sponsor', salma: 'client_rep' } as const;
const manages = (who: Reader) => who === 'layla' || who === 'hana';
const runs = (who: Reader): Runs => (who === 'yousef' || who === 'omar' ? who : 'layla');

/** The team as each of them reads it, with who does what already given. */
export const reads = (who: Reader = 'layla'): Answers => ({
  ...(who === 'salma' ? as('salma') : readBy(who)),
  'projects.get': { ...project, myRole: roles[who], can: { invite: manages(who), readContent: true, manage: manages(who), editDetails: who === 'layla' } },
  'projects.people': who === 'salma' ? told.salmaPeople : people,
  'projects.documents': today['projects.documents'],
  'invitations.list': [],
  'registerPages.reach': told.reach[who === 'hana' ? 'layla' : who],
  'registerPages.deliverables': manages(who) ? deliverables : null,
  'matrix.letters': who === 'salma' ? { canManage: false, letters: [], drafts: [] } : letters[runs(who)],
  'gaps.list': manages(who) ? { ...gaps, open: [] } : null,
  'drafting.state': manages(who) ? told.drafting : { visible: false },
  'tasks.workload': who === 'yousef' ? workload.yousef : workload.layla,
  'plan.get': today['plan.get'],
  'commitments.list': today['commitments.list'],
  'notHeard.lastWords': { today: '2027-03-10', parties: [{ id: QAMAR, on: '2027-02-17' }, { id: BAYAN, on: '2027-03-03' }] } satisfies Out['notHeard']['lastWords'],
  'briefs.forCall': today['briefs.forCall'],
  ...Object.fromEntries(['matrix.setLetter', 'gaps.dismiss', 'gaps.reopen', 'registers.confirm', 'registers.confirmAll', 'registers.setAside', 'invitations.handed', 'invitations.revoke'].map((name) => [name, {}])),
  'invitations.create': { id: INVITED },
});

/** An invitation whose link nobody has copied yet, unless `over` says when it was. */
export const invitationFor = ({ email }: Pick<Member, 'email'>, over: Partial<Invitation> = {}): Invitation => ({
  id: INVITED,
  email: email!,
  orgRole: 'member',
  projectRole: 'team',
  partyId: null,
  partyName: null,
  invitedByName: 'Layla Haddad',
  expiresAt: new Date('2027-03-24T09:00:00Z'),
  createdAt: new Date('2027-03-10T09:00:00Z'),
  handedOn: null,
  link: `https://almodeer.example/invite/${INVITED}`,
  ...over,
});

/** Before anybody has a part. */
export const nobodyYet: Answers = { 'matrix.letters': { ...letters.layla, letters: [] }, 'gaps.list': gaps };
