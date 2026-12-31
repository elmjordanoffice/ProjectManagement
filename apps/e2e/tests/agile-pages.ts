import type { Locator, Page } from '@playwright/test';
import { exactly } from './plan-pages';
import { fromMenu } from './helpers';

/** Work in sprints and in flow, as the journeys find their way in it: a group of the backlog, an item's row or card, its menu, and what the page says at its foot. */

const main = (page: Page): Locator => page.getByRole('main');

/** Words of ours with the spaces that never break in them, which a page holds so that a figure stays beside its word. */
export const spaced = (words: string): RegExp => new RegExp(exactly(words).replace(/ /g, '\\s'));
const whole = (words: string): RegExp => new RegExp(`^${spaced(words).source}$`);

/** The rows of a group of the backlog, or of a list by its name. */
export const rowsIn = (page: Page, name: string): Locator => page.getByRole('group', { name, exact: true }).getByRole('listitem');
export const listed = (page: Page, name: string): Locator => page.getByRole('list', { name, exact: true }).getByRole('listitem');

/** The button that opens an item: its name, and in a row what stands under it. */
export const opens = (within: Page | Locator, name: string): Locator => within.getByRole('button', { name: new RegExp(`^${exactly(name)}(\\s|$)`) }).first();

/** Chooses a way from the menu of a row of the backlog. */
export async function doTo(page: Page, name: string, way: string): Promise<void> {
  await page.getByRole('button', { name: `What to do with ${name}`, exact: true }).click();
  await fromMenu(page.getByRole('menuitem', { name: whole(way) }));
}

/** Moves a card to a column by its menu. */
export async function moveTo(page: Page, name: string, column: string): Promise<void> {
  await page.getByRole('button', { name: `Move ${name}`, exact: true }).click();
  await fromMenu(page.getByRole('menuitemradio', { name: whole(column) }));
}

/** What the page says of the last change. */
export const said = (page: Page, words: string): Locator => main(page).getByText(whole(words)).first();

/** A way in a page's More. */
export async function more(page: Page, way: string | RegExp): Promise<void> {
  await main(page).getByRole('button', { name: 'More', exact: true }).click();
  await fromMenu(page.getByRole('menu', { name: 'More' }).getByRole('menuitem', { name: typeof way === 'string' ? whole(way) : way }));
}

/** Drags something by its own face with the mouse: to the top of a row, or to the middle of a column. */
export async function pull(page: Page, what: Locator, onto: Locator, where: 'top' | 'middle'): Promise<void> {
  await what.scrollIntoViewIfNeeded();
  const from = (await what.boundingBox())!;
  const to = (await onto.boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, where === 'top' ? to.y + 4 : to.y + Math.min(to.height / 2, 200), { steps: 12 });
  await page.mouse.up();
}
