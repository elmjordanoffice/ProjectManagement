import { expect, test } from '@playwright/test';
import { DEMO, USERS, expectAccessible, presetLook, setLanguage, signInAs, trpc, trpcStatus } from './helpers';
import { moveDay } from './wadi-ghaim';

/**
 * Journey F8, the private milestone review (docs/foresight.md section 1.2, items 26 to 31; section
 * 14.3). On 10 March 2027, Layla Haddad's Today leads, from under its lock, to a review of Project
 * kick-off, done on 21 January, and a second of Solution design accepted, whose date,
 * 7 March 2027, has passed with it not done. Layla opens the second: its sections are lists of records
 * with their dates, with no count, ratio or score; Layla writes a habit of their own and their own
 * words, and saves them; asks Deputy to suggest a habit, reads its hand-written suggestion with the facts
 * it rests on, and chooses it; and, on a 390-wide phone, pages through the review one section per
 * screen. Layla deletes the review of Project kick-off, and it is gone. Hana Aziz, the co-manager, has
 * no card, an empty list, no What Deputy did row of Layla's, and a refusal for Layla's review.
 */

const KICKOFF = /^Project kick-off Done on 21 January 2027/;
const DESIGN = /^Solution design accepted Not done by its date, 7 March 2027/;

test.describe.configure({ mode: 'serial' });

test('F8: Layla’s Today keeps the reviews under its lock and opens them, one for each milestone, and the review holds its lists', async ({ page }) => {
  await presetLook(page, 'en', 'light');
  await signInAs(page, USERS.layla.email, null);
  await moveDay(page.request, '2027-03-10');
  await setLanguage(page.request, 'en');
  await page.goto('/today');
  // Closed each time the page opens, for a screen that is shared: nothing on it says a review is there.
  const main = page.getByRole('main');
  await expect(main.getByRole('button', { name: 'Private to you', exact: true })).toBeVisible();
  await expect(main).not.toContainText(/private review/i);
  await main.getByRole('button', { name: 'Private to you', exact: true }).click();
  // Opening Today prepared them, and under the lock it says how many are still to read.
  await expect(main.getByText('2 to read', { exact: true })).toBeVisible();
  await main.getByRole('link', { name: /^Private reviews/ }).click();
  await expect(page).toHaveURL(/\/today\/review$/);
  await expect(page.getByRole('link', { name: KICKOFF })).toBeVisible();
  await page.getByRole('link', { name: DESIGN }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Your private review' })).toBeVisible();
  await expect(page.getByText('Only you can see this review.', { exact: false })).toBeVisible();
  await expect(main.getByRole('status')).toContainText('Solution design accepted was due on 7 March 2027 and is not done.');
  for (const section of ['Caught early', 'Caught late', 'How your decisions turned out', 'One habit to work on', 'Your own words']) {
    await expect(page.getByRole('heading', { name: section })).toBeVisible();
  }
  await expect(page.getByText('How do we run the client', { exact: false })).toBeVisible();
  await expect(page.getByText(/\d+ of \d+|caught early: \d|%/)).toHaveCount(0);
  // No export, print or share.
  await expect(page.getByRole('button', { name: /Export|Print|Share|Copy/ })).toHaveCount(0);
  await expectAccessible(page);
});

test('F8: Layla writes a habit and their own words, and they are kept', async ({ page }) => {
  await signInAs(page, USERS.layla.email, null);
  const [design] = await trpc<{ id: string; milestone: string }[]>(page.request, 'privateReview.list', { projectId: DEMO.project }, 'query');
  await page.goto(`/today/review/${design!.id}`);
  await page.getByRole('radio', { name: 'In your own words' }).click();
  await page.getByRole('textbox', { name: 'In your own words' }).fill('Ask the client for its review dates in writing.');
  await page.getByRole('textbox', { name: 'Your own words', exact: true }).fill('The design review started late because I waited for the full document.');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Saved')).toBeVisible();
  const saved = await trpc<{ habitOwn: string | null; ownWords: string | null }>(page.request, 'privateReview.get', { id: design!.id }, 'query');
  expect(saved).toMatchObject({ habitOwn: 'Ask the client for its review dates in writing.', ownWords: 'The design review started late because I waited for the full document.' });
});

test('F8: Suggest a habit asks Deputy once, shows its hand-written habit with the facts it rests on, and it is chosen like a habit of Layla’s own; What Deputy did shows it to Layla alone', async ({ page }) => {
  await signInAs(page, USERS.layla.email, null);
  const design = (await trpc<{ id: string; milestone: string }[]>(page.request, 'privateReview.list', { projectId: DEMO.project }, 'query')).find((r) => r.milestone === 'Solution design accepted')!;
  await page.goto(`/today/review/${design.id}`);
  const offer = page.getByTestId('habit-suggestion');
  await expect(offer).toContainText('It reads only those facts, never your own words.');
  await offer.getByRole('button', { name: 'Suggest a habit', exact: true }).click();
  await expect(offer.getByText('Deputy suggests', { exact: true })).toBeVisible({ timeout: 30_000 });
  const habit = 'Ask the client for word a week before each of their reviews ends.';
  await expect(offer.getByText(habit)).toBeVisible();
  // The records' names keep their own direction, so they are isolated in the sentence.
  await expect(offer).toContainText(/From this review: \u2068?Client review of the design\u2069? · \u2068?Solution design accepted/);
  await expect(offer.getByText('A demo suggestion, written by hand until Deputy is connected.')).toBeVisible();
  await page.getByRole('radio', { name: new RegExp(`^${habit.replace(/[.?]/g, '\\$&')} Suggested by Deputy`) }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Saved')).toBeVisible();
  expect(await trpc<{ habitOwn: string | null }>(page.request, 'privateReview.get', { id: design.id }, 'query')).toMatchObject({ habitOwn: habit });
  await expectAccessible(page);
  type Actions = { actions: { task: string; outcome: string | null; handWritten: boolean }[] };
  const mine = (await trpc<Actions>(page.request, 'deputy.actions', { projectId: DEMO.project }, 'query')).actions.filter((a) => a.task === 'suggest_habit');
  expect(mine.map((a) => [a.outcome, a.handWritten])).toEqual([['approved', true]]);
  await signInAs(page, USERS.hana.email, null);
  expect((await trpc<Actions>(page.request, 'deputy.actions', { projectId: DEMO.project }, 'query')).actions.filter((a) => a.task === 'suggest_habit')).toEqual([]);
});

test('F8: on a 390-wide phone the review is one section per screen, paged with Back and Next by keyboard, and says which section of how many', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const page = await ctx.newPage();
  await presetLook(page, 'en', 'light');
  await signInAs(page, USERS.layla.email, null);
  const design = (await trpc<{ id: string; milestone: string }[]>(page.request, 'privateReview.list', { projectId: DEMO.project }, 'query')).find((r) => r.milestone === 'Solution design accepted')!;
  await page.goto(`/today/review/${design.id}`);
  const position = page.getByTestId('review-position');
  await expect(position).toHaveText('Section 1 of 5');
  await expect(page.getByRole('heading', { name: 'One habit to work on' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Caught late' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Back:/ })).toHaveCount(0);
  // Next names the section it opens, and moves focus there, so a keyboard and a screen reader follow.
  const next = page.getByRole('button', { name: 'Next: Caught early' });
  await next.focus();
  await page.keyboard.press('Enter');
  await expect(position).toHaveText('Section 2 of 5');
  await expect(page.getByRole('heading', { name: 'Caught early' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe('Caught early');
  await page.getByRole('button', { name: 'Next: Caught late' }).click();
  await expect(position).toHaveText('Section 3 of 5');
  await expect(page.getByText('Client review of the design')).toBeVisible();
  await page.getByRole('button', { name: 'Back: Caught early' }).click();
  await expect(position).toHaveText('Section 2 of 5');
  for (const n of [3, 4, 5]) {
    await page.getByRole('button', { name: /^Next:/ }).click();
    await expect(position).toHaveText(`Section ${n} of 5`);
  }
  await expect(page.getByRole('heading', { name: 'Your own words' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Next:/ })).toHaveCount(0);
  await expectAccessible(page);
  await ctx.close();
});

test('F8: Hana sees no card and no review, and a direct call is refused', async ({ page }) => {
  await signInAs(page, USERS.layla.email, null);
  const reviews = await trpc<{ id: string }[]>(page.request, 'privateReview.list', { projectId: DEMO.project }, 'query');
  await signInAs(page, USERS.hana.email, '/today');
  await page.getByRole('main').getByRole('button', { name: 'Private to you', exact: true }).click();
  await page.getByRole('main').getByRole('link', { name: /^Private reviews/ }).click();
  await expect(page).toHaveURL(/\/today\/review$/);
  await expect(page.getByText('A review is prepared for you when a milestone is done, or its date passes with it not done.', { exact: true })).toBeVisible();
  await expect(page.getByRole('main').getByRole('link', { name: /Project kick-off|Solution design accepted/ })).toHaveCount(0);
  expect(await trpc<unknown[]>(page.request, 'privateReview.list', { projectId: DEMO.project }, 'query')).toEqual([]);
  for (const r of reviews) expect(await trpcStatus(page.request, 'privateReview.get', { id: r.id }, 'query')).toBe(404);
});

test('F8: Layla deletes the review of Project kick-off, and it is gone', async ({ page }) => {
  await signInAs(page, USERS.layla.email, null);
  const kickoff = (await trpc<{ id: string; milestone: string }[]>(page.request, 'privateReview.list', { projectId: DEMO.project }, 'query')).find((r) => r.milestone === 'Project kick-off')!;
  await page.goto(`/today/review/${kickoff.id}`);
  await page.getByRole('button', { name: 'Delete this review' }).click();
  await page.getByRole('menuitem', { name: 'Delete this review' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete this review', exact: true }).click();
  await expect(page).toHaveURL(/\/today$/);
  expect(await trpcStatus(page.request, 'privateReview.get', { id: kickoff.id }, 'query')).toBe(404);
});
