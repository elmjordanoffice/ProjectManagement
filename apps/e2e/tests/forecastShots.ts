import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { healthPageWords, sponsorDayWords, taskPanelWords } from '@almodeer/i18n';
import { DEMO } from '../../../packages/db/seed/demo';
import { planId } from '../../../packages/db/seed/plan';
import { playProgress } from '../fixtures/foresight-progress';
import { trpc, USERS } from './helpers';
import { ensureJabalFlow, JABAL_SAHR } from './jabal-sahr';
import { DAY, fromFoot, localeOf, notLoaded, openTaskPanel, toTop, within, wordsOf } from './shot-page';
import { failAnswer } from './shot-states';
import { ensureWadiGhaim, moveDay } from './wadi-ghaim';

/**
 * The screenshot matrix's shots of Phase 4a's finish forecast chances and progress history
 * (docs/foresight.md sections 4 and 5): on the seeded Qamar patient portal on 10 March 2027, what is too
 * early to say on the Schedule's health, how the chances are worked out with the five stretches listed, the
 * sponsor's Today saying the same in "How we know", and the task panel with Requirements workshops' actual
 * dates; then, with QPP's hand-written fixture progress played to Sunday 28 March 2027, the chances drawn, a
 * stone per stretch. They come last: the last moves the demo's day.
 */
export interface ForecastShot {
  name: string;
  signedIn: boolean;
  path: string;
  as: keyof typeof USERS;
  prepare?: (request: APIRequestContext) => Promise<void>;
  /** On the page, before the app opens: such as failing a route's answer, so its error state shows. */
  before?: (page: Page) => Promise<void>;
  ready: (page: Page, ar: boolean) => Promise<void>;
}

/** When the project ends, on the page of the Schedule's health. */
const SCHEDULE_HEALTH = '/report/health?ring=schedule';

/** That page has everything there is to say of the finish. */
async function finishReady(page: Page) {
  await expect(page.getByTestId('health-finish')).toBeVisible();
  await expect(page.getByRole('main').getByTestId('loading')).toHaveCount(0);
}

/** QPP's fixture progress played to Sunday 28 March 2027, once: its design is then done. */
export async function playedTo28March(request: APIRequestContext) {
  const plan = await trpc<{ tasks: { id: string; percentComplete: number }[] }>(request, 'plan.get', { projectId: DEMO.project }, 'query');
  if (plan.tasks.find((t) => t.id === planId('sdd'))!.percentComplete < 100) {
    await playProgress((procedure, input, kind) => trpc(request, procedure, input, kind), (day) => moveDay(request, day), '2027-03-10', '2027-03-28');
  }
  await moveDay(request, '2027-03-28');
}

type Sprint = { id: string; number: number; version: number; state: string; startsOn: string; endsOn: string };
type Item = { id: string; name: string; version: number; status: string };
type BacklogPage = { groups: { current: { items: Item[] } | null; next: { items: Item[] } | null; notInSprint: Item[]; done: Item[] } };

const sprintOf = async (request: APIRequestContext, id: string, number: number) => (await trpc<{ sprint: Sprint }>(request, 'sprints.one', { projectId: id, number }, 'query')).sprint;
const backlogItems = async (request: APIRequestContext, id: string): Promise<Item[]> => {
  const g = (await trpc<BacklogPage>(request, 'backlog.page', { projectId: id }, 'query')).groups;
  return [...(g.current?.items ?? []), ...(g.next?.items ?? []), ...g.notInSprint, ...g.done];
};

/** Closes a running sprint on its last day, each unfinished item going on to the next. */
async function closeOnLastDay(request: APIRequestContext, id: string, s: Sprint): Promise<void> {
  await moveDay(request, s.endsOn);
  const sheet = await trpc<{ unfinished: { item: { id: string } }[]; next: { id: string } | null }>(request, 'sprints.closeSheet', { projectId: id }, 'query');
  await trpc(request, 'sprints.close', { projectId: id, sprintId: s.id, version: s.version, choices: Object.fromEntries(sheet.unfinished.map((u) => [u.item.id, 'next'])), next: sheet.next?.id ?? null }, 'mutation');
}

/** Moves a story to the board's Done column on a day. */
async function doneOn(request: APIRequestContext, id: string, name: string, day: string): Promise<void> {
  await moveDay(request, day);
  const board = await trpc<{ columns: { id: string; category: string; items: { id: string; name: string; version: number }[] }[] }>(request, 'sprints.board', { projectId: id }, 'query');
  const card = board.columns.flatMap((c) => c.items).find((i) => i.name === name)!;
  await trpc(request, 'sprints.moveItem', { projectId: id, taskId: card.id, version: card.version, columnId: board.columns.find((c) => c.category === 'done')!.id }, 'mutation');
}

/**
 * Wadi Ghaim refill app after Sprint 5, as journey F3 plays it (apps/server/test/replay-agile.test.ts):
 * Sprint 4 closed on its last day, then Sprint 5 with what Sprint 4 carried and Release 2's first three
 * stories, four of them finished, closed on its last day, so the last five closed sprints give Release
 * 2's chances. Hand-written fixture data, played once; the day is left on Sprint 5's last day.
 */
async function wadiGhaimAfterSprint5(request: APIRequestContext): Promise<string> {
  const id = await ensureWadiGhaim(request);
  const four = await sprintOf(request, id, 4);
  if (four.state === 'active') await closeOnLastDay(request, id, four);
  let five = await sprintOf(request, id, 5);
  if (five.state === 'planned') {
    await moveDay(request, five.startsOn);
    for (const name of ['Branch stock of each medicine', 'Branch staff see the day’s pick-ups', 'Mark a refill as collected']) {
      const item = (await backlogItems(request, id)).find((i) => i.name === name)!;
      await trpc(request, 'backlog.plan', { projectId: id, taskId: item.id, version: item.version, sprintId: five.id }, 'mutation');
    }
    five = await sprintOf(request, id, 5);
    await trpc(request, 'sprints.start', { projectId: id, sprintId: five.id, version: five.version }, 'mutation');
    for (const [name, day] of [
      ['Pharmacist approves or queries a refill', '2027-03-16'],
      ['Show each branch’s opening hours', '2027-03-17'],
      ['Mark a refill as collected', '2027-03-22'],
      ['Branch stock of each medicine', '2027-03-24'],
    ] as const) {
      await doneOn(request, id, name, day);
    }
    five = await sprintOf(request, id, 5);
  }
  if (five.state === 'active') await closeOnLastDay(request, id, five);
  await moveDay(request, (await sprintOf(request, id, 5)).endsOn);
  return id;
}

type FlowBoard = { columns: { id: string; preset: string | null; items: { id: string; name: string; version: number }[] }[] };

/**
 * Jabal Sahr clinics booking in continuous flow, as journey F3 plays it: with the shots' items and four
 * more (hand-written fixture data), all in Release 1, one finished in each week from the week of 14 March
 * 2027, read on Sunday 9 May 2027, when eight four-week stretches hold a finished item and Release 1, with
 * two items left, has its chances. Played once.
 */
async function jabalSahrEightStretches(request: APIRequestContext): Promise<string> {
  const id = await ensureJabalFlow(request);
  const board = () => trpc<FlowBoard>(request, 'flow.board', { projectId: id }, 'query');
  const onBoard = async (name: string) => (await board()).columns.flatMap((c) => c.items).find((i) => i.name === name);
  const extra = ['Book for a family member', 'Rate a visit', 'Pay when booking', 'Send directions to the clinic'];
  if (!(await onBoard(extra[0]!))) {
    for (const name of extra) await trpc(request, 'backlog.add', { projectId: id, kind: 'task', name, parentId: null, criteria: [] }, 'mutation');
    // Every item is Release 1's, so the release has work left to forecast once eight are finished.
    const release = (await trpc<{ release: { id: string } }>(request, 'releases.get', { projectId: id, number: 1 }, 'query')).release.id;
    for (const item of (await board()).columns.flatMap((c) => c.items)) {
      await trpc(request, 'backlog.setRelease', { projectId: id, taskId: item.id, version: item.version, releaseId: release }, 'mutation');
    }
  }
  // "Show each clinic's hours" was finished on 17 March; then one a week.
  const weekly: [string, string][] = [
    ['List the doctors', '2027-03-23'],
    ['Book a slot', '2027-03-30'],
    ['Cancel a slot', '2027-04-06'],
    ['Remind by text message', '2027-04-13'],
    ['Keep a waiting list', '2027-04-20'],
    ['Book for a family member', '2027-04-27'],
    ['Rate a visit', '2027-05-04'],
  ];
  for (const [name, day] of weekly) {
    const done = (await board()).columns.find((c) => c.preset === 'done')!;
    if (done.items.some((i) => i.name === name)) continue;
    await moveDay(request, day);
    const item = (await onBoard(name))!;
    await trpc(request, 'sprints.moveItem', { projectId: id, taskId: item.id, version: item.version, columnId: done.id }, 'mutation');
  }
  await moveDay(request, '2027-05-09');
  return id;
}

/**
 * The release chances of work in sprints and in continuous flow (docs/foresight.md section 5.5), each beside
 * its release on the Schedule's health. They change Wadi Ghaim refill app and Jabal Sahr clinics booking and
 * move the day, so they come after every other shot.
 */
export function releaseChancesShots(): (ForecastShot & { project: (request: APIRequestContext) => Promise<string> })[] {
  const shows = (of: 'sprints' | 'flow') => async (page: Page, ar: boolean) => {
    const releases = page.getByTestId('health-releases');
    // What the chances assume stands once under the releases; before there are enough sprints or stretches it says that they are too few.
    const [each] = wordsOf(ar).m.foresight.releases[of === 'flow' ? 'ifFlow' : 'ifSprints'].split('{');
    await finishReady(page);
    await expect(releases.getByText(within(each!))).toBeVisible();
    await toTop(releases);
  };
  return [
    { name: 'release-chances-sprints', signedIn: true, path: SCHEDULE_HEALTH, as: 'layla', project: wadiGhaimAfterSprint5, ready: shows('sprints') },
    { name: 'release-chances-flow', signedIn: true, path: SCHEDULE_HEALTH, as: 'layla', project: () => Promise.resolve(JABAL_SAHR.project), prepare: async (r) => void (await jabalSahrEightStretches(r)), ready: shows('flow') },
  ];
}

export function forecastShots(): ForecastShot[] {
  return [
    {
      // The chances of each date and how past projects went stand together while it is too early for both, each with what it still needs.
      name: 'forecast-too-early',
      signedIn: true,
      path: SCHEDULE_HEALTH,
      as: 'layla',
      ready: async (page, ar) => {
        const { early } = healthPageWords(localeOf(ar));
        const tile = page.getByTestId('health-early');
        await finishReady(page);
        for (const name of [early.chances, early.past]) await expect(tile.getByText(name, { exact: true })).toBeVisible();
        await toTop(tile);
      },
    },
    {
      name: 'forecast-stretches',
      signedIn: true,
      path: SCHEDULE_HEALTH,
      as: 'layla',
      ready: async (page, ar) => {
        const { locale, m } = wordsOf(ar);
        await finishReady(page);
        await page.getByRole('main').getByRole('button', { name: healthPageWords(locale).finish.rests, exact: true }).click();
        const stretches = page.getByTestId('forecast-chances-method').getByRole('list', { name: m.foresight.list.caption });
        await expect(stretches.getByRole('listitem').first()).toBeVisible();
        await toTop(page.getByTestId('forecast-chances-method'));
      },
    },
    {
      // Project health when its figures cannot be read: what happened, and a retry.
      name: 'forecast-error',
      signedIn: true,
      path: SCHEDULE_HEALTH,
      as: 'layla',
      before: (page) => failAnswer(page, 'status.health'),
      ready: (page, ar) => notLoaded(page.getByRole('main'), ar),
    },
    {
      name: 'forecast-sponsor',
      signedIn: true,
      // The Qamar patient portal's Today by name: Omar also sponsors Qamar lab results app, which a shot before may have opened.
      path: `/sponsor?project=${DEMO.project}`,
      as: 'omar',
      ready: async (page, ar) => {
        const { locale, m } = wordsOf(ar);
        const how = await fromFoot(page, ar, sponsorDayWords(locale, DAY).status.how);
        await expect(how.getByText(within(m.foresight.chances.tooEarly))).toBeVisible();
      },
    },
    {
      // Each day of what was done under its own name, apart from the plan's start and finish.
      name: 'task-actual-dates',
      signedIn: true,
      path: '/plan/schedule',
      as: 'yousef',
      ready: async (page, ar) => {
        const { dates } = taskPanelWords(localeOf(ar), DAY);
        const panel = await openTaskPanel(page, ar, 'Requirements workshops');
        const head = panel.getByRole('heading', { level: 3 }).getByRole('button', { name: new RegExp(`^${dates.title}`) });
        if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click();
        for (const day of [dates.started, dates.ended]) await expect(panel.getByText(day, { exact: true })).toBeVisible();
        await toTop(head);
      },
    },
    {
      name: 'forecast-chances',
      signedIn: true,
      path: SCHEDULE_HEALTH,
      as: 'layla',
      prepare: playedTo28March,
      ready: async (page) => {
        const chances = page.getByTestId('health-chances');
        await finishReady(page);
        await expect(chances.locator('svg').first()).toBeVisible();
        await toTop(chances);
      },
    },
  ];
}
