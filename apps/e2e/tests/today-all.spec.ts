import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { expectAccessible, mainNav, presetLook, signInAs, USERS } from './helpers';
import { ensureBenefits } from './benefits-fixture';
import { ensureWadiGhaim } from './wadi-ghaim';

/**
 * Journeys T1 and T3, one Today across a person's projects (docs/one-today.md sections 1 and 11.3), on
 * a database made afresh with the seed, Wadi Ghaim refill app and Qamar lab results app with its
 * knowledge and benefits, as `pnpm db:seed` leaves them, on Wednesday 10 March 2027.
 *
 * T1: Layla Haddad lands on All my projects on a fresh browser and reads it: the bar's "All my
 * projects", the sentence across her projects and the ring, each line led by its project's code and
 * read aloud with its name, and Your projects worst first. A QPP line opens its page in QPP, and the
 * Today tab returns to All my projects; a WGR line makes WGR the project open, in her role there.
 * Choosing QPP in the switcher opens QPP's Today, where she lands next time, and choosing All my
 * projects again brings her back. Every line of every seeded person with two or more projects opens
 * without a refusal. Lina Farouk, Rami Aoun and Reem Khatib, with one project each, see their Today as
 * before, and /today/all opens it; the organisation's leaders with no project role land on the
 * portfolio and are offered no All my projects.
 *
 * T3: the phone: the line over the large title, the switcher's sheet with All my projects first, the
 * three cards, Your projects as an inset grouped list, and Plan's home naming the project open.
 */
test.describe.configure({ mode: 'serial' });

const PHONE = { width: 390, height: 844 };

async function open(browser: Browser, who: keyof typeof USERS, path: string, opts: { phone?: boolean; locale?: 'en' | 'ar' } = {}): Promise<Page> {
  const ctx = await browser.newContext(opts.phone ? { viewport: PHONE, hasTouch: true } : { viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await presetLook(page, opts.locale ?? 'en', 'light');
  await signInAs(page, USERS[who].email, path);
  return page;
}

/** All my projects has drawn its sentence once every project's lines have come. */
async function allReady(page: Page): Promise<Locator> {
  await expect(page).toHaveURL(/\/today\/all$/);
  const sentence = page.getByTestId('today-sentence');
  await expect(sentence).toBeVisible({ timeout: 30_000 });
  return sentence;
}

/** Opens every stack of cards on the page in full, so each line can be counted and opened. */
async function showAllLines(page: Page): Promise<void> {
  const more = page.getByRole('button', { name: /^Show \d+ more$/ });
  while ((await more.count()) > 0) await more.first().click();
}

/** The names of Your projects' rows, in order. */
const projectRows = (page: Page) => page.getByTestId('your-projects').getByRole('listitem');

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
  const sentence = await allReady(page);
  // The bar above the page reads All my projects, with no colour dot; the switcher opens from it.
  await expect(page.getByRole('button', { name: /^All my projects, / })).toBeVisible();
  await expect(sentence).toHaveText(/^\d+ things need you today, across all your projects\.$/);
  // The ring is QPP's ring and WGR's added together: it counts as many things as the sentence.
  const count = Number((await sentence.innerText()).match(/^(\d+)/)![1]);
  await expect(page.getByRole('img', { name: `0 of ${count} handled today` })).toBeVisible();
  // Each line leads with its project's code and is read aloud with the project's name.
  const decisions = page.getByTestId('all-decision');
  await expect(decisions.getByText('QPP ·').first()).toBeVisible();
  await expect(decisions.getByRole('button', { name: /^Qamar patient portal: / }).first()).toBeVisible();
  await expect(decisions.getByRole('button', { name: /^Wadi Ghaim refill app: / }).first()).toBeVisible();
  // What waits on her: Solution design accepted, which three people wait on.
  const yours = page.getByTestId('all-yours');
  await expect(yours.getByRole('button', { name: /^Qamar patient portal: Solution design accepted/ })).toBeVisible();
  await expect(yours.getByText(/3 people wait on it/).first()).toBeVisible();
  // Her private reviews, with their lock, and Not heard yet's first line.
  await expect(page.getByText('Your private review of Project kick-off is ready. Only you can see it.')).toBeVisible();
  await expect(page.getByTestId('all-not-heard').getByText('Nothing recorded from Qamar Health Cluster since 17 February 2027. Needed by 28 February 2027.')).toBeVisible();
  // Your projects, worst first: QPP at risk, then WGR on track.
  await expect(projectRows(page)).toHaveCount(2);
  await expect(projectRows(page).nth(0)).toContainText('Qamar patient portal');
  await expect(projectRows(page).nth(0)).toContainText('Likely 8 Dec 2027 · contract 31 Aug 2027');
  await expect(projectRows(page).nth(1)).toContainText('Wadi Ghaim refill app');
  await expect(projectRows(page).nth(1)).toContainText('Likely 15 Jul 2027 · contract 29 Jul 2027');
  // From earlier projects, under Show more, as QPP's Today offers it.
  await page.getByRole('button', { name: 'Show more', exact: true }).click();
  await expect(page.getByTestId('all-earlier').getByText('Training clinic staff in groups of eight worked.')).toBeVisible();
  await expectAccessible(page);
  await page.context().close();
});

test('T1: a line opens its project in Layla’s role there, and the Today tab returns to All my projects', async ({ browser }) => {
  const page = await open(browser, 'layla', '/today/all');
  await allReady(page);
  await showAllLines(page);
  // A QPP line that opens a page opens it in QPP.
  await page.getByRole('link', { name: /^Qamar patient portal: 1 decision to look back on/ }).click();
  await expect(page).toHaveURL(/\/run\/decisions\?view=lookback$/);
  await expect(page.getByRole('button', { name: /^Qamar patient portal, / })).toBeVisible();
  await mainNav(page).getByRole('link', { name: /^Today/ }).click();
  await allReady(page);
  // A WGR line makes WGR the project open, so Plan, Run and Report show WGR; Today keeps its scope.
  await showAllLines(page);
  await page.getByRole('button', { name: /^Wadi Ghaim refill app: \d+ (person|people) to talk to/ }).click();
  await expect(page).toHaveURL(/\/today\?people=open$/);
  await expect(page.getByRole('button', { name: /^Wadi Ghaim refill app, / })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'People to talk to' })).toBeVisible();
  await expect(mainNav(page).getByRole('link', { name: /^Today/ })).toHaveAttribute('href', '/today/all');
  await mainNav(page).getByRole('link', { name: /^Plan/ }).click();
  await expect(page.getByRole('button', { name: /^Wadi Ghaim refill app, / })).toBeVisible();
  await page.context().close();
});

test('T1: choosing QPP opens its own Today, where Layla lands next time, and All my projects brings her back', async ({ browser }) => {
  const page = await open(browser, 'layla', '/today/all');
  await allReady(page);
  await page.getByRole('button', { name: /^All my projects, / }).click();
  const menu = page.getByRole('menu');
  // All my projects is the first choice of the Projects group, marked while it shows.
  await expect(menu.getByRole('menuitemradio').first()).toHaveAccessibleName('All my projects');
  await expect(menu.getByRole('menuitemradio', { name: 'All my projects' })).toHaveAttribute('aria-checked', 'true');
  await menu.getByRole('menuitemradio', { name: 'Qamar patient portal' }).click();
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByTestId('next-step')).toBeVisible();
  // Her next sign-in on this browser lands on QPP's Today, as she left it.
  await signInAs(page, USERS.layla.email, '/');
  await expect(page).toHaveURL(/\/today$/);
  await page.getByRole('button', { name: /^Qamar patient portal, / }).click();
  await page.getByRole('menuitemradio', { name: 'All my projects' }).click();
  await allReady(page);
  // The sidebar's projects list and the palette offer it too.
  await expect(page.getByRole('button', { name: 'All my projects', exact: true })).toHaveAttribute('aria-current', 'true');
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox').fill('All my');
  await expect(page.getByRole('option', { name: /All my projects/ })).toBeVisible();
  await page.context().close();
});

test('T1: every line of every person with two or more projects opens without a refusal', async ({ browser }) => {
  test.setTimeout(1_200_000);
  for (const who of ['layla', 'hana', 'yousef', 'salma'] as const) {
    const page = await open(browser, who, '/today/all');
    await allReady(page);
    // "Show more" is there only while it holds something, and it stays open once opened.
    const more = page.getByRole('button', { name: 'Show more', exact: true });
    if (await more.isVisible()) await more.click();
    await showAllLines(page);
    // Each line's one button, named with its project and its line.
    const buttons = page.getByTestId('all-today').getByRole('button', { name: /^(Qamar patient portal|Wadi Ghaim refill app|Qamar lab results app): .+, / }).and(page.locator('[aria-label]'));
    const names = await buttons.evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')!));
    expect(names.length, who).toBeGreaterThan(0);
    for (const name of names) {
      await page.goto('/today/all');
      await allReady(page);
      await showAllLines(page);
      const button = page.getByTestId('all-today').getByRole('button', { name, exact: true });
      // A line opened earlier may be handled since, as a private review is once read.
      if ((await button.count()) === 0) continue;
      await button.first().click();
      // A sheet opens in place; a page opens in the line's project. Neither refuses nor sends the person elsewhere.
      await page.waitForFunction(() => window.location.pathname !== '/today/all' || !!document.querySelector('[role="dialog"]'));
      const sheet = page.getByRole('dialog');
      if (await sheet.isVisible()) {
        await expect(sheet.getByText(/not allowed|isn’t yours/i), `${who}: ${name}`).toHaveCount(0);
        await page.keyboard.press('Escape');
        await expect(sheet).toBeHidden();
        continue;
      }
      // A page the role is not offered would send the person back to their landing.
      await expect(page.getByRole('heading', { level: 1 }).first(), `${who}: ${name}`).toBeVisible({ timeout: 20_000 });
      await expect(page, `${who}: ${name}`).not.toHaveURL(/\/today\/all$/);
      await expect(page.getByText(/You don’t have access|isn’t available to you|Something went wrong/), `${who}: ${name}`).toHaveCount(0);
    }
    await page.context().close();
  }
});

test('T1: Hana’s and Salma’s projects in their order; Lina, Rami and Reem see their Today unchanged; the leaders are offered no All my projects', async ({ browser }) => {
  const hana = await open(browser, 'hana', '/');
  await allReady(hana);
  // Worst first, as the portfolio and the sponsor's list order them.
  await expect(projectRows(hana)).toHaveCount(3);
  await expect(projectRows(hana).nth(0)).toContainText('Qamar patient portal');
  await expect(projectRows(hana).nth(1)).toContainText('Qamar lab results app');
  await expect(projectRows(hana).nth(1)).toContainText('Done 3 Nov 2026 · contract 30 Sep 2026');
  await expect(projectRows(hana).nth(2)).toContainText('Wadi Ghaim refill app');
  await hana.context().close();

  // A guest reads no live status: her rows follow the contract date, with no status or likely date.
  const salma = await open(browser, 'salma', '/');
  await allReady(salma);
  await expect(projectRows(salma)).toHaveCount(2);
  await expect(projectRows(salma).nth(0)).toContainText('Qamar lab results app');
  await expect(projectRows(salma).nth(1)).toContainText('Qamar patient portal');
  await expect(salma.getByTestId('your-projects')).not.toContainText(/On track|At risk|Likely/);
  await expect(salma.getByTestId('all-yours').getByRole('button', { name: /^Qamar patient portal: Client review of the design/ })).toBeVisible();
  await expectAccessible(salma);
  await salma.context().close();

  for (const who of ['lina', 'rami', 'reem'] as const) {
    const page = await open(browser, who, '/');
    await expect(page, who).toHaveURL(/\/today$/);
    await expect(page.getByRole('button', { name: 'All my projects', exact: true }), who).toHaveCount(0);
    await page.goto('/today/all');
    await expect(page, who).toHaveURL(/\/today$/);
    await page.context().close();
  }
  for (const who of ['faris', 'maha', 'noura'] as const) {
    const page = await open(browser, who, '/');
    await expect(page, who).toHaveURL(/\/organisation\/projects$/);
    await expect(page.getByRole('button', { name: 'All my projects', exact: true }), who).toHaveCount(0);
    await page.context().close();
  }
});

test('T3: on a phone, the line over the large title opens the switcher with All my projects first, and Plan’s home names the project open', async ({ browser }) => {
  const page = await open(browser, 'layla', '/today/all', { phone: true });
  await allReady(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  // The sentence, the ring and the first card fit the first screen.
  const first = page.getByTestId('all-decision').getByRole('listitem').first();
  await expect(first).toBeInViewport();
  const line = page.getByRole('button', { name: /^All my projects, / });
  const box = (await line.boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);
  await line.click();
  await expect(page.getByRole('menuitemradio').first()).toHaveAccessibleName('All my projects');
  await page.keyboard.press('Escape');
  // Your projects is an inset grouped list; a row opens that project's Today.
  await expect(projectRows(page)).toHaveCount(2);
  await expectAccessible(page);
  await mainNav(page).getByRole('link', { name: /^Plan/ }).click();
  await expect(page).toHaveURL(/\/plan$/);
  await expect(page.getByRole('button', { name: /^Qamar patient portal, / })).toBeVisible();
  await page.context().close();
});

test('T3: in Arabic the code keeps its direction and the line is read with the project’s name', async ({ browser }) => {
  const page = await open(browser, 'layla', '/today/all', { phone: true, locale: 'ar' });
  await expect(page.getByTestId('today-sentence')).toHaveText(/^ينتظرك اليوم|^تنتظرك اليوم/, { timeout: 30_000 });
  await expect(page.getByTestId('all-decision').getByRole('button', { name: /^\u2068?Qamar patient portal\u2069?: / }).first()).toBeVisible();
  await expectAccessible(page);
  await page.context().close();
});
