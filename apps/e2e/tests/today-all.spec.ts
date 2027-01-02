import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { answerTo, confirmDates, DEMO, DESIGN_ACCEPTED, drawn, expectAccessible, expectPage, heading, holdReads, mainNav, needing, presetLook, projectButton, signInAs, trpc, USERS, tile, darkTile, leads, projectsTile, openPrivate, planTasks, recordDelivery, setUpContract } from './helpers';
import { ensureBenefits } from './benefits-fixture';
import { onProject } from './new-projects';
import { settledHere, worded } from './report-delivery';
import { ensureWadiGhaim, wadiGhaimId } from './wadi-ghaim';

/**
 * Journeys T1 and T3, one Today across a person's projects (docs/one-today.md sections 1 and 11.3), on
 * a database made afresh with the seed, Wadi Ghaim refill app and Qamar lab results app with its
 * knowledge and benefits, as `pnpm db:seed` leaves them, on Wednesday 10 March 2027.
 *
 * T1: Layla Haddad lands on All my projects on a fresh browser and reads it: the bar's "All my
 * projects", how many things need her and on how many projects, one list by day with the late work first, each row
 * with its project, and Your projects on one calendar, worst first. A row is answered over the list, or opens its page
 * in its own project, and the Today tab returns to All my projects. Choosing QPP in the project's menu opens QPP's
 * Today, where she lands next time, and choosing All my projects again brings her back. Every row of every seeded
 * person with two or more projects opens without a refusal. Lina Farouk, Rami Aoun and Reem Khatib, with one project
 * each, see their Today as before, and /today/all opens it; the organisation's leaders with no project role land on
 * the portfolio and are offered no All my projects.
 * On QPP's own Today a whole morning is dealt with, thing by thing, until nothing needs her, and an issue, a risk and a
 * delivery without an answer are dealt with where they stand. The client's report is made from there with one press.
 *
 * T3: the phone: the count and the first row on the first screen, the switcher's sheet with All my projects, Your
 * projects, and Plan's home naming the project open.
 */
test.describe.configure({ mode: 'serial' });

const PHONE = { width: 390, height: 844 };

async function open(browser: Browser, who: keyof typeof USERS, path: string | null, opts: { phone?: boolean; locale?: 'en' | 'ar'; look?: 'light' | 'dark' } = {}): Promise<Page> {
  const ctx = await browser.newContext(opts.phone ? { viewport: PHONE, hasTouch: true } : { viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await presetLook(page, opts.locale ?? 'en', opts.look ?? 'light');
  await signInAs(page, USERS[who].email, path);
  return page;
}

/** All my projects has said what needs the person once every project's matters have come. Its rows are given back. */
async function allReady(page: Page, locale: 'en' | 'ar' = 'en'): Promise<Locator> {
  await expect(page).toHaveURL(/\/today\/all$/);
  // The page is headed by how many things need the person, once each of their projects has answered.
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 30_000 });
  await expectPage(page, locale === 'ar' ? 'كل مشاريعي' : 'All my projects');
  await expect(projectsPart(page, locale).getByRole('button').first()).toBeVisible({ timeout: 30_000 });
  const more = page.getByRole('main').getByRole('button', { name: /^\d+ more$/ });
  if (locale === 'en' && (await more.count())) await more.click();
  return rowsOf(page, locale);
}

/**
 * What needs the person, whichever project it stands on: the first in the dark tile, then a row for each of the others in the
 * list beside it. Only the first of them show until the rest are asked for.
 */
const rowsOf = (page: Page, locale: 'en' | 'ar' = 'en') =>
  darkTile(page).or(
    page
      .getByRole('main')
      .getByRole('list', { name: locale === 'ar' ? /بحاجة إليك$/ : /more things? needs? you$/ })
      .locator(':scope > [role="listitem"]'),
  );

/** What can wait, one line of links under the tiles. */
const spare = (page: Page) => page.getByRole('main').getByRole('group', { name: 'When you have time' });

/** Where each project is heading, on one calendar. */
const projectsPart = (page: Page, locale: 'en' | 'ar' = 'en') => projectsTile(page, locale === 'ar' ? /^مشاريعك|^مشروعاك/ : /^Your \w+ projects$/);

/** The names of Your projects, in order, each with how it stands. */
const projectRows = (page: Page) => projectsPart(page).getByRole('button', { name: /^(Qamar|Wadi)[^:]+: / });

/** How many matters need the person on each of their projects, as the server counts them. */
async function mattersOf(page: Page): Promise<number[]> {
  const projects = await trpc<{ id: string; myRole: string | null }[]>(page.request, 'projects.list', undefined, 'query');
  return Promise.all(projects.filter((p) => p.myRole).map(async ({ id }) => (await trpc<{ matters: unknown[] }>(page.request, 'matters.list', { projectId: id }, 'query')).matters.length));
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

test('T1: Layla lands on All my projects on a fresh browser and reads what needs her on QPP and WGR', async ({ browser }) => {
  const page = await open(browser, 'layla', '/');
  const rows = await allReady(page);
  // The head of the sidebar reads All my projects; the project's menu opens from it.
  await expect(projectButton(page, 'All my projects')).toBeVisible();
  // One count: the server's matters on her projects together, in what the page says first, in its rows and beside Today.
  const each = await mattersOf(page);
  const count = each.reduce((a, b) => a + b, 0);
  expect(each.filter((n) => n > 0)).toHaveLength(2);
  await expect(heading(page, `${count} things need you on two projects`)).toBeVisible();
  await expect(rows).toHaveCount(count);
  await expect(mainNav(page).getByRole('link', { name: `Today, ${count} things need you`, exact: true })).toBeVisible();
  // The late work comes first, with who and how late, and is asked about where it stands. Every row names its project.
  await expect(leads(page, /^\d+ commitments wait on two late tasks$/)).toBeVisible();
  await expect(rows.first()).toContainText('Qamar patient portal');
  await expect(rows.first().getByRole('button', { name: 'Write the solution design document Yousef Karim 24 days late', exact: true })).toBeVisible();
  await expect(rows.first().getByRole('button', { name: 'UX design and clickable prototype Dana Yassin 28 days late', exact: true })).toBeVisible();
  await expect(rows.first().getByRole('button', { name: /^Ask Yousef for a date/ })).toBeVisible();
  for (const row of await rows.all()) await expect(row).toContainText(/Qamar patient portal|Wadi Ghaim refill app/);
  await expect(rows.filter({ hasText: 'Wadi Ghaim refill app' })).toHaveCount(each[1]!);
  // What waits on her: Solution design accepted, which three people wait on.
  await expect(spare(page).getByRole('button', { name: 'Solution design accepted: 3 people wait on you', exact: true })).toBeVisible();
  // Her private reviews and prompts about people are closed until she opens them, and nothing of them is said before.
  await expect(page.getByText(/private review|Prompts about people/i)).toHaveCount(0);
  const own = await openPrivate(page);
  await expect(own.getByRole('listitem').filter({ hasText: drawn('Project kick-off') }).getByText('Your private review is ready')).toBeVisible();
  await expect(own.getByRole('listitem').filter({ hasText: 'Prompts about people' })).toHaveCount(2);
  await own.getByRole('button', { name: 'Close', exact: true }).click();
  // The client's review waits for two late tasks of ours, so Not heard yet asks nobody for word on it: its line comes once
  // the review can start (not-heard.spec.ts).
  await expect(spare(page)).not.toContainText('Not heard yet');
  // Your projects, worst first: QPP at risk, then WGR on track, each with where it is heading and the contract's date.
  await expect(projectRows(page)).toHaveCount(2);
  await expect(projectRows(page).nth(0)).toHaveAccessibleName('Qamar patient portal: At risk, 8 December 99 days late at the pace so far, In the contract: 31 August');
  await expect(projectRows(page).nth(1)).toHaveAccessibleName('Wadi Ghaim refill app: On track, 15 July 14 days before its contract date at the pace so far, In the contract: 29 July');
  await expectAccessible(page);
  // The lessons of earlier projects are one link, and answered in its panel.
  await spare(page).getByRole('button', { name: /past lessons?$/ }).click();
  await expect(page.getByRole('dialog', { name: 'From earlier projects' }).getByText('Training clinic staff in groups of eight worked.')).toBeVisible();
  await page.context().close();
});

test('T1: a row is answered over the list or opens its page in its own project, and the Today tab returns to All my projects', async ({ browser }) => {
  const page = await open(browser, 'layla', '/today/all');
  const rows = await allReady(page);
  // A decision to look back on opens over the list, with what was decided and why, and leaves the list where it is.
  await rows.filter({ hasText: 'Decided 24 February' }).getByRole('button', { name: 'How did a decision turn out?', exact: true }).click();
  const panel = page.getByRole('dialog', { name: 'How did a decision turn out?' });
  await expect(panel.getByRole('group', { name: 'How did it turn out?' }).getByRole('button')).toHaveCount(4);
  await panel.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page).toHaveURL(/\/today\/all$/);
  // A QPP row that opens a page opens it in QPP: the unfinished work, on QPP's own Today, with what would move.
  await rows.getByRole('button', { name: /^Move \d+ tasks still planned before today$/ }).click();
  await expect(page).toHaveURL(/\/today$/);
  await expect(projectButton(page, 'Qamar patient portal')).toBeVisible();
  await expect(page.getByRole('dialog', { name: /^\d+ tasks that would move$/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.goto('/today/all');
  await allReady(page);
  // A WGR row makes WGR the project open, so Plan, Run and Report show WGR; Today keeps its scope.
  await rows.getByRole('button', { name: 'Plan Sprint 5', exact: true }).click();
  await expect(page).toHaveURL(/\/run\/sprint$/);
  await expect(projectButton(page, 'Wadi Ghaim refill app')).toBeVisible();
  await expect(mainNav(page).getByRole('link', { name: /^Today/ })).toHaveAttribute('href', '/today/all');
  await mainNav(page).getByRole('link', { name: /^Plan/ }).click();
  await expect(projectButton(page, 'Wadi Ghaim refill app')).toBeVisible();
  await mainNav(page).getByRole('link', { name: /^Today/ }).click();
  await allReady(page);
  // The people to talk to on a project open over that project's own Today.
  await (await openPrivate(page)).getByRole('listitem').filter({ hasText: 'Wadi Ghaim refill app' }).getByRole('button', { name: 'Prompts about people' }).click();
  await expect(page.getByRole('dialog', { name: 'People to talk to' }).getByRole('listitem').first()).toBeVisible();
  await page.context().close();
});

test('T1: late work of somebody the app can’t reach is written about over the list, and that is taken back there', async ({ browser }) => {
  const page = await open(browser, 'layla', '/today/all');
  const rows = await allReady(page);
  const first = rows.first();
  const write = first.getByRole('button', { name: /^Write to Dana/ });
  await write.click();
  const letter = page.getByRole('dialog', { name: 'Write to Dana Yassin' });
  await expect(letter.getByText('Dana can’t be reached in the app, so ask in person.', { exact: true })).toBeVisible();
  await expect(letter.getByRole('textbox', { name: 'Subject' })).toHaveValue(/UX design and clickable prototype/);
  await letter.getByRole('button', { name: 'I’ve asked in person', exact: true }).click();
  // What was done is said, and Yousef is still to be asked; nobody is left to write to.
  await expect(letter).toHaveCount(0);
  await expect(first.getByText('Asked Dana today', { exact: true })).toBeVisible();
  await expect(write).toHaveCount(0);
  await expect(first.getByRole('button', { name: /^Ask Yousef for a date/ })).toBeVisible();
  await expect(page).toHaveURL(/\/today\/all$/);
  await first.getByRole('button', { name: /^Undo/ }).click();
  await expect(write).toBeVisible();
  await page.context().close();
});

test('T1: choosing QPP opens its own Today, where Layla lands next time, and All my projects brings her back', async ({ browser }) => {
  const page = await open(browser, 'layla', '/today/all');
  await allReady(page);
  await projectButton(page, 'All my projects').click();
  const menu = page.getByRole('menu', { name: 'Projects' });
  // All my projects is under the projects, marked while it shows, and none of them is.
  await expect(menu.getByRole('menuitemradio', { checked: true })).toHaveCount(1);
  await expect(menu.getByRole('menuitemradio', { name: 'All my projects' })).toHaveAttribute('aria-checked', 'true');
  await menu.getByRole('menuitemradio', { name: /^Qamar patient portal/ }).click();
  await expect(page).toHaveURL(/\/today$/);
  await expectPage(page, 'Today');
  await expect(leads(page, /^\d+ commitments wait on two late tasks$/)).toBeVisible();
  // Her next sign-in on this browser lands on QPP's Today, as she left it.
  await signInAs(page, USERS.layla.email, '/');
  await expect(page).toHaveURL(/\/today$/);
  await projectButton(page, 'Qamar patient portal').click();
  await page.getByRole('menuitemradio', { name: 'All my projects' }).click();
  await allReady(page);
  // Search offers it too.
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox').fill('All my');
  await expect(page.getByRole('option', { name: /All my projects/ })).toBeVisible();
  await page.context().close();
});

test('T1: on QPP’s own Today the two who are late are asked for a date, Yousef in the app and Dana by a letter, and each is taken back by itself', async ({ browser }) => {
  const page = await open(browser, 'layla', '/today');
  await expect(leads(page, /^\d+ commitments wait on two late tasks$/)).toBeVisible();
  const main = page.getByRole('main');
  await expect(main.getByRole('button', { name: 'Write the solution design document Yousef Karim 24 days late', exact: true })).toBeVisible();
  await expect(main.getByRole('button', { name: 'UX design and clickable prototype Dana Yassin 28 days late', exact: true })).toBeVisible();
  // It asks Yousef, and names nobody the app can't ask: Dana has no account, so there is a letter to her beside it.
  const ask = main.getByRole('button', { name: 'Ask Yousef for a date', exact: true });
  const write = main.getByRole('button', { name: 'Write to Dana', exact: true });
  await expect(write).toBeVisible();
  await ask.click();
  await expect(main.getByText('Asked Yousef today', { exact: true })).toBeVisible();
  await expect(ask).toHaveCount(0);
  await write.click();
  const letter = page.getByRole('dialog', { name: 'Write to Dana Yassin' });
  await expect(letter.getByText('Dana can’t be reached in the app, so ask in person.', { exact: true })).toBeVisible();
  await expect(letter.getByRole('textbox', { name: 'Subject' })).toHaveValue(/UX design and clickable prototype/);
  // The app sends nothing, so she was written to once Layla says that it went.
  await letter.getByRole('button', { name: 'Open in your email', exact: true }).click();
  await expect(main.getByText('Asked Yousef today', { exact: true })).toBeVisible();
  await letter.getByRole('button', { name: 'Mark as sent', exact: true }).click({ delay: 700 });
  await expect(main.getByText('Asked Yousef and wrote to Dana today', { exact: true })).toBeVisible();
  await expect(write).toHaveCount(0);
  // Each is taken back by itself, the last first, and the question is there again.
  const undo = main.getByRole('button', { name: 'Undo', exact: true });
  await undo.click();
  // With the question back, the line says once who was asked: as the one changes places with the other, both are there for a moment.
  await expect(write).toBeVisible();
  await expect(main.getByText('Asked Yousef today', { exact: true })).toBeVisible();
  await undo.click();
  await expect(ask).toBeVisible();
  await page.context().close();
});

test('T1: every row of every person with two or more projects opens without a refusal', async ({ browser }) => {
  test.setTimeout(1_200_000);
  for (const who of ['layla', 'hana', 'yousef', 'salma'] as const) {
    const page = await open(browser, who, '/today/all');
    await allReady(page);
    // Each row's way in, on the list, and in the parts under it: who waits on them and what nobody has answered.
    const main = page.getByRole('main');
    const ways = main.getByRole('listitem').getByRole('button').or(darkTile(page).getByRole('button')).or(spare(page).getByRole('button'));
    const inOrder = () => ways.evaluateAll((els) => els.map((el) => (el.getAttribute('aria-label') ?? el.textContent ?? '').trim()));
    const names = [...new Set(await inOrder())];
    expect(names.length, who).toBeGreaterThan(0);
    for (const name of names) {
      await page.goto('/today/all');
      await allReady(page);
      const at = (await inOrder()).indexOf(name);
      // A row opened earlier may be handled since, as a private review is once read.
      if (at < 0) continue;
      await ways.nth(at).click();
      const said = main.getByText(/not allowed|isn’t yours|don’t have access|isn’t available to you|Something went wrong|isn’t shared with you/i);
      // Asking about late work asks in place. A panel opens over the list; a page opens in the row's project. Neither
      // refuses nor sends the person elsewhere.
      if (/^Ask /.test(name)) {
        await expect(main.getByText(/^Asked/).first(), `${who}: ${name}`).toBeVisible();
        continue;
      }
      // So does putting it off, which has its way back where it stood.
      if (name === 'Not this week') {
        await expect(main.getByRole('button', { name: /^Undo/ }).first(), `${who}: ${name}`).toBeVisible();
        continue;
      }
      await expect.poll(async () => new URL(page.url()).pathname !== '/today/all' || (await page.getByRole('dialog').count()) > 0, { message: `${who}: ${name}`, timeout: 20_000 }).toBe(true);
      const panel = page.getByRole('dialog');
      if (await panel.isVisible()) {
        await expect(panel.getByText(/not allowed|isn’t yours|isn’t shared with you/i), `${who}: ${name}`).toHaveCount(0);
        await page.keyboard.press('Escape');
        await expect(panel).toBeHidden();
        continue;
      }
      // A page the role is not offered would send the person back to their landing.
      await expect(page.getByRole('heading', { level: 1 }).first(), `${who}: ${name}`).toBeVisible({ timeout: 20_000 });
      await expect(page, `${who}: ${name}`).not.toHaveURL(/\/today\/all$/);
      await expect(said, `${who}: ${name}`).toHaveCount(0);
    }
    await page.context().close();
  }
});

test('T1: Hana’s and Salma’s projects in their order; Lina, Rami and Reem see their Today unchanged; the leaders are offered no All my projects', async ({ browser }) => {
  const hana = await open(browser, 'hana', '/');
  await allReady(hana);
  // Worst first, as the portfolio orders them, and what is already live last.
  await expect(projectRows(hana)).toHaveCount(3);
  await expect(projectRows(hana).nth(0)).toHaveAccessibleName(/^Qamar patient portal: /);
  await expect(projectRows(hana).nth(1)).toHaveAccessibleName(/^Wadi Ghaim refill app: /);
  // The day it was delivered, not 3 November when Qamar accepted it (E164).
  await expect(projectRows(hana).nth(2)).toHaveAccessibleName('Qamar lab results app: Went live, Live 28 Oct 2026 28 days late');
  await hana.context().close();

  // A guest reads no live status: her rows follow the contract's date, with no status, no likely date, and not that ours came late.
  const salma = await open(browser, 'salma', '/');
  await allReady(salma);
  await expect(projectRows(salma)).toHaveCount(2);
  await expect(projectRows(salma).nth(0)).toHaveAccessibleName('Qamar lab results app: Live 28 Oct 2026');
  await expect(projectRows(salma).nth(1)).toHaveAccessibleName('Qamar patient portal: 31 August in the contract');
  await expect(salma.getByRole('main')).not.toContainText(/On track|At risk|Finished|if the rest goes to plan|at the pace so far|late/i);
  // Her side's review waits for our two deliveries, so all that is asked of her is to read what she was given and hasn't opened.
  await expect(rowsOf(salma).filter({ hasNotText: 'for you to read' })).toHaveCount(0);
  await expectAccessible(salma);
  await salma.context().close();

  for (const who of ['lina', 'rami', 'reem'] as const) {
    const page = await open(browser, who, '/');
    await expect(page, who).toHaveURL(/\/today$/);
    await expect(page.getByRole('button', { name: /^All my projects/ }), who).toHaveCount(0);
    await page.goto('/today/all');
    await expect(page, who).toHaveURL(/\/today$/);
    await page.context().close();
  }
  for (const who of ['faris', 'maha', 'noura'] as const) {
    const page = await open(browser, who, '/');
    await expect(page, who).toHaveURL(/\/organisation\/projects$/);
    await expect(page.getByRole('button', { name: /^All my projects/ }), who).toHaveCount(0);
    await page.context().close();
  }
});

test('T3: on a phone, the bar’s All my projects opens the project’s menu, and Plan’s home names the project open', async ({ browser }) => {
  const page = await open(browser, 'layla', '/today/all', { phone: true });
  const rows = await allReady(page);
  // What needs her and the first row fit the first screen. Yousef was asked as each row was opened, so what is left to do there is the letter to Dana.
  await expect(heading(page, /^\d+ things need you$/)).toBeInViewport();
  await expect(page.getByRole('main').getByText('on two projects · Wednesday', { exact: true })).toBeInViewport();
  await expect(rows.first().getByRole('heading')).toBeInViewport();
  await expect(rows.first().getByRole('button', { name: /^Write to Dana/ })).toBeInViewport({ ratio: 1 });
  const button = projectButton(page, 'All my projects');
  const box = (await button.boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);
  await button.click();
  await expect(page.getByRole('menuitemradio', { name: 'All my projects' })).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('Escape');
  // Your projects stand under the list, each a press that opens it.
  await expect(projectRows(page)).toHaveCount(2);
  await expectAccessible(page);
  await mainNav(page).getByRole('link', { name: /^Plan/ }).click();
  await expect(page).toHaveURL(/\/plan$/);
  await expect(projectButton(page, 'Qamar patient portal')).toBeVisible();
  await page.context().close();
});

test('T3: in Arabic the page counts and names each row’s project, whose English name keeps its direction', async ({ browser }) => {
  const page = await open(browser, 'layla', '/today/all', { phone: true, locale: 'ar' });
  const rows = await allReady(page, 'ar');
  await expect(heading(page, /^\d+ أمور بحاجة إليك$/)).toBeVisible();
  await expect(page.getByRole('main').getByText('في مشروعين · الأربعاء', { exact: true })).toBeVisible();
  await expect(rows.first()).toContainText('Qamar patient portal');
  await expectAccessible(page);
  await page.context().close();
});

for (const locale of ['en', 'ar'] as const)
  for (const look of ['light', 'dark'] as const)
    test(`All my projects breaks no accessibility rule, ${locale}, ${look}`, async ({ browser }) => {
      const page = await open(browser, 'layla', '/today/all', { locale, look });
      await allReady(page, locale);
      await expectAccessible(page);
      await page.context().close();
    });

test('T1: on a project’s own Today one thing is in hand, three more have a tile and the rest a line each, and a press on a line brings it to the front, where it opens its page', async ({ browser }) => {
  const page = await open(browser, 'layla', '/today/all');
  await allReady(page);
  // Five issues that are past their review date are more than Wadi Ghaim's Today has tiles for.
  const projectId = (await wadiGhaimId(page.request))!;
  const issue = (title: string, reviewOn: string) => ({ projectId, kind: 'issue', entry: { title, description: null, ownerPersonId: null, namedPersonIds: [], reviewOn, sharing: 'internal' }, fields: { impact: null, action: null } });
  const LAST = 'The refill form loses its last field on small phones.';
  await trpc(page.request, 'registers.create', issue('The label printer is out of paper.', '2027-03-01'), 'mutation');
  await trpc(page.request, 'registers.create', issue('The courier’s test account has expired.', '2027-03-02'), 'mutation');
  await trpc(page.request, 'registers.create', issue('Two pharmacies share one login.', '2027-03-03'), 'mutation');
  await trpc(page.request, 'registers.create', issue('The reminder texts arrive at night.', '2027-03-04'), 'mutation');
  const { id } = await trpc<{ id: string }>(page.request, 'registers.create', issue(LAST, '2027-03-05'), 'mutation');
  await page.reload();
  await projectButton(page, 'All my projects').click();
  await page.getByRole('menu', { name: 'Projects' }).getByRole('menuitemradio', { name: /^Wadi Ghaim refill app/ }).click();
  await expect(page).toHaveURL(/\/today$/);
  const { length: needs } = (await trpc<{ matters: unknown[] }>(page.request, 'matters.list', { projectId }, 'query')).matters;
  await expect(heading(page, `${needs} things need you`)).toBeVisible();
  // Those that are due longer come first, so the last of the five waits as a line.
  const rest = needs - 4;
  const lines = tile(page, rest === 1 ? '1 more thing needs you' : `${rest} more things need you`);
  await lines.getByRole('button', { name: LAST, exact: true }).click();
  await expect(darkTile(page).getByText(LAST, { exact: true })).toBeVisible();
  // It was brought to the front, not dealt with: as many need Layla as before, and it waits as a line no more.
  await expect(heading(page, `${needs} things need you`)).toBeVisible();
  await expect(lines).toBeVisible();
  await expect(lines.getByRole('button', { name: LAST, exact: true })).toHaveCount(0);
  await darkTile(page).getByRole('link', { name: 'Open the issue', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`entry=${id}`));
  await page.context().close();
});

test('T1: an accepted milestone nobody marked met is asked for on Today, is marked there, and Undo puts back what the Schedule held', async ({ browser }) => {
  const page = await open(browser, 'layla', null);
  const inPlan = async () => (await trpc<{ tasks: { id: string; name: string; status: string; percentComplete: number; recorded: { status: string; percent: number } | null }[] }>(page.request, 'plan.get', { projectId: DEMO.project }, 'query')).tasks.find((t) => t.name === DESIGN_ACCEPTED)!;
  const { id: taskId } = await inPlan();
  const { id, version } = await trpc<{ id: string; version: number }>(page.request, 'acceptance.deliver', { taskId, deliveredOn: '2027-03-08', reviewRuleId: null, payFactId: null }, 'mutation');
  await trpc(page.request, 'acceptance.record', { id, version, answer: { kind: 'accepted', on: '2027-03-09', evidence: 'signed_form', note: null } }, 'mutation');
  // It counts as done already, and the Schedule still holds what was last recorded.
  expect(await inPlan()).toMatchObject({ status: 'done', recorded: { status: 'not_started', percent: 0 } });

  await page.goto('/today/all');
  await allReady(page);
  await projectButton(page, 'All my projects').click();
  await page.getByRole('menu', { name: 'Projects' }).getByRole('menuitemradio', { name: /^Qamar patient portal/ }).click();
  await expect(page).toHaveURL(/\/today$/);
  const needs = (await trpc<{ matters: unknown[] }>(page.request, 'matters.list', { projectId: DEMO.project }, 'query')).matters.length;
  const things = (n: number) => heading(page, n === 1 ? '1 thing needs you' : `${n} things need you`);
  await expect(things(needs)).toBeVisible();
  const asked = await needing(page, 'An accepted milestone still open in the Schedule', DESIGN_ACCEPTED);
  await expect(asked.getByText(DESIGN_ACCEPTED, { exact: true })).toBeVisible();
  await expect(asked.getByText(/Accepted 9\sMarch/)).toBeVisible();
  await asked.getByRole('button', { name: 'Mark it met', exact: true }).click();
  // Dealt with, it leaves the page, whose own line says what was done and has the way back.
  const main = page.getByRole('main');
  await expect(main.getByText(`Marked met: ${DESIGN_ACCEPTED}`, { exact: true })).toBeVisible();
  await expect(asked).toHaveCount(0);
  await expect(things(needs - 1)).toBeVisible();
  expect(await inPlan()).toMatchObject({ status: 'done', recorded: null });
  await main.getByRole('button', { name: 'Undo', exact: true }).click();
  // Taken back, it is the thing in hand again.
  await expect(things(needs)).toBeVisible();
  await expect(darkTile(page).and(asked)).toBeVisible();
  expect(await inPlan()).toMatchObject({ recorded: { status: 'not_started', percent: 0 } });
  await asked.getByRole('button', { name: 'Mark it met', exact: true }).click();
  await expect(main.getByText(`Marked met: ${DESIGN_ACCEPTED}`, { exact: true })).toBeVisible();
  await expect(things(needs - 1)).toBeVisible();
  // Taken back and marked again before the page has read either, it is kept all the same: the last change to it was her own.
  const arrive = await holdReads(page);
  await main.getByRole('button', { name: 'Undo', exact: true }).click();
  await asked.getByRole('button', { name: 'Mark it met', exact: true }).click();
  await expect(main.getByText(`Marked met: ${DESIGN_ACCEPTED}`, { exact: true })).toBeVisible();
  arrive();
  await expect(things(needs - 1)).toBeVisible();
  expect(await inPlan()).toMatchObject({ status: 'done', recorded: null });
  await page.context().close();
});

test('T1: a whole morning on one project: each thing leaves as it is dealt with and the next one is in hand, what the server refuses stays, a double press answers one thing, and at the end nothing is left', async ({ browser }) => {
  const page = await open(browser, 'layla', null);
  await onProject(page, DEMO.project);
  // Two entries that are past their date make a morning of what the plan leaves for her.
  const issue = (title: string, reviewOn: string) => ({ projectId: DEMO.project, kind: 'issue', entry: { title, description: null, ownerPersonId: null, namedPersonIds: [], reviewOn, sharing: 'internal' }, fields: { impact: null, action: null } });
  await trpc(page.request, 'registers.create', issue('The booking page forgets the clinic when the language changes.', '2027-03-02'), 'mutation');
  await trpc(page.request, 'registers.create', issue('The reminder letters still carry the old phone number.', '2027-03-03'), 'mutation');
  const inAll = async () => (await trpc<{ matters: unknown[] }>(page.request, 'matters.list', { projectId: DEMO.project }, 'query')).matters.length;
  const needs = await inAll();
  // Late work first, and enough behind it for one refused, two put off and one more after them.
  expect(needs).toBeGreaterThanOrEqual(5);
  const things = (n: number) => heading(page, n === 0 ? 'Nothing needs you today' : n === 1 ? '1 thing needs you' : `${n} things need you`);
  const main = page.getByRole('main');
  /** All that the thing in hand says: two of a kind have one heading. */
  const inHand = async () => (await darkTile(page).innerText()).split('\n');
  const notNow = darkTile(page).getByRole('button', { name: 'Not this week', exact: true });
  /** At a person's pace: a press on the same spot within 400 ms of what left it is held back as the second of a pair. */
  const leaves = async () => {
    await page.waitForTimeout(500);
    await notNow.click();
  };
  await page.goto('/today');
  await expect(things(needs)).toBeVisible();

  // Asking both of them is one thing done: with Yousef asked and Dana left to ask, it is still in hand.
  await expect(leads(page, /commitments wait on two late tasks$/)).toBeVisible();
  const ask = main.getByRole('button', { name: 'Ask Yousef for a date', exact: true });
  const write = main.getByRole('button', { name: 'Write to Dana', exact: true });
  /** The letter to her says that she can be asked in person too, and that is said there. */
  const inPerson = async () => {
    await write.click();
    await page.getByRole('dialog', { name: 'Write to Dana Yassin' }).getByRole('button', { name: 'I’ve asked in person', exact: true }).click();
  };
  await expect(write).toBeVisible();
  if (await ask.count()) await ask.click();
  await expect(things(needs)).toBeVisible();
  await inPerson();
  const asked = /^Asked Dana( and Yousef)? today$/;
  await expect(main.getByText(asked)).toBeVisible();
  await expect(things(needs - 1)).toBeVisible();
  await expect(leads(page, /late tasks$/)).toHaveCount(0);

  // What the server doesn't take stays where it is, with the reason, and is counted.
  const server = await answerTo(page, 'matters.putOff');
  server.fail();
  const second = await inHand();
  await leaves();
  await expect(darkTile(page).getByRole('alert')).toBeVisible();
  expect(await inHand()).toEqual(expect.arrayContaining(second));
  await expect(things(needs - 1)).toBeVisible();
  await expect(main.getByText(asked)).toBeVisible();
  server.serve();

  // The second half of a double press never reaches the next thing.
  await notNow.dblclick();
  await expect(things(needs - 2)).toBeVisible();
  await page.waitForLoadState('networkidle');
  await expect(things(needs - 2)).toBeVisible();
  expect(await inAll()).toBe(needs - 2);
  const third = await inHand();
  await leaves();
  await expect(things(needs - 3)).toBeVisible();
  await expect.poll(inHand).not.toEqual(third);

  // The page's own line says the last of it, and the rest is a press away, each with its own way back.
  await expect(main.getByText(/^Not this week: /)).toBeVisible();
  await main.getByRole('button', { name: 'and 2 more', exact: true }).click();
  const panel = page.getByRole('dialog', { name: 'What you did today' });
  await expect(panel.getByRole('listitem')).toHaveCount(3);
  await panel.getByRole('button', { name: /^Undo: Asked Dana( and Yousef)? today$/ }).click();
  await expect(panel.getByRole('listitem')).toHaveCount(2);
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  // Taken back, it is in hand again before all that has waited.
  await expect(things(needs - 2)).toBeVisible();
  await expect(leads(page, /commitments wait on two late tasks$/)).toBeVisible();

  // And on to the end of it.
  if (await ask.count()) await ask.click();
  await inPerson();
  await expect(main.getByText(asked)).toBeVisible();
  for (let left = needs - 3; left > 0; left -= 1) {
    await expect(things(left)).toBeVisible();
    await leaves();
  }
  await expect(things(0)).toBeVisible();
  await expect(notNow).toHaveCount(0);
  await expect(mainNav(page).getByRole('link', { name: /^Today/ })).toHaveAccessibleName('Today');
  await expectAccessible(page);
  // Whoever opens it again reads the same, and no word of what was done.
  await page.reload();
  await expect(things(0)).toBeVisible();
  await expect(main.getByText(/^Not this week: /)).toHaveCount(0);
  await page.context().close();
});

/** What the register holds of an entry now. */
const entryOf = async (page: Page, entryId: string) =>
  (await trpc<{ entry: { status: string; reviewOn: string | null } }>(page.request, 'registers.entry', { entryId }, 'query')).entry;
/** How many things need whoever is signed in on QPP, and the page's own words for it. */
const needsOn = async (page: Page) => (await trpc<{ matters: unknown[] }>(page.request, 'matters.list', { projectId: DEMO.project }, 'query')).matters.length;
const thingsNeed = (page: Page, n: number) => heading(page, n === 1 ? '1 thing needs you' : `${n} things need you`);
const undoOn = (page: Page) => page.getByRole('main').getByRole('button', { name: 'Undo', exact: true });

test('T1: an issue past its day is answered on Today itself: it gets another day or is resolved, each with its way back, and the page is never left', async ({ browser }) => {
  const page = await open(browser, 'layla', null);
  await onProject(page, DEMO.project);
  const issue = (title: string, reviewOn: string) => trpc<{ id: string }>(page.request, 'registers.create', { projectId: DEMO.project, kind: 'issue', entry: { title, description: null, ownerPersonId: null, namedPersonIds: [], reviewOn, sharing: 'internal' }, fields: { impact: null, action: null } }, 'mutation');
  const [LATER, OVER] = ['The clinic list has two spellings of one clinic.', 'The help page opens in the wrong language.'];
  const [later, over] = [await issue(LATER, '2027-03-04'), await issue(OVER, '2027-03-05')];
  const needs = await needsOn(page);
  // The page stands before the register has said what it holds of the two.
  const held = await answerTo(page, 'registers.entry');
  held.hold();
  await page.goto('/today');
  await expect(thingsNeed(page, needs)).toBeVisible();
  const main = page.getByRole('main');
  const PAST = 'An issue is past its date';

  // It isn't over: the day it is looked at again is asked for over the page, and nothing is kept until one is chosen. Pressed
  // before the issue was read, the button asks as soon as it is.
  await (await needing(page, PAST, LATER)).getByRole('button', { name: 'Still open', exact: true }).click();
  const panel = page.getByRole('dialog', { name: 'When will you look at it again?' });
  await expect(panel).toHaveCount(0);
  held.serve();
  await expect(panel.getByText(LATER, { exact: true })).toBeVisible();
  await expect(panel.getByText('Choose a day first', { exact: true })).toBeVisible();
  await panel.getByRole('button', { name: 'Type a date', exact: true }).click();
  await panel.getByRole('textbox').first().fill('2027-03-24');
  await panel.getByRole('textbox').first().press('Enter');
  await expectAccessible(page);
  expect(await entryOf(page, later.id)).toMatchObject({ status: 'open', reviewOn: '2027-03-04' });
  await panel.getByRole('button', { name: /^Set it to 24\sMarch$/ }).click();
  await expect(panel).toHaveCount(0);
  await expect(main.getByText(/^Still open, next look 24\sMarch: The clinic list has two spellings of one clinic\.$/)).toBeVisible();
  await expect(thingsNeed(page, needs - 1)).toBeVisible();
  await expect(main.getByText(LATER, { exact: true })).toHaveCount(0);
  expect(await entryOf(page, later.id)).toMatchObject({ status: 'open', reviewOn: '2027-03-24' });
  // Taken back, the register has the day that it had, and the issue is in hand.
  await undoOn(page).click();
  await expect(thingsNeed(page, needs)).toBeVisible();
  await expect(darkTile(page).getByText(LATER, { exact: true })).toBeVisible();
  expect(await entryOf(page, later.id)).toMatchObject({ status: 'open', reviewOn: '2027-03-04' });

  // It is over, in one press.
  await (await needing(page, PAST, OVER)).getByRole('button', { name: 'Mark it resolved', exact: true }).click();
  await expect(main.getByText(`Resolved: ${OVER}`, { exact: true })).toBeVisible();
  await expect(thingsNeed(page, needs - 1)).toBeVisible();
  expect((await entryOf(page, over.id)).status).toBe('resolved');
  await undoOn(page).click();
  await expect(thingsNeed(page, needs)).toBeVisible();
  expect(await entryOf(page, over.id)).toMatchObject({ status: 'open', reviewOn: '2027-03-05' });
  await expect(page).toHaveURL(/\/today$/);
  await page.context().close();
});

test('T1: a delivery nobody answered and a risk past its next look are answered on Today itself, and the page is never left', async ({ browser }) => {
  const page = await open(browser, 'layla', null);
  await onProject(page, DEMO.project);
  // The contract's clause 7.1 says how long the client has to answer, and clause 11 when the next progress report is.
  await setUpContract(page.request);
  await confirmDates(page.request);
  const DELIVERED = 'Integration complete';
  const { id: delivery } = await recordDelivery(page.request, DELIVERED, '2027-02-01', null);
  const taskId = (await planTasks(page.request)).get(DELIVERED)!.id;
  const standing = async () => (await trpc<{ delivery: { id: string; status: string } | null }>(page.request, 'acceptance.forTask', { taskId }, 'query')).delivery;
  const RISK = 'The clinics may change their opening hours before go live.';
  const risk = await trpc<{ id: string }>(page.request, 'registers.create', { projectId: DEMO.project, kind: 'risk', entry: { title: RISK, description: null, ownerPersonId: null, namedPersonIds: [], reviewOn: '2027-03-04', sharing: 'internal' }, fields: { likelihood: null, impact: null, cause: null, effect: null, response: 'Ask each clinic.', earlySign: null } }, 'mutation');
  // The progress report of clause 11 is one of the messages the project has agreed on: only then does its next day stand for a risk's next look.
  const facts = await trpc<{ id: string; kind: string; fields: unknown }[]>(page.request, 'reading.items', { projectId: DEMO.project }, 'query');
  const clause = facts.find((f) => f.kind === 'obligation' && JSON.stringify(f.fields).includes('written progress report'))!;
  const report = { what: 'Progress report to Qamar', audiencePartyId: null, audienceGroup: 'Qamar Health Cluster', purpose: null, frequency: 'Every two weeks', channel: null, ownerPersonId: null, namedPersonIds: [], kind: 'report', language: null, obligationFactId: clause.id, sharing: 'internal' };
  await trpc(page.request, 'communication.add', { projectId: DEMO.project, item: report }, 'mutation');
  const needs = await needsOn(page);
  await page.goto('/today');
  await expect(thingsNeed(page, needs)).toBeVisible();
  const main = page.getByRole('main');

  // What the client wrote back is recorded in the task's own panel, which goes once it is kept.
  const silent = await needing(page, 'A delivery is still unanswered', DELIVERED);
  await silent.getByRole('button', { name: 'Record the answer', exact: true }).click();
  const answer = page.getByRole('dialog', { name: /^What did .*answer\?$/ });
  await answer.getByRole('button', { name: 'Changes asked for', exact: true }).click();
  await answer.getByRole('textbox', { name: 'The day of the answer' }).fill('2027-03-09');
  await answer.getByRole('textbox', { name: 'What has to change' }).fill('The list of clinics is missing two of them.');
  await answer.getByRole('button', { name: 'Save the answer', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(main.getByText(`Changes asked for: ${DELIVERED}`, { exact: true })).toBeVisible();
  await expect(thingsNeed(page, needs - 1)).toBeVisible();
  await expect(silent).toHaveCount(0);
  expect(await standing()).toMatchObject({ id: delivery, status: 'defects' });
  await undoOn(page).click();
  await expect(thingsNeed(page, needs)).toBeVisible();
  await expect(silent).toBeVisible();
  expect(await standing()).toMatchObject({ id: delivery, status: 'delivered' });

  // A risk that is still likely is looked at again with the next progress report, in one press.
  await (await needing(page, 'A risk is past its next look', RISK)).getByRole('button', { name: 'Still likely', exact: true }).click();
  await expect(main.getByText(/^Still likely, next look 11\sMarch: The clinics may change their opening hours before go live\.$/)).toBeVisible();
  await expect(thingsNeed(page, needs - 1)).toBeVisible();
  expect(await entryOf(page, risk.id)).toMatchObject({ status: 'open', reviewOn: '2027-03-11' });
  await expect(page).toHaveURL(/\/today$/);
  await page.context().close();
});

test('T1: “Report to Qamar Health Cluster” on Today makes the client’s report, and lands on the paper that is ready to approve', async ({ browser }) => {
  const page = await open(browser, 'layla', null);
  await onProject(page, DEMO.project);
  await page.goto('/today');
  // It stands beside the heading over how the project stands, and is there once.
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: 'How the project stands', exact: true })).toBeVisible();
  const press = main.getByRole('button', { name: 'Report to Qamar Health Cluster', exact: true });
  await expect(press).toHaveCount(1);
  await press.click();
  await expect(page).toHaveURL(/\/report\/reports\/[0-9a-f-]{36}$/);
  const id = page.url().split('/').at(-1)!;
  await expect(page.getByRole('heading', { name: 'For Qamar Health Cluster', exact: true })).toBeVisible();
  await expect(page.getByRole('article').getByRole('heading', { name: 'Progress report to Qamar Health Cluster' })).toBeVisible();
  // Deputy's words are on it, and it can be approved.
  await worded(page.request, id);
  await page.reload();
  await expect(await settledHere(page)).toBeEnabled();
  const report = await trpc<{ kind: string; status: string; period: { to: string } }>(page.request, 'reports.get', { projectId: DEMO.project, id, locale: 'en' }, 'query');
  expect(report).toMatchObject({ kind: 'client_progress', status: 'draft', period: { to: '2027-03-10' } });
  // Today again, and pressed again: it is the same paper, brought up to today.
  await page.goBack();
  await expect(page).toHaveURL(/\/today$/);
  await press.click();
  await expect(page).toHaveURL(new RegExp(`/report/reports/${id}$`));
  await page.context().close();
});
