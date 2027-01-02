import { useEffect, type FC } from 'react';
import { sprintPageWords, type SprintPageWords } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { useTaskSheet } from '@/plan/TaskSheet';
import BacklogScreen from '@/sprints/BacklogScreen';
import ReleaseScreen from '@/sprints/ReleaseScreen';
import more from '../answers/backlog.json';
import schedule from '../answers/schedule.json';
import captured from '../answers/sprint.json';
import { people } from '../answers/wadi';
import { bare, form, Pressed, type Name } from '../pressed';
import { keeping, Refused, served, type Answers } from '../served';
import { covering, FOLDED, type Stories, type Story } from '../story';

type Out = AppRouterOutputs;
type Page = Out['backlog']['page'];
type Item = Page['groups']['notInSprint'][number];
type Release = Out['releases']['get'];
type Shared = Out['backlog']['shared'];

const base = captured as unknown as Answers & {
  'projects.list': Out['projects']['list'];
  'projects.get': Out['projects']['get'];
  'backlog.page': Omit<Page, 'readAt'>;
  'releases.get': Release;
  'backlog.item': Record<string, Out['backlog']['item']>;
};
const other = more as unknown as { 'jira.preview': Out['jira']['preview']; 'releases.get': Release; 'releases.deliverSheet': Out['releases']['deliverSheet']; asReem: Answers & { 'backlog.shared': Omit<Shared, 'readAt'> } };
const [wadi] = base['projects.list'].filter((p) => p.code === 'WGR');
const page: Page = { ...base['backlog.page'], readAt: 0 };
const { today, groups } = page;
const one = base['releases.get'];
const kept = { 'jira.latest': { importId: 'none', imported: 24, kinds: { epics: 3, stories: 15, bugs: 4, tasks: 0, subtasks: 2, others: 0 }, toDo: 14 } };
/** The plan has a row of each item in a sprint, which then opens as a task too. */
const inPlan = { people, tasks: groups.current!.items as unknown } as Out['plan']['get'];
const manager: Answers = { ...base, 'plan.get': inPlan, 'projects.list': [wadi], 'backlog.page': page, 'backlog.item': ({ taskId }: { taskId: string }) => base['backlog.item'][taskId], 'releases.deliverSheet': other['releases.deliverSheet'], 'jira.latest': null };

const shown = (Screen: FC, at: string) => (over: Answers = {}, { press, params = {} }: { press?: readonly Name[]; params?: Record<string, string> } = {}): Story =>
  served({ at, params, answers: { ...manager, ...over } }, () =>
    press ? (
      <Pressed each={press}>
        <Screen />
      </Pressed>
    ) : (
      <Screen />
    ),
  );
const list = shown(BacklogScreen, '/plan/backlog');
const release = shown(ReleaseScreen, '/plan/backlog/releases/[number]');
const of = (data: Release, how: Parameters<typeof release>[1] = {}) => release({ 'releases.get': data }, { ...how, params: { number: String(data.release.number), ...how.params } });

const [en, ar] = [sprintPageWords('en', today), sprintPageWords('ar', today)];
const its = (words: (w: SprintPageWords) => string): Name => [bare(words(en)), bare(words(ar))];
const MORE = its((w) => w.more);
const ADD = its((w) => w.backlog.add);
const card = groups.notInSprint[0]!;
const LONG = 'Let a patient who has moved to another city keep every prescription and choose a new branch without calling';
const many: Item[] = Array.from({ length: 240 }, (_, i) => ({ ...card, id: `many-${i}`, name: `${card.name}, ${i + 1}`, rank: `1${String(i).padStart(4, '0')}` }));
const none = { add: [], addEpic: false, edit: false, order: false, estimate: false, plan: false, setRelease: false, share: false, accept: false, recordAcceptance: false, importJira: false } satisfies Page['can'];
const as = (role: string, can: Partial<Page['can']> = {}): Answers => ({ 'projects.list': [{ ...wadi, myRole: role }], 'projects.get': { ...base['projects.get'], myRole: role }, 'backlog.page': { ...page, can: { ...none, ...can } } });
/** The page with its first release later than its milestone. */
const late: Page = { ...page, releases: page.releases.map((r, i) => (i ? r : { ...r, forecast: { ...r.forecast, sprintsNeeded: 4, likely: '2027-05-06' } })) };
const withRelease = (change: (r: Page['releases'][number], i: number) => Partial<Page['releases'][number]['forecast']>): Page => ({ ...page, releases: page.releases.map((r, i) => ({ ...r, forecast: { ...r.forecast, ...change(r, i) } })) });
/** The first is likely on the very day it is due, the second on the day after. */
const onTheDay = withRelease((r, i) => ({ likely: i ? '2027-07-02' : r.milestone!.due }));
const noPace = withRelease(() => ({ case: 'too_early', likely: null, perSprint: null, sprintsNeeded: null }));
const nothing: Page = { ...page, sentence: { case: 'empty' }, firstRelease: null, groups: { current: null, next: null, notInSprint: [], done: [] }, epics: [], releases: [], velocity: { ...page.velocity, sprints: [], average: null } };

/** A new backlog, whose items are typed on the page. */
const typedIn = (): Answers => {
  let items: Item[] = [];
  let read = 0;
  const now = (): Page => ({ ...nothing, readAt: (read += 1), sentence: items.length ? page.sentence : nothing.sentence, groups: { ...nothing.groups, notInSprint: items } });
  return {
    'backlog.page': now,
    'backlog.add': ({ name, kind }: { name: string; kind: Item['kind'] }) => {
      items = [...items, { ...card, id: `typed-${items.length}`, name, kind, epic: null, release: null, estimate: null, rank: String(items.length) }];
      return {};
    },
    'backlog.move': ({ taskId, to }: { taskId: string; to: number }) => {
      const others = items.filter(({ id }) => id !== taskId);
      others.splice(to, 0, items.find(({ id }) => id === taskId)!);
      items = others.map((item, i) => ({ ...item, rank: String(i) }));
      return { at: read + 1 };
    },
  };
};

const { asReem } = other;
const shared: Shared = { ...asReem['backlog.shared'], readAt: 0 };
const reem = (over: Partial<Shared> = {}, how: Parameters<typeof list>[1] = {}) => list({ ...asReem, 'status.read': undefined, 'backlog.shared': { ...shared, ...over } }, how);
const asked: Shared['requests'] = [
  { id: 'a', number: 7, request: 'Send the pharmacist a message when a patient changes the branch', received_on: '2027-03-08', state: 'looking', answered_on: null },
  { id: 'b', number: 4, request: 'Show each branch’s opening hours', received_on: '2027-02-21', state: 'added', answered_on: '2027-02-24' },
];

const delivered: Release = {
  ...one,
  can: { ...one.can, deliver: true },
  release: { ...one.release, deliveredOn: '2027-03-09' },
  forecast: { ...one.forecast, case: 'delivered', deliveredOn: '2027-03-09', done: one.forecast.scope, left: 0, leftWithBefore: 0, likely: null, sprintsNeeded: null },
  chart: { ...one.chart, points: one.chart.points.map((p) => (p.today ? { ...p, done: p.scope } : p)), likely: null },
  left: { notDone: 0, waiting: 4 },
  groups: one.groups.map((g) => ({ ...g, items: g.items.map((i) => ({ ...i, status: 'done' as const })) })),
};
const lateOne: Release = { ...one, forecast: { ...one.forecast, sprintsNeeded: 4, likely: '2027-05-06' }, chart: { ...one.chart, likely: '2027-05-06' } };

/** A colleague gives the release another day while its panel is open, and an item another condition. */
const elsewhere = {
  release: keeping(one.release, { plannedOn: '2027-04-15' }),
  item: keeping(Object.values(base['backlog.item'])[0]!.item, { criteria: ['Shows how far each branch is.'] }),
};
type Changed = { version: number; name: string };
/** What was typed while the connection was gone: the first two are refused, and each goes when it is asked for again. */
let gone = 2;

/** An item in no sprint, which a message or a search names as any other task: the plan has no row of it. */
const plan = (schedule as unknown as { 'plan.get': Out['plan']['get'] })['plan.get'];
const inSprints: Out['plan']['get'] = { ...plan, projectId: wadi!.id, agile: { approach: 'hybrid', cadence: 'sprints', sprintWeeks: 2, estimates: 'points', runsSprints: true, sprints: [], notInSprint: groups.notInSprint.length, releases: [] } };
const itsPage: Out['backlog']['item'] = { ...Object.values(base['backlog.item'])[0]!, item: card };
function Named() {
  const { open } = useTaskSheet();
  useEffect(() => open(card.id), [open]);
  return null;
}
const named = (item: unknown): Story =>
  served({ at: '/plan/backlog', answers: { ...manager, 'plan.get': inSprints, 'commitments.list': undefined, 'tasks.activity': { items: [], files: [] }, 'notHeard.askedForDate': [], 'backlog.item': item } }, () => (
    <>
      <BacklogScreen />
      <Named />
    </>
  ));

const DELIVER = [['Mark Release 1 delivered', 'تسجيل تسليم الإصدار 1']] as const;
const sheet = other['releases.deliverSheet'];
const delivering = (said: unknown) => release({ 'releases.get': one, 'releases.deliverSheet': said }, { params: { number: '1' }, press: DELIVER });

const stories: Stories = {
  list: list(),
  typing: covering(list({}, { press: [ADD] }), FOLDED),
  epics: list({}, { params: { view: 'epics' } }),
  epic: list({}, { params: { view: 'epics' }, press: [[page.epics[0]!.name, page.epics[0]!.name]] }),
  releases: list({}, { params: { view: 'releases' } }),
  late: list({ 'backlog.page': late }),
  lateReleases: list({ 'backlog.page': late }, { params: { view: 'releases' } }),
  onTheDay: list({ 'backlog.page': onTheDay }, { params: { view: 'releases' } }),
  noPace: list({ 'backlog.page': { ...noPace, velocity: { ...noPace.velocity, sprints: [], average: null } } }, { params: { view: 'releases' } }),
  long: list({ 'backlog.page': { ...page, groups: { ...groups, notInSprint: [{ ...card, name: LONG, epic: { ...card.epic!, name: LONG }, sharedWith: ['Wadi Ghaim Pharmacies'], jiraKey: 'WGA-6', owners: ['Mohammed Abdulrahman Al-Ghamdi', 'Dana Yassin'] }, ...groups.notInSprint.slice(1)] } } }),
  many: list({ 'backlog.page': { ...page, groups: { ...groups, notInSprint: [...groups.notInSprint, ...many] } } }),
  menu: list({}, { press: [MORE] }),
  rowMenu: list({}, { press: [its((w) => w.named(w.backlog.row.more, card.name))] }),
  // A phone's row has no room for whose it is, so there it is in the row's own menu.
  give: list({}, { press: form === 'phone' ? [its((w) => w.named(w.backlog.row.more, card.name)), its((w) => w.give.go)] : [its((w) => `${w.give.go}: ${card.name}`)] }),
  item: list({}, { params: { item: groups.current!.items[0]!.id } }),
  add: list({}, { press: [MORE, its((w) => w.backlog.menu.whole)] }),
  typingRefused: covering(list({ 'backlog.add': () => (gone > 0 ? ((gone -= 1), new Refused('INTERNAL_SERVER_ERROR')) : {}) }, { press: [ADD] }), FOLDED),
  typedIn: list(typedIn(), { press: [its((w) => w.backlog.empty.add)] }),
  itemElsewhere: list(
    {
      'backlog.item': () => ({ ...Object.values(base['backlog.item'])[0]!, item: elsewhere.item.now() }),
      'backlog.edit': ({ version, name, criteria }: Changed & { criteria: string[] }) => elsewhere.item.change(version, { name, criteria }),
    },
    { params: { item: elsewhere.item.now().id } },
  ),
  named: named(itsPage),
  namedUnread: named(new Refused('INTERNAL_SERVER_ERROR')),
  addEpic: list({}, { params: { view: 'epics' }, press: [its((w) => w.backlog.addEpic)] }),
  addRelease: list({}, { params: { view: 'releases' }, press: [its((w) => w.backlog.addRelease)] }),
  jira: list({}, { params: { open: 'jira' } }),
  imported: list(kept),
  team: list(as('team', { add: ['bug'] })),
  sponsor: list(as('sponsor')),
  empty: list({ 'backlog.page': nothing }),
  noEpics: list({ 'backlog.page': nothing }, { params: { view: 'epics' } }),
  noReleases: list({ 'backlog.page': nothing }, { params: { view: 'releases' } }),
  loading: list({ 'backlog.page': undefined }),
  failed: list({ 'backlog.page': new Refused('INTERNAL_SERVER_ERROR') }),

  release: of(one),
  releaseTwo: of(other['releases.get']),
  releaseLate: of(lateOne),
  releaseDone: of(delivered),
  releaseReads: release({ ...as('team'), 'releases.get': { ...one, can: { edit: false, deliver: false } } }, { params: { number: '1' } }),
  releaseBare: of({ ...one, release: { ...one.release, name: LONG.slice(0, 80), milestone: null, plannedOn: null }, forecast: { ...one.forecast, case: 'too_early', scope: 0, done: 0, left: 0, leftWithBefore: 0, perSprint: null, likely: null, sprintsNeeded: null }, chart: { ...one.chart, points: [{ day: today, scope: 0, done: 0, today: true }], likely: null, due: null }, groups: [], left: { notDone: 0, waiting: 0 } }),
  releaseHow: of(one, { press: [its((w) => w.backlog.one.how)] }),
  releaseChange: of(one, { press: [its((w) => w.backlog.one.change)] }),
  releaseChangeLoading: release({ 'releases.get': one, 'backlog.page': undefined }, { params: { number: '1' }, press: [its((w) => w.backlog.one.change)] }),
  releaseChangeFailed: release({ 'releases.get': one, 'backlog.page': new Refused('INTERNAL_SERVER_ERROR') }, { params: { number: '1' }, press: [its((w) => w.backlog.one.change)] }),
  releaseElsewhere: release(
    {
      'releases.get': () => ({ ...one, release: elsewhere.release.now() }),
      'releases.update': ({ version, name, plannedOn }: Changed & { plannedOn: string | null }) => elsewhere.release.change(version, { name, plannedOn }),
    },
    { params: { number: '1' }, press: [its((w) => w.backlog.one.change)] },
  ),
  releaseDoneChange: of(delivered, { press: [its((w) => w.backlog.one.change)] }),
  deliver: of(one, { press: DELIVER }),
  deliverRules: delivering({ ...sheet, rules: [{ id: 'five', label: '5 working days' }, { id: 'ten', label: '10 working days' }] }),
  deliverLoading: delivering(undefined),
  deliverFailed: delivering(new Refused('INTERNAL_SERVER_ERROR')),
  releaseLoading: release({ 'releases.get': undefined }, { params: { number: '1' } }),
  releaseFailed: release({ 'releases.get': new Refused('INTERNAL_SERVER_ERROR') }, { params: { number: '1' } }),

  shared: reem({ requests: asked }),
  sharedItem: reem({}, { params: { item: shared.items.find((i) => i.status === 'done' && !i.answer)!.id } }),
  sharedAsk: reem({}, { press: [its((w) => w.backlog.shared.ask)] }),
  sharedReads: reem({ productOwner: false, can: { order: false, ask: false, accept: false }, items: shared.items.map((i) => ({ ...i, estimate: null })) }),
  sharedNone: reem({ items: [], releases: [], requests: [], sentence: { case: 'empty' } }),
  sharedLoading: list({ ...asReem, 'status.read': undefined, 'backlog.shared': undefined }),
};

export default stories;
