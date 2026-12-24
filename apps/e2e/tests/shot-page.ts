import { expect, type Locator, type Page } from '@playwright/test';
import { messages, type Locale, type Plural } from '@almodeer/i18n';
import { darkTile, whole } from './helpers';
import { exactly } from './plan-pages';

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
      .map((part) => exactly(part).replace(/\s/g, '\\s'))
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
