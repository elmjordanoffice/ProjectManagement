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
/** On its way: under its own name where whatever led to it has said that, and else as what it is doing. */
const opening = (page: Page, name: string): Locator => page.getByRole('dialog', { name }).filter({ has: page.getByRole('img', { name: 'Loading' }) });
/** The panel of one that was deleted within a day, for whoever works in the plan. */
const deleted = (page: Page, of = w): Locator => page.getByRole('dialog', { name: of.deleted.title });
const row = (page: Page): Locator => page.getByRole('main').getByRole('button', { name: new RegExp(TASK) }).first();

/** The panel's own code comes once the page is still. A line that goes before it has come is told of in feel.spec. */
const panelCode = (page: Page) =>
  expect.poll(() => page.evaluate(() => performance.getEntriesByType('resource').some((got) => /\/TaskPanel-[0-9a-f]+\.js/.test(got.name) && (got as PerformanceResourceTiming).responseEnd > 0))).toBe(true);

/** Layla, whose page has read the plan before the task is added to it. `waits`: what else she reads that waits from before then on. */
async function before(browser: Browser, size: { width: number; height: number }, waits: readonly string[] = []): Promise<{ page: Page; plan: LateReading; others: LateReading[]; id: string }> {
  const page = await (await browser.newContext({ viewport: size, hasTouch: size.width < 700, reducedMotion: 'reduce' })).newPage();
  await presetLook(page, 'en', 'light');
  const plan = await lateReading(page, 'plan.get');
  const others = await Promise.all(waits.map((name) => lateReading(page, name)));
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await expect(page.getByRole('main').getByText('Write the solution design document').first()).toBeVisible();
  await plan.kept();
  plan.older();
  others.forEach((other) => other.hold());
  return { page, plan, others, id: await add(page.request) };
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
        // Late work that nobody waits for comes after what holds others up. On a phone it waits as a line, which brings it into hand.
        if (from === 'Today' && size.width < 700) await page.getByRole('main').getByRole('button', { name: 'One task is past its date', exact: true }).click();
        await expect(row(page)).toBeVisible();
        plan.hold();
        await row(page).click();
        await expect(opening(page, TASK)).toBeVisible();
        await expect(opened(page)).not.toContainText(USERS.yousef.name);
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
      // Nothing that names a task has told this page of it yet, so the panel has no name to give it.
      const { page, plan, others, id } = await before(browser, size, ['commitments.list', 'matters.list']);
      plan.hold();
      await page.goto(`/run/tasks?task=${id}`);
      await expect(opening(page, w.loading)).toBeVisible();
      [plan, ...others].forEach((one) => one.now());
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
      await expect(unread).toContainText('Something went wrong on our side.');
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

    test('a task that is deleted elsewhere closes its panel for one that says what it was, and one that a person deletes in it needs no word more', async ({ browser }) => {
      const { page, plan, id } = await before(browser, size);
      plan.now();
      await page.goto(`/plan/schedule?task=${id}`);
      await expect(opened(page)).toContainText(USERS.yousef.name);
      // Hana deletes it: what the reader changed themselves, in another window, a page may hear of later (lib/catchUp.ts).
      const hana = await (await browser.newContext()).newPage();
      await signInAs(hana, USERS.hana.email, null);
      await takeAway(hana.request);
      await leave(hana);
      // A page that has just read rests for as long as ten seconds before it reads again.
      await expect(deleted(page)).toContainText(TASK, { timeout: 20_000 });
      await expect(deleted(page)).toContainText(USERS.hana.name);
      // Only she can bring it back.
      await expect(deleted(page).getByRole('button', { name: w.deleted.back })).toHaveCount(0);
      await expect(opened(page)).toHaveCount(0);

      await page.goto(`/plan/schedule?task=${await add(page.request)}`);
      await opened(page).getByRole('button', { name: 'More', exact: true }).click();
      await page.getByRole('menuitem', { name: w.more.remove }).click();
      await expect(opened(page)).toHaveCount(0);
      await expect.poll(async () => (await planNow(page.request)).tasks.some((t) => t.name === TASK)).toBe(false);
      await expect(page.getByRole('button', { name: /^Undo/ }).first()).toBeVisible();
      await expect(said(page, w.gone)).toHaveCount(0);
      await expect(deleted(page)).toHaveCount(0);
      await leave(page);
    });
  });
}

test('a link to a task that was deleted says what it was to who works in the plan, and to anybody else the same as one to a task that never was, in the reader’s language', async ({ browser }) => {
  const NEVER = '01a2309e-0000-7000-8000-000000000001';
  const { page, plan, id } = await before(browser, VIEWS[1].size);
  plan.now();
  await takeAway(page.request);
  const guest = await (await browser.newContext({ viewport: VIEWS[1].size, hasTouch: true, reducedMotion: 'reduce' })).newPage();
  await signInAs(guest, USERS.omar.email, '/today');
  for (const locale of ['en', 'ar'] as const) {
    const its = taskPanelWords(locale, '2027-03-10');
    for (const reader of [page, guest]) {
      await trpc(reader.request, 'me.updatePreferences', { locale }, 'mutation');
      await presetLook(reader, locale, 'light');
    }
    await page.goto(`/run/tasks?task=${id}`);
    await expect(deleted(page, its)).toContainText(TASK);
    // It was the reader's own doing.
    await expect(deleted(page, its).getByRole('button', { name: its.deleted.back })).toBeVisible();
    await expect(said(page, its.gone)).toHaveCount(0);
    for (const [reader, link] of [
      [page, `/run/tasks?task=${NEVER}`],
      [guest, `/plan/schedule?task=${id}`],
      [guest, `/plan/schedule?task=${NEVER}`],
    ] as const) {
      await reader.goto(link);
      await expect(said(reader, its.gone)).toBeVisible();
      await expect(reader.getByRole('dialog')).toHaveCount(0);
    }
  }
  await leave(guest);
  await leave(page);
});
