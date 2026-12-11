import { expect, test, type Page } from '@playwright/test';
import { DEMO, USERS, heading, setLanguage, signInAs, trpc } from './helpers';

/**
 * Changing several tasks at once (UX-60) and a task's activity (UX-55): the project manager
 * chooses rows with Shift, Ctrl and the arrow keys, changes them from the selection bar in one
 * change, undoes and redoes it, pastes rows from a spreadsheet, and chooses tasks on All tasks; a
 * comment names a teammate and carries a file.
 *
 * Every test puts the plan back as it found it, so the journeys and screens after it see the demo plan.
 */

const SDD = 'Write the solution design document';
const ENVS = 'Set up development and test environments';
const BOOKING = 'Build appointment booking';
const RESULTS = 'Build test results and prescription renewals';
const MATERIALS = 'Prepare the training materials';
const TRAINING = 'Train forty client staff as trainers';
const HANDBOOK = 'Write the operations handbook';
const SYSTEM = 'System testing';

const row = (page: Page, n: number, name: string) => page.getByRole('listitem', { name: `Row ${n}, ${name}` });
const chosenRow = (page: Page, n: number, name: string) => page.getByRole('listitem', { name: `Row ${n}, ${name}, chosen` });
const bar = (page: Page) => page.getByRole('toolbar', { name: 'Chosen tasks' });
const toolbar = (page: Page) => page.getByRole('toolbar', { name: 'Schedule' });

interface Task {
  id: string;
  name: string;
  version: number;
  start: string;
  assignees: { personId: string }[];
}
interface Plan {
  tasks: Task[];
  links: { id: string }[];
  people: { id: string; name: string }[];
}

/**
 * Does something that changes the plan, and waits until the app has read the plan again, which it
 * does once the server has answered and the step to undo or redo next is kept.
 */
async function answered(page: Page, act: () => Promise<void>): Promise<void> {
  const read = page.waitForResponse((r) => r.request().method() === 'GET' && r.url().includes('/trpc/') && r.url().includes('plan.get'));
  await act();
  await read;
}

const planOf = (page: Page) => trpc<Plan>(page.request, 'plan.get', { projectId: DEMO.project }, 'query');
const startsOf = async (page: Page, names: string[]) => {
  const plan = await planOf(page);
  return names.map((n) => plan.tasks.find((t) => t.name === n)!.start);
};

test('the project manager chooses rows with Shift and Ctrl, shifts their dates in one change, and undoes and redoes it', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();
  const before = await startsOf(page, [ENVS, RESULTS]);

  await row(page, 12, ENVS).getByText(ENVS).click();
  await row(page, 14, RESULTS).getByText(RESULTS).click({ modifiers: ['Shift'] });
  await expect(bar(page).getByText('3 tasks chosen')).toBeVisible();
  await expect(chosenRow(page, 13, BOOKING)).toBeVisible();
  // Ctrl and click takes one row back out.
  await row(page, 13, BOOKING).getByText(BOOKING).click({ modifiers: ['ControlOrMeta'] });
  await expect(bar(page).getByText('2 tasks chosen')).toBeVisible();
  await expect(row(page, 13, BOOKING)).toBeVisible();
  // One link from one task: several chosen tasks are linked from the bar instead.
  await expect(toolbar(page).getByRole('button', { name: 'Link', exact: true })).toBeDisabled();

  await bar(page).getByRole('button', { name: 'Shift dates' }).click();
  const sheet = page.getByRole('dialog', { name: 'Shift 2 tasks' });
  await sheet.getByRole('textbox', { name: 'Working days' }).fill('0');
  await sheet.getByRole('button', { name: 'Shift', exact: true }).click();
  await expect(sheet.getByText('Write a whole number of working days, from 1 to 3650.')).toBeVisible();
  await sheet.getByRole('textbox', { name: 'Working days' }).fill('3');
  await sheet.getByRole('button', { name: 'Shift', exact: true }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByText('2 tasks moved 3 days later.')).toBeVisible();
  await expect.poll(() => startsOf(page, [ENVS, RESULTS])).not.toEqual(before);
  const shifted = await startsOf(page, [ENVS, RESULTS]);

  try {
    // Ctrl+Z undoes the whole change; Ctrl+Shift+Z and Ctrl+Y redo it, as in Office. Each waits for the app to have the
    // server's answer and the step to redo or undo next: the change is saved a moment before the answer arrives.
    await answered(page, () => page.keyboard.press('ControlOrMeta+z'));
    await expect.poll(() => startsOf(page, [ENVS, RESULTS])).toEqual(before);
    await answered(page, () => page.keyboard.press('ControlOrMeta+Shift+z'));
    await expect.poll(() => startsOf(page, [ENVS, RESULTS])).toEqual(shifted);
    await answered(page, () => toolbar(page).getByRole('button', { name: 'Undo', exact: true }).click());
    await expect.poll(() => startsOf(page, [ENVS, RESULTS])).toEqual(before);
    await answered(page, () => page.keyboard.press('Control+y'));
    await expect.poll(() => startsOf(page, [ENVS, RESULTS])).toEqual(shifted);
    await expect(page.getByText('Redone.').first()).toBeVisible();
    await toolbar(page).getByRole('button', { name: 'Redo', exact: true }).click();
    await expect(page.getByText('Nothing to redo.')).toBeVisible();
  } finally {
    await toolbar(page).getByRole('button', { name: 'Undo', exact: true }).click();
    await expect.poll(() => startsOf(page, [ENVS, RESULTS])).toEqual(before);
  }

  await page.keyboard.press('Escape');
  await expect(bar(page)).toHaveCount(0);
});

test('Shift and the arrow keys choose rows; Delete removes them with one question, and one Undo brings back the same tasks', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  const before = (await planOf(page)).tasks.map((t) => t.id);
  await row(page, 26, MATERIALS).getByText(MATERIALS).click();
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowDown');
  await expect(bar(page).getByText('3 tasks chosen')).toBeVisible();
  await expect(chosenRow(page, 28, HANDBOOK)).toBeVisible();
  await page.keyboard.press('Shift+ArrowUp');
  await expect(bar(page).getByText('2 tasks chosen')).toBeVisible();

  await page.keyboard.press('Delete');
  const confirm = page.getByRole('dialog', { name: 'Delete 2 tasks?' });
  await expect(confirm.getByText('Their links, assignments and comments go with them. Undo puts it all back.')).toBeVisible();
  await confirm.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('2 tasks deleted.')).toBeVisible();
  await expect.poll(async () => (await planOf(page)).tasks.length).toBe(before.length - 2);
  await expect(page.getByRole('listitem', { name: new RegExp(TRAINING) })).toHaveCount(0);

  await page.getByText('2 tasks deleted.').locator('xpath=..').getByRole('button', { name: 'Undo' }).click();
  await expect.poll(async () => (await planOf(page)).tasks.map((t) => t.id)).toEqual(before);
  await expect(row(page, 27, TRAINING)).toBeVisible();
});

test('Link in sequence links the chosen tasks top to bottom, and Undo takes the links away', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  const links = (await planOf(page)).links.length;
  await row(page, 26, MATERIALS).getByText(MATERIALS).click();
  await row(page, 28, HANDBOOK).getByText(HANDBOOK).click({ modifiers: ['ControlOrMeta'] });
  await expect(bar(page).getByText('2 tasks chosen')).toBeVisible();
  await bar(page).getByRole('button', { name: 'Link in sequence' }).click();
  await expect(page.getByText('1 link added.')).toBeVisible();
  await expect.poll(async () => (await planOf(page)).links.length).toBe(links + 1);
  // Already linked: nothing more to add.
  await expect(bar(page).getByRole('button', { name: 'Link in sequence' })).toBeDisabled();
  await toolbar(page).getByRole('button', { name: 'Undo', exact: true }).click();
  await expect.poll(async () => (await planOf(page)).links.length).toBe(links);
});

test('rows pasted from a spreadsheet are previewed, then added after the selected task as one change', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  const before = (await planOf(page)).tasks.map((t) => t.id);
  await row(page, 20, SYSTEM).getByText(SYSTEM).click();
  await page.evaluate((text) => {
    const data = new DataTransfer();
    data.setData('text/plain', text);
    (document.activeElement ?? document.body).dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  }, 'Draft the test plan\t4 days\tLina Farouk\nReview the test plan\t2\t\n');

  const sheet = page.getByRole('dialog', { name: 'Add rows from a spreadsheet' });
  const preview = sheet.getByTestId('import-preview');
  await expect(preview.getByText('Rows pasted from a spreadsheet')).toBeVisible();
  await expect(preview).toContainText(`They go after ${SYSTEM}, at its level, as one change you can undo.`);
  await expect(preview).toContainText('2 tasks');
  expect((await planOf(page)).tasks.length).toBe(before.length);

  await sheet.getByRole('button', { name: 'Add 2 tasks' }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByText('2 tasks added.')).toBeVisible();
  await expect(row(page, 21, 'Draft the test plan')).toBeVisible();
  await expect(row(page, 22, 'Review the test plan')).toBeVisible();

  await page.getByText('2 tasks added.').locator('xpath=..').getByRole('button', { name: 'Undo' }).click();
  await expect.poll(async () => (await planOf(page)).tasks.map((t) => t.id)).toEqual(before);
});

test('a team member cannot choose several rows: the plan is theirs to read', async ({ page }) => {
  await signInAs(page, USERS.yousef.email, null);
  await setLanguage(page.request, 'en');
  await page.goto('/plan/schedule');
  await row(page, 12, ENVS).getByText(ENVS).click();
  await row(page, 14, RESULTS).getByText(RESULTS).click({ modifiers: ['Shift'] });
  await expect(row(page, 14, RESULTS)).toHaveAttribute('aria-current', 'true');
  await expect(bar(page)).toHaveCount(0);
  await expect(toolbar(page).getByRole('button', { name: 'Redo' })).toHaveCount(0);
});

test('on All tasks the project manager ticks tasks and assigns someone to them all; a team member is not offered the boxes', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/run/tasks?view=list');
  await expect(heading(page, 'Tasks')).toBeVisible();
  const hana = (await planOf(page)).people.find((p) => p.name === USERS.hana.name)!.id;
  const onBoth = async () => {
    const plan = await planOf(page);
    return [ENVS, BOOKING].map((n) => plan.tasks.find((t) => t.name === n)!.assignees.some((a) => a.personId === hana));
  };
  expect(await onBoth()).toEqual([false, false]);

  // The box shows when the pointer is over its row; clicking moves the pointer there first.
  await page.getByRole('checkbox', { name: `Choose ${ENVS}` }).click();
  await expect(bar(page).getByText('1 task chosen')).toBeVisible();
  await page.getByRole('checkbox', { name: `Choose ${BOOKING}` }).click();
  await expect(bar(page).getByText('2 tasks chosen')).toBeVisible();
  await expect(page.getByRole('checkbox', { name: `Choose ${BOOKING}` })).toHaveAttribute('aria-checked', 'true');

  await bar(page).getByRole('button', { name: 'Assign' }).click();
  const sheet = page.getByRole('dialog', { name: 'Assign 2 tasks' });
  await sheet.getByRole('radio', { name: new RegExp(`^${USERS.hana.name}`) }).click();
  await sheet.getByRole('button', { name: 'Assign', exact: true }).click();
  await expect(page.getByText(`${USERS.hana.name} added to 2 tasks.`)).toBeVisible();
  await expect.poll(onBoth).toEqual([true, true]);
  await page.getByText(`${USERS.hana.name} added to 2 tasks.`).locator('xpath=..').getByRole('button', { name: 'Undo' }).click();
  await expect.poll(onBoth).toEqual([false, false]);

  await bar(page).getByRole('button', { name: 'Clear the selection' }).click();
  await expect(bar(page)).toHaveCount(0);

  await signInAs(page, USERS.yousef.email, null);
  await setLanguage(page.request, 'en');
  await page.goto('/run/tasks?view=list');
  await expect(page.getByText(SDD).first()).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /^Choose / })).toHaveCount(0);
});

test('a task’s activity lists comments, check-ins and changes together; a comment names a teammate and carries a file', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await page.getByRole('button', { name: `Open: ${SDD}` }).click();
  let panel = page.getByRole('dialog', { name: SDD });
  const activity = panel.getByRole('list', { name: 'Activity' });
  await panel.getByRole('radio', { name: 'Comments' }).click();
  await expect(activity.getByText('Sent sections 1 to 4 to Layla for an early read.')).toBeVisible();
  await expect(activity.getByText(/checked in/)).toHaveCount(0);
  await panel.getByRole('radio', { name: 'Check-ins' }).click();
  await expect(activity.getByText('Sent sections 1 to 4 to Layla for an early read.')).toHaveCount(0);
  await expect(activity.getByText(/Yousef Karim checked in/).first()).toBeVisible();
  await page.keyboard.press('Escape');

  // Nobody has checked in on this one, so there are no check-ins to filter by.
  await page.getByRole('button', { name: `Open: ${BOOKING}` }).click();
  panel = page.getByRole('dialog', { name: BOOKING });
  await expect(panel.getByRole('radio', { name: 'Changes' })).toBeVisible();
  await expect(panel.getByRole('radio', { name: 'Check-ins' })).toHaveCount(0);
  await page.keyboard.press('Escape');

  // A task with nobody signed in on it, so no progress draft is asked for. A manager recorded what its owner said.
  await page.getByRole('button', { name: `Open: ${ENVS}` }).click();
  panel = page.getByRole('dialog', { name: ENVS });
  await expect(panel.getByText('Naming someone with @ shows their name. Nobody is notified.')).toBeVisible();
  await panel.getByRole('radio', { name: 'Check-ins' }).click();
  const told = panel.getByRole('list', { name: 'Activity' }).getByRole('listitem').filter({ hasText: 'Tariq Habib checked in' });
  await expect(told.getByText('Recorded by Hana Aziz')).toBeVisible();
  await panel.getByRole('radio', { name: 'All' }).click();
  const box = panel.getByRole('combobox', { name: 'Write a comment' });
  await box.click();
  await box.pressSequentially('Thanks @Yo');
  const people = panel.getByRole('listbox', { name: 'People on the project' });
  await expect(people.getByRole('option', { name: /Yousef Karim/ })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(people).toHaveCount(0);
  await box.pressSequentially('for the server sizing.');
  await expect(box).toHaveValue('Thanks @Yousef Karim for the server sizing.');

  const chooser = page.waitForEvent('filechooser');
  await panel.getByRole('button', { name: 'Attach a file' }).click();
  await (await chooser).setFiles({ name: 'server-sizing.txt', mimeType: 'text/plain', buffer: Buffer.from('4 cores, 16 GB, two nodes') });
  await expect(panel.getByRole('list', { name: 'Files to send with the comment' }).getByText('server-sizing.txt')).toBeVisible();
  await panel.getByRole('button', { name: 'Send' }).click();

  const entry = panel.getByRole('list', { name: 'Activity' }).getByRole('listitem').filter({ hasText: 'for the server sizing.' });
  await expect(entry.getByText('@Yousef Karim')).toBeVisible();
  const file = entry.getByRole('link', { name: 'Download server-sizing.txt, 1 KB' });
  await expect(file).toBeVisible();
  await expect(panel.getByRole('list', { name: 'Files', exact: true }).getByRole('link', { name: /server-sizing\.txt/ })).toBeVisible();
  const download = page.waitForEvent('download');
  await file.click();
  expect((await download).suggestedFilename()).toBe('server-sizing.txt');

  // Deleting the comment takes its file with it.
  await entry.getByRole('button', { name: 'Delete comment' }).click();
  await expect(page.getByText('Comment deleted.')).toBeVisible();
  await expect(panel.getByRole('list', { name: 'Files', exact: true })).toHaveCount(0);
});
