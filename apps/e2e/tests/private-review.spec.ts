import { expect, test } from '@playwright/test';
import { DEMO, USERS, expectAccessible, presetLook, setLanguage, signInAs, trpc, trpcStatus } from './helpers';
import { moveDay } from './wadi-ghaim';

/**
 * Journey F8, the private milestone review (docs/foresight.md section 1.2, items 26 to 31; section
 * 14.3). On 10 March 2027, Layla Haddad's Today shows, with a lock, "Your private review of Project
 * kick-off is ready. Only you can see it." and a second card for Solution design accepted, whose date,
 * 7 March 2027, has passed with it not done. Layla opens the second: its sections are lists of records
 * with their dates, with no count, ratio or score; Layla writes a habit of their own and their own
 * words, and saves them. Layla deletes the review of Project kick-off, and it is gone. Hana Aziz, the
 * co-manager, has no card, an empty list and a refusal for Layla's review.
 */

const KICKOFF = 'Your private review of Project kick-off is ready. Only you can see it.';
const DESIGN = 'Your private review of Solution design accepted is ready. Only you can see it.';

test.describe.configure({ mode: 'serial' });

test('F8: Layla’s Today shows a locked card for each review, and the review holds its lists', async ({ page }) => {
  await presetLook(page, 'en', 'light');
  await signInAs(page, USERS.layla.email, null);
  await moveDay(page.request, '2027-03-10');
  await setLanguage(page.request, 'en');
  await page.goto('/today');
  await expect(page.getByText(KICKOFF)).toBeVisible();
  await expect(page.getByText(DESIGN)).toBeVisible();
  await page.locator('div').filter({ hasText: DESIGN }).getByRole('button', { name: 'Open your review', exact: true }).last().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Your private review' })).toBeVisible();
  await expect(page.getByText('Only you can see this review.', { exact: false })).toBeVisible();
  await expect(page.getByRole('status')).toContainText('Solution design accepted passed its date of 7 March 2027.');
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
  await page.getByRole('textbox', { name: 'Your own words' }).fill('The design review started late because I waited for the full document.');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Saved')).toBeVisible();
  const saved = await trpc<{ habitOwn: string | null; ownWords: string | null }>(page.request, 'privateReview.get', { id: design!.id }, 'query');
  expect(saved).toMatchObject({ habitOwn: 'Ask the client for its review dates in writing.', ownWords: 'The design review started late because I waited for the full document.' });
});

test('F8: Hana sees no card and no review, and a direct call is refused', async ({ page }) => {
  await signInAs(page, USERS.layla.email, null);
  const reviews = await trpc<{ id: string }[]>(page.request, 'privateReview.list', { projectId: DEMO.project }, 'query');
  await signInAs(page, USERS.hana.email, '/today');
  await expect(page.getByText(/Your private review of/)).toHaveCount(0);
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
