import { expect, test, type Browser, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { DEMO, drawn, expectAccessible, expectDemo, expectPage, presetLook, searchField, signInAs, USERS } from './helpers';
import { ensureAskProject } from './ask-project';
import { onProject } from './new-projects';

/**
 * Step 3h-b's journeys H17 to H20, Ask (docs/knowledge-and-archive.md sections 18 and 21.3), with the
 * accessibility of search holding an answer, a refusal and nothing found. They run on a fresh
 * database with the demo and Qamar lab results app as its fixture plays it, after knowledge.spec.ts in
 * the Playwright project `knowledge`. Deputy answers from the hand-written fixtures Q1 to Q8
 * (apps/e2e/fixtures/demo-ask.ts). With Deputy off, no "Ask" is offered and search works as before:
 * the end-to-end server always runs with its fixtures, so apps/server/test/ask.test.ts proves that part.
 */
// A journey goes through several people's pages: two minutes for the whole of it. Each check keeps its own ten seconds.
test.describe.configure({ mode: 'serial', timeout: 120_000 });

const Q1 = 'How long did Qamar take to approve hosting?';
const Q3 = 'كم يوم عمل لدى قمر لإعادة شهادة القبول الموقَّعة؟';
const Q4 = 'What penalty applies if the app is late?';
const Q5 = 'When was the app due to go live?';
const Q6 = 'Who on the team is the slowest?';
const Q7 = 'Write the client an email about the delay.';
const Q8 = 'What do we know about scope disputes?';
const Q10 = 'When will the app most likely finish?';

const DEMO_MARK = 'Demo, written by hand';

let qlr = '';

async function open(browser: Browser, who: keyof typeof USERS, project: string): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await presetLook(page, 'en', 'light');
  await onProject(page, project);
  await signInAs(page, USERS[who].email, '/today');
  await expectPage(page, 'Today');
  return page;
}

/** Opens search, chooses the scope and types the words. */
async function search(page: Page, words: string, scope: 'This project' | 'All my projects') {
  await page.keyboard.press('Control+k');
  const field = searchField(page);
  await expect(field).toBeVisible();
  await page.getByRole('button', { name: scope, exact: true }).click();
  await field.fill(words);
}

/** Deputy's answer; or what Ask found, where nothing was found or a question was refused, which is worded by code and never called an answer. */
const PLACE = { answer: 'Deputy’s answer', outcome: 'What Ask found' } as const;
const placeOf = (page: Page, kind: keyof typeof PLACE) => page.getByRole('region', { name: PLACE[kind], exact: true });

/** Asks the words in the field and waits for the checked answer, or for what stands in its place. */
async function ask(page: Page, words: string, scope: 'This project' | 'All my projects', kind: keyof typeof PLACE = 'answer') {
  await search(page, words, scope);
  await page.getByRole('option', { name: `Ask Deputy: ${words}` }).click();
  const answer = placeOf(page, kind);
  await expect(answer).toBeVisible({ timeout: 20_000 });
  await expect(answer).not.toHaveAttribute('aria-busy', 'true', { timeout: 20_000 });
  return answer;
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(300_000);
  resetDatabase();
  const ctx = await browser.newContext();
  qlr = await ensureAskProject((await ctx.newPage()).request);
  await ctx.close();
});

test('H17: Hana asks across all her projects and reads each sentence over the quotes it rests on, each opening its source with the words marked; in Arabic, from clause 6.2’s English words', async ({ browser }) => {
  const page = await open(browser, 'hana', qlr);
  const answer = await ask(page, Q1, 'All my projects');
  // What was asked is answered first: how long it took, then what the contract allows.
  await expect(answer).toContainText(/The approval came seven weeks after the request\..*Clause 4\.1 of the agreement allows ten working days for it\./s);
  await expect(answer.getByText('“approve the hosting environment within ten working days”', { exact: true })).toBeVisible();
  await expect(answer.getByText('“approved the hosting environment seven weeks after our request”', { exact: true })).toBeVisible();
  // The count is of the sources the quotes come from, not of all Deputy read.
  await expect(page.getByText('2 sources you can read. Deputy can be wrong.')).toBeVisible();
  await expectDemo(answer);
  await expectAccessible(page);
  // What an answer holds opens over search, and Escape closes that alone.
  const more = answer.getByRole('button', { name: 'More for this question', exact: true });
  await more.click();
  await page.getByRole('menuitem', { name: 'Delete from my history', exact: true }).click({ trial: true });
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menuitem')).toHaveCount(0);
  await expect(more).toBeFocused();
  // The clause opens the agreement at clause 4.1, the quoted words marked.
  await answer.getByRole('link', { name: /^Quoted from Clause 4\.1/ }).click();
  await expect(page).toHaveURL(/\/plan\/documents\/.+passage=.+quote=approve/);
  const clause = page.getByText(/^The Customer shall approve the hosting environment/);
  await expect(clause).toBeInViewport();
  await expect.poll(async () => (await clause.locator('[role="mark"]').allTextContents()).join('').replace(/\s/g, ' ')).toBe('approve the hosting environment within ten working days');

  // In Arabic, the answer is in Arabic, citing the English clause.
  const again = await ask(page, Q3, 'All my projects');
  await expect(again.getByText('يمنح البند 6.2 قمر عشرة أيام عمل من كل تسليم لإعادة شهادة القبول الموقَّعة.')).toBeVisible();
  await expect(again.getByText('“return the signed acceptance certificate within ten working days of each delivery”', { exact: true })).toBeVisible();
  await page.context().close();
});

test('H18: where Deputy gives no answer, the lines the search Ask ran found lead, and a sentence whose quote is not in its clause is dropped: "Kept 1, dropped 1"', async ({ browser }) => {
  const page = await open(browser, 'hana', qlr);
  const nothing = await ask(page, Q4, 'All my projects', 'outcome');
  await expect(nothing.getByText('Deputy didn’t answer, but these lines match')).toBeVisible();
  // It never says that there is nothing, over what it found, and nobody is asked whether that helped: it isn't Deputy's.
  await expect(page.getByText('Nothing in the records you can read supports an answer.')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'It helped' })).toHaveCount(0);
  // The mark of an answer written by hand for the demo stands over an answer only.
  await expect(page.getByRole('button', { name: DEMO_MARK })).toHaveCount(0);
  // Beneath it, the results of the search Ask ran with Deputy's terms ("penalty", "late delivery"…), which the question's own words do not find.
  await expect(page.getByRole('option').filter({ hasText: 'Penalties under this clause shall not exceed 10% of the total fee.' })).toBeVisible();
  await expectAccessible(page);
  await page.keyboard.press('Escape');
  const dropped = await ask(page, Q5, 'All my projects');
  await expect(dropped.getByText('Clause 4.3 has the Supplier deliver the lab results app to Qamar’s patients by 30 September 2026.')).toBeVisible();
  await expect(page.getByText(/Kept 1, dropped 1/)).toBeVisible();
  await expect(dropped.getByText(drawn('The go-live was then due by 30 October 2026.'))).toHaveCount(0);
  await page.context().close();
});

test('H19: Ask refuses to compare or rate people, to draft, and to say what the records don’t hold, in the words code writes', async ({ browser }) => {
  const page = await open(browser, 'layla', DEMO.project);
  const person = await ask(page, Q6, 'This project', 'outcome');
  await expect(person.getByText('Almodeer doesn’t compare people')).toBeVisible();
  await expect(page.getByRole('button', { name: DEMO_MARK })).toHaveCount(0);
  await expectAccessible(page);
  await page.keyboard.press('Escape');
  const draft = await ask(page, Q7, 'This project', 'outcome');
  await expect(draft.getByText('Deputy drafts mail on the page it is sent from')).toBeVisible();
  await draft.getByRole('link', { name: 'Not heard yet' }).click();
  // It leads to the page, and search goes from over it.
  await expect(searchField(page)).toHaveCount(0);
  await expectPage(page, 'Not heard yet');
  // What the records don't hold: why there is no answer, and the page that says it.
  const outside = await ask(page, Q10, 'This project', 'outcome');
  await expect(outside.getByText('Deputy answers from the records only')).toBeVisible();
  await expect(outside.getByText(/^The likely finish is on .*\.$/)).toBeVisible();
  await outside.getByRole('link').click();
  await expect(searchField(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/report\/health$/);
  await page.context().close();
  // A finished project has no likely finish left, so the same question is told the day it was done.
  const hana = await open(browser, 'hana', qlr);
  await expect((await ask(hana, Q10, 'This project', 'outcome')).getByText(/^Finished on \d+\s\w+\s202\d/)).toBeVisible();
  await hana.context().close();
});

test('H20: never more than the asker: Layla’s answer cites the organisation’s copy of the lesson alone, Yousef’s question on scope disputes finds clauses of the agreement and nothing else, Salma is offered no Ask, and Hana’s recent questions are hers alone', async ({ browser }) => {
  const layla = await open(browser, 'layla', DEMO.project);
  const q2 = await ask(layla, Q1, 'All my projects');
  await expect(q2.getByText('The approval came seven weeks after the request.')).toBeVisible();
  await expect(q2.getByText(/Clause 4\.1/)).toHaveCount(0);
  await expect(q2.getByRole('link', { name: /^Quoted from Lesson · Hosting approval took seven weeks/ })).toBeVisible();
  await layla.keyboard.press('Escape');
  // Layla's recent questions hold her own, and none of Hana's.
  await layla.keyboard.press('Control+k');
  await expect(layla.locator('[id^="palette-question-"]').filter({ hasText: Q6 })).toHaveCount(1);
  await expect(layla.locator('[id^="palette-question-"]').filter({ hasText: Q4 })).toHaveCount(0);
  await layla.context().close();

  const yousef = await open(browser, 'yousef', DEMO.project);
  const q8 = await ask(yousef, Q8, 'This project', 'outcome');
  // Deputy has no answer from what he may read, so the lines that match lead (H18), and each is of a document. The managers' risk that
  // would answer it stands nowhere in his search; that Layla's holds it is proved on the server (ask.test.ts, "never more than the asker").
  await expect(q8.getByText('Deputy didn’t answer, but these lines match')).toBeVisible();
  const found = yousef.getByRole('listbox', { name: 'Results' });
  await found.getByRole('option', { name: /^\d+ more passages$/ }).click();
  const [all, ofDocuments] = [found.getByRole('option'), found.getByRole('group', { name: 'In the documents' }).getByRole('option')];
  await expect(ofDocuments.filter({ hasText: 'Services agreement: Qamar patient portal' })).not.toHaveCount(0);
  expect(await all.count()).toBe(await ofDocuments.count());
  await expect(yousef.getByRole('dialog', { name: 'Search' })).not.toContainText(/because Annex A is missing/);
  await yousef.context().close();

  const salma = await open(browser, 'salma', DEMO.project);
  await salma.keyboard.press('Control+k');
  await searchField(salma).fill('hosting');
  await expect(salma.getByRole('option').first()).toBeVisible();
  await expect(salma.getByRole('option', { name: /^Ask Deputy/ })).toHaveCount(0);
  await salma.context().close();

  const hana = await open(browser, 'hana', qlr);
  await hana.keyboard.press('Control+k');
  // The last three are offered, and the rest on asking for them.
  await hana.getByRole('group', { name: 'Your last questions' }).getByRole('option', { name: 'Show 2 more' }).click();
  const mine = hana.locator('[id^="palette-question-"]');
  for (const q of [Q1, Q3, Q4, Q5, Q10]) await expect(mine.filter({ hasText: q }).first()).toBeVisible();
  await expect(mine.filter({ hasText: Q6 })).toHaveCount(0);
  // One opens its answer again.
  await mine.filter({ hasText: Q4 }).first().click();
  await expect(placeOf(hana, 'outcome').getByText('Deputy didn’t answer, but these lines match')).toBeVisible();
  await hana.context().close();
});
