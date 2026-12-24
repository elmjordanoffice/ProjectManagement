import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { ar, en, sinceLineText, type Locale } from '@almodeer/i18n';
import { asked } from './decision-pages';
import { forgetLastLook, lastLookedAgo } from './database-clock';
import { DEMO, USERS, expectAccessible, expectPage, mainNav, openSpace, planTasks, presetLook, setLanguage, signInAs, signedIn, trpc, tile, heading } from './helpers';
import { approveOnPage, markSentOnPage, prepareOnPage } from './report-delivery';

/**
 * Journey C12, "Since you last looked" (docs/reports-and-sponsor.md sections 13 and 18.3).
 *
 * Omar Saleh's part runs on their Today, where the newest lines stand on the page and all of them in a panel, and on the
 * managers' preview of it. Layla Haddad prepares a weekly status for the sponsor from Reports, approves it and marks it sent
 * to Omar, ticking the sponsor to read it in the app; writes a new question down on Run → Decisions,
 * asked of Omar; and writes the note through the note's own route.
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

const OPTIONS = ['Load it now and check it again later', 'Wait for the specification'];

/** Layla writes the question down on Run → Decisions, asked of Omar, who is to choose between two options. */
async function askOmar(browser: Browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await presetLook(page, 'en', 'light');
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'en');
  await page.goto('/run/decisions');
  await expectPage(page, 'Decisions');
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'A question to decide', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'A question to decide' });
  await sheet.getByRole('textbox', { name: 'What has to be decided?' }).fill(QUESTION);
  await sheet.getByRole('textbox', { name: 'The first option' }).fill(OPTIONS[0]!);
  await sheet.getByRole('textbox', { name: 'The second option' }).fill(OPTIONS[1]!);
  await sheet.getByRole('group', { name: 'Who decides?' }).getByRole('button', { name: USERS.omar.name }).click();
  await expect(sheet.getByRole('group', { name: 'What is asked' }).getByRole('button', { name: /^Choose/ })).toHaveAttribute('aria-pressed', 'true');
  // The project manager's own press asks him: nothing of it reaches him before it.
  await sheet.getByRole('button', { name: 'Add it and ask Omar', exact: true }).click();
  await expect(asked(page, QUESTION)).toBeVisible();
  await expect(main.getByText(`With ${USERS.omar.name}`, { exact: true })).toBeVisible();
  await expect(main.getByText(/^Your question, since /)).toBeVisible();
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
    const onPage = tile(page, m.since.title);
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
    await expectPage(page, m.nav.spaces.plan);
    await page.goto('/sponsor');
    panel = await openSince(page);
    await expect(linesOf(panel)).toHaveCount(3);

    // The question opens where Omar answers it, on this page, and its line clears.
    await asked(panel).click();
    await expect(panel).toBeHidden();
    await expect(page.getByRole('main').getByRole('heading', { name: QUESTION })).toBeInViewport();
    await expect(asked(onPage)).toBeHidden();
    panel = await openSince(page);
    await expect(linesOf(panel)).toHaveCount(2);

    // A line about a report opens the report's own page, and has left the list when Omar comes back.
    await shared(panel).click();
    await expect(page).toHaveURL(/\/report\/reports\/[^/]+$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Weekly status');
    await page.goto('/sponsor');
    panel = await openSince(page);
    await expect(shared(panel)).toHaveCount(0);
    await expect(linesOf(panel)).toHaveCount(1);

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
    await expect(heading(page, 'What the sponsor sees')).toBeVisible();
    await expect(tile(page, 'The contract’s other dates')).toBeVisible();
    await expect(tile(page, m.since.title)).toHaveCount(0);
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
        await expectPage(page, m.nav.spaces.plan);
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
      let panel = await openSince(page, locale);
      const list = panel.getByRole('list');
      const prepared = list.getByRole('button', { name: onToday(sinceLineText(locale, { kind: 'report_prepared', title: WEEKLY, scheduled: false })) });
      await expect(prepared.first()).toBeVisible();
      await expect(list.getByRole('button', { name: new RegExp(`^${m.since.lines.note.split('{body}')[0]!.trim()}`) })).toBeVisible();
      await expectAccessible(page);
      // From a project's own Today a line leads to the page it is about, and only then leaves the list.
      const before = await prepared.count();
      await prepared.first().click();
      await expect(page).toHaveURL(/\/report\/reports\/[^/]+$/);
      await expect(page.getByRole('heading', { level: 1 })).toContainText(m.reporting.reportKinds.weekly_status);
      await page.goto('/today');
      panel = await openSince(page, locale);
      await expect(prepared).toHaveCount(before - 1);
      await panel.getByRole('button', { name: m.since.markAll }).click();
      await expect(panel.getByText(m.since.nothingNew, { exact: true })).toBeVisible();
      await expectAccessible(page);
    });

    test(`Run’s home says at its head what became late since the last look there, and opens it (${locale}, ${appearance})`, async ({ page }) => {
      const m = MESSAGES[locale];
      await presetLook(page, locale, appearance);
      // Layla last opened Run 27 days ago, on the project's 11 February 2027: what fell due since is now overdue. That holds
      // Write the solution design document, due on 14 February and still late after the contract's journeys, which settle
      // Solution design accepted, due on 7 March, with the client's acceptance.
      await lastLookedAgo(USERS.layla.email, '27 days', 'run');
      await signInAs(page, USERS.layla.email, '/run');
      const moved = page.getByRole('main').getByRole('button', { name: locale === 'ar' ? /^تأخّر.* منذ 11 فبراير$/ : /more late since 11 Feb$/ });
      await expect(moved).toBeVisible();
      await expectAccessible(page);
      await moved.click();
      const sheet = page.getByRole('dialog', { name: m.since.title });
      await expect(sheet.getByRole('list', { name: m.since.title })).toBeVisible();
      await expectAccessible(page);
      await sheet.getByRole('button', { name: m.since.markAll }).click();
      await expect(sheet).toBeHidden();
      await expect(moved).toBeHidden();
    });
  }
});
