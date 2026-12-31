import { expect, test, type Browser, type Page } from '@playwright/test';
import { deputyDoneWords, reportPaperWords } from '@almodeer/i18n';
import { deputyGoesOn, deputyWaits, onTheProject } from './database-clock';
import { DEMO, USERS, answerTo, presetLook, setLook, signInAs, trpc } from './helpers';
import { approveHere, createReport, reportsSetUp, worded } from './report-delivery';

/**
 * A report while Deputy is still writing its opening words (docs/reports-and-sponsor.md section 12.3), as a manager meets it:
 * approving it as it reads, approving it just after the words have landed, what is said when the writing ends, in each of the
 * ways it can end, and a project that is archived meanwhile. The words are the HAND-WRITTEN answers of fixtures/demo-reports.ts.
 *
 * It runs last on the reports' own database (playwright.config.ts): it moves the project to its last stage, archives it, and
 * brings it back.
 */
// A journey goes through several people's pages, and Deputy looks for work every two seconds: two minutes for the whole of it.
test.describe.configure({ mode: 'serial', timeout: 120_000 });

const words = reportPaperWords('en');
const said = { en: deputyDoneWords('en').report, ar: deputyDoneWords('ar').report };
/** The paragraph a weekly status opens with once Deputy has written it, in the fixture's words. */
let opening = '';

interface Read {
  status: string;
  version: number;
  drafting: boolean;
  words: { en?: { summary: { text: string } | null } | null };
}
const read = (page: Page, id: string) => trpc<Read>(page.request, 'reports.get', { projectId: DEMO.project, id, locale: 'en' }, 'query');

/** Keeps everything the page announces from now on. */
const listen = (page: Page) =>
  page.evaluate(() => {
    const heard: string[] = [];
    Object.assign(window, { heard });
    new MutationObserver(() => {
      for (const line of document.querySelectorAll('[aria-live="polite"], [role="status"]')) if (line.textContent && heard.at(-1) !== line.textContent) heard.push(line.textContent);
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
const heard = (page: Page) => page.evaluate(() => (window as unknown as { heard: string[] }).heard.join(' | '));

async function open(browser: Browser, who: 'layla' | 'hana', id: string, locale: 'en' | 'ar' = 'en'): Promise<Page> {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await presetLook(page, locale, 'light');
  await signInAs(page, USERS[who].email, null);
  await setLook(page.request, locale, 'light');
  await page.goto(`/report/reports/${id}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await listen(page);
  return page;
}

/** A weekly status that Deputy has been asked to open, and hasn't yet. */
async function beingWritten(browser: Browser, by: 'layla' | 'hana' = 'layla'): Promise<string> {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS[by].email, null);
  await deputyWaits();
  const { id, drafting } = await createReport(page.request, 'weekly_status');
  expect(drafting).toBe(true);
  await ctx.close();
  return id;
}

/** Asks for the words from the draft that has none, and they come. */
async function askAgain(page: Page): Promise<void> {
  await deputyWaits();
  await page.getByRole('button', { name: words.note.ask, exact: true }).click();
  await expect(page.getByText(words.note.writing)).toBeVisible();
  await expect.poll(() => heard(page)).toContain(words.told.writing);
  expect(await heard(page)).not.toContain(said.en.written);
  await deputyGoesOn();
  await expect.poll(() => heard(page)).toContain(said.en.written);
  await expect(page.getByText(opening).first()).toBeVisible();
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(300_000);
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.layla.email, null);
  await reportsSetUp(page.request);
  const { id } = await createReport(page.request, 'weekly_status');
  await worded(page.request, id);
  opening = (await read(page, id)).words.en?.summary?.text ?? '';
  expect(opening).not.toBe('');
  await ctx.close();
});

test.afterAll(async ({ browser }) => {
  await deputyGoesOn();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.hana.email, null);
  await setLook(page.request, 'en', 'light');
  await ctx.close();
});

test('approved while Deputy writes, a report stays as it read, which is said before, and Deputy’s words come to nothing', async ({ browser }) => {
  const id = await beingWritten(browser);
  const page = await open(browser, 'layla', id);
  await expect(page.getByText(said.en.approve)).toBeVisible();
  await approveHere(page);
  await deputyGoesOn();
  await expect(async () => {
    // Asked for on another report later than this one, words that are there show that this one's turn has been.
    const { id: next } = await createReport(page.request, 'weekly_status');
    await worded(page.request, next);
    expect((await read(page, next)).words.en?.summary?.text).toBe(opening);
  }).toPass({ timeout: 60_000 });
  const now = await read(page, id);
  expect(now.status).toBe('approved');
  expect(now.words.en ?? null).toBeNull();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Download as PDF', exact: true })).toBeVisible();
  await expect(page.getByText(opening)).toHaveCount(0);
  // Opened again, it is a draft without them. Nothing says that Deputy couldn't: it was only too late.
  await trpc(page.request, 'reports.reopen', { id, version: now.version }, 'mutation');
  await page.reload();
  await expect(page.getByText(words.note.none)).toBeVisible();
  await expect(page.getByText(said.en.failed)).toHaveCount(0);
});

test('approved just after the words have landed, from a page that doesn’t show them yet, a report stays a draft and says why', async ({ browser }) => {
  const id = await beingWritten(browser);
  const page = await open(browser, 'layla', id);
  await expect(page.getByText(said.en.approve)).toBeVisible();
  const report = await answerTo(page, 'reports.get');
  report.hold();
  await deputyGoesOn();
  await worded(page.request, id);
  await expect(page.getByText(opening)).toHaveCount(0);
  await page.getByRole('button', { name: words.go.approve, exact: true }).click();
  report.serve();
  // Nobody has read those words, so they aren't approved with the rest.
  await expect(page.getByText('Someone else changed this report. Look at it again.')).toBeVisible();
  await expect(page.getByText(opening).first()).toBeVisible();
  expect((await read(page, id)).status).toBe('draft');
  await expect(page.getByText(said.en.approve)).toHaveCount(0);
  await approveHere(page);
  expect((await read(page, id)).status).toBe('approved');
});

test('the end of the writing is said to every manager who has the report open, each in their language', async ({ browser }) => {
  const id = await beingWritten(browser);
  const [layla, hana] = [await open(browser, 'layla', id), await open(browser, 'hana', id, 'ar')];
  expect(await heard(layla)).not.toContain(said.en.written);
  await deputyGoesOn();
  await expect.poll(() => heard(layla)).toContain(said.en.written);
  await expect.poll(() => heard(hana)).toContain(said.ar.written);
  await expect(layla.getByText(opening).first()).toBeVisible();
});

test('words that a manager writes meanwhile stay, and that is what is said when Deputy is through', async ({ browser }) => {
  const id = await beingWritten(browser);
  const page = await open(browser, 'layla', id);
  await page.getByRole('button', { name: words.note.write, exact: true }).click();
  const panel = page.getByRole('dialog', { name: words.words.title });
  await panel.getByRole('textbox', { name: words.words.summary }).fill('The design waits for one signature.');
  await panel.getByRole('button', { name: words.words.keep, exact: true }).click();
  await expect(panel).toBeHidden();
  await deputyGoesOn();
  await expect.poll(() => heard(page)).toContain(said.en.theirs);
  expect(await heard(page)).not.toContain(said.en.written);
  await expect(page.getByText('The design waits for one signature.')).toBeVisible();
  await expect(page.getByText(opening)).toHaveCount(0);
});

test('writing that comes to nothing is said as that: whoever asked for it was taken off the project meanwhile', async ({ browser }) => {
  const id = await beingWritten(browser, 'hana');
  const page = await open(browser, 'layla', id);
  await onTheProject(USERS.hana.email, false);
  try {
    await deputyGoesOn();
    await expect.poll(() => heard(page)).toContain(said.en.failed);
  } finally {
    await onTheProject(USERS.hana.email, true);
  }
  expect(await heard(page)).not.toContain(said.en.written);
  await expect(page.getByText(words.note.none)).toBeVisible();
  await askAgain(page);
});

test('a project archived while Deputy writes keeps its report as it is, and once it is restored the words can be asked for again', async ({ browser }) => {
  const id = await beingWritten(browser);
  const page = await open(browser, 'layla', id);
  await expect(page.getByText(said.en.approve)).toBeVisible();
  const stage = await trpc<{ stage: string; rowVersion: number }>(page.request, 'readiness.get', { projectId: DEMO.project }, 'query');
  await trpc(page.request, 'readiness.moveStage', { projectId: DEMO.project, stage: 'closing', rowVersion: stage.rowVersion }, 'mutation');
  const report = await answerTo(page, 'reports.get');
  report.hold();
  await trpc(page.request, 'archive.archive', { projectId: DEMO.project, note: 'The client has put the work on hold.' }, 'mutation');
  // The page as it was before that still offers to approve it.
  await page.getByRole('button', { name: words.go.approve, exact: true }).click();
  await expect(page.getByText('This project is archived. Nothing in it changes until it is restored.')).toBeVisible();
  report.serve();
  await deputyGoesOn();
  await page.reload();
  await expect(page.getByRole('status').filter({ hasText: 'Archived on' })).toBeVisible();
  await listen(page);
  // Nothing is offered that the server would refuse.
  for (const name of [words.go.approve, words.note.write, words.note.ask]) await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0);
  await expect(page.getByText(words.note.writing)).toHaveCount(0);
  // Long enough for Deputy to have looked for work twice.
  await page.waitForTimeout(5_000);
  const { status, words: kept } = await read(page, id);
  expect([status, kept.en ?? null]).toEqual(['draft', null]);
  expect(await heard(page)).not.toMatch(/Deputy/);

  const { guests } = await trpc<{ guests: { userId: string }[] }>(page.request, 'archive.restoreSheet', { projectId: DEMO.project }, 'query');
  await trpc(page.request, 'archive.restore', { projectId: DEMO.project, note: 'The work goes on.', guests: guests.map((g) => g.userId), managerId: null }, 'mutation');
  const { rowVersion } = await trpc<{ rowVersion: number }>(page.request, 'readiness.get', { projectId: DEMO.project }, 'query');
  await trpc(page.request, 'readiness.moveStage', { projectId: DEMO.project, stage: stage.stage, rowVersion }, 'mutation');
  await page.reload();
  await expect(page.getByText(words.note.none)).toBeVisible();
  await listen(page);
  await askAgain(page);
});
