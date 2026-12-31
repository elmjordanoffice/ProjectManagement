import { expect, type Locator, type Page } from '@playwright/test';
import { DEMO as SEED } from '../../../packages/db/seed/demo';

/**
 * The Schedule, a task's panel and Tasks, as the journeys find their way in them: a task's line on the timeline, its row and
 * cells in the table, the panel that opens over any page, and the parts of the panel that stand folded to one line.
 */

/** A name as a pattern. The page keeps the parts of a name such as go-live on one line with a joiner that nobody sees. */
export const exactly = (words: string): string => words.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/-/g, '-\\u2060?');

/** Words as a page shows them: a name set in its own direction stands there without the marks that a sentence carries it in. */
export const asShown = (words: string): RegExp => new RegExp(`^${exactly(words.replace(/[\u2066-\u2069]/g, ''))}$`);

/** A task's line on the timeline: its name, its dates and how it stands are one button. */
export const line = (page: Page, name: string): Locator => page.getByRole('list', { name: 'Timeline' }).getByRole('button', { name: new RegExp(`^${exactly(name)}\\. `) });

/** The Schedule opens as its table, which holds every figure of the plan, whoever of the demo signs in, and whoever else is named: the view is kept under the person. */
export async function asTable(page: Page, ...others: string[]): Promise<void> {
  const people = [...Object.values(SEED.users).map((user) => user.id), ...others];
  await page.addInitScript((people) => people.forEach((person) => localStorage.setItem(`almodeer.kept.${person}.none.scheduleView`, 'table')), people);
}

/** A task's row in the Schedule's table. */
export const row = (page: Page, name: string): Locator =>
  page
    .getByRole('table', { name: 'The Schedule as a table' })
    .getByRole('row')
    .filter({ has: page.getByRole('button', { name, exact: true }) });

/** The row number that a task has in the table, which *After* names it by. */
export const rowNumber = (page: Page, name: string, n: number): Locator => row(page, name).getByRole('cell', { name: String(n), exact: true });

export type Column = 'Task' | 'Start' | 'Finish' | 'Done' | 'Length' | 'After';
const CELL: Readonly<Record<Column, string>> = { Task: 'name', Start: 'start', Finish: 'finish', Done: 'done', Length: 'length', After: 'after' };

export const cell = (page: Page, name: string, column: Column): Locator => row(page, name).locator(`[data-cell$=":${CELL[column]}"]`);

/** Opens a cell of the table as a person does, with a double press, and gives the field it becomes. */
export async function editCell(page: Page, name: string, column: Column): Promise<Locator> {
  await cell(page, name, column).dblclick();
  const field = page.getByRole('textbox', { name: `${column} of ${name}`, exact: true });
  await expect(field).toBeFocused();
  return field;
}

export async function type(page: Page, name: string, column: Column, words: string): Promise<void> {
  const field = await editCell(page, name, column);
  await field.fill(words);
  await field.press('Enter');
}

export const panelOf = (page: Page, name: string): Locator => page.getByRole('dialog', { name, exact: true });

/** A phase that is wholly done stands folded: opens it on the Schedule, in either language, so that its tasks show. */
export async function openPhase(page: Page, name: string): Promise<void> {
  const head = page.getByRole('main').getByRole('button', { name: new RegExp(`^${exactly(name)}\\. `) });
  await expect(head).toBeVisible();
  if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click();
}

/** Opens a task from the Schedule, on the timeline or in the table, whichever is shown. */
export async function openTask(page: Page, name: string): Promise<Locator> {
  await line(page, name)
    .or(row(page, name).getByRole('button', { name, exact: true }))
    .click();
  const panel = panelOf(page, name);
  await expect(panel).toBeVisible();
  return panel;
}

/** Puts the panel away with its own Close. */
export async function closePanel(page: Page, panel: Locator): Promise<void> {
  await panel.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(panel).toHaveCount(0);
}

export type Part = 'Wait on it' | 'What was said' | 'Dates' | 'Order' | 'Notes and files';

/** Opens a part of the panel that stands folded, and leaves it as it is where it is open already. */
export async function unfold(panel: Locator, part: Part): Promise<void> {
  const head = panel.getByRole('heading', { level: 3 }).getByRole('button', { name: new RegExp(`^${part}\\b`) });
  await expect(head).toBeVisible();
  if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click();
  await expect(head).toHaveAttribute('aria-expanded', 'true');
}

export type Fact = 'Start' | 'Finish' | 'In the plan' | 'Length' | 'How it is placed' | 'Contract date' | 'Promised to';

/** One line of the panel's Dates, which says a fact and opens to change it. */
export const fact = (panel: Locator, name: Fact, is = ''): Locator => panel.getByRole('button', { name: new RegExp(`^${name}: ${exactly(is)}`) });

/** Opens the length of the task in the panel, and gives its field. An edit before it has put itself away first: its save was answered. */
export async function openLength(panel: Locator): Promise<Locator> {
  await unfold(panel, 'Dates');
  await expect(fact(panel, 'Length')).toHaveAttribute('aria-expanded', 'false');
  await fact(panel, 'Length').click();
  const field = panel.getByRole('textbox', { name: 'Length' });
  await expect(field).toBeVisible();
  return field;
}

/** The Schedule's own Undo, first in its heading: a message about one change has an Undo of its own. */
export const undoOf = (page: Page): Locator => page.getByRole('main').getByRole('button', { name: 'Undo', exact: true }).first();

/** The bar at the foot of the window that says how many tasks are chosen, and what can be done with them. */
export const chosenBar = (page: Page): Locator => page.getByRole('toolbar', { name: 'The chosen tasks' });

/** Opens a page's More, and gives its menu. */
export async function openMore(page: Page): Promise<Locator> {
  await page.getByRole('main').getByRole('button', { name: 'More', exact: true }).click();
  const menu = page.getByRole('menu', { name: 'More' });
  await expect(menu).toBeVisible();
  return menu;
}

/** On a phone, the one control over the Schedule's or the tasks' list: it says how the list is shown and which of it. */
export const shownBy = (page: Page): Locator => page.getByRole('main').getByRole('button', { name: /^(What is shown|ما يظهر): / });

/** On a phone, chooses a way to look at the list, or which of it, in the sheet of that control. How many there are follows the name where they are counted. */
export async function show(page: Page, name: string): Promise<void> {
  await shownBy(page).click();
  const sheet = page.getByRole('dialog', { name: /^(What is shown|ما يظهر)$/ });
  await sheet.getByRole('radio', { name: new RegExp(`^${exactly(name)}( [\\d٠-٩]+)?$`) }).click();
  await sheet.getByRole('button', { name: /^(Done|تم)$/ }).click();
  await expect(sheet).toHaveCount(0);
}

/** What the page itself says of the last change, at its foot. */
export const told = (page: Page, words: string): Locator => page.getByRole('region', { name: /^(Schedule|Tasks)$/ }).getByText(words, { exact: true });

/** The Undo beside what the page says of one change, which takes back that change and no other. */
export const undoBeside = (page: Page, words: string): Locator => told(page, words).locator('xpath=ancestor::*[.//button][1]').getByRole('button', { name: 'Undo', exact: true });

/** What a task needs of the reader first, in their own list of Tasks. */
export const mine = (page: Page, name: string): Locator => page.getByRole('main').getByRole('heading', { name: new RegExp(`^${exactly(name)}$`) });

/** Gives a day on the ruler by typing it, in *Mine* or in the task's panel, where the day itself is what is pressed to type another. */
export async function typeTheDay(of: Page | Locator, iso: string): Promise<void> {
  const ruler = of.getByRole('group', { name: /^The day (you expect it|it lands)$/ });
  await ruler.getByRole('button', { name: /Type a date$/ }).click();
  await ruler.getByRole('textbox').fill(iso);
  await ruler.getByRole('textbox').press('Enter');
}

/** Says in the panel's More how far a piece of work has come. */
export async function setState(page: Page, panel: Locator, state: 'Not started' | 'In progress' | 'Done'): Promise<void> {
  await panel.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('menuitemradio', { name: state, exact: true }).click();
  await panel.getByRole('button', { name: 'More', exact: true }).click();
  await expect(page.getByRole('menuitemradio', { name: state, exact: true, checked: true })).toBeVisible();
  await page.keyboard.press('Escape');
}
