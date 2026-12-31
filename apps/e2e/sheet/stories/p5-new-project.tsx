import { useState } from 'react';
import type { AppRouterOutputs } from '@almodeer/server/router';
import NewProjectRoute from '../../../app/app/(app)/projects/new';
import { draftKey, emptyDraft, keepDraft, type Draft } from '@/newProject/draft';
import type { ContractDetail, NewProjectForm, PersonRow } from '@/newProject/form';
import type { KeptContract } from '@/newProject/kept';
import { keepGoing, type Started } from '@/newProject/going';
import { send, type Arrived, type Rising } from '@/newProject/rising';
import recordedKept from '../answers/p5-kept.json';
import recorded from '../answers/p5-new-project.json';
import { Refused, served, type Answers } from '../served';
import type { Stories } from '../story';

/** Starting a project, step by step, as a project manager and as an administrator of the demo organisation do it. */

type Setup = AppRouterOutputs['newProject']['setup'];
type Who = Answers & { 'newProject.setup': Setup };

const { layla, maha } = recorded as unknown as { layla: Who; maha: Who };
const AT = '/projects/new';
const NEW = '01a2b000-0000-7000-8000-000000000001';

/** What the server found in two contracts of its own samples, each with its annex. */
const { demo, arabic, open, openArabic, openSaid, openArabicSaid } = recordedKept as unknown as Record<'demo' | 'arabic' | 'open' | 'openArabic' | 'openSaid' | 'openArabicSaid', KeptContract>;
const NOTHING_SAID = { name: null, client: null, startsOn: null, finishesOn: null };
const alone = (kept: KeptContract, over: Partial<KeptContract> = {}): KeptContract => ({ ...kept, files: kept.files.slice(0, 1), days: [], hijri: [], open: [], clauses: {}, details: NOTHING_SAID, ways: [], ...over });
/** Sixty days of monthly reports and payments, over three years. */
const SIXTY = Array.from({ length: 60 }, (_, i) => {
  const on = new Date(Date.UTC(2027, 0, 17 + i * 18)).toISOString().slice(0, 10);
  const said = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(on));
  const what = ['The Supplier shall deliver the monthly report', 'The Client shall pay the instalment', 'The steering group meets', 'Acceptance of the module is due'][i % 4]!;
  const before = `${what} on `;
  return { on, said: null, places: [{ passageId: `sixty:${i}`, documentId: 'sixty', documentTitle: 'Office fit-out works contract', language: 'en' as const, clauseRef: `${4 + Math.floor(i / 10)}.${(i % 10) + 1}`, sentence: `${before}${said}.`, cut: [false, false] as [boolean, boolean], start: 0, day: [before.length, before.length + said.length] as [number, number] }] };
});
const hijri = (clauseRef: string, before: string, day: string, after: string) => ({ passageId: `hijri:${clauseRef}`, documentId: 'hijri', documentTitle: 'عقد صيانة المباني', language: 'ar' as const, clauseRef, sentence: `${before}${day}${after}`, cut: [false, false] as [boolean, boolean], start: 0, day: [before.length, before.length + day.length] as [number, number] });
const HIJRI = [
  hijri('٢-١', 'تبدأ مدة العقد في ', '١ رجب ١٤٤٨هـ', '، وتستمر سنة هجرية واحدة.'),
  hijri('٤-٣', 'يسلّم المقاول خطة الصيانة السنوية في موعد أقصاه ', '١٥ شعبان ١٤٤٨هـ', '.'),
  hijri('٧-٢', 'تُجرى الزيارة الأخيرة قبل ', '٣٠ جمادى الآخرة ١٤٤٩هـ', '.'),
];

const at = (clause: string, value: string, text: string, quote = value): ContractDetail => ({ clause, value, quote, text, document: 'Home delivery contract' });
const FOUND = {
  client: at('1.1', 'Wadi Ghaim Pharmacies', 'This agreement is made between Sarab Systems (the “Supplier”) and Wadi Ghaim Pharmacies (the “Client”).'),
  startsOn: at('2.1', '2027-04-04', 'The Supplier shall begin the services on 4 April 2027, at its own offices and at the Client’s branches.', '4 April 2027'),
  finishesOn: at('3.4', '2027-09-30', 'Delivery from every branch shall be in service no later than 30 September 2027. Delay is subject to clause 9.', 'no later than 30 September 2027'),
};
const WAYS = [{ clause: '3.1', quote: 'iterations', text: 'The Supplier shall deliver the services in iterations of two weeks, each followed by a review with the Client.', document: 'Home delivery contract' }];
/** A contract that is there, with what the steps after it start from. */
const HOME = alone(demo, { files: [{ id: 'home', name: 'home-delivery-contract.docx', kind: 'contract', pages: 9, clauses: 41 }], details: { ...NOTHING_SAID, ...FOUND }, ways: WAYS });
/** One that says none of the four plainly: whoever starts the project picks from its own words. */
const names = (value: string): ContractDetail => ({ value, clause: null, quote: value, text: value, document: 'Port signal agreement' });
const party = (value: string): ContractDetail => ({ value, clause: null, quote: value, text: 'This Agreement is made between Khaleej Marina Authority (Customer) and Nabd Controls (Service Provider)', document: 'Port signal agreement' });
const OFFERS: KeptContract = { ...demo, files: [{ ...demo.files[0]!, name: 'port-signal-agreement.pdf' }], details: NOTHING_SAID, offers: { names: [names('Professional Services Agreement'), names('Port signal maintenance, Khaleej marina')], clients: [party('Khaleej Marina Authority'), party('Nabd Controls')] } };
const person = (name: string, role: PersonRow['role'], email = '', roleTitle = ''): PersonRow => ({ key: name, name, role, email, roleTitle });
const PEOPLE = [person('Omar Saleh', 'sponsor', 'omar@sarab.example'), person('Lina Farouk', 'team', 'lina@sarab.example', 'Developer'), person('Reem Khatib', 'client_rep', 'reem@wadi-ghaim.example', 'Operations lead')];

const details: Partial<NewProjectForm> = { name: 'Wadi Ghaim home delivery', code: 'WGH', client: FOUND.client.value, startsOn: FOUND.startsOn.value, finishesOn: FOUND.finishesOn.value, fromContract: FOUND };
const people: Partial<NewProjectForm> = { ...details, way: 'sprints', people: PEOPLE };

interface Begun extends Partial<Omit<Draft, 'form'>> {
  form?: Partial<NewProjectForm>;
}

/** A file on its way, as far as it has come. */
interface OnItsWay {
  name: string;
  size?: number;
  kind?: Rising['kind'];
  /** Of a hundred. Nothing where the line broke. */
  sent?: number;
  came?: Arrived;
}

function page(begun: Begun | null = null, answers: Answers = {}, who: Who = layla, { setup = {}, kept = null, says = null, rising = [], theirs }: { setup?: Partial<Setup>; kept?: KeptContract | null; says?: KeptContract | null; rising?: OnItsWay[]; theirs?: Pick<Started, 'form' | 'way' | 'manager'> } = {}) {
  const Page = () => {
    useState(() => {
      const { user, organisations } = who['me.get'] as { user: { id: string }; organisations: { id: string }[] };
      const empty = emptyDraft('Sarab Systems');
      const key = draftKey(organisations[0]!.id, user.id);
      if (begun) keepDraft(key, { ...empty, filledBy: kept?.files.map(({ id }) => id).join(' ') ?? null, ...begun, form: { ...empty.form, ...begun.form } });
      if (theirs) keepGoing(key, { state: 'theirs', started: { ...theirs, made: { id: NEW, name: theirs.form.name, joined: false, notInvited: [], already: false }, contract: true } });
      for (const { name, size = 3_550_000, kind = 'contract', sent, came } of rising)
        send(
          key,
          { key: name, kind, file: { name, size, uri: '', mimeType: null } },
          (_, onSent) => {
            if (sent === undefined && !came) return Promise.reject(new TypeError('Failed to fetch'));
            if (sent !== undefined) onSent(sent / 100);
            return came ? Promise.resolve(came) : new Promise<never>(() => undefined);
          },
          () => undefined,
        );
    });
    return <NewProjectRoute />;
  };
  const made = {
    'newProject.create': ({ managerId }: { managerId: string | null }) => ({ projectId: NEW, joined: managerId === null, invited: [], notInvited: [], already: false }),
    'newProject.kept': kept,
    'newProject.forget': null,
    'newProject.sayDate': says,
  };
  return served({ at: AT, answers: { ...who, 'newProject.setup': { ...who['newProject.setup'], deputy: false, ...setup }, ...made, ...answers } }, Page);
}

const FOUR = (maha['newProject.setup'] as Setup).templates;

const NEW_HERE = { templates: [], today: '2026-12-31' };
const first = (over: Parameters<typeof page>[3] = {}) => page(null, {}, layla, { ...over, setup: { ...NEW_HERE, ...over.setup } });
const sent = (name: string, over: Partial<OnItsWay> = {}) => first({ rising: [{ name, ...over }] });

const stories: Stories = {
  start: first(),
  template: page({ form: { template: FOUR[0]!.id } }),
  sending: sent('Qamar patient portal agreement.pdf', { sent: 36 }),
  reading: sent('Qamar patient portal agreement.pdf', { sent: 100 }),
  dates: first({ kept: demo }),
  'dates-deputy': first({ kept: demo, setup: { deputy: true } }),
  'dates-arabic': first({ kept: arabic }),
  /** Two that can be read two ways and one that can't be read. Saying one of them answers with all of them said. */
  'dates-open': first({ kept: open, says: openSaid }),
  'dates-open-arabic': first({ kept: openArabic, says: openArabicSaid }),
  'dates-said': first({ kept: openSaid }),
  'dates-said-arabic': first({ kept: openArabicSaid }),
  /** An annex on its way beside them, and one that can't be read. */
  'dates-annex': first({ kept: alone(demo, { days: demo.days.slice(0, 4), clauses: demo.clauses }), rising: [{ name: 'Annex B delivery schedule.pdf', kind: 'annex', sent: 100 }, { name: 'Annex C signatures.pdf', kind: 'annex', came: { refused: 'scanned' } }] }),
  'no-date': first({ kept: alone(demo) }),
  sixty: first({ kept: alone(demo, { files: [{ id: 'sixty', name: 'Office fit-out works contract.docx', kind: 'contract', pages: 48, clauses: 212 }], days: SIXTY }) }),
  hijri: first({ kept: alone(demo, { files: [{ id: 'hijri', name: 'عقد صيانة المباني.docx', kind: 'contract', pages: 11, clauses: 34 }], hijri: HIJRI }) }),
  scan: sent('Signed contract.pdf', { came: { refused: 'scanned' } }),
  password: sent('Signed contract.pdf', { came: { refused: 'password' } }),
  empty: sent('Contract.docx', { came: { refused: 'empty' } }),
  lost: sent('Qamar patient portal agreement.pdf'),
  'not-kept': sent('Qamar patient portal agreement.pdf', { came: { failed: true } }),
  details: page({ form: details, step: 'details' }, {}, layla, { kept: HOME, setup: { deputy: true } }),
  /** As it stands once a contract was read: what it says plainly is filled in, each with its clause, and its own title is offered. */
  'details-read': page({ step: 'details', filledBy: null }, {}, layla, { kept: demo }),
  'details-read-arabic': page({ step: 'details', filledBy: null }, {}, layla, { kept: arabic }),
  /** Two of the four are empty, and then all: what the contract holds of them is offered. */
  'details-two': page({ step: 'details', filledBy: null }, {}, layla, { kept: { ...demo, details: { ...demo.details, finishesOn: null } } }),
  'details-offers': page({ step: 'details', filledBy: null }, {}, layla, { kept: OFFERS }),
  'details-offers-arabic': page({ step: 'details', filledBy: null }, {}, layla, { kept: { ...arabic, details: NOTHING_SAID } }),
  'details-busy': page({ step: 'details' }, {}, layla, { rising: [{ name: 'home-delivery-contract.docx', sent: 100 }] }),
  'details-way': page({ form: { ...details, way: 'sprints' }, step: 'details' }, {}, layla, { kept: HOME, setup: { deputy: true } }),
  'details-template': page({ form: { ...details, template: FOUR[0]!.id }, step: 'details' }, {}, layla, { kept: HOME }),
  blank: page({ step: 'details' }),
  wrong: page({ form: { name: 'Wadi Ghaim home delivery', code: 'QPP', codeTyped: true, startsOn: '2027-09-30', finishesOn: '2027-04-04' }, step: 'details' }),
  people: page({ form: people, step: 'people' }, {}, layla, { kept: HOME, setup: { deputy: true } }),
  'people-blank': page({ form: { name: 'Clinic queue screens', code: 'CQS' }, step: 'people' }),
  'people-wrong': page({ form: { ...people, client: '', people: [...PEOPLE.slice(0, 2), person('Reem Khatib', 'client_rep', 'omar@sarab.example')] }, step: 'people' }, {}, layla, { kept: HOME }),
  'people-named': page({ form: people, step: 'people' }, {}, maha, { kept: HOME }),
  'people-handed': page({ form: { ...people, managerId: maha['newProject.setup'].members[2]!.id }, step: 'people' }, {}, maha, { kept: HOME }),
  'people-refused': page({ form: people, step: 'people' }, { 'newProject.create': new Refused('INTERNAL_SERVER_ERROR') }, layla, { kept: HOME }),
  theirs: page(null, {}, maha, { theirs: { form: { ...emptyDraft('Sarab Systems').form, ...people, managerId: maha['newProject.setup'].members[2]!.id }, way: 'sprints', manager: { name: maha['newProject.setup'].members[2]!.name, side: 'internal' } } }),
  loading: page(null, { 'newProject.setup': undefined }),
  failed: page(null, { 'newProject.setup': new Refused('INTERNAL_SERVER_ERROR') }),
  'not-allowed': page(null, { 'newProject.setup': new Refused('notAllowed', 403) }),
};
export default stories;
