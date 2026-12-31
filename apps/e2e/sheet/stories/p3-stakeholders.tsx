import { Stakeholders } from '@/stakeholders/StakeholdersPage';
import TablePage from '@/stakeholders/TablePage';
import type { AppRouterOutputs } from '@almodeer/server/router';
import type { Reader } from '../answers/p3Decisions';
import { finished } from '../answers/p3Risks';
import { BAYAN, DATED, of, reads, REPORT, type State } from '../answers/p3Stakeholders';
import { usePressed } from '../pressed';
import { onceAsked, Refused, served, type Answers } from '../served';

type Items = AppRouterOutputs['communication']['items'];
type Rows = AppRouterOutputs['stakeholders']['list'];

interface Of {
  who?: Reader;
  state?: State;
  params?: Record<string, string>;
  press?: readonly RegExp[];
  over?: Answers;
}
const NONE: readonly RegExp[] = [];
const page = ({ who = 'layla', state = 'started', params = {}, press = NONE, over }: Of = {}) =>
  served({ at: '/plan/stakeholders', params, answers: { ...reads(who, state), ...over } }, function Page() {
    usePressed(press);
    return <Stakeholders />;
  });
const table = ({ who = 'layla', state = 'started', params = {}, over }: Of = {}) => served({ at: '/plan/stakeholders/table', params, answers: { ...reads(who, state), ...over } }, TablePage);

const { 'stakeholders.list': rows, 'communication.items': items, 'gaps.list': gaps } = of('started');
const salma = rows.rows.find((r) => r.person?.name === 'Salma Rahman')!;
const yousef = rows.rows.find((r) => r.person?.name === 'Yousef Karim')!;
const report = items.items.find((i) => i.id === REPORT)!;
/** How Salma stands was written down twice before. */
const twice: Answers = {
  'stakeholders.list': { ...rows, rows: rows.rows.map((r) => (r.id === salma.id ? { ...r, assessment: { ...r.assessment!, earlier: true } } : r)) },
  'stakeholders.assessments': {
    assessments: [
      salma.assessment!,
      { id: '01a2a6e6-0000-7000-8000-000000000022', attitude: 'neutral', engagementNow: 'low', engagementWanted: 'high', needs: 'What the portal does for the clinics, in one page.', approach: null, assessedBy: 'Hana Aziz', assessedOn: '2027-01-18' },
      { id: '01a2a6e6-0000-7000-8000-000000000021', attitude: 'unknown', engagementNow: null, engagementWanted: null, needs: null, approach: 'She answers the phone before noon.', assessedBy: 'Layla Haddad', assessedOn: '2026-11-04' },
    ],
  } satisfies AppRouterOutputs['stakeholders']['assessments'],
};

/** Hana, the co-manager, reads everybody's place and standing but her own, which nothing on the page says anything of. */
const hana = rows.rows.find((r) => r.person?.name === 'Hana Aziz')!;
const toHana: Answers = { 'stakeholders.list': { ...rows, me: [hana.person!.id] } };
/** She isn't on the list, and the project writes her name in another way than her account does. */
const people = reads('hana', 'started')['projects.people'] as AppRouterOutputs['projects']['people'];
const others: Answers = {
  'stakeholders.list': { ...rows, me: [hana.person!.id], rows: rows.rows.filter((r) => r.id !== hana.id) },
  'projects.people': { ...people, parties: people.parties.map((p) => ({ ...p, people: p.people.map((one) => (one.id === hana.person!.id ? { ...one, name: 'Hana M. Aziz' } : one)) })) },
};

/** Bayan is told nothing, and somebody has said that nothing is needed. */
const gap = gaps.open.find((g) => g.target.kind === 'party' && g.target.id === BAYAN)!;
const dismissed: Answers = { 'gaps.list': { ...gaps, open: [], dismissed: [{ ...gap, reason: 'None needed', dismissedBy: 'Layla Haddad', dismissedOn: '2027-03-10' }] } };
/** Everyone has a place, and every party is told something. */
const levels = [
  ['high', 'medium', 'manage_closely'],
  ['low', 'high', 'keep_informed'],
  ['high', 'low', 'keep_satisfied'],
  ['low', 'low', 'watch'],
] as const;
const placed: Rows = { ...rows, drafts: [], rows: rows.rows.map((r, i) => (r.quarter ? r : { ...r, influence: levels[i % 4]![0], interest: levels[i % 4]![1], quarter: levels[i % 4]![2] })) };
const everyone: Items = { ...items, items: [...items.items, { ...report, id: '01a2a6e6-0000-7000-8000-000000000011', what: 'Send the monthly hosting check', audiencePartyId: BAYAN, audiencePartyName: 'Bayan Hosting', frequency: 'Monthly' }] };
const reached: Answers = { 'stakeholders.list': placed, 'communication.items': everyone, 'gaps.list': { ...gaps, open: [] }, ...DATED };
/** Two messages the contract asks for, and one person, wait to be confirmed. */
const drafts: Answers = {
  'communication.items': {
    ...items,
    drafts: [
      { ...report, id: '01a2a6e6-0000-7000-8000-000000000012', state: 'draft', what: 'Tell the clinics when the portal opens', audiencePartyId: null, audiencePartyName: null, audienceGroup: 'Clinic managers', frequency: null, owner: null, origin: 'deputy', why: 'The training plan says the clinics hear it two weeks before go-live.' },
      { ...report, id: '01a2a6e6-0000-7000-8000-000000000013', state: 'draft', what: 'Send the Client the test results', frequency: 'Every week', owner: null, origin: 'contract', why: null },
    ],
  },
};

/** Somebody else changes how the report goes out, and to whom it may be shown, while it is corrected; and where Yousef stands, while he is given a place. */
const meanwhile = (): Answers => {
  let arrived = false;
  const first = ({ version }: { version: number }) => (arrived ? { version: version + 1 } : ((arrived = true), new Refused('changedElsewhere', 409)));
  const theirs = { ...report, version: report.version + 1, what: 'Send the Client the weekly report with the risks of the week', channel: 'Teams' };
  const place = { ...yousef, version: yousef.version + 1, influence: 'high' as const, role: 'Leads the integration' };
  return {
    'communication.items': () => (arrived ? { ...items, items: items.items.map((i) => (i.id === REPORT ? theirs : i)) } : items),
    'stakeholders.list': () => (arrived ? { ...rows, rows: rows.rows.map((r) => (r.id === yousef.id ? place : r)) } : rows),
    'communication.update': first,
    'stakeholders.update': first,
  };
};

/** Each answer to setting something aside waits to be let through: it is refused once, and then taken. */
const refusedOnce = (): Answers => {
  let asked = 0;
  return { 'registers.setAside': onceAsked(() => ((asked += 1) === 1 ? new Refused('INTERNAL_SERVER_ERROR') : {})) };
};

export default {
  started: page(),
  dated: page({ over: DATED }),
  demo: page({ state: 'demo' }),
  dismissed: page({ over: dismissed }),
  dismissing: page({ press: [/^None needed|^لا حاجة إليها/] }),
  reached: page({ over: reached }),
  drafts: page({ over: drafts }),
  map: page({ over: reached, press: [/^Show on the map$|^عرضها على الخريطة$/] }),
  empty: page({ state: 'demo', over: { 'projects.people': { parties: [] }, 'gaps.list': { ...gaps, open: [] } } }),
  finished: page({ over: finished }),
  emptyFinished: page({ state: 'demo', over: { ...finished, 'projects.people': { parties: [] }, 'gaps.list': { ...gaps, open: [] } } }),
  coManager: page({ who: 'hana', over: toHana }),
  sponsor: page({ who: 'omar', state: 'omar' }),
  member: page({ who: 'yousef', state: 'yousef' }),
  loading: page({ over: { 'stakeholders.list': undefined } }),
  failed: page({ over: { 'stakeholders.list': new Refused('INTERNAL_SERVER_ERROR') } }),
  message: page({ params: { entry: REPORT } }),
  messageDraft: page({ params: { entry: '01a2a6e6-0000-7000-8000-000000000012' }, over: drafts }),
  planning: page({ press: [/^Plan a message|^تخطيط رسالة/] }),
  planningMissing: page({ press: [/^Plan a message|^تخطيط رسالة/, /^Plan it$|^تخطيطها$/] }),
  correcting: page({ params: { entry: REPORT }, press: [/^Correct it$|^تصحيح$/] }),
  correctingBoth: page({ params: { entry: REPORT }, over: meanwhile() }),
  person: page({ params: { entry: salma.id } }),
  personBefore: page({ params: { entry: salma.id }, over: twice, press: [/^What was written before$|^ما كُتب سابقًا$/] }),
  personUnplaced: page({ params: { entry: yousef.id } }),
  personMe: page({ who: 'hana', over: toHana, params: { entry: hana.id } }),
  personSponsor: page({ who: 'omar', state: 'omar', params: { entry: salma.id } }),
  personDraft: page({ params: { entry: rows.drafts[0]!.id } }),
  placing: page({ press: [/^Yousef\sKarim, give them a place$|^\u2068?Yousef\sKarim\u2069?، تحديد الموقع$/] }),
  placingBoth: page({ params: { entry: yousef.id }, over: meanwhile() }),
  placingMe: page({ who: 'hana', over: toHana, params: { entry: hana.id }, press: [/^Correct it$|^تصحيح$/] }),
  addingMe: page({ who: 'hana', over: others, press: [/^Add a person or group$|^إضافة شخص أو جهة$/, /Hana M\. Aziz$/] }),
  adding: page({ press: [/^Add a person or group$|^إضافة شخص أو جهة$/] }),
  assessing: page({ params: { entry: salma.id }, press: [/^Write it again$|^كتابته من جديد$/] }),
  aside: page({ params: { entry: REPORT }, press: [/^Set it aside$|^استبعاد$/] }),
  asideLate: page({ params: { entry: REPORT }, over: refusedOnce() }),
  table: table(),
  tableMessages: table({ params: { view: 'messages' }, over: DATED }),
  tableSponsor: table({ who: 'omar', state: 'omar' }),
  tableMember: table({ who: 'yousef', state: 'yousef' }),
  tableEmpty: table({ state: 'demo' }),
};
