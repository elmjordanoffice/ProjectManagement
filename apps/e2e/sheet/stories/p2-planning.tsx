import { sprintPageWords, type SprintPageWords } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { giveSaid } from '@/sprints/HoldBox';
import PlanningScreen from '@/sprints/PlanningScreen';
import captured from '../answers/sprint.json';
import { people } from '../answers/wadi';
import { bare, form, Pressed, text, type Name } from '../pressed';
import { keeping, Refused, served, type Answers } from '../served';
import type { Stories, Story } from '../story';

type Out = AppRouterOutputs;
type Planning = Out['sprints']['planning'];
type Item = Planning['backlog'][number];

const base = captured as unknown as Answers & {
  'projects.list': Out['projects']['list'];
  'projects.get': Out['projects']['get'];
  'sprints.planning': Omit<Planning, 'lastClosed' | 'days'>;
  'backlog.page': Out['backlog']['page'];
  'backlog.item': Record<string, Out['backlog']['item']>;
};
const [wadi] = base['projects.list'].filter((p) => p.code === 'WGR');
/** The three sprints that closed, as their closes recorded them, and the one that is laid out after this. */
const planning: Planning = { ...base['sprints.planning'], days: { before: base['sprints.planning'].active, inPhase: true, later: [{ id: 'six', startsOn: '2027-03-28', endsOn: '2027-04-08', version: 1 }] }, lastClosed: [13, 18, 17].map((points, i) => ({ number: i + 1, name: null, pointsTenths: points * 10, items: [4, 5, 5][i]! })) };
const { today } = planning;
/** An item opened: as it was recorded, or one of the list's own with what every item's page says beside it. */
const opened = (id: string): Out['backlog']['item'] => {
  const kept = base['backlog.item'];
  const item = planning.backlog.find((i) => i.id === id);
  return kept[id] ?? { ...Object.values(kept)[0]!, item: item!, column: null, parentId: item!.epic?.id ?? null };
};
/** The plan has no row of what is in no sprint yet. */
const manager: Answers = { ...base, 'plan.get': { people, tasks: [] as unknown } as Out['plan']['get'], 'projects.list': [wadi], 'sprints.planning': planning, 'backlog.item': ({ taskId }: { taskId: string }) => opened(taskId) };

const five = planning.sprint!;
const itemOf = (name: string) => planning.backlog.find((i) => i.name === name)!;
const CODE = itemOf('Show a pick-up code at the counter');
const CANCEL = itemOf('Cancel a pick-up');
const CARD = itemOf('Pay with a saved card');
const FAMILY = itemOf('Order a refill for a family member');
const PIPELINE = itemOf('Set up the build pipeline');

/** The page with these chosen, as the server says it of them. */
const taken = (items: readonly Item[], guide: Partial<Planning['guide']>, over: Partial<Planning> = {}): Answers => {
  const ids = new Set(items.map((i) => i.id));
  return {
    'sprints.planning': {
      ...planning,
      chosen: items.map((i) => ({ ...i, sprint: { id: five.id, number: 5, name: null, state: 'planned', startsOn: five.startsOn, endsOn: five.endsOn } })),
      backlog: planning.backlog.filter((i) => !ids.has(i.id)),
      guide: { ...planning.guide, ...guide },
      ...over,
    } satisfies Planning,
  };
};

const page = (over: Answers = {}, { press, item }: { press?: readonly Name[]; item?: string } = {}): Story =>
  served({ at: '/run/sprint/next', params: item ? { item } : {}, answers: { ...manager, ...over } }, () =>
    press ? (
      <Pressed each={press}>
        <PlanningScreen />
      </Pressed>
    ) : (
      <PlanningScreen />
    ),
  );

const [en, ar] = [sprintPageWords('en', today), sprintPageWords('ar', today)];
const its = (of: (w: SprintPageWords) => string): Name => [bare(of(en)), bare(of(ar))];
const MORE = its((w) => w.more);
const LONG = 'Let a patient who has moved to another city keep every prescription and choose a new branch without calling';
const many: Item[] = Array.from({ length: 240 }, (_, i) => ({ ...CANCEL, id: `many-${i}`, name: `${CANCEL.name}, ${i + 1}`, rank: `1${String(i).padStart(4, '0')}` }));
const chosen = taken([CODE, CANCEL], { chosen: 6 });
/** What of it nobody has yet, in the order it lies in the box. */
const held = [...planning.stillOpen, CODE, CANCEL].filter((i) => !i.owners.length);
const reads: Answers = {
  'projects.list': [{ ...wadi!, myRole: 'team' }],
  'projects.get': { ...base['projects.get'], myRole: 'team' },
  'backlog.page': { ...base['backlog.page'], can: { ...base['backlog.page'].can, add: ['bug'], addEpic: false, edit: false, order: false, estimate: false, plan: false, setRelease: false, share: false, recordAcceptance: false, importJira: false } },
};
const none = { plan: false, start: false, close: false, cancel: false, moveAny: false, columns: false, phases: false };

/** The goal as the server keeps it, and the same where a colleague writes one while the person does. */
const goals = { own: keeping(five), elsewhere: keeping(five, { goal: 'Pick up a refill without waiting at the counter.' }) };
const written = (goal: (typeof goals)['own']) =>
  page({
    'sprints.planning': () => ({ ...planning, sprint: goal.now() }),
    'sprints.setGoal': (to: { version: number; goal: string | null }) => goal.change(to.version, { goal: to.goal }),
  });

/** Where there is room beside the list, the box and who does what stand open there. Else they are in the panel of the one line that says how full it is. */
const INSIDE =
  form === 'phone' || (form === 'tablet' && text >= 150)
    ? [its((w) => [w.of(w.planning.inside, five), w.fill(w.planning.room, { amount: w.whole('points', 1) }), w.fill(w.planning.chosen, { n: w.n(6) })].join(w.comma))]
    : [];

const stories: Stories = {
  open: page(),
  chosen: page(chosen),
  over: page(taken([FAMILY, CARD], { chosen: 13, moreThanBest: false })),
  items: page(taken([CODE, PIPELINE], { unit: 'items', chosen: 2, unestimated: 1, average: 4.7, best: 5 })),
  starts: page(taken([CODE, CANCEL], { chosen: 6 }, { active: null, stillOpen: [], comingOver: null, startOffered: true, sprint: { ...five, goal: 'Pick up a refill without waiting at the counter.' } })),
  reads: page({ ...reads, ...taken([CODE, CANCEL], { chosen: 6 }, { can: none }) }),
  young: page(taken([CODE], { chosen: 3, average: null, best: null }, { lastClosed: [], stillOpen: [], comingOver: null, active: null, startOffered: true })),
  long: page({ 'sprints.planning': { ...planning, backlog: [{ ...CARD, name: LONG, epic: { ...CARD.epic!, name: LONG } }, ...planning.backlog.slice(1)], stillOpen: planning.stillOpen.map((i, at) => (at ? i : { ...i, name: LONG, owners: ['Mohammed Abdulrahman Al-Ghamdi'] })) } }),
  many: page({ 'sprints.planning': { ...planning, backlog: [...planning.backlog, ...many] } }),
  menu: page({}, { press: [MORE] }),
  goal: written(goals.own),
  goalElsewhere: written(goals.elsewhere),
  estimate: page({}, { press: [[`${bare(en.named(en.planning.estimate, PIPELINE.name))}: ${bare(en.board.noEstimate)}`, `${bare(ar.named(ar.planning.estimate, PIPELINE.name))}: ${bare(ar.board.noEstimate)}`]] }),
  inside: page(chosen, { press: INSIDE }),
  give: page(chosen, { press: [...INSIDE, its((w) => giveSaid(w, held))] }),
  item: page({}, { item: CARD.id }),
  empty: page({ 'sprints.planning': { ...planning, backlog: [], chosen: [] } }),
  none: page({ 'sprints.planning': { ...planning, sprint: null, backlog: [], chosen: [], addSprints: { weeks: 2, next: { number: 5, startsOn: '2027-03-14' } } } }),
  loading: page({ 'sprints.planning': undefined }),
  failed: page({ 'sprints.planning': new Refused('INTERNAL_SERVER_ERROR') }),
};

export default stories;
