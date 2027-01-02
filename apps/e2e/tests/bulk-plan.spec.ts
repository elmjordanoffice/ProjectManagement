import { expect, test, type Locator, type Page } from '@playwright/test';
import { DEMO, USERS, heading, holdReads, setLanguage, signInAs, trpc } from './helpers';
import { chosenBar, closePanel, exactly, line, openMore, openTask, told, undoBeside, unfold } from './plan-pages';

/**
 * Changing several tasks at once (UX-60) and a task's activity (UX-55): the project manager
 * chooses rows with Shift, Ctrl and the arrow keys, changes them from the bar at the foot in one
 * change, undoes and redoes it, pastes rows from a spreadsheet, and chooses tasks in the List of
 * Tasks; a comment names a teammate and carries a file.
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

/** On a phone the whole row is its ring, and is heard with its days and how it stands. */
const ring = (page: Page, name: string) => page.getByRole('checkbox', { name: new RegExp(`^Choose ${exactly(name)}(\\.|$)`) });
/** Undo and Redo of the Schedule's heading. */
const turn = (page: Page, way: 'Undo' | 'Redo') => page.getByRole('main').getByRole('button', { name: way, exact: true }).first();

interface Task {
  id: string;
  name: string;
  version: number;
  status: string;
  start: string;
  assignees: { personId: string }[];
}
interface Plan {
  tasks: Task[];
  links: { id: string; predecessorId: string; successorId: string; lag: number }[];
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
  const bar = chosenBar(page);

  await ring(page, ENVS).click();
  await expect(page.getByText('1 chosen', { exact: true })).toBeVisible();
  await line(page, RESULTS).click({ modifiers: ['Shift'] });
  await expect(page.getByText('3 chosen', { exact: true })).toBeVisible();
  await expect(ring(page, BOOKING)).toBeChecked();
  // Ctrl and click takes one row back out, and opens nothing.
  await line(page, BOOKING).click({ modifiers: ['ControlOrMeta'] });
  await expect(page.getByText('2 chosen', { exact: true })).toBeVisible();
  await expect(ring(page, BOOKING)).not.toBeChecked();
  await expect(ring(page, RESULTS)).toBeChecked();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await bar.getByRole('button', { name: 'Shift dates' }).click();
  const sheet = page.getByRole('dialog', { name: 'Shift 2 tasks' });
  await sheet.getByRole('textbox', { name: 'Working days' }).fill('0');
  await sheet.getByRole('button', { name: 'Shift', exact: true }).click();
  await expect(sheet.getByText('Write a whole number of working days, from 1 to 3650.')).toBeVisible();
  await sheet.getByRole('textbox', { name: 'Working days' }).fill('3');
  await sheet.getByRole('button', { name: 'Move 3 working days later', exact: true }).click();
  await expect(sheet).toHaveCount(0);
  await expect(told(page, '2 tasks moved 3 days later.')).toBeVisible();
  await expect.poll(() => startsOf(page, [ENVS, RESULTS])).not.toEqual(before);
  const shifted = await startsOf(page, [ENVS, RESULTS]);

  try {
    // Ctrl+Z undoes the whole change; Ctrl+Shift+Z and Ctrl+Y redo it, as in Office. Each waits for the app to have the
    // server's answer and the step to redo or undo next: the change is saved a moment before the answer arrives.
    await answered(page, () => page.keyboard.press('ControlOrMeta+z'));
    await expect.poll(() => startsOf(page, [ENVS, RESULTS])).toEqual(before);
    await answered(page, () => page.keyboard.press('ControlOrMeta+Shift+z'));
    await expect.poll(() => startsOf(page, [ENVS, RESULTS])).toEqual(shifted);
    await answered(page, () => turn(page, 'Undo').click());
    await expect.poll(() => startsOf(page, [ENVS, RESULTS])).toEqual(before);
    await answered(page, () => page.keyboard.press('Control+y'));
    await expect.poll(() => startsOf(page, [ENVS, RESULTS])).toEqual(shifted);
    await expect(told(page, 'Made again: 2 tasks moved 3 days later.')).toBeVisible();
    // Nothing is left to redo, so its button is off.
    await expect(turn(page, 'Redo')).toBeDisabled();
  } finally {
    await turn(page, 'Undo').click();
    await expect.poll(() => startsOf(page, [ENVS, RESULTS])).toEqual(before);
  }

  await page.keyboard.press('Escape');
  await expect(bar).toHaveCount(0);
});

test('Shift and the arrow keys choose rows; Delete removes them with one question, and one Undo brings back the same tasks', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  const before = (await planOf(page)).tasks.map((t) => t.id);
  await ring(page, MATERIALS).click();
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowDown');
  await expect(page.getByText('3 chosen', { exact: true })).toBeVisible();
  await expect(ring(page, HANDBOOK)).toBeChecked();
  await page.keyboard.press('Shift+ArrowUp');
  await expect(page.getByText('2 chosen', { exact: true })).toBeVisible();
  await expect(ring(page, HANDBOOK)).not.toBeChecked();

  await page.keyboard.press('Delete');
  const confirm = page.getByRole('dialog', { name: 'Delete 2 tasks?' });
  await expect(confirm.getByText('Links, people and comments go with it. Undo brings all of it back.')).toBeVisible();
  await confirm.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(told(page, '2 tasks deleted.')).toBeVisible();
  await expect.poll(async () => (await planOf(page)).tasks.length).toBe(before.length - 2);
  await expect(line(page, TRAINING)).toHaveCount(0);

  await undoBeside(page, '2 tasks deleted.').click();
  await expect.poll(async () => (await planOf(page)).tasks.map((t) => t.id)).toEqual(before);
  await expect(line(page, TRAINING)).toBeVisible();
});

test('Link in order links the chosen tasks top to bottom, and Undo takes the links away', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  const links = (await planOf(page)).links.length;
  await ring(page, MATERIALS).click();
  await line(page, HANDBOOK).click({ modifiers: ['ControlOrMeta'] });
  await expect(page.getByText('2 chosen', { exact: true })).toBeVisible();
  const link = chosenBar(page).getByRole('button', { name: 'Link in order' });
  await link.click();
  await expect(told(page, '1 link added.')).toBeVisible();
  await expect.poll(async () => (await planOf(page)).links.length).toBe(links + 1);
  // Already linked: nothing more to add.
  await expect(link).toBeDisabled();
  await turn(page, 'Undo').click();
  await expect.poll(async () => (await planOf(page)).links.length).toBe(links);
});

test('rows pasted from a spreadsheet are previewed, then added after the row the keyboard is on as one change', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  const before = (await planOf(page)).tasks.map((t) => t.id);
  await line(page, SYSTEM).focus();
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
  await expect(told(page, '2 tasks added.')).toBeVisible();
  const names = async () => (await planOf(page)).tasks.map((t) => t.name);
  await expect.poll(async () => (await names()).slice((await names()).indexOf(SYSTEM) + 1).slice(0, 2)).toEqual(['Draft the test plan', 'Review the test plan']);
  await expect(line(page, 'Draft the test plan')).toBeVisible();
  await expect(line(page, 'Review the test plan')).toBeVisible();

  await undoBeside(page, '2 tasks added.').click();
  await expect.poll(async () => (await planOf(page)).tasks.map((t) => t.id)).toEqual(before);
});

test('what was taken back of several tasks is done to them again before the page has read either: their status, their dates and who is on them', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  const names = [MATERIALS, HANDBOOK];
  const layla = (await planOf(page)).people.find((p) => p.name === USERS.layla.name)!.id;
  const stand = async () => {
    const { tasks } = await planOf(page);
    return names.map((name) => tasks.find((t) => t.name === name)!).map((t) => [t.status, t.start, t.assignees.some((a) => a.personId === layla)]);
  };
  const before = await stand();
  await ring(page, MATERIALS).click();
  await line(page, HANDBOOK).click({ modifiers: ['ControlOrMeta'] });
  const bar = chosenBar(page);
  const inPanel = async (open: string, title: string, fill: (panel: Locator) => Promise<void>, go: string) => {
    await bar.getByRole('button', { name: open, exact: true }).click();
    const panel = page.getByRole('dialog', { name: title });
    await fill(panel);
    await panel.getByRole('button', { name: go, exact: true }).click();
    return panel;
  };
  const started = async () => {
    await bar.getByRole('button', { name: 'Set status', exact: true }).click();
    await page.getByRole('menuitem', { name: 'In progress', exact: true }).click();
  };
  const later = (days: string) => () => inPanel('Shift dates', 'Shift 2 tasks', (panel) => panel.getByRole('textbox', { name: 'Working days' }).fill(days), `Move ${days} working days later`);
  const given = () => inPanel('Assign', 'Assign 2 tasks', (panel) => panel.getByRole('radio', { name: new RegExp(`^${USERS.layla.name}`) }).click(), `Assign to ${USERS.layla.name}`);

  for (const does of [started, later('3'), given]) {
    await does();
    await expect.poll(stand).not.toEqual(before);
    const done = await stand();
    await expect(turn(page, 'Undo')).toBeEnabled();
    const arrive = await holdReads(page);
    await turn(page, 'Undo').click();
    await expect.poll(stand).toEqual(before);
    await does();
    await expect.poll(stand).toEqual(done);
    arrive();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await turn(page, 'Undo').click();
    await expect.poll(stand).toEqual(before);
    await page.unrouteAll({ behavior: 'wait' });
  }
});

test('a link that was just put back as it was is changed again before the page has read either', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  const lag = async () => {
    const { tasks, links } = await planOf(page);
    const id = (name: string) => tasks.find((t) => t.name === name)!.id;
    return links.find((l) => l.predecessorId === id(MATERIALS) && l.successorId === id(TRAINING))!.lag;
  };
  const before = await lag();
  const panel = await openTask(page, TRAINING);
  await unfold(panel, 'Order');
  const apart = async (days: string) => {
    await panel.getByRole('button', { name: `The link with ${MATERIALS}`, exact: true }).click();
    await page.getByRole('menuitem', { name: 'Change the link', exact: true }).click();
    const form = page.getByRole('dialog', { name: `The link with ${MATERIALS}`, exact: true });
    const field = form.getByRole('textbox', { name: 'How far apart' });
    await expect(field).toHaveValue(String(before));
    await field.fill(days);
    await form.getByRole('button', { name: 'Save the link', exact: true }).click();
  };
  await apart('4');
  await expect.poll(lag).toBe(4);
  const undo = panel.getByRole('button', { name: 'Undo', exact: true });
  await expect(undo).toBeVisible();
  const arrive = await holdReads(page);
  await undo.click();
  await expect.poll(lag).toBe(before);
  await apart('6');
  await expect.poll(lag).toBe(6);
  arrive();
  await undo.click();
  await expect.poll(lag).toBe(before);
});

test('a team member cannot choose several rows: the plan is theirs to read', async ({ page }) => {
  await signInAs(page, USERS.yousef.email, null);
  await setLanguage(page.request, 'en');
  await page.goto('/plan/schedule');
  await expect(line(page, ENVS)).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /^Choose / })).toHaveCount(0);
  await line(page, ENVS).focus();
  await page.keyboard.press('Shift+ArrowDown');
  await expect(line(page, BOOKING)).toBeFocused();
  await expect(chosenBar(page)).toHaveCount(0);
  await expect(turn(page, 'Redo')).toHaveCount(0);
  const more = await openMore(page);
  await expect(more.getByRole('menuitem', { name: 'Keyboard shortcuts' })).toBeVisible();
  await expect(more.getByRole('menuitem', { name: /Undo|Redo|Choose several|Paste/ })).toHaveCount(0);
});

test('in the List the project manager chooses tasks and assigns someone to them all; a team member is not offered it', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/run/tasks?view=list');
  await expect(heading(page, 'Tasks')).toBeVisible();
  const hana = (await planOf(page)).people.find((p) => p.name === USERS.hana.name)!.id;
  const onBoth = async () => {
    const plan = await planOf(page);
    return [ENVS, BOOKING].map((n) => plan.tasks.find((t) => t.name === n)!.assignees.some((a) => a.personId === hana));
  };
  expect(await onBoth()).toEqual([false, false]);

  await (await openMore(page)).getByRole('menuitem', { name: 'Choose several' }).click();
  await ring(page, ENVS).click();
  await expect(page.getByText('1 chosen', { exact: true })).toBeVisible();
  await ring(page, BOOKING).click();
  await expect(page.getByText('2 chosen', { exact: true })).toBeVisible();
  await expect(ring(page, BOOKING)).toBeChecked();

  await chosenBar(page).getByRole('button', { name: 'Assign', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Assign 2 tasks' });
  await sheet.getByRole('radio', { name: new RegExp(`^${USERS.hana.name}`) }).click();
  await sheet.getByRole('button', { name: `Assign to ${USERS.hana.name}`, exact: true }).click();
  const added = `${USERS.hana.name} added to 2 tasks.`;
  await expect(told(page, added)).toBeVisible();
  await expect.poll(onBoth).toEqual([true, true]);
  await undoBeside(page, added).click();
  await expect.poll(onBoth).toEqual([false, false]);

  await chosenBar(page).getByRole('button', { name: 'Choose none' }).click();
  await expect(chosenBar(page)).toHaveCount(0);

  await signInAs(page, USERS.yousef.email, null);
  await setLanguage(page.request, 'en');
  await page.goto('/run/tasks?view=list');
  await expect(page.getByText(SDD).first()).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /^Choose / })).toHaveCount(0);
  // With nothing to choose, undo or redo, there is no More either.
  await expect(page.getByRole('main').getByRole('button', { name: 'More', exact: true })).toHaveCount(0);
});

test('what was said of a task holds comments, answers and changes together; a comment names a teammate and carries a file', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  let panel = await openTask(page, SDD);
  await unfold(panel, 'What was said');
  const EARLY = 'Sent sections 1 to 4 to Layla for an early read.';
  const said = (of: Locator) => of.getByRole('list', { name: 'What was said' });
  const which = (of: Locator, name: string) => of.getByRole('group', { name: 'Which to show' }).getByRole('button', { name, exact: true });
  await expect(said(panel).getByText(EARLY)).toBeVisible();
  await expect(said(panel).getByText('Sections 1 to 4 are drafted.')).toBeVisible();
  await which(panel, 'Comments').click();
  await expect(said(panel).getByText('Sections 1 to 4 are drafted.')).toHaveCount(0);
  await expect(said(panel).getByText(EARLY)).toBeVisible();
  await which(panel, 'Answers').click();
  await expect(said(panel).getByText(EARLY)).toHaveCount(0);
  await expect(said(panel).getByText(/^Likely, said on /)).toBeVisible();
  await closePanel(page, panel);

  // Nobody has answered about this one, so there are no answers to filter by.
  panel = await openTask(page, BOOKING);
  await unfold(panel, 'What was said');
  await expect(which(panel, 'Changes')).toBeVisible();
  await expect(which(panel, 'Answers')).toHaveCount(0);
  await closePanel(page, panel);

  // A task with nobody signed in on it, so no progress draft is asked for. A manager recorded what its owner said.
  panel = await openTask(page, ENVS);
  await unfold(panel, 'What was said');
  await which(panel, 'Answers').click();
  await expect(said(panel).getByRole('listitem').filter({ hasText: 'Tariq Habib' })).toContainText(/told to Hana\sAziz on /);
  await which(panel, 'Everything').click();
  const box = panel.getByRole('combobox', { name: 'Write a comment' });
  await box.click();
  await expect(panel.getByText('Nobody is notified')).toHaveCount(0);
  await box.pressSequentially('Thanks @Yo');
  const people = panel.getByRole('listbox', { name: 'People to name' });
  await expect(people.getByRole('option', { name: /Yousef Karim/ })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(people).toHaveCount(0);
  await box.pressSequentially('for the server sizing.');
  await expect(box).toHaveValue('Thanks @Yousef Karim for the server sizing.');
  await expect(panel.getByText('Naming someone shows their name. Nobody is notified.')).toBeVisible();

  const chooser = page.waitForEvent('filechooser');
  await panel.getByRole('button', { name: 'Attach a file or a photo' }).click();
  await (await chooser).setFiles({ name: 'server-sizing.txt', mimeType: 'text/plain', buffer: Buffer.from('4 cores, 16 GB, two nodes') });
  await expect(panel.getByRole('list', { name: 'Files to send with the comment' }).getByText('server-sizing.txt')).toBeVisible();
  await panel.getByRole('button', { name: 'Send', exact: true }).click();

  const entry = said(panel).getByRole('listitem').filter({ hasText: 'for the server sizing.' });
  await expect(entry.getByText('@Yousef Karim')).toBeVisible();
  const file = entry.getByRole('link', { name: /^Download .?server-sizing\.txt.?, 1\sKB$/ });
  await expect(file).toBeVisible();
  await unfold(panel, 'Notes and files');
  await expect(panel.getByRole('list', { name: 'Files', exact: true }).getByRole('link', { name: /server-sizing\.txt/ })).toBeVisible();
  const download = page.waitForEvent('download');
  await file.click();
  expect((await download).suggestedFilename()).toBe('server-sizing.txt');

  // Deleting the comment takes its file with it.
  await entry.getByRole('button', { name: 'What to do with this comment' }).click();
  await page.getByRole('menuitem', { name: 'Delete it' }).click();
  await expect(panel.getByText('The comment is deleted.')).toBeVisible();
  await expect(entry).toHaveCount(0);
  await expect(panel.getByRole('list', { name: 'Files', exact: true })).toHaveCount(0);
});
