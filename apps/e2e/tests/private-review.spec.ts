import { expect, test, type Page } from '@playwright/test';
import { DEMO, USERS, drawn, expectAccessible, expectDemo, notShared, presetLook, setLanguage, signInAs, trpc, trpcStatus, openPrivate } from './helpers';
import { moveDay } from './wadi-ghaim';

/**
 * Journey F8, the private milestone review (docs/foresight.md section 1.2, items 26 to 31; section
 * 14.3). On 10 March 2027 what is private to Layla Haddad at the foot of Today opens a review of Solution
 * design accepted, whose date, 7 March 2027, has passed with it not done, with another at its foot of
 * Project kick-off, reached on 21 January, 4 days after its date. The review says when the first sign of each
 * thing came against its own date, with no count of misses, ratio or score; Layla keeps their own words, a habit
 * they write, and one that Deputy suggests, each as it is given and each to be undone; the drawing keeps to the
 * width of a phone. Layla deletes the review of Project kick-off, and it is gone. Hana Aziz, the co-manager, has
 * no way to one, a page that isn't theirs, no What Deputy did row of Layla's, and a refusal for Layla's review.
 */

const DESIGN = 'Solution design accepted';
const KICKOFF = 'Project kick-off';
type Kept = { habitKey: string | null; habitOwn: string | null; ownWords: string | null };

const reviewOf = async (page: Page, milestone: string): Promise<string> =>
  (await trpc<{ id: string; milestone: string }[]>(page.request, 'privateReview.list', { projectId: DEMO.project }, 'query')).find((r) => r.milestone === milestone)!.id;
const kept = async (page: Page, id: string): Promise<Kept> => {
  const { habitKey, habitOwn, ownWords } = await trpc<Kept>(page.request, 'privateReview.get', { id }, 'query');
  return { habitKey, habitOwn, ownWords };
};

test.describe.configure({ mode: 'serial' });

test('F8: what is private to Layla opens the review that waits to be read, which says when the first sign of each thing came, and names nobody', async ({ page }) => {
  await presetLook(page, 'en', 'light');
  await signInAs(page, USERS.layla.email, null);
  await moveDay(page.request, '2027-03-10');
  await setLanguage(page.request, 'en');
  await page.goto('/today');
  // Closed each time the page opens, for a screen that is shared: nothing on it says a review is there.
  const main = page.getByRole('main');
  await expect(main.getByRole('button', { name: 'Private to you', exact: true })).toBeVisible();
  await expect(main).not.toContainText(/private review/i);
  const own = await openPrivate(page);
  // Opening Today prepared them, and the panel says how many are still to read.
  await expect(own.getByText('2 to read', { exact: true })).toBeVisible();
  await own.getByRole('link', { name: /^Private reviews/ }).click();
  await expect(page).toHaveURL(new RegExp(`/today/review/${await reviewOf(page, DESIGN)}$`));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(DESIGN);
  await expect(page.getByRole('heading', { level: 2, name: /^It passed its date\s*3 days ago$/ })).toBeVisible();
  await expect(main.getByText('Your review. Due 7 March, looking back to 21 January', { exact: true })).toBeVisible();
  await expect(main.getByText('Only you can see this', { exact: true })).toBeVisible();
  // One drawing of the first signs: a check-in of At risk 22 days after its date, and for each of the other four that no sign came and how late it is.
  await expect(page.getByRole('heading', { level: 2, name: 'When the first sign came' })).toBeVisible();
  await expect(
    main.getByRole('img', {
      name: /^When the first sign came\. UX design and clickable prototype, due 10 February: At risk, 4 March, 22 days after its date\. Write the solution design document, due 14 February: No sign, 24 days late\. .* Solution design accepted, due 7 March: No sign, 3 days late$/,
    }),
  ).toBeVisible();
  // Its foot: what was decided, and the other review, each a way on.
  await expect(main.getByRole('listitem').filter({ hasText: 'How do we run the client' })).toContainText('Decided 24 February');
  await expect(main.getByRole('listitem').filter({ hasText: drawn(KICKOFF) })).toContainText('Reached 21 January, 4 days after its date');
  // It names no one, scores nothing, and can't be exported, printed or shared.
  for (const person of [USERS.hana, USERS.yousef, USERS.omar, USERS.salma]) await expect(main).not.toContainText(person.name);
  await expect(main.getByText(/\d+ of \d+|\d%/)).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Export|Print|Share|Copy/ })).toHaveCount(0);
  await expectAccessible(page);
  // It was read, so one is left to read.
  await page.goto('/today');
  await expect((await openPrivate(page)).getByText('1 to read', { exact: true })).toBeVisible();
});

test('F8: Layla keeps their own words and a habit they write, each at once, and Undo takes either back', async ({ page }) => {
  await presetLook(page, 'en', 'light');
  await signInAs(page, USERS.layla.email, null);
  const id = await reviewOf(page, DESIGN);
  await page.goto(`/today/review/${id}`);
  const main = page.getByRole('main');
  const words = 'The design review started late because I waited for the full document.';
  const field = main.getByRole('textbox', { name: 'What would you do differently?' });
  // What is typed is still there after another page was opened over it.
  await field.fill(words);
  await main.getByRole('link', { name: 'Back to Today', exact: true }).click();
  await expect(page).toHaveURL(/\/today$/);
  await page.goBack();
  await expect(field).toHaveValue(words);
  await main.getByRole('button', { name: 'Save your words', exact: true }).click();
  await expect(main.getByText('Your words are saved', { exact: true })).toBeVisible();
  expect(await kept(page, id)).toEqual({ habitKey: null, habitOwn: null, ownWords: words });
  // A habit of the list is kept as it is chosen, and leaves the words alone.
  await main.getByRole('radio', { name: /^When the client owes us something, record it as a risk/ }).click();
  await expect(main.getByText('Saved. It will stand at the top of your next review.', { exact: true })).toBeVisible();
  await expect.poll(() => kept(page, id)).toEqual({ habitKey: 'raise_duty_as_risk', habitOwn: null, ownWords: words });
  // One of their own takes its place.
  await main.getByRole('radio', { name: 'One of your own', exact: true }).click();
  await main.getByRole('textbox', { name: 'Your own habit' }).fill('Ask the client for its review dates in writing.');
  await main.getByRole('button', { name: 'Save this habit', exact: true }).click();
  await expect.poll(() => kept(page, id)).toEqual({ habitKey: null, habitOwn: 'Ask the client for its review dates in writing.', ownWords: words });
  await main.getByRole('button', { name: 'Choose none', exact: true }).click();
  await expect.poll(() => kept(page, id)).toEqual({ habitKey: null, habitOwn: null, ownWords: words });
  // Undo of the words, long after, takes back the words alone, and gives them back to the field.
  await main.getByRole('button', { name: /^Undo/ }).click();
  await expect.poll(() => kept(page, id)).toEqual({ habitKey: null, habitOwn: null, ownWords: null });
  await expect(field).toHaveValue(words);
  await main.getByRole('button', { name: 'Save your words', exact: true }).click();
  await expect.poll(() => kept(page, id)).toEqual({ habitKey: null, habitOwn: null, ownWords: words });
});

test('F8: Deputy suggests one habit when asked, hand-written, with why and what it rests on, and it is chosen like the others; What Deputy did shows it to Layla alone', async ({ page }) => {
  await presetLook(page, 'en', 'light');
  await signInAs(page, USERS.layla.email, null);
  const id = await reviewOf(page, DESIGN);
  await page.goto(`/today/review/${id}`);
  const offer = page.getByTestId('habit-suggestion');
  await offer.getByRole('button', { name: 'Suggest one more', exact: true }).click();
  const habit = 'Ask the client for word a week before each of their reviews ends.';
  const choice = page.getByRole('radio', { name: new RegExp(`^Suggested by Deputy\\s*${habit.replace(/[.?]/g, '\\$&')}`) });
  await expect(choice).toBeVisible({ timeout: 30_000 });
  // What it rests on stands behind a press.
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'What it rests on', exact: true }).click();
  const rests = main.locator('#habit-rests');
  await expect(rests).toContainText('Client review of the design');
  await expect(rests).toContainText(DESIGN);
  await expectDemo(main);
  await choice.click();
  await expect(choice).toBeChecked();
  await expect.poll(async () => (await kept(page, id)).habitOwn).toBe(habit);
  await expectAccessible(page);
  type Actions = { actions: { task: string; outcome: string | null; handWritten: boolean }[] };
  const mine = (await trpc<Actions>(page.request, 'deputy.actions', { projectId: DEMO.project }, 'query')).actions.filter((a) => a.task === 'suggest_habit');
  expect(mine.map((a) => [a.outcome, a.handWritten])).toEqual([['approved', true]]);
  await signInAs(page, USERS.hana.email, null);
  expect((await trpc<Actions>(page.request, 'deputy.actions', { projectId: DEMO.project }, 'query')).actions.filter((a) => a.task === 'suggest_habit')).toEqual([]);
});

test('F8: on a 390-wide phone in Arabic the whole review reads down one page, and nothing on it is wider than the phone', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const page = await ctx.newPage();
  await presetLook(page, 'ar', 'light');
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'ar');
  await page.goto(`/today/review/${await reviewOf(page, DESIGN)}`);
  const main = page.getByRole('main');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(DESIGN);
  await expect(main.getByRole('heading', { level: 2, name: /^تجاوز موعده\s*قبل 3 أيام$/ })).toBeVisible();
  await expect(main.getByText('لا يرى هذه المراجعة أحد غيرك', { exact: true })).toBeVisible();
  for (const part of ['متى ظهرت أول إشارة', 'في المرة القادمة', 'نتائج قراراتك', 'مراجعاتك الأخرى']) await expect(main.getByRole('heading', { level: 2, name: part, exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await expectAccessible(page);
  await setLanguage(page.request, 'en');
  await ctx.close();
});

test('F8: Hana has no way to a review, the page is not theirs, and a direct call is refused', async ({ page }) => {
  await presetLook(page, 'en', 'light');
  await signInAs(page, USERS.layla.email, null);
  const reviews = await trpc<{ id: string }[]>(page.request, 'privateReview.list', { projectId: DEMO.project }, 'query');
  await signInAs(page, USERS.hana.email, '/today');
  const main = page.getByRole('main');
  await expect(main.getByRole('button', { name: 'Prepare another meeting', exact: true })).toBeVisible();
  await expect(main.getByRole('button', { name: 'Private to you', exact: true })).toHaveCount(0);
  await page.goto('/today/review');
  await expect(notShared(page)).toBeVisible();
  await expect(main).not.toContainText(DESIGN);
  expect(await trpc<unknown[]>(page.request, 'privateReview.list', { projectId: DEMO.project }, 'query')).toEqual([]);
  expect(await trpc<unknown>(page.request, 'privateReview.next', { projectId: DEMO.project }, 'query')).toBeNull();
  for (const r of reviews) expect(await trpcStatus(page.request, 'privateReview.get', { id: r.id }, 'query')).toBe(404);
  // A link to one of Layla's says to Hana what an address that never was says, so nothing tells that there is a review.
  const said: string[] = [];
  for (const id of [reviews[0]!.id, '01a2309e-0000-7000-8000-00000000dead']) {
    await page.goto(`/today/review/${id}`);
    await expect(notShared(page)).toBeVisible();
    said.push(await main.innerText());
  }
  expect(said[0]).toBe(said[1]);
  await expect(main.getByRole('link', { name: 'Today', exact: true })).toHaveAttribute('href', '/today');
});

test('F8: Layla deletes the review of Project kick-off, asked once, and it is gone', async ({ page }) => {
  await presetLook(page, 'en', 'light');
  await signInAs(page, USERS.layla.email, null);
  const id = await reviewOf(page, KICKOFF);
  await page.goto(`/today/review/${id}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(drawn(KICKOFF));
  await expect(page.getByRole('heading', { level: 2, name: /^It came\s*4 days late$/ })).toBeVisible();
  await page.getByRole('button', { name: 'More about this review', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Delete this review' }).click();
  const asks = page.getByRole('dialog', { name: /^Delete your review of .*Project kick-off/ });
  await expect(asks).toContainText('It can’t be brought back');
  await asks.getByRole('button', { name: 'Delete this review', exact: true }).click();
  await expect(page).toHaveURL(/\/today$/);
  expect(await trpcStatus(page.request, 'privateReview.get', { id }, 'query')).toBe(404);
});
