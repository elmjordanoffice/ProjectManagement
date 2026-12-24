import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { DEMO } from '../../../packages/db/seed/demo';
import { planId } from '../../../packages/db/seed/plan';
import { playProgress } from '../fixtures/foresight-progress';
import { failAnswer } from './shot-states';
import { trpc, USERS } from './helpers';
import { ensureJabalFlow, JABAL_SAHR } from './jabal-sahr';
import { ensureWadiGhaim, moveDay } from './wadi-ghaim';

/**
 * The screenshot matrix's shots of Phase 4a's finish forecast chances and progress history
 * (docs/foresight.md sections 4 and 5; written to docs/design-review/phase-4a/after): on the seeded
 * Qamar patient portal on 10 March 2027, Report → Health with "Too early for chances", how the chances
 * are worked out with the five stretches listed, the sponsor's home with the same line, and the task sheet
 * with Requirements workshops' actual dates; then, with QPP's hand-written fixture progress played to
 * Sunday 28 March 2027, the forecast with its chances drawn, a dot per stretch. They come last: the last
 * moves the demo's day.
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

/** Brings a part of the page to the top, or the middle, of the screen, so the shot shows it whole where it fits. */
async function toTop(page: Page, id: string, block: 'start' | 'center' = 'start') {
  const target = page.getByTestId(id);
  await expect(target).toBeVisible();
  await target.evaluate((el, b) => el.scrollIntoView({ block: b }), block);
}

/** Opens "How this forecast is worked out" on a card, then the stretches. */
async function openMethod(page: Page, card: string, ar: boolean) {
  await page.getByTestId(card).getByRole('button', { name: ar ? 'كيف يُحسب هذا التوقّع' : 'How this forecast is worked out' }).click();
  await expect(page.getByTestId('forecast-chances-method')).toBeVisible();
  await page.getByTestId('forecast-stretches-toggle').click();
  await expect(page.getByTestId('forecast-stretches')).toBeVisible();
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
 * The release chances of work in sprints and in continuous flow (docs/foresight.md section 5.5), on
 * Report → Health's forecast card. They change Wadi Ghaim refill app and Jabal Sahr clinics booking and
 * move the day, so they come after every other shot.
 */
export function releaseChancesShots(): (ForecastShot & { project: (request: APIRequestContext) => Promise<string> })[] {
  const ready = async (page: Page) => {
    await expect(page.locator('[data-testid^="forecast-release-chances-"]').first()).toBeVisible();
    await toTop(page, 'health-forecast');
  };
  return [
    { name: 'release-chances-sprints', signedIn: true, path: '/report/health', as: 'layla', project: wadiGhaimAfterSprint5, ready },
    { name: 'release-chances-flow', signedIn: true, path: '/report/health', as: 'layla', project: () => Promise.resolve(JABAL_SAHR.project), prepare: async (r) => void (await jabalSahrEightStretches(r)), ready },
  ];
}

export function forecastShots(): ForecastShot[] {
  return [
    {
      name: 'forecast-too-early',
      signedIn: true,
      path: '/report/health',
      as: 'layla',
      ready: async (page) => {
        await expect(page.getByTestId('health-forecast-chances')).toBeVisible();
        await toTop(page, 'health-forecast');
      },
    },
    {
      name: 'forecast-stretches',
      signedIn: true,
      path: '/report/health',
      as: 'layla',
      ready: async (page, ar) => {
        await openMethod(page, 'health-forecast', ar);
        await toTop(page, 'forecast-chances-method');
      },
    },
    {
      name: 'forecast-outside-view',
      signedIn: true,
      path: '/report/health',
      as: 'layla',
      ready: async (page) => {
        await toTop(page, 'health-outside');
      },
    },
    {
      // Report → Health, where the forecast card lives, when its figures cannot be read: what happened, and a retry.
      name: 'forecast-error',
      signedIn: true,
      path: '/report/health',
      as: 'layla',
      before: (page) => failAnswer(page, 'status.health'),
      ready: async (page, ar) => {
        await expect(page.getByRole('alert').filter({ hasText: ar ? 'تعذّر التحميل' : 'This didn’t load' })).toBeVisible({ timeout: 30_000 });
      },
    },
    {
      name: 'forecast-sponsor',
      signedIn: true,
      // The Qamar patient portal's home by name: Omar also sponsors Qamar lab results app, which a shot before may have opened.
      path: `/sponsor?project=${DEMO.project}`,
      as: 'omar',
      ready: async (page) => {
        await expect(page.getByTestId('sponsor-chances')).toBeVisible();
      },
    },
    {
      name: 'task-actual-dates',
      signedIn: true,
      path: '/plan/schedule',
      as: 'yousef',
      ready: async (page, ar) => {
        // The row's button opens the task: "Open: {name}" on the Schedule's grid, the row itself in a phone's outline.
        await page.getByRole('button', { name: /^([^:]+: )?Requirements workshops( |$)/ }).first().click();
        // On a phone the sheet's sections start folded: "When" opens to show the dates, the actual ones among them.
        const sheet = page.getByRole('dialog', { name: 'Requirements workshops' });
        const title = new RegExp(`^${ar ? 'الموعد' : 'When'}( |$)`);
        await expect(sheet.getByRole('heading', { name: title })).toBeVisible();
        const when = sheet.getByRole('button', { name: title });
        if (await when.isVisible()) await when.click();
        await expect(page.getByTestId('task-actual')).toBeVisible();
        // "When" at the top of the sheet's body, its dates whole under the sheet's own title.
        await sheet.getByRole('heading', { name: title }).evaluate((el) => el.scrollIntoView({ block: 'start' }));
      },
    },
    {
      name: 'forecast-chances',
      signedIn: true,
      path: '/report/health',
      as: 'layla',
      prepare: playedTo28March,
      ready: async (page) => {
        await expect(page.getByTestId('health-forecast-chances')).toBeVisible();
        await toTop(page, 'health-forecast');
      },
    },
  ];
}
