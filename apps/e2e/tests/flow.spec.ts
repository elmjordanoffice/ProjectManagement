import { sprintPageWords } from '@almodeer/i18n';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { drawn, expectAccessible, presetLook, signInAs, trpc, USERS } from './helpers';
import { DEMO_DAY, FLOW_ITEMS, FLOW_MOVES, JABAL_SAHR, makeJabalSahr, moveItem } from './jabal-sahr';
import { spaced } from './agile-pages';
import { onProject } from './new-projects';
import { moveDay } from './wadi-ghaim';

/**
 * Step 3f-b's journeys of continuous flow (docs/delivery-and-agile.md section 22.3), on Jabal Sahr
 * clinics booking, step 3c's fixture project, made afresh on 10 March 2027:
 *
 * - F16: Layla converts Jabal Sahr to Continuous flow from the project's Settings → Way of working. The
 *   preview lists its two tasks becoming items and its two milestones staying; Run → Flow shows the
 *   board, and Flow over time says it shows once five working days hold a move.
 * - F17: with the database clock moved over six working days while Layla moves items, Flow over time
 *   draws, its title naming the column that grew; Item age lists each item in progress, by item; and
 *   the forecast on Report → Health reads "Too early to forecast".
 *
 * They run in order, the second building on the first, on a database made afresh before they start.
 */
test.describe.configure({ mode: 'serial' });

const PHONE = { width: 390, height: 844 };

async function open(browser: Browser, who: keyof typeof USERS, at: string, opts: { phone?: boolean; look?: ['en' | 'ar', 'light' | 'dark'] } = {}): Promise<Page> {
  const look = opts.look ?? ['en', 'light'];
  const ctx = await browser.newContext({ viewport: opts.phone ? PHONE : { width: 1440, height: 900 }, hasTouch: !!opts.phone, colorScheme: look[1], reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await presetLook(page, look[0], look[1]);
  await onProject(page, JABAL_SAHR.project);
  await signInAs(page, USERS[who].email, at);
  return page;
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(300_000);
  resetDatabase();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.layla.email, null);
  await moveDay(page.request, DEMO_DAY);
  await makeJabalSahr(page.request);
  await ctx.close();
});

test('F16: Layla converts Jabal Sahr to Continuous flow, and Run → Flow shows the board', async ({ browser }) => {
  const page = await open(browser, 'layla', '/settings/project');
  await page.getByRole('button', { name: 'Change: Way of working' }).click();
  const sheet = page.getByRole('dialog', { name: 'Way of working' });
  await sheet.getByRole('radio', { name: /^Continuous flow/ }).check();
  const preview = sheet.getByTestId('convert-preview');
  await expect(preview).toBeVisible();
  // Its two tasks become items on the board, and its two milestones stay where they are.
  for (const name of ['Load the clinic list', 'Open booking to patients']) await expect(preview.getByText(name, { exact: true })).toBeVisible();
  await expect(preview.getByText('2 milestones at the top stay where they are.')).toBeVisible();
  await expect(sheet.getByTestId('convert-summary')).toHaveText('2 rows of the plan change. Nothing is deleted.');
  await expectAccessible(page);
  await sheet.getByRole('button', { name: 'Change to Continuous flow' }).click();
  // The conversion is listed for the managers.
  await expect(page.getByText(/Step by step to Continuous flow/)).toBeVisible();

  await page.goto('/run/flow');
  await expect(page.getByRole('button', { name: 'Board', exact: true })).toHaveAttribute('aria-pressed', 'true');
  for (const name of ['Load the clinic list', 'Open booking to patients']) await expect(page.getByText(name).first()).toBeVisible();
  await expectAccessible(page);

  await page.goto('/run/flow?view=over-time');
  await expect(page.getByRole('heading', { level: 2, name: spaced('Flow over time shows once five working days hold a move.') })).toBeVisible();
  await page.context().close();
});

test('F17: over six working days of moves, Flow over time draws, Item age lists each item in progress, and the forecast is too early', async ({ browser }) => {
  const setup = await open(browser, 'layla', '/run/flow');
  const request = setup.request;
  for (const name of FLOW_ITEMS) await trpc(request, 'backlog.add', { projectId: JABAL_SAHR.project, kind: 'task', name, parentId: null, criteria: [] }, 'mutation');
  const plan = await trpc<{ tasks: { id: string; name: string }[] }>(request, 'plan.get', { projectId: JABAL_SAHR.project }, 'query');
  const live = plan.tasks.find((t) => t.name === 'Booking live')!;
  await trpc(request, 'releases.create', { projectId: JABAL_SAHR.project, name: null, milestoneId: live.id, plannedOn: '2027-06-24' }, 'mutation');
  for (const m of FLOW_MOVES) {
    await moveDay(request, m.on);
    await moveItem(request, JABAL_SAHR.project, m.item, m.to);
  }
  await setup.context().close();

  // What nobody has yet is an empty circle, and pressing it gives the item to someone.
  const page = await open(browser, 'layla', '/run/flow');
  await page.getByRole('button', { name: 'Give to someone: Book a slot', exact: true }).click();
  const give = page.getByRole('dialog', { name: 'Give this to someone' });
  await give.getByRole('radio', { name: new RegExp(`^${USERS.layla.name}`) }).click();
  await give.getByRole('button', { name: /^Give to / }).click();
  await expect(give).toBeHidden();
  await expect(page.getByRole('button', { name: 'Give to someone: Book a slot', exact: true })).toHaveCount(0);

  // What is finished waits for a product owner: where the board says there is none, the project manager names one, and can take it back.
  const main = page.getByRole('main');
  await expect(main.getByText('1 waits to be accepted')).toBeVisible();
  await expect(main.getByRole('button', { name: 'Accept or return', exact: true })).toBeVisible();
  await main.getByRole('button', { name: 'Name the product owner', exact: true }).click();
  const naming = page.getByRole('dialog', { name: 'Name the product owner' });
  await naming.getByRole('radio', { name: USERS.layla.name, exact: true }).click();
  await naming.getByRole('button', { name: `Name ${USERS.layla.name.split(' ')[0]!}`, exact: true }).click();
  await expect(naming).toBeHidden();
  await expect(main.getByText('You are the product owner')).toBeVisible();
  await expect(main.getByRole('button', { name: 'Name the product owner', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo', exact: true }).first().click();
  await expect(main.getByText('No product owner is named yet')).toBeVisible();

  await page.goto('/run/flow?view=over-time');
  await expect(page.getByRole('heading', { level: 2, name: 'What each column held, day by day' })).toBeVisible();
  await expect(page.getByRole('img', { name: /^In the last .+On the last day: .*In progress \d/ })).toBeVisible();
  await expectAccessible(page);

  await page.goto('/run/flow?view=age');
  const age = page.getByRole('main');
  await expect(page.getByRole('list', { name: 'In progress, the longest first' }).getByRole('listitem').first()).toContainText(/\d\sworking\sdays/);
  // Every item in progress, by item and never by person.
  for (const name of ['Load the clinic list', 'List the doctors', 'Book a slot', 'Cancel a slot']) await expect(page.getByRole('button', { name: new RegExp(name) }).first()).toBeVisible();
  await expect(age.getByText(USERS.layla.name)).toHaveCount(0);
  await expectAccessible(page);

  await page.goto('/report/health?ring=schedule');
  await expect(page.getByTestId('health-releases')).toContainText('Too early for a likely date');
  await page.context().close();
});

test('Run → Flow on a phone, in Arabic and dark, and what the sponsor is offered', async ({ browser }) => {
  const phone = await open(browser, 'layla', '/run/flow?view=age', { phone: true, look: ['ar', 'dark'] });
  await expect(phone.getByRole('list', { name: sprintPageWords('ar', '2027-03-10').board.inProgress })).toBeVisible();
  const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await expectAccessible(phone);
  await phone.context().close();

  // The sponsor reads the board and the charts, with no stand-up and no retrospective (section 3.4).
  const omar = await open(browser, 'omar', '/run/flow');
  const views = omar.getByRole('group', { name: 'How to see it' });
  await expect(views.getByRole('button', { name: 'Over time', exact: true })).toBeVisible();
  await expect(views.getByRole('button', { name: drawn('Stand-up') })).toHaveCount(0);
  const more = omar.getByRole('main').getByRole('button', { name: 'More', exact: true });
  if (await more.count()) await more.click();
  await expect(omar.getByText('Retrospectives', { exact: true })).toHaveCount(0);
  await omar.context().close();
});
