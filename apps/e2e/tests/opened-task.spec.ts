import { expect, test, type APIRequestContext, type Browser, type Locator, type Page } from '@playwright/test';
import { taskPanelWords } from '@almodeer/i18n';
import { resetDatabase } from '../global-setup';
import { DEMO, USERS, presetLook, said, signInAs, trpc } from './helpers';

/**
 * A task opens in its panel from anywhere, though the list it was pressed in and the plan it is read from are asked for apart
 * (`src/lib/looked.ts`). A colleague adds one while the plan this device holds is older: pressed, it waits for a fresh plan. Only
 * that one says that a task is gone, and then the panel says so as it closes. The file makes the database afresh, and each journey
 * takes its task away again.
 */

const TASK = 'Fix the pharmacy label';
const w = taskPanelWords('en', '2027-03-10');
const VIEWS = [
  { on: 'a desktop', size: { width: 1440, height: 900 } },
  { on: 'a phone', size: { width: 390, height: 844 } },
] as const;

type Plan = { people: { id: string; name: string }[]; tasks: { id: string; name: string; version: number }[] };
const planNow = (request: APIRequestContext) => trpc<Plan>(request, 'plan.get', { projectId: DEMO.project }, 'query');

/** A late piece of work for Yousef, as a colleague puts it into the plan. */
async function add(request: APIRequestContext): Promise<string> {
  const yousef = (await planNow(request)).people.find((p) => p.name === USERS.yousef.name)!;
  const task = { name: TASK, duration: 2, start: '2027-03-01', deadline: '2027-03-02', assignees: [{ personId: yousef.id, allocation: 100 }] };
  return (await trpc<{ id: string }>(request, 'plan.addTask', { projectId: DEMO.project, ...task }, 'mutation')).id;
}

async function takeAway(request: APIRequestContext): Promise<void> {
  const tasks = (await planNow(request)).tasks.filter((t) => t.name === TASK).map((t) => ({ taskId: t.id, version: t.version }));
  if (tasks.length) await trpc(request, 'plan.deleteTasks', { projectId: DEMO.project, tasks }, 'mutation');
}

interface PlanHere {
  /** The page's next readings of the plan bring it as it read it last. `once`: the first does, and those after it wait. */
  older: (once?: 'once') => void;
  hold: () => void;
  fail: () => void;
  /** What waits is answered, and from here on as the server has it. */
  now: () => void;
}

/** What this page is told when it asks for the plan. What is asked for in the same request is answered as usual, and comes with it. */
async function planOn(page: Page): Promise<PlanHere> {
  let last: unknown;
  let stands: 'older' | 'failed' | 'now' = 'now';
  let once = false;
  let held = Promise.resolve();
  let go = () => undefined as void;
  const asks = (url: URL) => decodeURIComponent(url.pathname).split('/trpc/')[1]?.split(',') ?? [];
  const hold = () => void (held = new Promise((resolve) => (go = resolve)));
  await page.route(
    (url) => asks(url).includes('plan.get'),
    async (route) => {
      await held;
      const as = stands;
      if (once) {
        once = false;
        hold();
      }
      const response = await route.fetch();
      const body = (await response.json()) as unknown[];
      const at = asks(new URL(route.request().url())).indexOf('plan.get');
      if (as === 'now') last = body[at];
      const failed = { error: { json: { message: 'internal', code: -32603, data: { code: 'INTERNAL_SERVER_ERROR', httpStatus: 500, path: 'plan.get' } } } };
      await route.fulfill({ response, json: as === 'now' ? body : body.with(at, as === 'older' ? last : failed) });
    },
  );
  const turn = (to: typeof stands) => () => ((stands = to), go());
  const older: PlanHere['older'] = (first) => {
    stands = 'older';
    once = first === 'once';
  };
  return { older, hold, fail: turn('failed'), now: turn('now') };
}

const opened = (page: Page): Locator => page.getByRole('dialog', { name: TASK });
const opening = (page: Page): Locator => page.getByRole('dialog', { name: w.loading });
const row = (page: Page): Locator => page.getByRole('main').getByRole('button', { name: new RegExp(TASK) }).first();

/** Layla, whose page has read the plan before the task is added to it. */
async function before(browser: Browser, size: { width: number; height: number }): Promise<{ page: Page; plan: PlanHere; id: string }> {
  const page = await (await browser.newContext({ viewport: size, hasTouch: size.width < 700, reducedMotion: 'reduce' })).newPage();
  await presetLook(page, 'en', 'light');
  const plan = await planOn(page);
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await expect(page.getByRole('main').getByText('Write the solution design document').first()).toBeVisible();
  plan.older();
  return { page, plan, id: await add(page.request) };
}

test.beforeAll(() => {
  test.setTimeout(300_000);
  resetDatabase();
});

for (const { on, size } of VIEWS) {
  test.describe(`on ${on}`, () => {
    for (const [from, at] of [
      ['Commitments', '/run/commitments?view=list'],
      ['Today', '/today'],
    ] as const) {
      test(`a task that was added after the plan was read opens from ${from}, and its panel waits for the plan`, async ({ browser }) => {
        const { page, plan } = await before(browser, size);
        await page.goto(at);
        await expect(row(page)).toBeVisible();
        plan.hold();
        await row(page).click();
        await expect(opening(page)).toBeVisible();
        plan.now();
        await expect(opened(page)).toContainText(USERS.yousef.name);
        await expect(said(page, w.gone)).toHaveCount(0);
        // It is there to be read, and closes as any other.
        await opened(page).getByRole('button', { name: 'Close' }).click();
        await expect(opened(page)).toHaveCount(0);
        await takeAway(page.request);
        await page.context().close();
      });
    }

    test('a task that was added after the plan was read opens from a link to it', async ({ browser }) => {
      const { page, plan, id } = await before(browser, size);
      plan.older('once');
      await page.goto(`/run/tasks?task=${id}`);
      await expect(opening(page)).toBeVisible();
      plan.now();
      await expect(opened(page)).toContainText(USERS.yousef.name);
      await expect(said(page, w.gone)).toHaveCount(0);
      await takeAway(page.request);
      await page.context().close();
    });

    test('without a line, or when the plan can’t be read, a task isn’t gone: its panel says that it didn’t load, and opens it once it can', async ({ browser }) => {
      const { page, plan } = await before(browser, size);
      await page.goto('/run/commitments?view=list');
      await expect(row(page)).toBeVisible();
      const unread = page.getByRole('dialog', { name: w.failed });
      const again = unread.getByRole('button', { name: 'Try again' });

      plan.fail();
      await row(page).click();
      await expect(again).toBeVisible();
      await expect(said(page, w.gone)).toHaveCount(0);
      await unread.getByRole('button', { name: 'Close' }).click();
      await expect(unread).toHaveCount(0);

      await page.context().setOffline(true);
      await row(page).click();
      await expect(again).toBeVisible();
      await expect(unread).toContainText('Check your connection and try again.');
      await page.context().setOffline(false);
      // The plan is asked for again as the line comes back, and fails once more: now the person asks.
      await expect(unread).toContainText('Try again in a moment.');
      plan.now();
      await again.click();
      await expect(opened(page)).toContainText(USERS.yousef.name);
      await expect(said(page, w.gone)).toHaveCount(0);
      await takeAway(page.request);
      await page.context().close();
    });

    test('a task that somebody else deletes closes its panel and says why, and one that a person deletes in it needs no word more', async ({ browser }) => {
      const { page, plan, id } = await before(browser, size);
      plan.now();
      await page.goto(`/plan/schedule?task=${id}`);
      await expect(opened(page)).toContainText(USERS.yousef.name);
      await takeAway(page.request);
      await expect(said(page, w.gone)).toBeVisible();
      await expect(opened(page)).toHaveCount(0);

      await page.goto(`/plan/schedule?task=${await add(page.request)}`);
      await opened(page).getByRole('button', { name: 'More', exact: true }).click();
      await page.getByRole('menuitem', { name: w.more.remove }).click();
      await expect(opened(page)).toHaveCount(0);
      await expect.poll(async () => (await planNow(page.request)).tasks.some((t) => t.name === TASK)).toBe(false);
      await expect(page.getByRole('button', { name: /^Undo/ }).first()).toBeVisible();
      await expect(said(page, w.gone)).toHaveCount(0);
      await page.context().close();
    });
  });
}

test('a link to a task that was deleted and one to a task that never was say the same, in the reader’s language', async ({ browser }) => {
  const { page, plan, id } = await before(browser, VIEWS[1].size);
  plan.now();
  await takeAway(page.request);
  for (const locale of ['en', 'ar'] as const) {
    await trpc(page.request, 'me.updatePreferences', { locale }, 'mutation');
    await presetLook(page, locale, 'light');
    for (const link of [id, '01a2309e-0000-7000-8000-000000000001']) {
      await page.goto(`/run/tasks?task=${link}`);
      await expect(said(page, taskPanelWords(locale, '2027-03-10').gone)).toBeVisible();
      await expect(page.getByRole('dialog')).toHaveCount(0);
    }
  }
  await page.context().close();
});
