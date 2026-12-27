import { expect, test, type APIRequestContext, type Browser, type Locator, type Page } from '@playwright/test';
import { taskPanelWords } from '@almodeer/i18n';
import { resetDatabase } from '../global-setup';
import { DEMO, USERS, presetLook, said, signInAs, trpc } from './helpers';
import { lateReading, leave, type LateReading } from './late-reading';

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

const opened = (page: Page): Locator => page.getByRole('dialog', { name: TASK });
const opening = (page: Page): Locator => page.getByRole('dialog', { name: w.loading });
const row = (page: Page): Locator => page.getByRole('main').getByRole('button', { name: new RegExp(TASK) }).first();

/** The panel's own code comes once the page is still. A line that goes before it has come is told of in feel.spec. */
const panelCode = (page: Page) =>
  expect.poll(() => page.evaluate(() => performance.getEntriesByType('resource').some((got) => /\/TaskPanel-[0-9a-f]+\.js/.test(got.name) && (got as PerformanceResourceTiming).responseEnd > 0))).toBe(true);

/** Layla, whose page has read the plan before the task is added to it. */
async function before(browser: Browser, size: { width: number; height: number }): Promise<{ page: Page; plan: LateReading; id: string }> {
  const page = await (await browser.newContext({ viewport: size, hasTouch: size.width < 700, reducedMotion: 'reduce' })).newPage();
  await presetLook(page, 'en', 'light');
  const plan = await lateReading(page, 'plan.get');
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await expect(page.getByRole('main').getByText('Write the solution design document').first()).toBeVisible();
  await plan.kept();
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
        await leave(page);
      });
    }

    test('a task that was added after the plan was read opens from a link to it', async ({ browser }) => {
      const { page, plan, id } = await before(browser, size);
      plan.hold();
      await page.goto(`/run/tasks?task=${id}`);
      await expect(opening(page)).toBeVisible();
      plan.now();
      await expect(opened(page)).toContainText(USERS.yousef.name);
      await expect(said(page, w.gone)).toHaveCount(0);
      await takeAway(page.request);
      await leave(page);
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
      // The plan is asked for again as the line comes back, and fails once more: now the person asks. The panel says so once it
      // has; before the plan is on its way it says for an instant to try again, which is no failure yet.
      await expect(unread).toContainText('Something went wrong on our side. Try again in a moment.');
      plan.now();
      await again.click();
      await expect(opened(page)).toContainText(USERS.yousef.name);
      await expect(said(page, w.gone)).toHaveCount(0);
      await takeAway(page.request);
      await leave(page);
    });

    test('a task that was pressed without a line opens by itself once the line is back', async ({ browser }) => {
      const { page, plan } = await before(browser, size);
      await page.goto('/run/commitments?view=list');
      await expect(row(page)).toBeVisible();
      await panelCode(page);
      await page.context().setOffline(true);
      await row(page).click();
      await expect(page.getByRole('dialog', { name: w.failed })).toContainText('Check your connection and try again.');
      plan.now();
      await page.context().setOffline(false);
      await expect(opened(page)).toContainText(USERS.yousef.name);
      await expect(said(page, w.gone)).toHaveCount(0);
      await takeAway(page.request);
      await leave(page);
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
      await leave(page);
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
  await leave(page);
});
