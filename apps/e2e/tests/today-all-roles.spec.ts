import { expect, test, type Browser, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { DEMO, expectAccessible, presetLook, projectButton, signInAs, trpc, USERS } from './helpers';
import { ensureBenefits } from './benefits-fixture';
import { typeTheDay } from './plan-pages';
import { ensureWadiGhaim } from './wadi-ghaim';

/**
 * Journey T2, one Today across a person's projects by role (docs/one-today.md sections 1 and 11.3), on a
 * database made afresh with the seed, Wadi Ghaim refill app and Qamar lab results app with its knowledge
 * and benefits, on Wednesday 10 March 2027: Hana Aziz's mixed roles, a co-manager's lines on QPP and WGR
 * and a project manager's on QLR; Yousef Karim's check-in in place, which QPP's own Today then counts
 * handled; Omar Saleh's short list with the questions across his projects, answered in place; and Salma
 * Rahman's guest lines, her side's only: a review that waits for our late work asks nothing of her until
 * that work is done.
 */
test.describe.configure({ mode: 'serial' });

async function open(browser: Browser, who: keyof typeof USERS, path: string): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await presetLook(page, 'en', 'light');
  await signInAs(page, USERS[who].email, path);
  return page;
}

async function allReady(page: Page) {
  await expect(page).toHaveURL(/\/today\/all$/);
  await expect(page.getByTestId('today-sentence')).toBeVisible({ timeout: 30_000 });
}

async function showAllLines(page: Page): Promise<void> {
  const more = page.getByRole('button', { name: /^Show \d+ more$/ });
  while ((await more.count()) > 0) await more.first().click();
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(600_000);
  resetDatabase();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.layla.email, null);
  await ensureWadiGhaim(page.request);
  await ensureBenefits(page.request);
  await ctx.close();
});

test('T2: Hana’s QPP and WGR lines are a co-manager’s, her QLR lines a project manager’s', async ({ browser }) => {
  const page = await open(browser, 'hana', '/today/all');
  await allReady(page);
  await showAllLines(page);
  const today = page.getByTestId('all-today');
  // No row only the project manager acts on, and no private review, on the projects where she is co-manager.
  for (const project of ['Qamar patient portal', 'Wadi Ghaim refill app']) {
    await expect(today.getByRole('button', { name: new RegExp(`^${project}: \\d+ (person|people) to talk to`) })).toHaveCount(0);
    await expect(today.getByRole('link', { name: new RegExp(`^${project}: \\d+ documents? to approve`) })).toHaveCount(0);
    await expect(today.getByRole('link', { name: new RegExp(`^${project}: \\d+ decisions? to make`) })).toHaveCount(0);
    await expect(today.getByRole('link', { name: new RegExp(`^${project}: Your private review`) })).toHaveCount(0);
  }
  // On QLR, which she manages, her own private review, with its lock.
  await expect(today.getByRole('link', { name: /^Qamar lab results app: Your private review of .+ is ready\. Only you can see it\.$/ })).toBeVisible();
  // A QLR line opens as its project manager; a QPP line as co-manager.
  await today.getByRole('link', { name: /^Qamar lab results app: \d+ dates? to set/ }).click();
  await expect(page).toHaveURL(/\/plan\/contract\?view=dates$/);
  await expect(projectButton(page, 'Qamar lab results app')).toBeVisible();
  await page.context().close();
});

test('T2: Yousef records a check-in on QPP in place, the ring fills, and QPP’s own Today counts it handled', async ({ browser }) => {
  const page = await open(browser, 'yousef', '/');
  await allReady(page);
  const sentence = page.getByTestId('today-sentence');
  const before = Number((await sentence.innerText()).match(/^(\d+)/)![1]);
  await page.getByRole('button', { name: 'Qamar patient portal: Say how sure you are, Write the solution design document' }).click();
  const sheet = page.getByRole('dialog', { name: 'Write the solution design document' });
  await expect(sheet).toBeVisible();
  // Past its due date, the check-in asks when it will land (UX-14).
  await sheet.getByRole('button', { name: 'Give a date', exact: true }).click();
  const step = page.getByRole('dialog');
  await typeTheDay(step, '2027-03-24');
  await step.getByRole('button', { name: /^Save 24\sMarch$/ }).click();
  await expect(sheet.getByRole('heading', { name: /^It lands on 24\sMarch$/ })).toBeVisible();
  await expect(sheet.getByText(/^Said today/)).toBeVisible();
  // The page stays All my projects; the project open did not change for a sheet.
  await expect(page).toHaveURL(/\/today\/all$/);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('img', { name: `1 of ${before} handled today` })).toBeVisible({ timeout: 20_000 });
  // QPP's own Today counts it handled too.
  await projectButton(page, 'All my projects').click();
  await page.getByRole('menuitemradio', { name: /^Qamar patient portal/ }).click();
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByRole('button', { name: /^1 of \d+ handled today$/ }).or(page.getByRole('img', { name: /^1 of \d+ handled today$/ }))).toBeVisible({ timeout: 20_000 });
  await page.context().close();
});

test('T2: Omar’s short list holds the questions across his projects, the earliest first, answered in place', async ({ browser }) => {
  const page = await open(browser, 'omar', '/');
  await expect(page).toHaveURL(/\/sponsor$/);
  const waiting = page.getByTestId('sponsor-waiting');
  await expect(waiting).toBeVisible({ timeout: 30_000 });
  await expect(waiting.getByRole('heading', { name: 'Waiting for your decision' })).toBeVisible();
  const asks = waiting.getByRole('listitem');
  await expect(asks).toHaveCount(2);
  await expect(asks.nth(0)).toContainText(/QPP\s*·\s*Approve · Needed by Monday 15 March 2027/);
  await expect(asks.nth(1)).toContainText(/QPP\s*·\s*Escalated to you · Needed by Wednesday 24 March 2027/);
  await expectAccessible(page);
  // The answer sheet opens here, over the list.
  await asks.nth(0).getByRole('button', { name: /^Qamar patient portal: Approve, / }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('radio', { name: 'Approve' }).click();
  await sheet.getByTestId('answer-reason').fill('Agreed for the eight weeks of the integration.');
  await sheet.getByRole('button', { name: 'Send' }).click();
  await expect(sheet).toBeHidden();
  await expect(page).toHaveURL(/\/sponsor$/);
  await expect(asks).toHaveCount(1);
  // A row still opens that project's home.
  await page.getByTestId('sponsor-projects').getByRole('button', { name: 'Qamar patient portal', exact: true }).click();
  await expect(page).toHaveURL(/\/sponsor\?project=/);
  await page.context().close();
});

test('T2: Salma’s lines are her side’s, on QPP and QLR, and her check-in opens in place', async ({ browser }) => {
  const page = await open(browser, 'salma', '/');
  await allReady(page);
  // Her side's review waits for two late tasks of ours: it is hers, with what it waits for, and nothing is asked of her.
  await expect(page.getByTestId('today-sentence')).toHaveText('Nothing needs you today on any of your projects.');
  const yours = page.getByTestId('all-yours');
  const howSure = yours.getByRole('button', { name: 'Qamar patient portal: Say how sure you are, Client review of the design' });
  await expect(yours.getByRole('link', { name: /^Qamar patient portal: Client review of the design Waits for .+ Waiting$/ })).toBeVisible();
  await expect(yours).not.toContainText('Past its due date');
  await expect(howSure).toHaveCount(0);
  // Once both are done the review can start, and it is the one thing that needs her.
  const layla = await open(browser, 'layla', '/today/all');
  for (const name of ['Write the solution design document', 'UX design and clickable prototype']) {
    const { tasks } = await trpc<{ tasks: { id: string; name: string; version: number }[] }>(layla.request, 'plan.get', { projectId: DEMO.project }, 'query');
    const { id, version } = tasks.find((t) => t.name === name)!;
    await trpc(layla.request, 'tasks.updateProgress', { taskId: id, version, status: 'done', percent: 100 }, 'mutation');
  }
  await layla.context().close();
  await page.reload();
  await allReady(page);
  await expect(page.getByTestId('today-sentence')).toHaveText('1 thing needs you today, on Qamar patient portal.');
  await expect(yours.getByRole('button', { name: /^Qamar patient portal: Client review of the design/ })).toBeVisible();
  await expect(yours).toContainText('Past its due date');
  // Nothing of our side's work, no register entry and no status.
  await expect(page.getByTestId('all-decision')).toHaveCount(0);
  await expect(page.getByTestId('all-atRisk')).toHaveCount(0);
  await howSure.click();
  await expect(page.getByRole('dialog', { name: 'Client review of the design' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(projectButton(page, 'All my projects')).toBeVisible();
  await page.context().close();
});
