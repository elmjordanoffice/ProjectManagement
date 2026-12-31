import { expect, type Locator, type Page } from '@playwright/test';
import { messages, scheduleWords, type Locale, type Plural } from '@almodeer/i18n';
import { darkTile, whole } from './helpers';
import { exactly, show } from './plan-pages';

/**
 * What a shot waits for is said in the app's own words, taken from the same place the page takes them: a picture is then
 * of what the page says today, in either language, and a wait can't go on looking for words that no page has any more.
 */

/** The day of the demo, on which its pages are shot. */
export const DAY = '2027-03-10';

export const localeOf = (ar: boolean): Locale => (ar ? 'ar' : 'en');

/** The app's messages in the picture's language, with its locale for the pages that have words of their own. */
export const wordsOf = (ar: boolean) => ({ locale: localeOf(ar), m: messages(localeOf(ar)) });

/** Words of the app's as part of what a page says: whatever fills their gaps, with the spaces that hold a date or a count together. */
export const within = (words: string): RegExp =>
  new RegExp(
    words
      .split(/\{[^}]+\}/)
      // On the page a name in the other script stands in an element of its own; what a button is called has direction marks round it.
      .map((part) => exactly(part).replace(/\s/g, '\\s').replace(/[\u2066-\u2069]/g, '[\\u2066-\\u2069]?'))
      .join('.+'),
  );

/** The same as a sentence of its own, with nothing before or after it. */
export const like = (words: string): RegExp => new RegExp(`^${within(words).source}$`);

/** What a page says of a count, whatever the count is: `say` gives the words for each. */
export const anyCount = (say: (n: number) => string): RegExp => new RegExp([...new Set(Array.from({ length: 99 }, (_, i) => like(say(i + 1)).source))].join('|'));

/** Any of the forms that a count gives a sentence. */
export const forms = (words: Plural): RegExp => new RegExp(Object.values(words).map((form: string) => like(form).source).join('|'));

/** A full table by its name: a table where there is room for its columns, and a list on a phone. */
export const tableOf = (page: Page, name: string | RegExp): Locator => page.getByRole('main').getByRole('table', { name }).or(page.getByRole('main').getByRole('list', { name }));

/** Brings a part of the page to the top of the picture, below the bar along the top. */
export async function toTop(part: Locator): Promise<void> {
  await part.first().evaluate((el) => {
    (el as HTMLElement).style.scrollMarginTop = '96px';
    el.scrollIntoView({ block: 'start' });
  });
}

/** Today has said first what needs its reader, on its dark tile, and nothing on it is on its way. */
export async function todayReady(page: Page, ar: boolean): Promise<void> {
  await whole(page, wordsOf(ar).m.nav.spaces.today);
  await expect(darkTile(page).getByRole('heading', { level: 2 }).first()).toBeVisible();
}

/** The same for a day that has no dark tile: nothing is asked of its reader yet, and the page opens with what comes next. */
export async function quietToday(page: Page, ar: boolean): Promise<void> {
  await whole(page, wordsOf(ar).m.nav.spaces.today);
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('main').getByRole('heading', { level: 2 }).first()).toBeVisible();
  await expect(darkTile(page)).toHaveCount(0);
}

/** Opens one of the panels that the foot of Today leads to. */
export async function fromFoot(page: Page, ar: boolean, button: string, title = button): Promise<Locator> {
  await todayReady(page, ar);
  await page.getByRole('main').getByRole('button', { name: button, exact: true }).click();
  const panel = page.getByRole('dialog', { name: title });
  await expect(panel).toBeVisible();
  await expect(panel.getByTestId('loading')).toHaveCount(0);
  return panel;
}

/** A page, or a part of one, that is still on its way: its shape stands in its place. */
export const loads = (part: Page | Locator): Promise<void> => expect(part.getByTestId('loading').first()).toBeVisible({ timeout: 30_000 });

/** A page, or a part of one, that couldn't be read: it says so, with the way to try again. */
export async function notLoaded(part: Locator, ar: boolean): Promise<void> {
  const { common } = wordsOf(ar).m;
  await expect(part.getByRole('alert').filter({ hasText: common.errorTitle }).first()).toBeVisible({ timeout: 30_000 });
  await expect(part.getByRole('button', { name: common.retry, exact: true }).first()).toBeVisible();
}

/** The document that is late in every picture of the demo's Schedule. */
export const SDD = 'Write the solution design document';

export const phoneSized = (page: Page) => (page.viewportSize()?.width ?? 0) < 600;

/** The Schedule has drawn its tasks: on the timeline, or by date on a phone. */
export async function planReady(page: Page, ar: boolean) {
  await whole(page, wordsOf(ar).m.nav.plan);
  await expect(page.getByText(SDD).first()).toBeVisible();
}

/** Opens a task's panel over the Schedule: from its line on the timeline, or from its row by date on a phone. */
export async function openTaskPanel(page: Page, ar: boolean, task: string): Promise<Locator> {
  const w = scheduleWords(localeOf(ar), DAY);
  await planReady(page, ar);
  if (phoneSized(page)) {
    await show(page, w.byDate);
    const row = page.getByRole('main').getByRole('button', { name: new RegExp(exactly(task)) }).first();
    // What is done stands folded at the end of the list.
    const folded = page.getByRole('main').getByRole('button', { name: forms(w.phone.doneCount), expanded: false });
    await expect(row.or(folded).first()).toBeVisible();
    if (!(await row.isVisible())) await folded.click();
    await row.click();
  } else {
    await page.getByRole('list', { name: w.timeline }).getByRole('button', { name: new RegExp(`^${exactly(task)}\\. `) }).click();
  }
  return taskPanel(page, task);
}

/** A task's panel has said who has the task, when it lands and what waits on it. */
export async function taskPanel(page: Page, task: string): Promise<Locator> {
  const panel = page.getByRole('dialog', { name: new RegExp(`^${exactly(task)}$`) });
  await expect(panel.getByRole('heading', { level: 3 }).first()).toBeVisible();
  await expect(panel.getByTestId('loading')).toHaveCount(0);
  return panel;
}
