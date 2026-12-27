import { useState } from 'react';
import type { AppRouterOutputs } from '@almodeer/server/router';
import NewProjectRoute from '../../../app/app/(app)/projects/new';
import { draftKey, emptyDraft, keepDraft, type Draft, type File, type Form } from '@/newProject/draft';
import type { ContractDetail, PersonRow } from '@/newProject/form';
import recorded from '../answers/p5-new-project.json';
import { Refused, served, type Answers } from '../served';
import type { Stories } from '../story';

/** Starting a project, step by step, as a project manager and as an administrator of the demo organisation do it. */

type Setup = AppRouterOutputs['newProject']['setup'];
type Who = Answers & { 'newProject.setup': Setup };

const { layla, maha } = recorded as unknown as { layla: Who; maha: Who };
const AT = '/projects/new';
const NEW = '01a2b000-0000-7000-8000-000000000001';

const file = (name: string, kind: File['kind'] = 'contract'): File => ({ key: name, name, kind, file: { name, size: 48_000, uri: '', mimeType: null } });
const CONTRACT = file('home-delivery-contract.docx');
const at = (clause: string, value: string, text: string, quote = value): ContractDetail => ({ clause, value, quote, text, document: 'Home delivery contract' });
const FOUND = {
  client: at('1.1', 'Wadi Ghaim Pharmacies', 'This agreement is made between Sarab Systems (the “Supplier”) and Wadi Ghaim Pharmacies (the “Client”).'),
  startsOn: at('2.1', '2027-04-04', 'The Supplier shall begin the services on 4 April 2027, at its own offices and at the Client’s branches.', '4 April 2027'),
  finishesOn: at('3.4', '2027-09-30', 'Delivery from every branch shall be in service no later than 30 September 2027. Delay is subject to clause 9.', 'no later than 30 September 2027'),
};
const WAYS = [{ clause: '3.1', quote: 'iterations', text: 'The Supplier shall deliver the services in iterations of two weeks, each followed by a review with the Client.', document: 'Home delivery contract' }];
const person = (name: string, role: PersonRow['role'], email = '', roleTitle = ''): PersonRow => ({ key: name, name, role, email, roleTitle });
const PEOPLE = [person('Omar Saleh', 'sponsor', 'omar@sarab.example'), person('Lina Farouk', 'team', 'lina@sarab.example', 'Developer'), person('Reem Khatib', 'client_rep', 'reem@wadi-ghaim.example', 'Operations lead')];

const contract: Partial<Form> = { files: [CONTRACT] };
const details: Partial<Form> = { ...contract, name: 'Wadi Ghaim home delivery', code: 'WGH', client: FOUND.client.value, startsOn: FOUND.startsOn.value, finishesOn: FOUND.finishesOn.value, fromContract: FOUND };
const people: Partial<Form> = { ...details, way: 'sprints', people: PEOPLE };

/** The server's part of what is no query: a file is read, or kept. */
const answerFiles = (kept: boolean) => {
  const real = globalThis.fetch;
  globalThis.fetch = (asked, init) => (/\/api\/projects\//.test(String(asked)) ? Promise.resolve(new Response(JSON.stringify(kept ? { id: 'file' } : { error: 'failed' }), { status: kept ? 200 : 500 })) : real(asked, init));
};

interface Begun extends Partial<Omit<Draft, 'form'>> {
  form?: Partial<Form>;
}

function page(begun: Begun | null = null, answers: Answers = {}, who: Who = layla, { keeps = true, setup = {} }: { keeps?: boolean; setup?: Partial<Setup> } = {}) {
  const Page = () => {
    useState(() => {
      answerFiles(keeps);
      const { user, organisations } = who['me.get'] as { user: { id: string }; organisations: { id: string }[] };
      const empty = emptyDraft('Sarab Systems');
      if (begun) keepDraft(draftKey(organisations[0]!.id, user.id), { ...empty, ...begun, form: { ...empty.form, ...begun.form } });
    });
    return <NewProjectRoute />;
  };
  const made = {
    'newProject.create': (input: { people: { role: string; email: string | null }[]; managerId: string | null }) => ({
      projectId: NEW,
      ourPartyId: 'ours',
      clientPartyId: 'client',
      people: input.people.map((one, i) => ({ personId: `person-${i}`, partyId: one.role === 'client_rep' ? 'client' : 'ours', email: one.email, role: one.role })),
      joined: input.managerId === null,
    }),
    'invitations.create': {},
  };
  return served({ at: AT, answers: { ...who, 'newProject.setup': { ...who['newProject.setup'], deputy: true, ...setup }, ...made, ...answers } }, Page);
}

const reading = (over: object) => ({ 'reading.state': { canManage: true, ai: { available: true, reason: null }, documents: { parsed: 1, pending: 0 }, run: null, counts: null, ...over } });
const FOUR = (maha['newProject.setup'] as Setup).templates;

const stories: Stories = {
  start: page(),
  plain: page(null, {}, layla, { setup: { templates: [] } }),
  template: page({ form: { template: FOUR[0]!.id } }),
  reading: page({ form: contract, reading: 'busy' }),
  found: page({ form: details, reading: 'done', ways: WAYS }),
  nothing: page({ form: { files: [CONTRACT, file('Annex B delivery schedule.pdf', 'annex')] }, reading: 'done' }),
  refused: page({ form: contract, refused: { [CONTRACT.key]: 'scanned' } }),
  'not-read': page({ form: contract, reading: 'failed' }),
  off: page({ form: contract }, {}, layla, { setup: { deputy: false } }),
  /** Its words are there again after the app was closed; its files are to be chosen again. */
  away: page({ form: { ...details, files: [] }, ways: WAYS, away: [CONTRACT, file('Annex B delivery schedule.pdf', 'annex')] }),
  details: page({ form: details, step: 'details', reading: 'done', ways: WAYS }),
  'details-busy': page({ form: contract, step: 'details', reading: 'busy' }),
  'details-way': page({ form: { ...details, way: 'sprints' }, step: 'details', reading: 'done', ways: WAYS }),
  'details-template': page({ form: { ...details, template: FOUR[0]!.id }, step: 'details' }),
  blank: page({ step: 'details' }),
  wrong: page({ form: { name: 'Wadi Ghaim home delivery', code: 'QPP', codeTyped: true, startsOn: '2027-09-30', finishesOn: '2027-04-04' }, step: 'details' }),
  people: page({ form: people, step: 'people', reading: 'done' }, reading({ run: { status: 'succeeded' }, counts: { proposed: 31 } })),
  'people-reading': page({ form: people, step: 'people', reading: 'done' }, reading({ run: { status: 'running' } })),
  'people-failing': page({ form: people, step: 'people', reading: 'done' }, { 'invitations.create': new Refused('failed') }, layla, { keeps: false }),
  'people-blank': page({ form: { name: 'Clinic queue screens', code: 'CQS' }, step: 'people' }),
  'people-wrong': page({ form: { ...people, client: '', people: [...PEOPLE.slice(0, 2), person('Reem Khatib', 'client_rep', 'omar@sarab.example')] }, step: 'people' }),
  'people-named': page({ form: people, step: 'people', reading: 'done' }, {}, maha),
  'people-handed': page({ form: { ...people, managerId: maha['newProject.setup'].members[2]!.id }, step: 'people' }, {}, maha),
  'people-refused': page({ form: people, step: 'people' }, { 'newProject.create': new Refused('INTERNAL_SERVER_ERROR') }),
  loading: page(null, { 'newProject.setup': undefined }),
  failed: page(null, { 'newProject.setup': new Refused('INTERNAL_SERVER_ERROR') }),
  'not-allowed': page(null, { 'newProject.setup': new Refused('notAllowed', 403) }),
};
export default stories;
