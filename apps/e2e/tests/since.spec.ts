import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { ar, en, sinceLineText, type Locale } from '@almodeer/i18n';
import { DEMO, USERS, expectAccessible, planTasks, presetLook, signInAs, trpc } from './helpers';
import { askTheSponsor, forgetLastLook, lastLookedAgo, recordFirstStatus, shareWeeklyStatus, writeNote } from './since-database';

/**
 * Journey C12, "Since you last looked" (docs/reports-and-sponsor.md sections 13 and 18.3).
 *
 * The sponsor's list is block 6 of their home, which another track of step 3c builds; until it is
 * mounted there, Omar Saleh's part of the journey reads the list through the route the block will
 * call, `since.list` for the space `sponsor_home`. The weekly status shared with Omar, the question
 * asked of them and Layla Haddad's note are written as Layla through the database functions the
 * reports screens, the questions to the sponsor and the note box will call (since-database.ts).
 * Integration moves Omar's steps onto their home and those three onto their screens.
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
const WEEKLY = 'Weekly status, 10 March 2027';

/** Signs a request context in as someone, for the steps that go through the API. */
async function signedIn(request: APIRequestContext, email: string): Promise<APIRequestContext> {
  expect((await request.post('/api/auth/dev/sign-in', { data: { email } })).ok()).toBe(true);
  return request;
}

const omarsList = (request: APIRequestContext) => trpc<View>(request, 'since.list', { projectId: DEMO.project, space: 'sponsor_home' }, 'query');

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
  test('Omar’s list starts empty, then holds the weekly status, the question and the note until each is opened or marked seen', async ({ request, playwright }) => {
    // The status the note is written beside, as the rule records it on the seed's first read.
    await recordFirstStatus();
    await forgetLastLook(USERS.omar.email, 'sponsor_home');
    const omar = await signedIn(request, USERS.omar.email);
    const first = await omarsList(omar);
    expect([first.firstVisit, first.lines]).toEqual([true, []]);

    // Layla shares a weekly status with Omar, asks them a new question and writes a note.
    await shareWeeklyStatus(WEEKLY);
    await askTheSponsor(QUESTION, ['Load it now and check it again later', 'Wait for the specification']);
    await writeNote(NOTE);

    const next = await omarsList(omar);
    expect(next.firstVisit).toBe(false);
    expect(next.lines.map((l) => l.kind).sort()).toEqual(['note', 'question', 'shared']);
    expect(new Set(next.lines.map((l) => l.who))).toEqual(new Set([USERS.layla.name]));

    // Leaving and coming back still lists all three: a visit alone clears nothing.
    const again = await omarsList(omar);
    expect(again.lines.map((l) => l.id)).toEqual(next.lines.map((l) => l.id));

    // Opening one clears it; "Mark all as seen" clears the rest.
    const opened = next.lines.find((l) => l.kind === 'question')!;
    await trpc(omar, 'since.open', { projectId: DEMO.project, space: 'sponsor_home', lineId: opened.id, newest: next.newest }, 'mutation');
    const left = await omarsList(omar);
    expect(left.lines.map((l) => l.kind).sort()).toEqual(['note', 'shared']);
    await trpc(omar, 'since.markAll', { projectId: DEMO.project, space: 'sponsor_home', newest: left.newest }, 'mutation');
    const none = await omarsList(omar);
    expect([none.firstVisit, none.lines]).toEqual([false, []]);

    // Hana Aziz, the co-manager, reads the same note in their own list, written by Layla.
    const hana = await signedIn(await playwright.request.newContext({ baseURL: test.info().project.use.baseURL }), USERS.hana.email);
    await lastLookedAgo(USERS.hana.email, '1 hour');
    const hanas = await trpc<View>(hana, 'since.list', { projectId: DEMO.project, space: 'today' }, 'query');
    expect(hanas.lines.some((l) => l.kind === 'note')).toBe(true);
    await hana.dispose();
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
      // Hana last looked an hour ago: the comments, the weekly status Layla prepared and Layla's note are new to them.
      await lastLookedAgo(USERS.hana.email, '1 hour');
      await signInAs(page, USERS.hana.email, '/today');
      const block = await sinceOnToday(page, locale);
      const list = block.getByRole('list', { name: m.since.title });
      await expect(list.getByRole('button', { name: sinceLineText(locale, { kind: 'report_prepared', title: WEEKLY, scheduled: false }) })).toBeVisible();
      await expect(list.getByRole('button', { name: new RegExp(`^${m.since.lines.note.split('{body}')[0]!.trim()}`) })).toBeVisible();
      await expectAccessible(page);
      await block.getByRole('button', { name: m.since.markAll }).click();
      await expect(block.getByTestId('since-empty')).toHaveText(m.since.nothingNew);
      await expectAccessible(page);
    });

    test(`Run’s work bar says under its title what became overdue since the last look there, and opens it (${locale}, ${appearance})`, async ({ page }) => {
      const m = MESSAGES[locale];
      await presetLook(page, locale, appearance);
      // Layla last opened Run five days ago, on the project's 5 March 2027: what fell due since is now overdue.
      await lastLookedAgo(USERS.layla.email, '5 days', 'run');
      await signInAs(page, USERS.layla.email, '/run');
      const moved = page.getByTestId('work-card').getByTestId('moved-run');
      await expect(moved).toHaveText(new RegExp(`^${m.since.moved.run.other!.split('{date}')[0]}${locale === 'ar' ? '5 مارس 2027' : '5 March 2027'}`));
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
