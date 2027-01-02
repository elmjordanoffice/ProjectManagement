import PartyPage from '@/people/PartyPage';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { BAYAN, people, QAMAR, reads, type Reader } from '../answers/p3Team';
import { finished } from '../answers/p3Risks';
import { usePressed } from '../pressed';
import { Refused, served, type Answers } from '../served';

/** A party's page: the client's with questions to ask and without, the vendor's, and who else may read it. */
interface Of {
  of?: string;
  who?: Reader;
  press?: readonly RegExp[];
  over?: Answers;
}
const NONE: readonly RegExp[] = [];
const page = ({ of = QAMAR, who = 'layla', press = NONE, over }: Of = {}) =>
  served({ at: `/plan/team/${of}`, params: { partyId: of }, answers: { ...reads(who), ...over } }, function Page() {
    usePressed(press);
    return <PartyPage />;
  });

const answers = reads();
const call = answers['briefs.forCall'] as AppRouterOutputs['briefs']['forCall'];
const owed = answers['commitments.list'] as AppRouterOutputs['commitments']['list'];
const ours = new Set(people.parties.filter((p) => p.kind === 'internal').flatMap((p) => p.people.map((x) => x.id)));

export default {
  client: page(),
  asked: page({ over: { 'briefs.forCall': { ...call, questions: [] } } }),
  vendor: page({ of: BAYAN }),
  silent: page({ over: { 'notHeard.lastWords': { today: '2027-03-10', parties: [] } } }),
  list: page({ press: [/^Show as a list$|^عرضها كقائمة$/] }),
  adding: page({ of: BAYAN, press: [/^Add someone from |^إضافة شخص من /] }),
  renaming: page({ of: BAYAN, press: [/^Change the company’s name: |^تغيير اسم الشركة: /] }),
  letter: page({ press: [/^Message to|^رسالة إلى/] }),
  /** Nothing in the plan is owed either way. */
  nothing: page({ of: BAYAN, over: { 'commitments.list': { ...owed, commitments: owed.commitments.filter((c) => c.owners.every((o) => ours.has(o.personId)) && c.owedToPartyId !== BAYAN) } } }),
  member: page({ who: 'yousef' }),
  sponsor: page({ who: 'omar' }),
  outside: page({ who: 'salma' }),
  gone: page({ of: '01a2309e-0000-7000-8000-000000000000' }),
  finished: page({ over: finished }),
  loading: page({ over: { 'commitments.list': undefined } }),
  failed: page({ over: { 'commitments.list': new Refused('INTERNAL_SERVER_ERROR') } }),
  failedInvitations: page({ over: { 'invitations.list': new Refused('INTERNAL_SERVER_ERROR') } }),
};
