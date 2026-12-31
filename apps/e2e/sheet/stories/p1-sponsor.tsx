import type { Matter } from '@almodeer/domain';
import type { AppRouterOutputs } from '@almodeer/server/router';
import Sponsor from '../../../app/app/(app)/sponsor';
import Preview from '../../../app/app/(app)/report/sponsor';
import captured from '../answers/p1-sponsor.json';
import { Refused, served, type Answers } from '../served';
import { toCheck } from '../answers/toCheck';

type Matters = AppRouterOutputs['matters']['list'];
type Home = AppRouterOutputs['sponsor']['home'];
type Projects = AppRouterOutputs['projects']['list'];
type Since = AppRouterOutputs['since']['list'];
type Finishes = AppRouterOutputs['status']['finishes'];

/** What the demo project's server said to its sponsor on 10 March 2027. */
const said = captured as unknown as Answers & { 'matters.list': Matters; 'sponsor.home': Home; 'projects.list': Projects; 'status.finishes': Finishes };
const { 'matters.list': matters, 'projects.list': projects } = said;
const ID = matters.project.id;
/** Sums travel as whole numbers of the currency's smallest part, which a file of answers can only hold as text. */
const whole = <T extends object>(of: T): T => Object.fromEntries(Object.entries(of).map(([k, v]) => [k, k.endsWith('Minor') && typeof v === 'string' ? BigInt(v) : v])) as T;
const read = said['sponsor.home'];
const home: Home = { ...read, budget: { ...read.budget!, forecast: whole(read.budget!.forecast) } };
/** The other projects need nothing, and each is asked for by its own id. */
const listOf = (own: () => Matters) => (input: unknown) => ((input as { projectId: string }).projectId === ID ? own() : { ...matters, project: { ...matters.project, id: (input as { projectId: string }).projectId }, matters: [] });
const page = (over: Answers = {}) => served({ at: '/sponsor', params: { project: ID }, answers: { ...said, 'sponsor.home': home, 'matters.list': listOf(() => matters), ...over } }, Sponsor);

/** The project as it is read again after each answer. */
function living(list = matters, of = home): Answers {
  let open = list.matters;
  let comments: AppRouterOutputs['comments']['list']['comments'] = [];
  return {
    'sponsor.home': of,
    'matters.list': listOf(() => ({ ...list, matters: open })),
    'sponsor.answer': ({ id }: { id: string }) => {
      open = open.filter((m) => m.key !== `decide:${id}`);
      return { version: 2 };
    },
    'matters.putOff': ({ parts, until }: { parts: string[]; until: string | null }) => {
      open = until ? open.filter((m) => !m.parts.every((p) => parts.includes(p))) : list.matters;
      return { ok: true };
    },
    'comments.list': () => ({ canWrite: true, comments }),
    'comments.add': ({ body, replyTo }: { body: string; replyTo: string | null }) => {
      comments = [...comments, { id: `c${comments.length}`, body, replyTo, authorName: 'Omar Saleh', on: matters.today, mine: true } as (typeof comments)[number]];
      return { id: 'c' };
    },
  };
}

const listed = (open: Matter[]): Matters => ({ ...matters, matters: open });
const day = (open: Matter[], of: Partial<Home> = {}, over: Answers = {}) => page({ ...living(listed(open), { ...home, ...of }), ...over });
const [first] = matters.matters as [Extract<Matter, { kind: 'decide' }>];
const status = (over: Partial<Home['status']>): Partial<Home> => ({ status: { ...home.status, ...over } });
const milestones = (change: (m: Home['milestones'][number]) => Partial<Home['milestones'][number]>) => home.milestones.map((m) => ({ ...m, ...change(m) }));

const LATE: Matter = {
  ...first,
  key: 'decide:late',
  parts: ['decide:late'],
  state: 'late',
  on: '2027-03-06',
  ask: {
    ...first.ask,
    id: 'late',
    asks: 'decide',
    late: true,
    remindedOn: '2027-03-09',
    decideBy: '2027-03-06',
    question: 'Which release do we give the hospital for its user acceptance testing?',
    why: 'The contract gives two dates, 15 June and 22 June, and the testing team has to be booked for one of them this month.',
    options: [
      { id: 'a', label: 'Give the whole portal on 22 June.', origin: 'manager', consequence: 'Messaging is tested once, and the testing window is a week shorter.' },
      { id: 'b', label: 'Give the bookings alone on 15 June, and messaging a week later.', origin: 'manager', consequence: 'Two rounds of testing, and SAR 40,000 more.' },
      { id: 'c', label: 'Ask the hospital for a later date.', origin: 'manager', consequence: null },
    ],
  },
};
const VALUE: Extract<Matter, { kind: 'value' }> = { kind: 'value', key: 'value:b1', parts: ['value:b1:2027-02'], state: 'open', on: '2027-03-01', value: { benefitId: 'b1', title: 'Fewer calls to the hospital’s desk', every: 'month', label: 'B3', period: '2027-02-28', since: '2027-03-01', periods: 1 } };

const news = (n: number): Since =>
  ({
    firstVisit: false,
    lastLookDay: '2027-03-05',
    earlier: 0,
    olderCut: false,
    newest: '2027-03-09T10:00:00.000Z',
    lines: [
      { id: 's1', kind: 'overdue', task: 'Solution design accepted', due: '2027-03-07', at: '2027-03-08T00:00:00.000Z', day: '2027-03-08', overdueOn: '2027-03-08', who: null, waits: false, opens: { task: 't1' } },
      { id: 's2', kind: 'status', status: 'at_risk', since: '2027-03-08', at: '2027-03-08T00:00:00.000Z', day: '2027-03-08', overdueOn: null, who: null, waits: false, opens: { status: true } },
      { id: 's3', kind: 'milestone_done', task: 'Project kick-off', at: '2027-03-06T00:00:00.000Z', day: '2027-03-06', overdueOn: null, who: 'Layla Haddad', waits: false, opens: { task: 't2' } },
      { id: 's4', kind: 'milestone_done', task: 'Access to the test environment', at: '2027-03-06T00:00:00.000Z', day: '2027-03-06', overdueOn: null, who: 'Yousef Karim', waits: false, opens: { task: 't3' } },
    ].slice(0, n),
  }) as unknown as Since;

const NOTE: Home['status']['note'] = { id: 'n', body: 'The design is with Qamar. We expect their answer this week, and the integration can go on beside it.', byName: 'Layla Haddad', on: '2027-03-09', under: 'at_risk', changedSince: false } as unknown as Home['status']['note'];
const DELIVERED = { on: '2027-03-10', daysAfter: 3, to: 'client' as const };
const alone = projects.filter((p) => p.id === ID);
const manages = projects.map((p) => (p.id === ID ? { ...p, myRole: 'manager' as const } : p));
const live = { ...home.status.forecast!, case: 'finished', done: { on: '2027-08-25', days: -6 }, chances: null, releaseChances: null } as unknown as Home['status']['forecast'];

export default {
  decide: page(living()),
  news: day(matters.matters, status({ note: NOTE }), { 'since.list': news(4), 'reports.list': { ...(said['reports.list'] as object), reports: [{ id: 'r1', title: 'February', sentOn: '2027-03-01' }] } }),
  one: day([first]),
  /** The sponsor keeps something in Knowledge, and a colleague asked whether it's still right. */
  check: day([first], undefined, toCheck(1)),
  /** One with options of its own, past its day, and a value of a benefit the sponsor owns, which comes last wherever the server has it. */
  own: day([VALUE, LATE, first]),
  value: day([VALUE]),
  clear: day([]),
  off: day([], { ...status({ status: 'off_track', shown: 'off_track', since: '2027-03-24' }), today: '2027-03-25' }),
  track: day([], { ...status({ status: 'on_track', shown: 'on_track', since: '2026-12-31', reasons: [] }), milestones: milestones((m) => (m.done ? {} : { restToPlan: m.due, atPace: null, late: false, after: false })) }),
  /** The design was delivered three days after its date and waits for the client. */
  delivered: day(matters.matters, { ...status({ status: 'on_track', shown: 'on_track', since: '2027-03-10', reasons: [] }), milestones: milestones((m) => (m.name === 'Solution design accepted' ? { delivered: DELIVERED, restToPlan: null, atPace: null, late: false, after: false } : {})) }),
  /** So was go-live, by its date. */
  golive: day([], { ...status({ status: 'on_track', shown: 'on_track', since: '2027-07-30', reasons: [], forecast: { ...home.status.forecast!, delivered: { on: '2027-08-20', daysAfter: 0, to: 'client' } } }), today: '2027-08-25', milestones: milestones((m) => (m.key ? { delivered: { on: '2027-08-20', daysAfter: 0, to: 'client' }, restToPlan: null, atPace: null, late: false, after: false } : { done: true, doneOn: m.due ?? m.doneOn, restToPlan: null, atPace: null, late: false, after: false })) }, { 'matters.list': listOf(() => ({ ...matters, today: '2027-08-25', matters: [] })) }),
  live: day([], { ...status({ status: 'on_track', shown: 'finished', since: '2027-08-25', reasons: [], forecast: live }), milestones: milestones((m) => ({ done: true, doneOn: m.due ?? m.doneOn, restToPlan: null, atPace: null, late: false, after: false })) }),
  began: day([], { ...status({ status: 'on_track', shown: 'on_track', since: '2027-01-10', reasons: [], forecast: null }), milestones: [], budget: null }, { 'projects.list': alone, 'registers.entries': { ...(said['registers.entries'] as object), entries: [] } }),
  /** The rest of the page couldn't be read, and the decisions still can be made. */
  failed: page({ 'sponsor.home': new Refused('INTERNAL_SERVER_ERROR', 500), 'status.finishes': new Refused('INTERNAL_SERVER_ERROR', 500) }),
  refused: page({ ...living(), 'sponsor.answer': new Refused('CONFLICT', 409) }),
  loading: page({ 'matters.list': undefined }),
  /** An archived project has no matters to ask for, and one value is still due. */
  archived: day([], { ...status({ status: 'on_track', shown: 'finished', since: '2027-08-25', reasons: [], forecast: live }) }, {
    'matters.list': () => {
      throw new Error('An archived project has no matters');
    },
    'projects.list': projects.map((p) => (p.id === ID ? { ...p, archivedOn: '2027-03-01', archivedBy: 'Hana Aziz' } : p)),
    'benefits.due': { today: matters.today, archivedOn: '2027-03-01', lines: [VALUE.value] },
  }),
  alone: page({ ...living(), 'projects.list': alone }),
  preview: served({ at: '/report/sponsor', answers: { ...said, 'matters.list': listOf(() => ({ ...matters, role: 'manager', matters: [] })), 'sponsor.home': { ...home, preview: true, ...status({ note: NOTE }) }, 'status.notes': [NOTE, { ...NOTE, id: 'n0', body: 'We start with the design.', on: '2027-02-01', under: 'on_track' }], 'projects.list': manages } }, Preview),
  bare: served({ at: '/report/sponsor', answers: { ...said, 'sponsor.home': { ...home, preview: true, sponsorName: null }, 'projects.list': manages } }, Preview),
};
