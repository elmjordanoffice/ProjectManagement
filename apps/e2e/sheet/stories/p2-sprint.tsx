import { sprintPageWords, type SprintPageWords } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import FlowScreen from '@/flow/FlowScreen';
import { AcceptPanel } from '@/sprints/Panels';
import PastSprintScreen from '@/sprints/PastSprintScreen';
import SprintScreen from '@/sprints/SprintScreen';
import { StandupPanel } from '@/sprints/StandupView';
import inFlow from '../answers/flow.json';
import captured from '../answers/sprint.json';
import { people } from '../answers/wadi';
import { bare, inColumn, Pressed, type Name } from '../pressed';
import { keeping, Refused, served, type Answers } from '../served';
import type { Stories, Story } from '../story';

type Out = AppRouterOutputs;
type Board = Out['sprints']['board'];
type Current = Out['sprints']['current'];
type Item = Board['columns'][number]['items'][number];
type Mine = NonNullable<Out['standup']['mine']>;
type Shared = { 'me.get': NonNullable<Out['me']['get']>; 'projects.list': Out['projects']['list']; 'projects.get': Out['projects']['get'] };

/** What the server said of the sprint project on Wednesday 10 March 2027, as its manager reads it. */
const base = captured as unknown as Shared & {
  'sprints.current': Current;
  'sprints.board': Board;
  'sprints.closeSheet': Out['sprints']['closeSheet'];
  'sprints.one': Out['sprints']['one'];
  'standup.summary': Out['standup']['summary'];
  'standup.team': Out['standup']['team'];
  'commitments.list': Out['commitments']['list'];
  'backlog.page': Out['backlog']['page'];
  'backlog.item': Record<string, Out['backlog']['item']>;
  'retrospective.get': Out['retrospective']['get'];
  asLina: { 'me.get': NonNullable<Out['me']['get']>; 'standup.mine': Mine };
};
const flowing = inFlow as unknown as Shared & { 'flow.board': Out['flow']['board']; 'flow.charts': Out['flow']['charts']; 'standup.mine': Mine } & Answers;
const current = base['sprints.current'];
const board = base['sprints.board'];
const sprint = current.sprint!;
const burndown = current.burndown!;
const { today } = current;
const items = board.columns.flatMap((c) => c.items);
const itemOf = (name: string) => items.find((i) => i.name === name)!;
const BRANCH = itemOf('Choose a branch for pick-up');
const HOURS = itemOf('Show each branch’s opening hours');
const PHARMACIST = itemOf('Pharmacist approves or queries a refill');

const [wadi] = base['projects.list'].filter((p) => p.code === 'WGR');
/** The plan has a row of each item in the sprint, which then opens as a task too. */
const plan = { people, tasks: items as unknown } as Out['plan']['get'];
const manager: Answers = { ...base, 'plan.get': plan, 'projects.list': [wadi], 'backlog.item': ({ taskId }: { taskId: string }) => base['backlog.item'][taskId] };

const none = { plan: false, start: false, close: false, cancel: false, moveAny: false, columns: false, phases: false };
const as = (role: 'team' | 'sponsor', over: Answers): Answers => ({
  ...manager,
  'projects.list': [{ ...wadi!, myRole: role }],
  'projects.get': { ...base['projects.get'], myRole: role, can: { ...base['projects.get'].can, manage: false, editDetails: false, invite: false } },
  'sprints.current': { ...current, can: none },
  'sprints.board': { ...board, can: none, acceptance: { ...board.acceptance, can: null }, columns: board.columns.map((c) => ({ ...c, items: c.items.map((i) => ({ ...i, movable: role === 'team' && i.owners.includes('Lina Farouk') })) })) },
  'backlog.page': { ...base['backlog.page'], can: { ...base['backlog.page'].can, add: role === 'team' ? ['bug'] : [], addEpic: false, edit: false, order: false, estimate: false, plan: false, setRelease: false, share: false, recordAcceptance: false, importJira: false } },
  'standup.team': new Refused('noAccess', 403),
  ...over,
});
/** Lina has work of her own in the sprint; the sponsor reads the board and the burndown, and meets no stand-up. */
const mine: Mine = { ...base.asLina['standup.mine'], items: [HOURS, PHARMACIST].map(({ id, name }) => ({ id, name, done: false, confidence: 'likely' })) };
const lina = as('team', { 'me.get': base.asLina['me.get'], 'standup.mine': mine });
const omar = as('sponsor', { 'standup.summary': new Refused('noAccess', 403), 'retrospective.get': new Refused('noAccess', 403) });

/** The board with some of its items changed. */
const with_ = (how: (item: Item) => Partial<Item>, columns: (c: Board['columns'][number]) => Partial<Board['columns'][number]> = () => ({})): Answers => ({
  'sprints.board': { ...board, columns: board.columns.map((c) => ({ ...c, items: c.items.map((i) => ({ ...i, ...how(i) })), ...columns(c) })) },
});
const at = (day: string, over: Partial<Current> = {}, more: Answers = {}): Answers => ({ 'sprints.current': { ...current, today: day, ...over }, 'sprints.board': { ...board, today: day }, ...more });

type Summary = Out['standup']['summary'];
/** Lina says her returned bug is stuck; Sami and Tariq told the reader, who wrote it down. */
const answered = ((): Answers => {
  const { people } = base['standup.team'];
  const bug = people.find((p) => p.name === 'Lina Farouk')!.items[0]!;
  const said = (name: string, i: number, over: Partial<Summary['answers'][number]>): Summary['answers'][number] => {
    const { id, items } = people.find((p) => p.name === name)!;
    return { id: `answer-${i}`, version: 1, personId: id, name, at: `${today}T06:${10 + i}:00.000Z`, todayLine: null, asTold: 'Layla Haddad', stuck: [], items, ...over };
  };
  return {
    'standup.team': { ...base['standup.team'], people: people.map((p) => ({ ...p, items: p.items.map((i) => (i.id === bug.id ? { ...i, done: false, confidence: 'at_risk' as const } : i)) })) },
    'standup.summary': {
      ...base['standup.summary'],
      summary: { ...base['standup.summary'].summary, case: 'some_in', answered: 3, toCome: 1, stuck: 1 } as Summary['summary'],
      answers: [
        said('Lina Farouk', 1, { asTold: null, todayLine: 'Testing the fix on an older phone.', items: [{ ...bug, done: false, confidence: 'at_risk' }], stuck: [{ taskId: bug.id, line: 'Waiting for an older test phone from the client.', item: bug.name, entry: null }] }),
        said('Tariq Habib', 2, { todayLine: 'Finishing the branch choice on the map.' }),
        said('Sami Odeh', 3, { todayLine: 'Showing the branches’ hours on the map.' }),
      ],
    } satisfies Summary,
  };
})();
/** How sure Lina is, as the reader was told it this morning, and that it is stuck, as she says herself. */
const answeredTwice: Answers = {
  ...answered,
  'commitments.list': { ...base['commitments.list'], commitments: base['commitments.list'].commitments.map((x) => (x.name === 'The refill list shows expired prescriptions' ? { ...x, owners: x.owners.map((o) => ({ ...o, personId: base['standup.team'].people.find((p) => p.name === 'Lina Farouk')!.id, confidence: 'at_risk' as const, checkedOn: today, recordedBy: 'Yousef Karim' })) } : x)) },
};

const page = (over: Answers = {}, { who = manager, view, item, press }: { who?: Answers; view?: string; item?: string; press?: readonly Name[] } = {}): Story => {
  const params = { ...(view ? { view } : {}), ...(item ? { item } : {}) };
  return served({ at: '/run/sprint', params, answers: { ...who, ...over } }, () =>
    press ? (
      <Pressed each={press}>
        <SprintScreen />
      </Pressed>
    ) : (
      <SprintScreen />
    ),
  );
};
const past = (over: Answers = {}): Story => served({ at: '/run/sprint/3', params: { number: '3' }, answers: { ...manager, ...over } }, () => <PastSprintScreen />);
/** The two forms that open over Today: the reader's own stand-up, and finished work that waits for the product owner. */
const form = (Form: typeof StandupPanel, over: Answers, press?: readonly Name[]): Story =>
  served({ at: '/today', params: {}, answers: { ...lina, ...over } }, () =>
    press ? (
      <Pressed each={press}>
        <Form onClose={() => undefined} />
      </Pressed>
    ) : (
      <Form onClose={() => undefined} />
    ),
  );
const flow = (view: string | undefined, over: Answers = {}, press?: readonly Name[]): Story =>
  served({ at: '/run/flow', params: view ? { view } : {}, answers: { ...flowing, 'projects.list': flowing['projects.list'].filter((p) => p.code === 'JSB'), ...over } }, () =>
    press ? (
      <Pressed each={press}>
        <FlowScreen />
      </Pressed>
    ) : (
      <FlowScreen />
    ),
  );

/** Enough is done to say what is usual: half within three days, most within five. One is a bug, one is stuck, and one waits in review. */
const aged: Answers = (() => {
  const board = flowing['flow.board'];
  const { age } = flowing['flow.charts'];
  const days = [12, 5, 4, 2];
  const review = board.columns.find((c) => c.category === 'in_progress' && !c.items.length)!;
  const doing = board.columns[1]!;
  const items = doing.items.map((i) => (i.id === age.items[1]!.itemId ? { ...i, kind: 'bug' as const, estimate: 3, stuck: true } : i));
  const held = items.filter((i) => i.id === age.items[0]!.itemId).map((i) => ({ ...i, columnId: review.id }));
  return {
    'flow.board': { ...board, columns: board.columns.map((c) => (c.id === doing.id ? { ...c, limit: 2, items: items.filter((i) => i.id !== held[0]!.id), count: 3, holds: 3 } : c.id === review.id ? { ...c, items: held, count: 1, holds: 1 } : c)) },
    'flow.charts': { ...flowing['flow.charts'], age: { finished: 14, line: 5, usual: 3, items: age.items.map((i, at) => ({ ...i, days: days[at]!, columnId: at ? i.columnId : review.id, olderThanMost: days[at]! > 5 })) } },
  };
})();

/** Who may be named the product owner, as the project manager is offered them. */
const naming = {
  setup: { cadence: 'flow', sprintWeeks: 2, estimates: 'items', clientPart: 'with_client', productOwner: null, teamLead: null, definitionOfDone: [], version: 1, fromTemplate: false },
  candidates: { productOwner: [['a', 'Hana Aziz'], ['b', 'Layla Haddad'], ['c', 'Salma Rahman'], ['d', 'Yousef Karim']].map(([id, name]) => ({ id: id!, name: name!, client: id === 'c' })), teamLead: [] },
} satisfies Pick<Out['approach']['get'], 'setup' | 'candidates'>;

const [en, ar] = [sprintPageWords('en', today), sprintPageWords('ar', today)];
const its = (of: (w: SprintPageWords) => string): Name => [bare(of(en)), bare(of(ar))];
const MORE = its((w) => w.more);
const DONE = inColumn([en, ar].map((w) => bare(w.column({ name: null, preset: 'done' }))) as [string, string]);
const LAST = '2027-03-11';
const LONG = 'Let a patient who has moved to another city keep every prescription and choose a new branch without calling';
const lastDay = at(LAST, { closeOffered: true, burndown: { ...burndown, daysToGo: 1 } }, { 'sprints.closeSheet': { ...base['sprints.closeSheet'], today: LAST, sheet: { ...base['sprints.closeSheet'].sheet, canClose: true } } });
const noted: Answers = {
  ...lastDay,
  'sprints.closeSheet': {
    ...base['sprints.closeSheet'],
    today: LAST,
    sheet: { ...base['sprints.closeSheet'].sheet, canClose: true },
    heldBack: [{ id: 'held', text: 'The branch list changed twice during the sprint.' }] as unknown as Out['sprints']['closeSheet']['heldBack'],
  },
};
const waiting = board.columns.flatMap((c) => (c.category === 'done' ? c.items : [])).slice(0, 4).map(({ id, name, criteria }) => ({ id, name, criteria }));
const stuckToday: Mine = {
  ...mine,
  items: mine.items.map((i, at) => (at ? { ...i, confidence: null, name: LONG } : i)),
  answer: { id: 'a', todayLine: 'Finishing the branch choice on the map.', stuck: [{ taskId: HOURS.id, line: 'Waiting for the branch hours from Wadi Ghaim.' }], version: 2 },
};
/** The sprint before came to more than was planned for it. */
const grown = current.past.map((s, i) => (i ? s : { ...s, count: { unit: 'points' as const, done: 7, total: 21, added: 2, planned: 19 } }));
const idle = { ...current, sprint: null, count: null, burndown: null, past: grown, items: [], next: { ...current.next!, startsOn: '2027-03-14' } } as Current;

/** The columns as the server keeps them. A colleague lets the second hold four while the person names it. */
const columns = board.columns.map((column, i) => keeping({ ...column }, i === 1 ? { limit: 4 } : undefined));

/** Eight weeks of it, in which what is in progress grows from one item to five. */
const eightWeeks: Answers = (() => {
  const charts = flowing['flow.charts'];
  const { days, columns } = charts.overTime;
  return {
    'flow.charts': {
      ...charts,
      overTime: { ...charts.overTime, since: days[0]!.day, moveDays: days.length, growth: { columnId: columns[1]!.id, from: 3, to: 5 }, days: days.map(({ day }, i) => ({ day, counts: [9 - Math.floor(i / 8), 1 + Math.floor(i / 9), 1 + (i % 3 ? 0 : 1), Math.floor(i / 5)] })) },
    },
  };
})();

const stories: Stories = {
  board: page(),
  left: page({}, { view: 'sprint' }),
  standup: page({}, { view: 'standup' }),
  answered: page(answered, { view: 'standup' }),
  answeredTwice: page(answeredTwice, { view: 'standup' }),
  record: page(answered, { view: 'standup', press: [its((w) => w.first(w.standup.record, 'Sami Odeh'))] }),
  recordOwn: page(answered, { view: 'standup', press: [its((w) => w.first(w.standup.record, 'Lina Farouk'))] }),
  own: page({}, { view: 'standup', who: lina }),
  ownBoard: page({}, { who: lina }),
  sponsor: page({}, { who: omar }),
  sponsorLeft: page({}, { who: omar, view: 'sprint' }),
  last: page(lastDay),
  lastLeft: page(lastDay, { view: 'sprint' }),
  ended: page(at('2027-03-15', { closeOffered: true, burndown: { ...burndown, case: 'past_end', daysToGo: null, late: true } }), { view: 'sprint' }),
  long: page({
    ...with_(
      (i) => (i.id === BRANCH.id ? { name: LONG, owners: ['Tariq Habib', 'Dana Yassin', 'Mohammed Abdulrahman Al-Ghamdi'], estimate: 13, stuck: true } : i.id === HOURS.id ? { estimate: null, kind: 'bug' } : {}),
    ),
  }),
  limits: page(with_(() => ({}), (c) => (c.preset === 'in_progress' ? { limit: 1, state: 'over' } : c.preset === 'in_review' ? { limit: 2, name: 'With the pharmacist' } : {}))),
  returned: page(with_((i) => (i.id === BRANCH.id ? { answer: { outcome: 'returned', reason: 'The nearest branch isn’t first.' } as unknown as Item['answer'] } : {}))),
  menu: page({}, { press: [MORE] }),
  item: page({}, { item: BRANCH.id }),
  itemRead: page({}, { item: BRANCH.id, who: omar }),
  move: page({}, { press: [its((w) => w.named(w.board.move, BRANCH.name))] }),
  answers: page({}, { press: [...DONE, its((w) => w.first(w.waiting.record, 'Reem Khatib'))] }),
  means: page({}, { press: [...DONE, its((w) => w.board.means)] }),
  columns: page({}, { press: [MORE, its((w) => w.menu.columns)] }),
  columnsElsewhere: page(
    {
      'sprints.board': () => ({ ...board, columns: columns.map((column) => column.now()) }),
      'sprints.setColumn': ({ columnId, version, name, limit }: { columnId: string; version: number; name: string | null; limit: number | null }) => columns.find((column) => column.now().id === columnId)!.change(version, { name, limit }),
    },
    { press: [MORE, its((w) => w.menu.columns)] },
  ),
  add: page({}, { press: [MORE, its((w) => w.menu.add)] }),
  pastList: page({ 'sprints.current': { ...current, past: grown } }, { press: [MORE, its((w) => w.menu.past)] }),
  cancel: page({}, { press: [MORE, its((w) => w.menu.cancel)] }),
  close: page(noted, { press: [its((w) => w.of(w.close, sprint))] }),
  empty: page(with_(() => ({}), () => ({ items: [], count: 0 }))),
  none: page({ 'sprints.current': idle, 'sprints.board': { ...board, sprint: null, columns: board.columns.map((c) => ({ ...c, items: [], count: 0 })) } }),
  loading: page({ 'sprints.current': undefined }),
  failed: page({ 'sprints.board': new Refused('INTERNAL_SERVER_ERROR') }),
  past: past(),
  pastGrown: past({ 'sprints.one': { ...base['sprints.one'], count: grown[0]!.count } }),
  cancelled: past({ 'sprints.one': { ...base['sprints.one'], sprint: { ...base['sprints.one'].sprint, state: 'cancelled', cancelReason: 'The client asked to stop until the new licence is signed.' } } }),
  formStandup: form(StandupPanel, {}),
  formStuck: form(StandupPanel, {}, [[en.standup.levels.stuck, ar.standup.levels.stuck]]),
  // The check-ins are kept, and what is asked for after them is refused.
  formRefused: form(StandupPanel, { 'commitments.checkIn': () => performance.mark('checkIn') && { checkinId: 'one' }, 'standup.answer': new Refused('INTERNAL_SERVER_ERROR') }, [[en.standup.levels.at_risk, ar.standup.levels.at_risk]]),
  formAgain: form(StandupPanel, { 'standup.mine': stuckToday }),
  formDone: form(StandupPanel, { 'standup.mine': base.asLina['standup.mine'] }),
  formFlow: form(StandupPanel, { 'standup.mine': { ...mine, sprint: null } }),
  formNotAsked: form(StandupPanel, { 'standup.mine': null }),
  formComing: form(StandupPanel, { 'standup.mine': undefined }),
  formFailed: form(StandupPanel, { 'standup.mine': new Refused('INTERNAL_SERVER_ERROR') }),
  accept: form(AcceptPanel, { 'sprintReview.waiting': [{ ...waiting[0]!, name: LONG }, ...waiting.slice(1)] }),
  acceptReturn: form(AcceptPanel, { 'sprintReview.waiting': waiting }, [its((w) => `${w.waiting.return}: ${waiting[0]!.name}`)]),
  acceptNone: form(AcceptPanel, { 'sprintReview.waiting': [] }),
  acceptComing: form(AcceptPanel, { 'sprintReview.waiting': undefined }),
  acceptFailed: form(AcceptPanel, { 'sprintReview.waiting': new Refused('INTERNAL_SERVER_ERROR') }),
  flow: flow(undefined),
  flowOld: flow(undefined, aged),
  flowOldAge: flow('age', aged),
  flowGive: flow(undefined, {}, [its((w) => `${w.give.go}: ${flowing['flow.board'].columns[1]!.items[0]!.name}`)]),
  flowOwner: flow(undefined, { ...aged, 'approach.get': naming }, [...DONE, its((w) => w.waiting.name)]),
  flowTeam: flow(undefined, { ...aged, 'projects.list': flowing['projects.list'].filter((p) => p.code === 'JSB').map((p) => ({ ...p, myRole: 'team' as const })) }),
  flowNoAge: flow('age', { 'flow.charts': { ...flowing['flow.charts'], age: { finished: 0, line: null, usual: null, items: [] } } }),
  flowOver: flow('over-time'),
  flowEightWeeks: flow('over-time', eightWeeks),
  flowAge: flow('age'),
  flowStandup: flow('standup'),
};

export default stories;
