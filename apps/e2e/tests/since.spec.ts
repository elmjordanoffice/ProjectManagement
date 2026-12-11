import { expect, test, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import { ar, en, sinceLineText, sincePreviewText, type Locale } from '@almodeer/i18n';
import { forgetLastLook, lastLookedAgo } from './database-clock';
import { DEMO, USERS, expectAccessible, mainNav, openSpace, planTasks, presetLook, setLanguage, signInAs, trpc } from './helpers';
import { approveOnPage, markSentOnPage, prepareOnPage } from './report-delivery';

/**
 * Journey C12, "Since you last looked" (docs/reports-and-sponsor.md sections 13 and 18.3).
 *
 * Omar Saleh's part runs on their home, where the list is block 6, and on the managers' preview of
 * it. Layla Haddad prepares a weekly status for the sponsor from Reports, approves it and marks it sent
 * to Omar, ticking the sponsor to read it in the app; asks Omar the new question from Run → Decisions,
 * recording it and asking it on its page; and writes the note through the note's own route.
 *
 * Yousef Karim's part runs on Today in the browser, in both languages and appearances, with the
 * accessibility checks; so does a manager's full list, cleared with "Mark all as seen".
 */

type Line = { id: string; kind: string; at: string; who: string | null };
type View = { firstVisit: boolean; lines: Line[]; newest: string | null };

const MESSAGES = { en, ar } as const;
const SDD = 'Write the solution design document';
const QUESTION = 'Do we load the clinic list before the specification arrives?';
const NOTE = 'Qamar has the solution design for review. We expect their acceptance next week.';
/** The weekly status's title as composed on the demo's day. */
const WEEKLY = 'Weekly status, 10 March 2027';

/** Signs a request context in as someone, for the steps that go through the API. */
async function signedIn(request: APIRequestContext, email: string): Promise<APIRequestContext> {
  expect((await request.post('/api/auth/dev/sign-in', { data: { email } })).ok()).toBe(true);
  return request;
}

const OPTIONS = ['Load it now and check it again later', 'Wait for the specification'];

/** Layla records the question on Run → Decisions, addressed to Omar to decide between two options, and asks it from its page. */
async function askOmar(browser: Browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await presetLook(page, 'en', 'light');
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'en');
  await page.goto('/run/decisions');
  await expect(page.getByRole('heading', { level: 1, name: 'Decisions' })).toBeVisible();
  await page.getByRole('button', { name: 'Record a decision', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Record a decision' });
  await sheet.getByRole('textbox', { name: 'Question' }).fill(QUESTION);
  for (const [i, label] of OPTIONS.entries()) {
    await sheet.getByRole('button', { name: 'Add another option', exact: true }).click();
    await sheet.getByRole('textbox', { name: 'Option', exact: true }).nth(i).fill(label);
  }
  await sheet.getByRole('radiogroup', { name: `Ask ${USERS.omar.name}` }).getByRole('radio', { name: /^Decide/ }).click();
  await sheet.getByRole('button', { name: 'Record', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: QUESTION })).toBeVisible();
  // Saved as prepared: Omar reads nothing of it until Layla asks it.
  const ask = page.getByTestId('decision-ask');
  await expect(ask).toContainText(`Prepared for ${USERS.omar.name}: Decide. ${USERS.omar.name} sees nothing of it until the project manager asks it.`);
  await ask.getByRole('button', { name: `Ask ${USERS.omar.name}`, exact: true }).click();
  await expect(ask).toContainText(`Asked of ${USERS.omar.name} by ${USERS.layla.name}: Decide.`);
  await ctx.close();
}

/** Layla prepares a weekly status for the sponsor, approves it and marks it sent to Omar, read by the sponsor in the app. */
async function shareWeeklyStatus(browser: Browser): Promise<void> {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await presetLook(page, 'en', 'light');
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'en');
  const weekly = await prepareOnPage(page, 'weekly_status', { audience: 'Sponsor' });
  expect(weekly.title).toBe(WEEKLY);
  await approveOnPage(page, weekly.id);
  await markSentOnPage(page, WEEKLY, [{ name: USERS.omar.name, party: 'Sarab Systems' }], ['The sponsor']);
  await ctx.close();
}

/** Block 6 of the sponsor's home, "Since you last looked", once the home has drawn. */
async function sinceOnHome(page: Page) {
  await expect(page.getByTestId('sponsor-home')).toBeVisible();
  const block = page.getByTestId('since-sponsor_home');
  await expect(block.getByRole('heading', { name: en.since.title })).toBeVisible();
  return block;
}

/** Today's "Since you last looked", under "Show more", as the reader sees it. */
async function sinceOnToday(page: Page, locale: Locale) {
  const m = MESSAGES[locale];
  await expect(page.getByRole('heading', { level: 1, name: locale === 'ar' ? /^اليوم/ : /^Today/ })).toBeVisible();
  // "Show more" opens the rest of Today; a press that lands while the page is still settling is pressed again.
  const more = page.getByRole('button', { name: m.todayScreen.showMore, exact: true });
  const less = page.getByRole('button', { name: m.todayScreen.showLess, exact: true });
  await expect(less.or(more)).toBeVisible();
  await expect(async () => {
    if (await more.isVisible()) await more.click();
    await expect(less).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 30_000 });
  const block = page.getByTestId('since-today');
  await expect(block.getByRole('heading', { name: m.since.title })).toBeVisible();
  return block;
}

test.describe('C12, since you last looked', () => {
  test('Omar’s list on their home starts empty, then holds the weekly status, the question and the note until each is opened or marked seen', async ({ page, browser, playwright }) => {
    const m = MESSAGES.en;
    await presetLook(page, 'en', 'light');
    await forgetLastLook(USERS.omar.email, 'sponsor_home');
    await signInAs(page, USERS.omar.email, null);
    await setLanguage(page.request, 'en');
    await page.goto('/sponsor');
    let block = await sinceOnHome(page);
    await expect(block.getByTestId('since-empty')).toHaveText(m.since.firstVisit);
    // Nothing has been sent or shared to Omar yet, so their Report holds Stages alone.
    await openSpace(page, 'Report');
    await expect(mainNav(page).getByRole('link', { name: 'Stages', exact: true })).toBeVisible();
    await expect(mainNav(page).getByRole('link', { name: 'Reports', exact: true })).toHaveCount(0);

    // Layla shares a weekly status with Omar, asks them a new question and writes a note beside the status.
    await shareWeeklyStatus(browser);
    await askOmar(browser);
    const layla = await signedIn(await playwright.request.newContext({ baseURL: test.info().project.use.baseURL }), USERS.layla.email);
    await trpc(layla, 'status.writeNote', { projectId: DEMO.project, body: NOTE }, 'mutation');
    await layla.dispose();

    const list = (b: typeof block) => b.getByRole('list', { name: m.since.title });
    const shared = (b: typeof block) => list(b).getByRole('button', { name: sinceLineText('en', { kind: 'shared', title: WEEKLY }) });
    const asked = (b: typeof block) => list(b).getByRole('button', { name: sinceLineText('en', { kind: 'question', asks: 'decide', question: QUESTION }) });
    const noted = (b: typeof block) => list(b).getByRole('button', { name: sinceLineText('en', { kind: 'note', body: NOTE }) });
    await page.goto('/sponsor');
    block = await sinceOnHome(page);
    for (const line of [shared, asked, noted]) {
      await expect(line(block)).toBeVisible();
      // Beneath each, who made the change: Layla.
      await expect(line(block)).toContainText(USERS.layla.name);
    }
    await expect(list(block).getByRole('listitem')).toHaveCount(3);
    await expectAccessible(page);

    // Leaving the home and coming back still lists all three: a visit alone clears nothing.
    await page.goto('/plan');
    await expect(page.getByRole('heading', { level: 1, name: m.nav.spaces.plan })).toBeVisible();
    await page.goto('/sponsor');
    block = await sinceOnHome(page);
    await expect(list(block).getByRole('listitem')).toHaveCount(3);

    // The question opens where Omar answers it, block 5, and its line clears.
    await asked(block).click();
    const needs = page.getByTestId('sponsor-needs');
    await expect(needs).toBeInViewport();
    await expect(needs.getByTestId('sponsor-ask').filter({ hasText: QUESTION })).toBeVisible();
    await expect(asked(block)).toBeHidden();
    await expect(list(block).getByRole('listitem')).toHaveCount(2);

    // "Mark all as seen" clears the rest, and it stays cleared.
    await block.getByRole('button', { name: m.since.markAll }).click();
    await expect(block.getByTestId('since-empty')).toHaveText(m.since.nothingNew);
    await page.reload();
    block = await sinceOnHome(page);
    await expect(block.getByTestId('since-empty')).toHaveText(m.since.nothingNew);
    await expectAccessible(page);

    // Omar's Report now offers Reports, holding that weekly status, and keeps offering it from now on.
    await openSpace(page, 'Report');
    await mainNav(page).getByRole('link', { name: 'Reports', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: m.reports.page.title })).toBeVisible();
    await expect(page.getByRole('list', { name: m.reports.page.views.sent }).getByText(WEEKLY, { exact: true })).toBeVisible();

    // Hana Aziz, the co-manager, reads the same note in their own list, written by Layla.
    const hana = await signedIn(await playwright.request.newContext({ baseURL: test.info().project.use.baseURL }), USERS.hana.email);
    await lastLookedAgo(USERS.hana.email, '1 hour');
    const hanas = await trpc<View>(hana, 'since.list', { projectId: DEMO.project, space: 'today' }, 'query');
    expect(hanas.lines.some((l) => l.kind === 'note')).toBe(true);
    await hana.dispose();
  });

  test('the managers’ preview of the sponsor’s home ends with the manager’s own list, and says so', async ({ page }) => {
    const m = MESSAGES.en;
    await presetLook(page, 'en', 'light');
    await lastLookedAgo(USERS.layla.email, '1 hour', 'sponsor_home');
    await signInAs(page, USERS.layla.email, null);
    await setLanguage(page.request, 'en');
    await page.goto('/report/sponsor');
    await expect(page.getByTestId('sponsor-preview-banner')).toBeVisible();
    const block = page.getByTestId('since-sponsor_home');
    await expect(block.getByRole('heading', { name: m.since.title })).toBeVisible();
    await expect(block.getByText(sincePreviewText('en', USERS.omar.name))).toBeVisible();
    // The list is Layla's own: the question waiting for Omar is not on it.
    await expect(block.getByRole('button', { name: sinceLineText('en', { kind: 'question', asks: 'decide', question: QUESTION }) })).toHaveCount(0);
    await expectAccessible(page);
  });

  for (const locale of ['en', 'ar'] as const) {
    for (const appearance of ['light', 'dark'] as const) {
      test(`Yousef’s Today shows Layla’s new comment on their task, which clears when opened (${locale}, ${appearance})`, async ({ page, playwright }) => {
        const m = MESSAGES[locale];
        await presetLook(page, locale, appearance);
        await forgetLastLook(USERS.yousef.email);

        // The first visit: nothing yet.
        await signInAs(page, USERS.yousef.email, '/today');
        let block = await sinceOnToday(page, locale);
        await expect(block.getByTestId('since-empty')).toHaveText(m.since.firstVisit);
        await expectAccessible(page);

        // Layla comments on Yousef's task through the task's own route.
        const layla = await signedIn(await playwright.request.newContext({ baseURL: test.info().project.use.baseURL }), USERS.layla.email);
        const sdd = (await planTasks(layla)).get(SDD)!;
        await trpc(layla, 'tasks.addComment', { taskId: sdd.id, body: 'Section 5 is next, once the interface specification arrives.', files: [] }, 'mutation');
        await layla.dispose();

        const words = sinceLineText(locale, { kind: 'task_comment', task: SDD });
        const line = () => block.getByRole('button', { name: words });
        await page.reload();
        block = await sinceOnToday(page, locale);
        await expect(line()).toBeVisible();
        // Beneath it, who made the change and when.
        await expect(line()).toContainText(USERS.layla.name);
        await expectAccessible(page);

        // Leaving Today and coming back still lists it.
        await page.goto('/plan');
        await expect(page.getByRole('heading', { level: 1, name: m.nav.spaces.plan })).toBeVisible();
        await page.goto('/today');
        block = await sinceOnToday(page, locale);
        await expect(line()).toBeVisible();

        // Opening it opens the task, and the line clears.
        await line().click();
        await expect(page.getByRole('dialog', { name: SDD })).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog', { name: SDD })).toBeHidden();
        await expect(block.getByTestId('since-empty')).toHaveText(m.since.nothingNew);
        await page.reload();
        block = await sinceOnToday(page, locale);
        await expect(block.getByTestId('since-empty')).toHaveText(m.since.nothingNew);
        await expectAccessible(page);
      });
    }
  }

  for (const [locale, appearance] of [
    ['en', 'light'],
    ['ar', 'dark'],
  ] as const) {
    test(`a manager’s list of what changed, cleared with "Mark all as seen" (${locale}, ${appearance})`, async ({ page }) => {
      const m = MESSAGES[locale];
      await presetLook(page, locale, appearance);
      // Hana last looked an hour ago: the comments, the weekly status Layla prepared and Layla's note are new to them. Journey C6
      // prepared a weekly status of the same day for the team too, so the line is there once for each.
      await lastLookedAgo(USERS.hana.email, '1 hour');
      await signInAs(page, USERS.hana.email, '/today');
      const block = await sinceOnToday(page, locale);
      const list = block.getByRole('list', { name: m.since.title });
      await expect(list.getByRole('button', { name: sinceLineText(locale, { kind: 'report_prepared', title: WEEKLY, scheduled: false }) }).first()).toBeVisible();
      await expect(list.getByRole('button', { name: new RegExp(`^${m.since.lines.note.split('{body}')[0]!.trim()}`) })).toBeVisible();
      await expectAccessible(page);
      await block.getByRole('button', { name: m.since.markAll }).click();
      await expect(block.getByTestId('since-empty')).toHaveText(m.since.nothingNew);
      await expectAccessible(page);
    });

    test(`Run’s work bar says under its title what became overdue since the last look there, and opens it (${locale}, ${appearance})`, async ({ page }) => {
      const m = MESSAGES[locale];
      await presetLook(page, locale, appearance);
      // Layla last opened Run 27 days ago, on the project's 11 February 2027: what fell due since is now overdue. That holds
      // Write the solution design document, due on 14 February and still late after the contract's journeys, which settle
      // Solution design accepted, due on 7 March, with the client's acceptance.
      await lastLookedAgo(USERS.layla.email, '27 days', 'run');
      await signInAs(page, USERS.layla.email, '/run');
      const moved = page.getByTestId('work-card').getByTestId('moved-run');
      await expect(moved).toHaveText(new RegExp(`^${m.since.moved.run.other!.split('{date}')[0]}${locale === 'ar' ? '11 فبراير 2027' : '11 February 2027'}`));
      await expectAccessible(page);
      await moved.click();
      const sheet = page.getByRole('dialog', { name: m.since.title });
      await expect(sheet.getByRole('list', { name: m.since.title })).toBeVisible();
      await expectAccessible(page);
      await sheet.getByRole('button', { name: m.since.markAll }).click();
      await expect(sheet.getByTestId('since-empty')).toHaveText(m.since.nothingNew);
      await page.keyboard.press('Escape');
      await expect(moved).toBeHidden();
    });
  }
});
