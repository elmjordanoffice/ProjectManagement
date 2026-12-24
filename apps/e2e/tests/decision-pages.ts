import { expect, type Locator, type Page } from '@playwright/test';

/** The day the tests' project stands at. */
const TODAY = '2027-03-10';

/** A decision's page, found by what the page says to the person who reads it. */

/** The question that is open, under the page's own first line. */
export const asked = (page: Page, question: string | RegExp): Locator => page.getByRole('main').getByRole('heading', { level: 2, name: question });

/** One of the options to choose from: side by side while they are short, a card each where there is more to say of them. */
export function option(page: Page, name: RegExp, label = 'What was decided?'): Locator {
  const main = page.getByRole('main');
  return main.getByRole('radiogroup', { name: label }).getByRole('radio', { name }).or(main.getByRole('group', { name: label }).getByRole('button', { name }));
}

/** Chooses a day on the days themselves, with the keys that move along them. */
export async function chooseDay(of: Page | Locator, label: string, iso: string): Promise<void> {
  const days = of.getByRole('slider', { name: label, exact: true });
  // The first of them is tomorrow.
  await days.press('Home');
  await expect(days).toHaveAttribute('aria-valuenow', '1');
  const ahead = (Date.parse(iso) - Date.parse(TODAY)) / 86_400_000;
  for (let week = 0; week < Math.floor((ahead - 1) / 7); week++) await days.press('PageUp');
  for (let day = 0; day < (ahead - 1) % 7; day++) await days.press('ArrowRight');
  await expect(days).toHaveAttribute('aria-valuenow', String(ahead));
}

/** Any day but the near ones that are offered by name. */
export async function anotherDay(of: Page | Locator, label: string, iso: string): Promise<void> {
  await of.getByRole('group', { name: label, exact: true }).first().getByRole('button', { name: /^Another day/ }).click();
  await chooseDay(of, label, iso);
}

/** What the page's More holds. */
export async function more(page: Page, what: string, name = 'More'): Promise<void> {
  await page.getByRole('main').getByRole('button', { name, exact: true }).click();
  await page.getByRole('menuitem', { name: what, exact: true }).click();
}
