import { expect, test, type APIRequestContext, type Browser, type Locator, type Page } from '@playwright/test';
import { ar, en, sinceLineText, type Locale } from '@almodeer/i18n';
import { forgetLastLook, lastLookedAgo } from './database-clock';
import { DEMO, USERS, expectAccessible, expectPage, mainNav, openSpace, planTasks, presetLook, setLanguage, signInAs, trpc } from './helpers';
import { approveOnPage, markSentOnPage, prepareOnPage } from './report-delivery';

/**
 * Journey C12, "Since you last looked" (docs/reports-and-sponsor.md sections 13 and 18.3).
 *
 * Omar Saleh's part runs on their Today, where the newest lines stand on the page and all of them in a panel, and on the
 * managers' preview of it. Layla Haddad prepares a weekly status for the sponsor from Reports, approves it and marks it sent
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
  await expect(ask).toContainText(`Prepared for ${USERS.omar.name} to decide. ${USERS.omar.name} sees nothing of it until the project manager asks.`);
  await ask.getByRole('button', { name: `Ask ${USERS.omar.name}`, exact: true }).click();
  await expect(ask).toContainText(`${USERS.layla.name} asked ${USERS.omar.name} to decide this.`);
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
  await markSentOnPage(page, [{ name: USERS.omar.name, party: 'Sarab Systems' }], ['The sponsor']);
  await ctx.close();
}

/** All that changed since the reader last looked, opened from their Today. */
async function openSince(page: Page, locale: Locale = 'en') {
  const m = MESSAGES[locale];
  await expectPage(page, m.nav.spaces.today);
  const words = locale === 'ar' ? /^(ما تغيّر منذ آخر زيارة|كل ما تغيّر)$/ : /^(What changed since you last looked|All that changed)$/;
  await page.getByRole('main').getByRole('button', { name: words }).click();
  const panel = page.getByRole('dialog', { name: locale === 'ar' ? 'ما تغيّر منذ آخر زيارة' : 'What changed since you last looked' });
  await expect(panel).toBeVisible();
  return panel;
}

/** The lines of that panel. */
const linesOf = (panel: Locator) => panel.getByRole('list').getByRole('listitem');

/** What Today writes for a line. The marks that hold a name's direction are the browser's own there, so none stand in the words. */
const onToday = (words: string) => words.replace(/[\u2066-\u2069]/g, '');

test.describe('C12, since you last looked', () => {
  test('Omar’s list on their Today starts empty, then holds the weekly status, the question and the note until each is opened or marked seen', async ({ page, browser, playwright }) => {
    // A report prepared, approved and sent, and a question recorded and asked, in Layla's own browser.
    test.setTimeout(240_000);
    const m = MESSAGES.en;
    await presetLook(page, 'en', 'light');
    await forgetLastLook(USERS.omar.email, 'sponsor_home');
    await signInAs(page, USERS.omar.email, null);
    await setLanguage(page.request, 'en');
    await page.goto('/sponsor');
    let panel = await openSince(page);
    await expect(panel.getByText(m.since.firstVisit, { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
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

    const shared = (within: Page | Locator) => within.getByRole('button', { name: sinceLineText('en', { kind: 'shared', title: WEEKLY }) });
    const asked = (within: Page | Locator) => within.getByRole('button', { name: sinceLineText('en', { kind: 'question', asks: 'decide', question: QUESTION }) });
    const noted = (within: Page | Locator) => within.getByRole('button', { name: sinceLineText('en', { kind: 'note', body: NOTE }) });
    await page.goto('/sponsor');
    // The three stand on the page itself, and in the panel that holds all that changed.
    const onPage = page.getByRole('region', { name: m.since.title });
    for (const line of [shared, asked, noted]) await expect(line(onPage)).toBeVisible();
    panel = await openSince(page);
    for (const line of [shared, asked, noted]) {
      await expect(line(panel)).toBeVisible();
      // Beneath each, who made the change: Layla.
      await expect(linesOf(panel).filter({ has: line(page) })).toContainText(USERS.layla.name);
    }
    await expect(linesOf(panel)).toHaveCount(3);
    await expectAccessible(page);

    // Leaving the page and coming back still lists all three: a visit alone clears nothing.
    await page.goto('/plan');
    await expect(page.getByRole('heading', { level: 1, name: m.nav.spaces.plan })).toBeVisible();
    await page.goto('/sponsor');
    panel = await openSince(page);
    await expect(linesOf(panel)).toHaveCount(3);

    // The question opens where Omar answers it, on this page, and its line clears.
    await asked(panel).click();
    await expect(panel).toBeHidden();
    await expect(page.getByRole('region', { name: QUESTION })).toBeInViewport();
    await expect(asked(onPage)).toBeHidden();
    panel = await openSince(page);
    await expect(linesOf(panel)).toHaveCount(2);

    // "Mark all as seen" clears the rest, and it stays cleared.
    await panel.getByRole('button', { name: m.since.markAll }).click();
    await expect(panel.getByText(m.since.nothingNew, { exact: true })).toBeVisible();
    await page.reload();
    panel = await openSince(page);
    await expect(panel.getByText(m.since.nothingNew, { exact: true })).toBeVisible();
    await expect(onPage).toHaveCount(0);
    await expectAccessible(page);
    await page.keyboard.press('Escape');

    // Omar's Report now offers Reports, holding that weekly status, and keeps offering it from now on.
    await openSpace(page, 'Report');
    await mainNav(page).getByRole('link', { name: 'Reports', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: '1 report for you' })).toBeVisible();
    await expect(page.getByRole('main').getByRole('heading', { name: 'Weekly status', exact: true })).toBeVisible();
    // Beside its name, and on the picture of its first page before it.
    await expect(page.getByRole('main').getByText(/^4\sMarch to 10\sMarch$/).last()).toBeVisible();

    // Hana Aziz, the co-manager, reads the same note in their own list, written by Layla.
    const hana = await signedIn(await playwright.request.newContext({ baseURL: test.info().project.use.baseURL }), USERS.hana.email);
    await lastLookedAgo(USERS.hana.email, '1 hour');
    const hanas = await trpc<View>(hana, 'since.list', { projectId: DEMO.project, space: 'today' }, 'query');
    expect(hanas.lines.some((l) => l.kind === 'note')).toBe(true);
    await hana.dispose();
  });

  test('the managers’ preview of the sponsor’s page lists nobody’s changes: the sponsor’s are theirs, and the manager’s stand on their own Today', async ({ page }) => {
    const m = MESSAGES.en;
    await presetLook(page, 'en', 'light');
    await lastLookedAgo(USERS.layla.email, '1 hour', 'sponsor_home');
    await signInAs(page, USERS.layla.email, null);
    await setLanguage(page.request, 'en');
    await page.goto('/report/sponsor');
    await expect(page.getByText('As the sponsor sees it', { exact: true })).toBeVisible();
    await expect(page.getByRole('region', { name: 'The contract’s other dates' })).toBeVisible();
    await expect(page.getByRole('region', { name: m.since.title })).toHaveCount(0);
    await expect(page.getByRole('button', { name: sinceLineText('en', { kind: 'question', asks: 'decide', question: QUESTION }) })).toHaveCount(0);
    await expectAccessible(page);
    // What fell due in the 27 days since Layla last opened their own Today is on the list there.
    await lastLookedAgo(USERS.layla.email, '27 days');
    await page.goto('/today');
    await expect(linesOf(await openSince(page)).first()).toBeVisible();
  });

  test('a first visit to Today starts the list, whether or not it is opened', async ({ page, playwright }) => {
    await presetLook(page, 'en', 'light');
    await forgetLastLook(USERS.yousef.email);
    const visited = page.waitForResponse((answer) => answer.url().includes('since.list') && answer.ok());
    await signInAs(page, USERS.yousef.email, '/today');
    await setLanguage(page.request, 'en');
    await visited;

    // Weeks may pass before Yousef opens it: what happened meanwhile is in it.
    const layla = await signedIn(await playwright.request.newContext({ baseURL: test.info().project.use.baseURL }), USERS.layla.email);
    const sdd = (await planTasks(layla)).get(SDD)!;
    await trpc(layla, 'tasks.addComment', { taskId: sdd.id, body: 'The date depends on the client’s test plan.', files: [] }, 'mutation');
    await layla.dispose();
    await page.reload();
    await expect(linesOf(await openSince(page)).filter({ hasText: `New comment on ${SDD}.` })).toHaveCount(1);
  });

  for (const locale of ['en', 'ar'] as const) {
    for (const appearance of ['light', 'dark'] as const) {
      test(`Yousef’s Today shows Layla’s new comment on their task, which clears when opened (${locale}, ${appearance})`, async ({ page, playwright }) => {
        const m = MESSAGES[locale];
        await presetLook(page, locale, appearance);
        await forgetLastLook(USERS.yousef.email);

        // The first visit: nothing yet.
        await signInAs(page, USERS.yousef.email, '/today');
        let panel = await openSince(page, locale);
        await expect(panel.getByText(m.since.firstVisit, { exact: true })).toBeVisible();
        await expectAccessible(page);

        // Layla comments on Yousef's task through the task's own route.
        const layla = await signedIn(await playwright.request.newContext({ baseURL: test.info().project.use.baseURL }), USERS.layla.email);
        const sdd = (await planTasks(layla)).get(SDD)!;
        await trpc(layla, 'tasks.addComment', { taskId: sdd.id, body: 'Section 5 is next, once the interface specification arrives.', files: [] }, 'mutation');
        await layla.dispose();

        const words = onToday(sinceLineText(locale, { kind: 'task_comment', task: SDD }));
        const line = () => panel.getByRole('button', { name: words, exact: true });
        await page.reload();
        panel = await openSince(page, locale);
        await expect(line()).toBeVisible();
        // Beneath it, who made the change and when.
        await expect(linesOf(panel).filter({ has: page.getByRole('button', { name: words, exact: true }) })).toContainText(USERS.layla.name);
        await expectAccessible(page);

        // Leaving Today and coming back still lists it.
        await page.goto('/plan');
        await expect(page.getByRole('heading', { level: 1, name: m.nav.spaces.plan })).toBeVisible();
        await page.goto('/today');
        panel = await openSince(page, locale);
        await expect(line()).toBeVisible();

        // Opening it opens the task, and the line clears.
        await line().click();
        await expect(page.getByRole('dialog', { name: SDD })).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog', { name: SDD })).toBeHidden();
        panel = await openSince(page, locale);
        await expect(panel.getByText(m.since.nothingNew, { exact: true })).toBeVisible();
        await page.reload();
        panel = await openSince(page, locale);
        await expect(panel.getByText(m.since.nothingNew, { exact: true })).toBeVisible();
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
      const panel = await openSince(page, locale);
      const list = panel.getByRole('list');
      await expect(list.getByRole('button', { name: onToday(sinceLineText(locale, { kind: 'report_prepared', title: WEEKLY, scheduled: false })) }).first()).toBeVisible();
      await expect(list.getByRole('button', { name: new RegExp(`^${m.since.lines.note.split('{body}')[0]!.trim()}`) })).toBeVisible();
      await expectAccessible(page);
      await panel.getByRole('button', { name: m.since.markAll }).click();
      await expect(panel.getByText(m.since.nothingNew, { exact: true })).toBeVisible();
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
