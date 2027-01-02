import { expect, test, type APIRequestContext, type Locator, type Page, type Route } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEMO, USERS, heading, mainNav, needing, openSpace, presetLook, projectButton, setLanguage, signInAs, trpc, expectPage, tile } from './helpers';
import { planGoesBack } from './plan-back';
import { asTable, cell, closePanel, editCell, fact, line, openLength, openMore, openTask, panelOf, row, rowNumber, told, type, undoBeside, undoOf, unfold } from './plan-pages';

/**
 * The project plan and the tasks: the project manager edits the schedule and the tasks after a
 * change move with it, links of every kind are typed in the grid, everyone with the plan open sees
 * edits live, team members tick off their own work, and each role sees only what it should.
 *
 * Every test puts the plan back as it found it (Undo), so the screens shot later show the demo plan; one that fails is put back after it.
 */
planGoesBack();

const SDD = 'Write the solution design document';
const UX = 'UX design and clickable prototype';
const REVIEW = 'Client review of the design';

interface Task {
  id: string;
  name: string;
  version: number;
  duration: number;
  notes: string | null;
  deadline: string | null;
  finish: string;
  status: string;
  percentComplete: number;
  assignees: { personId: string; allocation: number }[];
}

interface IncomingLink {
  predecessorId: string;
  successorId: string;
  type: string;
  lag: number;
  lagUnit: string;
}

/** A task of the demo plan as the server has it now, read as the person signed in on `request`. */
async function taskNamed(request: APIRequestContext, name: string): Promise<Task> {
  const plan = await trpc<{ tasks: Task[] }>(request, 'plan.get', { projectId: DEMO.project }, 'query');
  return plan.tasks.find((t) => t.name === name)!;
}

/** The links into a task as the server has them now. */
async function linksInto(request: APIRequestContext, taskId: string): Promise<IncomingLink[]> {
  const plan = await trpc<{ links: IncomingLink[] }>(request, 'plan.get', { projectId: DEMO.project }, 'query');
  return plan.links.filter((l) => l.successorId === taskId);
}

const CONFLICT = 'Someone changed this a moment ago. The plan now shows the latest.';
const GONE = 'That can no longer be undone: it has changed since.';
const days = (n: number) => `${n} working days`;

/** The whole Schedule in one sentence, which a screen reader hears before its lines. */
const sentence = (page: Page) => page.getByText(/^(The Schedule (as planned|with everything unfinished)|الجدول الزمني (كما خُطط|وكل عمل غير منجز))/).first();

/** What Tasks says of a change at the foot of the page, beside its Undo. */

/** Types a day where the panel's days are chosen on a track. */
async function typeDay(days: Locator, date: string) {
  await days.getByRole('button', { name: 'Type a date' }).click();
  await days.getByRole('textbox').fill(date);
  await days.getByRole('textbox').press('Enter');
}

/** Changes a task's length in its panel, and waits until the panel says it. */
async function lengthen(panel: Locator, to: number) {
  const field = await openLength(panel);
  await field.fill(String(to));
  await field.press('Enter');
  await expect(fact(panel, 'Length', days(to))).toBeVisible();
}

/** Holds the answers to some requests until `open` is called, as a slow network would. */
function gate() {
  let open: () => void = () => undefined;
  const opened = new Promise<void>((resolve) => (open = resolve));
  return { opened, open };
}

/** Changes a task elsewhere, as a teammate or the same person in another tab would, and waits until the page has fetched the plan again. */
async function changeElsewhere(page: Page, name: string, patch: Record<string, unknown>) {
  const refetched = page.waitForResponse((r) => r.url().includes('plan.get'));
  const task = await taskNamed(page.request, name);
  await trpc(page.request, 'plan.updateTask', { taskId: task.id, version: task.version, ...patch }, 'mutation');
  await refetched;
}

test('the project manager lengthens a task, the tasks after it move, and Undo puts them back', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();
  const review = line(page, REVIEW);
  await expect(review).toBeVisible();
  const before = await review.getAttribute('aria-label');

  const panel = await openTask(page, SDD);
  await lengthen(panel, 30);
  await closePanel(page, panel);

  // The client review waits for the design document, so its dates moved.
  await expect.poll(() => review.getAttribute('aria-label')).not.toBe(before);

  await undoOf(page).click();
  await expect.poll(() => review.getAttribute('aria-label')).toBe(before);
});

test('links of any kind are typed in the table’s After, with a lead or a lag', async ({ page }) => {
  await asTable(page);
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  // The design document starts five working days after the workshops start.
  await expect(cell(page, SDD, 'After')).toHaveText('6SS+5d');
  const field = await editCell(page, SDD, 'After');
  await expect(field).toHaveValue('6SS+5d');
  await field.fill('6FF+2d');
  await field.press('Enter');
  await expect(cell(page, SDD, 'After')).toHaveText('6FF+2d');

  // The task's panel says the same in words.
  const panel = await openTask(page, SDD);
  await unfold(panel, 'Order');
  await expect(panel.getByRole('list', { name: 'Starts after' }).getByText('Ends 2 working days after it ends')).toBeVisible();
  await closePanel(page, panel);

  await undoOf(page).click();
  await expect(cell(page, SDD, 'After')).toHaveText('6SS+5d');
});

test('everyone with the plan open sees a change as it happens, and who else is looking', async ({ page, browser }) => {
  await asTable(page);
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();

  const other = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const hana = await other.newPage();
  await asTable(hana);
  await signInAs(hana, USERS.hana.email, '/plan/schedule');
  await expect(hana.getByText('Also open for Layla Haddad')).toBeVisible();
  const herLength = (n: number) => row(hana, UX).getByRole('cell', { name: days(n), exact: true });
  await expect(herLength(15)).toBeVisible();

  // Layla changes the prototype's length in the table; Hana's plan follows without a reload.
  await type(page, UX, 'Length', '18');
  await expect(cell(page, UX, 'Length')).toHaveText(days(18));
  await expect(herLength(18)).toBeVisible();

  await undoOf(page).click();
  await expect(herLength(15)).toBeVisible();
  await other.close();
});

test('a person with the plan open in two tabs sees in one what they do in the other, also a moment after changing something there', async ({ page, context }) => {
  await asTable(page);
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  const second = await context.newPage();
  await asTable(second);
  await second.goto('/plan/schedule');
  const tabs = [page, second] as const;
  for (const tab of tabs) await expect(cell(tab, UX, 'Length')).toHaveText(days(15));

  // Something in each, one straight after the other: neither takes the other's change for its own and keeps the old dates.
  await type(page, UX, 'Length', '18');
  await type(second, SDD, 'Length', '20');
  for (const tab of tabs) {
    await expect(cell(tab, UX, 'Length')).toHaveText(days(18), { timeout: 10_000 });
    await expect(cell(tab, SDD, 'Length')).toHaveText(days(20), { timeout: 10_000 });
  }

  await undoOf(page).click();
  await undoOf(second).click();
  for (const tab of tabs) {
    await expect(cell(tab, UX, 'Length')).toHaveText(days(15), { timeout: 10_000 });
    await expect(cell(tab, SDD, 'Length')).toHaveText(days(15), { timeout: 10_000 });
  }
});

test('a plan whose live stream the server once refused still hears about changes', async ({ page, browser }) => {
  // A server that is restarting, or waiting for its database, answers the stream with an error, and
  // a browser never retries that by itself.
  let refused = 0;
  await page.route(
    (url) => url.pathname === '/api/live',
    async (route) => {
      if (refused > 0) return route.continue();
      refused++;
      await route.fulfill({ status: 503, json: { error: 'unavailable' } });
    },
  );
  await asTable(page);
  await signInAs(page, USERS.hana.email, '/plan/schedule');
  const length = (n: number) => row(page, UX).getByRole('cell', { name: days(n), exact: true });
  await expect(length(15)).toBeVisible();
  await expect.poll(() => refused).toBe(1);

  const other = await browser.newContext();
  const layla = await other.newPage();
  await signInAs(layla, USERS.layla.email, null);
  const ux = await taskNamed(layla.request, UX);
  try {
    // Layla changes the prototype's length; Hana's plan follows without a reload.
    await trpc(layla.request, 'plan.updateTask', { taskId: ux.id, version: ux.version, duration: 18 }, 'mutation');
    await expect(length(18)).toBeVisible({ timeout: 15_000 });
  } finally {
    const now = await taskNamed(layla.request, UX);
    await trpc(layla.request, 'plan.updateTask', { taskId: now.id, version: now.version, duration: ux.duration }, 'mutation');
  }
  // And it stays live: putting it back reaches them too.
  await expect(length(15)).toBeVisible();
  await other.close();
});

test('a length in the task panel saves once, even when Enter is pressed again before the save comes back', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  const saves: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('plan.updateTask')) saves.push(r.url());
  });
  // A slow answer, so the field is used again and left while its save is still on the way.
  await page.route(
    (url) => url.pathname.includes('plan.updateTask'),
    async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 500));
      await route.continue();
    },
  );
  const panel = await openTask(page, SDD);
  const length = await openLength(panel);
  await length.fill('30');
  await length.press('Enter');
  await length.press('Enter');
  await length.press('Tab');
  await expect.poll(async () => (await taskNamed(page.request, SDD)).duration).toBe(30);
  await expect(fact(panel, 'Length', days(30))).toBeVisible();
  expect(saves).toHaveLength(1);
  await expect(page.getByText(CONFLICT)).toHaveCount(0);

  await closePanel(page, panel);
  await undoOf(page).click();
  await expect.poll(async () => (await taskNamed(page.request, SDD)).duration).toBe(15);
});

test('what is typed in the task panel while its last save is still on the way is kept, and saved too', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  // A slow answer, so the person types on before the first save lands.
  await page.route(
    (url) => url.pathname.includes('plan.updateTask'),
    async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 800));
      await route.continue();
    },
  );
  const panel = await openTask(page, SDD);
  const original = await taskNamed(page.request, SDD);
  const now = () => taskNamed(page.request, SDD);
  try {
    // A length is saved by Enter: the field stays open with the later one, until that is saved in its turn.
    const length = await openLength(panel);
    await length.fill('30');
    await length.press('Enter');
    await length.press('End');
    await length.pressSequentially('1');
    await expect.poll(async () => (await now()).duration).toBe(30);
    await expect(length).toHaveValue('301');
    await length.press('Enter');
    await expect.poll(async () => (await now()).duration).toBe(301);
    await expect(fact(panel, 'Length', days(301))).toBeVisible();

    // Pressed again before the first answer, the later one follows it by itself.
    const again = await openLength(panel);
    await again.fill('20');
    await again.press('Enter');
    await again.fill('25');
    await again.press('Enter');
    await expect.poll(async () => (await now()).duration).toBe(25);
    await expect(fact(panel, 'Length', days(25))).toBeVisible();

    // A note is saved as it is left: left twice, it is saved with everything in it.
    await unfold(panel, 'Notes and files');
    const note = panel.getByRole('textbox', { name: 'Note' });
    await note.fill('Agreed with the client');
    await note.press('Tab');
    await note.click();
    await note.press('End');
    await note.pressSequentially(' on Tuesday.');
    await note.press('Tab');
    await expect.poll(async () => (await now()).notes).toBe('Agreed with the client on Tuesday.');
    await expect(note).toHaveValue('Agreed with the client on Tuesday.');
    await expect(page.getByText(CONFLICT)).toHaveCount(0);
  } finally {
    const task = await now();
    await trpc(page.request, 'plan.updateTask', { taskId: task.id, version: task.version, duration: original.duration, notes: original.notes }, 'mutation');
  }
});

test('the task panel put away before its last save is answered still saves what was given, and keeps what was only typed', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  // The server has kept it, and its answer is late.
  await page.route(
    (url) => url.pathname.includes('plan.updateTask'),
    async (route) => {
      const response = await route.fetch();
      await new Promise((resolve) => setTimeout(resolve, 800));
      await route.fulfill({ response });
    },
  );
  const original = await taskNamed(page.request, SDD);
  const now = () => taskNamed(page.request, SDD);
  const openNote = async (): Promise<Locator> => {
    const panel = await openTask(page, SDD);
    await unfold(panel, 'Notes and files');
    return panel;
  };
  const noteOf = (panel: Locator) => panel.getByRole('textbox', { name: 'Note' });
  try {
    let panel = await openTask(page, SDD);
    const length = await openLength(panel);
    await length.fill('20');
    await length.press('Enter');
    await length.fill('25');
    await length.press('Enter');
    await closePanel(page, panel);
    await expect.poll(async () => (await now()).duration).toBe(25);

    // A note is left by the press that puts the panel away.
    panel = await openNote();
    await noteOf(panel).fill('Agreed with the client');
    await noteOf(panel).press('Tab');
    await noteOf(panel).click();
    await noteOf(panel).press('End');
    await noteOf(panel).pressSequentially(' on Tuesday.');
    await closePanel(page, panel);
    await expect.poll(async () => (await now()).notes).toBe('Agreed with the client on Tuesday.');

    // Escape leaves no field: what was typed waits in it.
    panel = await openNote();
    await expect(noteOf(panel)).toHaveValue('Agreed with the client on Tuesday.');
    await noteOf(panel).press('End');
    await noteOf(panel).pressSequentially(' Hana wrote it down.');
    await noteOf(panel).press('Escape');
    await expect(panel).toHaveCount(0);
    panel = await openNote();
    await expect(noteOf(panel)).toHaveValue('Agreed with the client on Tuesday. Hana wrote it down.');
    await expect(page.getByText(CONFLICT)).toHaveCount(0);
  } finally {
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    const task = await now();
    await trpc(page.request, 'plan.updateTask', { taskId: task.id, version: task.version, duration: original.duration, notes: original.notes }, 'mutation');
  }
});

test('a note in the task panel never saves over a teammate’s note written meanwhile, and one’s own words are kept until one of them is chosen', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  const panel = await openTask(page, SDD);
  await unfold(panel, 'Notes and files');
  const note = panel.getByRole('textbox', { name: 'Note' });
  const original = (await taskNamed(page.request, SDD)).notes;
  const notes = async () => (await taskNamed(page.request, SDD)).notes;
  try {
    // Layla only passes through the field: the teammate's note stays, and the field shows it.
    await note.focus();
    await changeElsewhere(page, SDD, { notes: 'Agreed with the client on Tuesday.' });
    await note.blur();
    await expect(note).toHaveValue('Agreed with the client on Tuesday.');
    expect(await notes()).toBe('Agreed with the client on Tuesday.');

    // One's own is put in its place straight from the field, by a press as long as a hand's: nothing moves from under it as the field is left.
    await note.focus();
    await note.fill('Layla’s first note');
    await changeElsewhere(page, SDD, { notes: 'Moved to Monday.' });
    await expect(panel.getByText('Moved to Monday.')).toBeVisible();
    await panel.getByRole('button', { name: 'Put mine in its place' }).click({ delay: 300 });
    await expect.poll(notes).toBe('Layla’s first note');
    await expect(note).toHaveValue('Layla’s first note');

    // Layla edits a note that changed after the edit began: it is refused, not saved over the other, and both can be read.
    await note.focus();
    await note.fill('Layla’s note');
    await changeElsewhere(page, SDD, { notes: 'Moved to Thursday.' });
    await note.blur();
    await expect(panel.getByText(CONFLICT)).toBeVisible();
    await expect(note).toHaveValue('Layla’s note');
    await expect(panel.getByText('Moved to Thursday.')).toBeVisible();
    expect(await notes()).toBe('Moved to Thursday.');

    // Theirs is kept, and stands in the field.
    await panel.getByRole('button', { name: 'Keep theirs' }).click();
    await expect(note).toHaveValue('Moved to Thursday.');
    expect(await notes()).toBe('Moved to Thursday.');

    // Or one's own is put in its place, knowing what it replaces.
    await note.focus();
    await note.fill('Layla’s second note');
    await changeElsewhere(page, SDD, { notes: 'Moved to Sunday.' });
    await note.blur();
    await expect(panel.getByText('Moved to Sunday.')).toBeVisible();
    await panel.getByRole('button', { name: 'Put mine in its place' }).click();
    await expect.poll(notes).toBe('Layla’s second note');
    await expect(note).toHaveValue('Layla’s second note');
  } finally {
    const now = await taskNamed(page.request, SDD);
    await trpc(page.request, 'plan.updateTask', { taskId: now.id, version: now.version, notes: original }, 'mutation');
  }
});

test('moving straight from one of the task panel’s dates to the next saves both, with no false conflict', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  // A slow answer, so each is opened while the one before it is still being saved.
  await page.route(
    (url) => url.pathname.includes('plan.updateTask'),
    async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 500));
      await route.continue();
    },
  );
  const panel = await openTask(page, SDD);
  const original = await taskNamed(page.request, SDD);
  const now = () => taskNamed(page.request, SDD);
  try {
    // The length, then straight into the contract's date: the date goes on top of the new length.
    const length = await openLength(panel);
    await length.fill('30');
    await length.press('Enter');
    await fact(panel, 'Contract date').click();
    const contract = panel.getByRole('group', { name: 'Contract date' });
    await expect.poll(async () => (await now()).duration).toBe(30);
    await typeDay(contract, '2027-06-30');
    await panel.getByRole('button', { name: 'Save 30 June', exact: true }).click();
    await expect.poll(async () => (await now()).deadline).toBe('2027-06-30');
    expect((await now()).duration).toBe(30);

    // The length, then straight into the finish, which that length has just moved: the person's own
    // change, not a teammate's, so the finish they choose is saved too.
    await fact(panel, 'Length').click();
    await panel.getByRole('textbox', { name: 'Length' }).fill('20');
    await panel.getByRole('textbox', { name: 'Length' }).press('Enter');
    await fact(panel, 'Finish').click();
    await expect.poll(async () => (await now()).duration).toBe(20);
    const finish = panel.getByRole('group', { name: 'Finish' });
    await typeDay(finish, original.finish);
    await panel.getByRole('button', { name: 'Save 14 February', exact: true }).click();
    await expect.poll(async () => (await now()).duration).toBe(original.duration);
    await expect(page.getByText(CONFLICT)).toHaveCount(0);
  } finally {
    const task = await now();
    await trpc(page.request, 'plan.updateTask', { taskId: task.id, version: task.version, duration: original.duration, deadline: original.deadline }, 'mutation');
  }
});

test('what is typed while a save is on its way survives the plan coming back before that save answers', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  const panel = await openTask(page, SDD);
  const length = await openLength(panel);
  await expect(length).toHaveValue('15');
  const original = await taskNamed(page.request, SDD);
  // The save reaches the server at once but its answer is held, and so is the plan, until the person
  // has typed more. The plan, fetched again on the server's word that the task changed, then comes
  // back first, as it can on a slow connection.
  const answer = gate();
  const plan = gate();
  await page.route(
    (url) => url.pathname.includes('plan.updateTask'),
    async (route) => {
      const response = await route.fetch();
      await answer.opened;
      await route.fulfill({ response });
    },
  );
  await page.route(
    (url) => url.pathname.includes('plan.get'),
    async (route) => {
      await plan.opened;
      await route.continue();
    },
  );
  try {
    await length.fill('30');
    await length.press('Enter');
    await expect.poll(async () => (await taskNamed(page.request, SDD)).duration).toBe(30);
    await length.press('End');
    await length.pressSequentially('1');
    plan.open();
    await expect(line(page, SDD)).toHaveAccessibleName(/ to 7 Mar\. /);
    answer.open();
    await expect(length).toHaveValue('301');
    await expect(panel.getByRole('button', { name: 'Save', exact: true })).toBeEnabled();
    await length.press('Enter');
    await expect.poll(async () => (await taskNamed(page.request, SDD)).duration).toBe(301);
    await expect(fact(panel, 'Length', days(301))).toBeVisible();
    await expect(page.getByText(CONFLICT)).toHaveCount(0);
  } finally {
    answer.open();
    plan.open();
    const task = await taskNamed(page.request, SDD);
    await trpc(page.request, 'plan.updateTask', { taskId: task.id, version: task.version, duration: original.duration }, 'mutation');
  }
});

test('undoing a change made straight after another, before the plan caught up, puts back what the first left', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  // Slow saves, so the finish is saved before the plan shows the new length.
  await page.route(
    (url) => url.pathname.includes('plan.updateTask'),
    async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 800));
      await route.continue();
    },
  );
  const panel = await openTask(page, SDD);
  const original = await taskNamed(page.request, SDD);
  const now = () => taskNamed(page.request, SDD);
  try {
    // 15 days, then 20, then a finish that makes it 15 again.
    const length = await openLength(panel);
    await length.fill('20');
    await length.press('Enter');
    await fact(panel, 'Finish').click();
    await typeDay(panel.getByRole('group', { name: 'Finish' }), original.finish);
    await panel.getByRole('button', { name: 'Save 14 February', exact: true }).click();
    await expect.poll(async () => (await now()).version).toBe(original.version + 2);
    expect((await now()).duration).toBe(original.duration);
    await closePanel(page, panel);

    // The finish is undone first, back to the 20 days the length change left, then the length.
    const undo = undoOf(page);
    await undo.click();
    await expect.poll(async () => (await now()).duration).toBe(20);
    await undo.click();
    await expect.poll(async () => (await now()).duration).toBe(original.duration);
    expect((await now()).version).toBe(original.version + 4);
  } finally {
    const task = await now();
    if (task.duration !== original.duration) {
      await trpc(page.request, 'plan.updateTask', { taskId: task.id, version: task.version, duration: original.duration }, 'mutation');
    }
  }
});

test('two people added in the task panel one straight after the other are both kept, with no false conflict', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  // A slow answer, so the second person is added before the panel shows the first.
  await page.route(
    (url) => url.pathname.includes('plan.assign'),
    async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 800));
      await route.continue();
    },
  );
  await openTask(page, SDD);
  const original = await taskNamed(page.request, SDD);
  const people = async () => (await taskNamed(page.request, SDD)).assignees.length;
  try {
    await panelOf(page, SDD).getByRole('button', { name: 'Yousef Karim. Press to change who does it' }).click();
    const who = page.getByRole('dialog', { name: 'Who does it' });
    await who.getByRole('button', { name: /^Someone else/ }).click();
    await who.getByRole('button', { name: 'Give it to Tariq Habib' }).click();
    await who.getByRole('button', { name: 'Give it to Sami Odeh' }).click();
    const doIt = who.getByRole('list', { name: 'Does it now' });
    await expect(doIt.getByRole('button', { name: 'Take Tariq Habib off it' })).toBeVisible();
    await expect(doIt.getByRole('button', { name: 'Take Sami Odeh off it' })).toBeVisible();
    await expect.poll(people).toBe(original.assignees.length + 2);
    await expect(page.getByText(CONFLICT)).toHaveCount(0);
    await closePanel(page, who);

    // Undo takes them off again, the last added first.
    const undo = undoOf(page);
    await undo.click();
    await expect.poll(people).toBe(original.assignees.length + 1);
    await undo.click();
    await expect.poll(people).toBe(original.assignees.length);
    await expect(page.getByText(GONE)).toHaveCount(0);
  } finally {
    const task = await taskNamed(page.request, SDD);
    if (task.assignees.length !== original.assignees.length) {
      await trpc(page.request, 'plan.assign', { taskId: task.id, assignees: original.assignees, expected: task.assignees }, 'mutation');
    }
  }
});

test('After opened again before the table shows its last change saves on top of it, with no false conflict', async ({ page }) => {
  await asTable(page);
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  const after = cell(page, SDD, 'After');
  await expect(after).toHaveText('6SS+5d');
  const original = await taskNamed(page.request, SDD);
  const before = await linksInto(page.request, original.id);
  // The plan comes back slowly, so the table still shows the old links when the cell is opened again.
  const slow = async (route: Route) => {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    await route.continue();
  };
  const isPlan = (url: URL) => url.pathname.includes('plan.get');
  await page.route(isPlan, slow);
  try {
    await type(page, SDD, 'After', '6SS+5d,4');
    await expect.poll(async () => (await linksInto(page.request, original.id)).length).toBe(2);
    await expect(after).toHaveText('6SS+5d');
    const field = await editCell(page, SDD, 'After');
    await expect(field).toHaveValue('6SS+5d');
    await field.fill('6FF+2d');
    await field.press('Enter');
    await expect(after).toHaveText('6FF+2d');
    await expect(page.getByText(CONFLICT)).toHaveCount(0);
    await page.unroute(isPlan, slow);

    // Undo puts back the two links, then the one the plan began with.
    const types = async () => (await linksInto(page.request, original.id)).map((l) => l.type).sort();
    const undo = undoOf(page);
    await undo.click();
    await expect.poll(types).toEqual(['FS', 'SS']);
    await undo.click();
    await expect.poll(types).toEqual(['SS']);
    await expect(after).toHaveText('6SS+5d');
    await expect(page.getByText(GONE)).toHaveCount(0);
  } finally {
    await page.unroute(isPlan, slow);
    const links = await linksInto(page.request, original.id);
    if (links.length !== 1 || links[0]!.type !== 'SS') {
      const bare = (list: IncomingLink[]) => list.map(({ predecessorId, type, lag, lagUnit }) => ({ predecessorId, type, lag, lagUnit }));
      await trpc(page.request, 'plan.setPredecessors', { taskId: original.id, links: bare(before), expected: bare(links) }, 'mutation');
    }
  }
});

test('a cell of the table never saves over a teammate’s change made while it was open', async ({ page }) => {
  await asTable(page);
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  const length = cell(page, UX, 'Length');
  const original = await taskNamed(page.request, UX);
  try {
    // Opened and left as it was: nothing is saved, and the teammate's length stays.
    const first = await editCell(page, UX, 'Length');
    await expect(first).toHaveValue('15');
    await changeElsewhere(page, UX, { duration: 17 });
    await first.press('Enter');
    await expect(length).toHaveText(days(17));
    expect((await taskNamed(page.request, UX)).duration).toBe(17);

    // Opened and changed while the teammate changed the length: refused, not saved over theirs.
    const second = await editCell(page, UX, 'Length');
    await second.fill('18');
    await changeElsewhere(page, UX, { duration: 19 });
    await second.press('Enter');
    await expect(page.getByText(CONFLICT)).toBeVisible();
    await expect(length).toHaveText(days(19));
    expect((await taskNamed(page.request, UX)).duration).toBe(19);

    // Opened and changed while the teammate changed something else: the length goes on top of it.
    const third = await editCell(page, UX, 'Length');
    await third.fill('16');
    await changeElsewhere(page, UX, { notes: 'Prototype reviewed with the nurses.' });
    await third.press('Enter');
    await expect(length).toHaveText(days(16));
    // The cell says it from the press on, before it is saved.
    await expect.poll(() => taskNamed(page.request, UX)).toMatchObject({ duration: 16, notes: 'Prototype reviewed with the nurses.' });
  } finally {
    const task = await taskNamed(page.request, UX);
    await trpc(page.request, 'plan.updateTask', { taskId: task.id, version: task.version, duration: original.duration, notes: original.notes }, 'mutation');
  }
});

test('what is typed in the table stands in its cell from the press on, takes along what follows, and goes back with the reason when it is refused', async ({ page }) => {
  await asTable(page);
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  const original = await taskNamed(page.request, UX);
  const finish = cell(page, UX, 'Finish');
  const [length, was, ended] = [cell(page, UX, 'Length'), days(original.duration), await finish.innerText()];
  const { opened, open } = gate();
  let refuse = false;
  await page.route(
    (url) => url.pathname.startsWith('/trpc/') && url.pathname.includes('plan.updateTask'),
    async (route: Route) => {
      if (refuse) return route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify([{ error: { json: { message: 'notAllowed', code: -32003, data: { code: 'FORBIDDEN', httpStatus: 403, path: 'plan.updateTask' } } } }]) });
      await opened;
      await route.continue();
    },
  );
  try {
    // Nothing has reached the server yet, and the length, the day it ends on and the name are what was typed.
    await (await editCell(page, UX, 'Length')).fill(String(original.duration + 3));
    await page.keyboard.press('Enter');
    await expect(length).toHaveText(days(original.duration + 3));
    await expect(finish).not.toHaveText(ended);
    await page.keyboard.press('F2');
    await expect(page.locator(':focus')).toHaveValue(UX);
    await page.locator(':focus').fill('Prototype the patients can try');
    await page.keyboard.press('Enter');
    await expect(row(page, 'Prototype the patients can try')).toBeVisible();
    expect(await taskNamed(page.request, UX)).toMatchObject({ duration: original.duration });
    open();
    await expect.poll(async () => (await trpc<{ tasks: Task[] }>(page.request, 'plan.get', { projectId: DEMO.project }, 'query')).tasks.find((x) => x.id === original.id)).toMatchObject({ name: 'Prototype the patients can try', duration: original.duration + 3 });
    // One change each for the keys that take it back.
    await page.keyboard.press('Control+z');
    await expect(row(page, UX)).toBeVisible();
    await page.keyboard.press('Control+z');
    await expect(length).toHaveText(was);
    await expect(finish).toHaveText(ended);
    // By its id: the server may still have the name it was given while the page already shows the old one.
    await expect.poll(async () => (await trpc<{ tasks: Task[] }>(page.request, 'plan.get', { projectId: DEMO.project }, 'query')).tasks.find((x) => x.id === original.id)).toMatchObject({ name: UX, duration: original.duration });

    refuse = true;
    await (await editCell(page, UX, 'Length')).fill(String(original.duration + 5));
    await page.keyboard.press('Enter');
    await expect(page.getByRole('alert').filter({ hasText: /\S/ })).toBeVisible();
    await expect(length).toHaveText(was);
  } finally {
    refuse = false;
    open();
    const task = (await trpc<{ tasks: Task[] }>(page.request, 'plan.get', { projectId: DEMO.project }, 'query')).tasks.find((x) => x.id === original.id)!;
    await trpc(page.request, 'plan.updateTask', { taskId: task.id, version: task.version, name: UX, duration: original.duration }, 'mutation');
  }
});

test('After refuses a row number that moved while it was open, rather than link the wrong task', async ({ page }) => {
  await asTable(page);
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await expect(rowNumber(page, SDD, 7)).toBeVisible();
  const field = await editCell(page, SDD, 'After');
  await expect(field).toHaveValue('6SS+5d');
  // Row 4 is the kick-off when the edit begins. A teammate then adds a task after row 3, so the
  // kick-off moves to row 5 and the new task takes row 4.
  const mobilise = await taskNamed(page.request, 'Mobilise the team and tools');
  const refetched = page.waitForResponse((r) => r.url().includes('plan.get'));
  const added = await trpc<{ id: string }>(page.request, 'plan.addTask', { projectId: DEMO.project, name: 'Visit the hospital', afterTaskId: mobilise.id }, 'mutation');
  await refetched;
  try {
    await expect(rowNumber(page, SDD, 8)).toBeVisible();
    await field.fill('4');
    await field.press('Enter');
    await expect(page.getByText('The rows were renumbered while you typed, so row 4 may not be the task you meant. Nothing was saved; check the numbers and try again.')).toBeVisible();
    await expect(cell(page, SDD, 'After')).toHaveText('7SS+5d');
  } finally {
    const visit = await taskNamed(page.request, 'Visit the hospital');
    await trpc(page.request, 'plan.deleteTasks', { projectId: DEMO.project, tasks: [{ taskId: added.id, version: visit.version }] }, 'mutation');
  }
  await expect(rowNumber(page, SDD, 7)).toBeVisible();
  await expect(cell(page, SDD, 'After')).toHaveText('6SS+5d');
});

test('Undo never reaches back into a project left by switching organisation', async ({ page, browser }) => {
  // A co-manager of the demo project who also has a personal organisation of their own.
  const email = 'rana.aziz@example.test';
  await signInAs(page, email, null);
  const me = await trpc<{ user: { id: string }; organisations: { kind: string }[] }>(page.request, 'me.get', undefined, 'query');
  await asTable(page, me.user.id);
  expect(me.organisations.map((o) => o.kind)).toEqual(['personal']);
  const manager = await browser.newContext();
  const pm = await manager.newPage();
  await signInAs(pm, USERS.layla.email, null);
  const { link } = await trpc<{ link: string }>(pm.request, 'invitations.create', { email, orgRole: 'member', projectId: DEMO.project, projectRole: 'co_manager' }, 'mutation');
  await manager.close();
  await trpc(page.request, 'invitations.accept', { id: new URL(link).pathname.split('/').pop() }, 'mutation');

  await page.goto('/plan/schedule');
  await type(page, UX, 'Length', '18');
  await expect(cell(page, UX, 'Length')).toHaveText(days(18));
  await expect(undoOf(page)).toBeEnabled();
  try {
    // To the personal organisation and back, without reloading the page.
    await projectButton(page, 'Qamar patient portal').click();
    await page.getByRole('menuitem', { name: 'Personal' }).click();
    // Its owner, with no project there, lands on Organisation → Projects (docs/delivery-and-agile.md section 4.7), the
    // portfolio since Phase 5c, which says "No projects yet" (docs/closure-and-portfolio.md section 3.5).
    await expect(page.getByRole('heading', { name: 'No projects yet' })).toBeVisible();
    await projectButton(page, 'Personal').click();
    await page.getByRole('menuitem', { name: 'Sarab Systems' }).click();
    // Plan opens on its own page, and the Schedule is one click from it.
    await openSpace(page, 'Plan');
    await expectPage(page, 'Plan');
    await mainNav(page).getByRole('link', { name: 'Schedule', exact: true }).click();
    await expect(heading(page, 'Schedule')).toBeVisible();

    // Nothing of what was done before is left to undo, by its button or by its keys.
    await expect(cell(page, UX, 'Length')).toHaveText(days(18));
    await expect(undoOf(page)).toBeDisabled();
    await page.keyboard.press('ControlOrMeta+z');
    await expect(cell(page, UX, 'Length')).toHaveText(days(18));
    expect((await taskNamed(page.request, UX)).duration).toBe(18);
  } finally {
    const task = await taskNamed(page.request, UX);
    await trpc(page.request, 'plan.updateTask', { taskId: task.id, version: task.version, duration: 15 }, 'mutation');
  }
});

test('undoing a change of links puts back the same tasks, even after the rows moved', async ({ page }) => {
  await asTable(page);
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await type(page, SDD, 'After', '6FF+2d');
  const after = cell(page, SDD, 'After');
  await expect(after).toHaveText('6FF+2d');

  // A teammate adds a task near the top, so every row below it moves down by one.
  const mobilise = await taskNamed(page.request, 'Mobilise the team and tools');
  const added = await trpc<{ id: string }>(page.request, 'plan.addTask', { projectId: DEMO.project, name: 'Visit the hospital', afterTaskId: mobilise.id }, 'mutation');
  try {
    await expect(after).toHaveText('7FF+2d');
    await undoOf(page).click();
    // Still the requirements workshops, now on row 7: not whatever moved onto row 6.
    await expect(after).toHaveText('7SS+5d');
  } finally {
    const visit = await taskNamed(page.request, 'Visit the hospital');
    await trpc(page.request, 'plan.deleteTasks', { projectId: DEMO.project, tasks: [{ taskId: added.id, version: visit.version }] }, 'mutation');
  }
  await expect(after).toHaveText('6SS+5d');
});

test('Undo does not overwrite a teammate’s later change, and says why', async ({ page }) => {
  await asTable(page);
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  const length = cell(page, UX, 'Length');
  await type(page, UX, 'Length', '18');
  await expect(length).toHaveText(days(18));
  // The cell says it from the press on. The teammate changes it once it is saved.
  await expect.poll(async () => (await taskNamed(page.request, UX)).duration).toBe(18);
  try {
    await changeElsewhere(page, UX, { duration: 20 });
    await expect(length).toHaveText(days(20));
    await undoOf(page).click();
    await expect(page.getByText(GONE)).toBeVisible();
    await expect(length).toHaveText(days(20));
    expect((await taskNamed(page.request, UX)).duration).toBe(20);
  } finally {
    await changeElsewhere(page, UX, { duration: 15 });
  }
});

test('with a row in hand, Enter and Delete on a button of the page keep their meaning, and only that row is a Tab stop', async ({ page }) => {
  await asTable(page);
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  const table = page.getByRole('table', { name: 'The Schedule as a table' });
  const name = row(page, SDD).getByRole('button', { name: SDD, exact: true });
  await expect(name).toBeVisible();
  // Every cell stands under a heading that a screen reader reads with it.
  for (const column of ['State', 'Start', 'Finish', 'Due', 'People', 'Done', 'Length', 'After', 'Room']) await expect(table.getByRole('columnheader', { name: column, exact: true })).toBeAttached();
  await expect(cell(page, SDD, 'Length')).toHaveText(days(15));

  // Of all the names one is a Tab stop, and the arrow keys go on from there.
  const stops = table.locator('[role="rowheader"] [tabindex="0"], [role="rowheader"] button:not([tabindex])');
  await name.focus();
  await expect(stops).toHaveCount(1);
  await expect(stops).toHaveAccessibleName(SDD);

  const show = page.getByRole('main').getByRole('button', { name: 'More', exact: true });
  await show.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('menu', { name: 'More' })).toBeVisible();
  await expect(panelOf(page, SDD)).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu', { name: 'More' })).toHaveCount(0);
  await expect(show).toBeFocused();
  await expect(stops).toHaveAccessibleName(SDD);

  const confirm = page.getByRole('dialog', { name: `Delete ${SDD}?` });
  await page.keyboard.press('Delete');
  await expect(confirm).toHaveCount(0);
  // On the row itself, the keys act on it.
  await name.focus();
  await page.keyboard.press('Delete');
  await expect(confirm).toBeVisible();
  await confirm.getByRole('button', { name: 'Keep', exact: true }).click();
  await expect(confirm).toHaveCount(0);
  await expect(name).toBeFocused();
});

test('in the task panel, the choice of how much time a person gives is named for that person', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  const panel = await openTask(page, SDD);
  await panel.getByRole('button', { name: 'Yousef Karim. Press to change who does it' }).click();
  const who = page.getByRole('dialog', { name: 'Who does it' });
  const time = who.getByRole('group', { name: 'How much of Yousef Karim’s time it takes' });
  await expect(time.getByRole('button', { name: '100%' })).toHaveAttribute('aria-pressed', 'true');
  await who.getByRole('button', { name: 'Back to the task' }).click();
  await expect(panel).toBeVisible();
});

test('a team member lands on Today, finds their tasks in Run, marks one done, can undo it, and sees the plan without changing it', async ({ page }) => {
  await signInAs(page, USERS.yousef.email);
  // An earlier journey leaves Yousef reading in Arabic; this one reads in English.
  await setLanguage(page.request, 'en');
  await page.goto('/');
  await expectPage(page, 'Today');
  // Run opens on its home, and Tasks opens at their own tasks.
  await openSpace(page, 'Run');
  await expect(heading(page, '5 commitments are past their dates')).toBeVisible();
  await mainNav(page).getByRole('link', { name: 'Tasks', exact: true }).click();
  await expect(heading(page, 'Tasks')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mine', exact: true })).toHaveAttribute('aria-pressed', 'true');
  // The design document is late, so it is the piece in hand.
  const inHand = page.getByRole('main').getByRole('heading', { level: 2 }).first();
  await expect(inHand).toHaveText(SDD);
  await expect(page.getByText('24 days late · due 14 Feb')).toBeVisible();

  await page.getByRole('button', { name: 'Mark it done' }).click();
  await expect(told(page, `${SDD} is done`)).toBeVisible();
  await expect.poll(async () => (await taskNamed(page.request, SDD)).status).toBe('done');
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(inHand).toHaveText(SDD);
  await expect.poll(async () => (await taskNamed(page.request, SDD)).percentComplete).toBe(60);

  await openSpace(page, 'Plan');
  await mainNav(page).getByRole('link', { name: 'Schedule', exact: true }).click();
  await expect(heading(page, 'Schedule')).toBeVisible();
  // Nothing here changes the plan: no row to add or choose, and of its cells only how much of one's own work is done.
  await page.getByRole('button', { name: 'Table', exact: true }).click();
  await expect(row(page, SDD)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add a task' })).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: /^Choose / })).toHaveCount(0);
  await expect(page.locator('[data-cell]:not([data-cell$=":done"])')).toHaveCount(0);
  await expect(page.getByRole('main').getByRole('button', { name: 'Undo', exact: true })).toHaveCount(0);
  const panel = await openTask(page, SDD);
  await unfold(panel, 'Dates');
  await expect(panel.getByRole('button', { name: /^Length: / })).toHaveCount(0);
  await expect(panel.getByText(days(15))).toBeVisible();
});

test('the List is a table grouped by phase, whose headings sort the rows inside each phase (UX-48)', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/run/tasks?view=list');
  await expect(heading(page, 'Tasks')).toBeVisible();
  const table = page.getByRole('table', { name: 'Every task, by phase' });
  for (const name of ['Done', 'Task', 'State', 'Due', 'Person', 'Waits for']) await expect(table.getByRole('columnheader', { name, exact: true })).toBeVisible();
  // The name opens the task; how it stands, its date and its person sit beside it, not at the far edge.
  const sdd = table.getByRole('row').filter({ has: page.getByRole('button', { name: SDD, exact: true }) });
  await expect(sdd.getByRole('cell')).toHaveCount(6);
  await expect(sdd.getByRole('cell').nth(2)).toHaveText(/^24\sdays\slate\s*60%\sdone$/);
  const due = table.getByRole('columnheader', { name: 'Due' });
  await due.getByRole('button').click();
  await expect(due).toHaveAttribute('aria-sort', 'ascending');
  // Sorting keeps the phases: each phase's heading still leads its own rows, which now stand by their dates.
  const design = table.getByRole('rowgroup', { name: 'Design' });
  const names = async () => (await design.getByRole('checkbox', { name: /^Done: / }).evaluateAll((all) => all.map((x) => x.getAttribute('aria-label')!.slice(6))));
  await expect.poll(names).toEqual(['Requirements workshops', UX, SDD, REVIEW, 'Solution design accepted']);
  await due.getByRole('button').click();
  await expect(due).toHaveAttribute('aria-sort', 'descending');
  await expect.poll(names).toEqual(['Solution design accepted', REVIEW, SDD, UX, 'Requirements workshops']);
  await sdd.getByRole('button', { name: SDD, exact: true }).click();
  await expect(panelOf(page, SDD)).toBeVisible();
});

test('Deputy opens over the plan on a laptop, so the timeline keeps its width and the page’s heading stays on its line (UX-47)', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();
  const timeline = page.getByRole('region', { name: 'Timeline' });
  const before = (await timeline.boundingBox())!;
  const add = page.getByRole('main').getByRole('button', { name: 'Add a task', exact: true });
  const title = heading(page, 'Schedule');
  const beside = async () => Math.abs((await add.boundingBox())!.y - (await title.boundingBox())!.y);
  const besideBefore = await beside();
  await page.keyboard.press('Control+j');
  const deputy = page.getByRole('complementary', { name: 'Deputy' });
  await expect(deputy).toBeVisible();
  const after = (await timeline.boundingBox())!;
  expect(Math.abs(after.width - before.width)).toBeLessThanOrEqual(2);
  expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(1);
  expect(await beside()).toBeLessThanOrEqual(besideBefore + 1);
  // Over the page, Escape puts it away again.
  await page.keyboard.press('Escape');
  await expect(deputy).toHaveCount(0);
});

test('the Undo beside what was done reverts the change it names, not the latest one', async ({ page }) => {
  const HANDBOOK = 'Write the operations handbook';
  await signInAs(page, USERS.yousef.email);
  await setLanguage(page.request, 'en');
  await page.goto('/run/tasks?view=list');
  await expect(heading(page, 'Tasks')).toBeVisible();
  try {
    await page.getByRole('group', { name: 'Whose work' }).getByRole('button', { name: `YK, ${USERS.yousef.name}` }).click();
    const done = (name: string) => page.getByRole('checkbox', { name: `Done: ${name}` });
    await done(SDD).click();
    await expect(told(page, `${SDD} is done`)).toBeVisible();
    // A later change, made in another task's panel, which says it there.
    await page.getByRole('table', { name: 'Every task, by phase' }).getByRole('button', { name: HANDBOOK, exact: true }).click();
    const panel = panelOf(page, HANDBOOK);
    await panel.getByRole('button', { name: 'More done' }).click();
    await expect.poll(async () => (await taskNamed(page.request, HANDBOOK)).percentComplete).toBeGreaterThan(0);
    await closePanel(page, panel);

    await undoBeside(page, `${SDD} is done`).click();
    await expect(done(SDD)).toHaveAttribute('aria-checked', 'false');
    await expect.poll(async () => (await taskNamed(page.request, SDD)).percentComplete).toBe(60);
    expect((await taskNamed(page.request, HANDBOOK)).percentComplete).toBeGreaterThan(0);
  } finally {
    // Back as the demo has them: the design document 60% along, the handbook not started.
    for (const [name, status, percent] of [
      [SDD, 'in_progress', 60],
      [HANDBOOK, 'not_started', 0],
    ] as const) {
      const task = await taskNamed(page.request, name);
      if (task.status !== status || task.percentComplete !== percent) {
        await trpc(page.request, 'tasks.updateProgress', { taskId: task.id, version: task.version, status, percent }, 'mutation');
      }
    }
  }
});

test('the board moves a task between statuses', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/run/tasks?view=board');
  const inProgress = page.getByRole('region', { name: 'In progress' });
  const done = page.getByRole('region', { name: 'Done' });
  const card = (column: Locator) => column.getByRole('button', { name: SDD, exact: true });
  await expect(card(inProgress)).toBeVisible();
  // A card's moves are in its menu, so the card is one line of details tall (UX-65). The menu says where the task is now.
  await inProgress.getByRole('button', { name: `Move ${SDD}` }).click();
  const moves = page.getByRole('menu', { name: `Move ${SDD}` }).getByRole('menuitemradio');
  await expect(moves).toHaveText(['Not started', 'In progress', 'Done']);
  await expect(moves.nth(1)).toHaveAttribute('aria-checked', 'true');
  await moves.nth(2).click();
  await expect(told(page, `${SDD} is done`)).toBeVisible();
  await expect(card(inProgress)).toHaveCount(0);
  await expect(card(done)).toBeVisible();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(card(inProgress)).toBeVisible();
  await expect.poll(async () => (await taskNamed(page.request, SDD)).percentComplete).toBe(60);
});

test('the workload shows each person’s working days with the numbers, and the tasks behind a week', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/run/tasks?view=workload');
  const week = page.getByRole('group', { name: 'The weeks of Tariq Habib' }).getByRole('button', { name: 'Week of 14 March, 9 working days, 4 days over' });
  await expect(week).toBeVisible();
  await week.click();
  await expect(week).toHaveAttribute('aria-expanded', 'true');
  const opened = page.getByRole('region', { name: 'Week of 14 March, 9 working days' });
  await expect(opened.getByRole('heading', { name: 'Week of 14 Mar, 9 working days' })).toBeVisible();
  await expect(opened.getByText('On the fullest day the work takes 200% of the day.')).toBeVisible();
  await expect(opened.getByRole('listitem').filter({ hasText: 'Build appointment booking' })).toContainText('due 11 Apr');
  await opened.getByRole('button', { name: 'Build appointment booking' }).click();
  await expect(panelOf(page, 'Build appointment booking')).toBeVisible();
});

test('the sponsor sees the plan and the tasks, but not the team’s workload', async ({ page }) => {
  await signInAs(page, USERS.omar.email, '/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();
  await expect(line(page, SDD)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add a task' })).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: /^Choose / })).toHaveCount(0);
  await page.goto('/run/tasks?view=workload');
  await expect(heading(page, 'Tasks')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Workload', exact: true })).toHaveCount(0);
  // A link to the workload opens the sponsor's usual view, with its content, not a selected tab over
  // an empty page. Nothing is assigned to the sponsor, so they get every task's card on the Board rather than an empty list of their own.
  await expect(page.getByRole('button', { name: 'Board', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('region', { name: 'In progress' }).getByText(SDD)).toBeVisible();
});

test('whoever joins is one of the project’s people at once: every task’s card, a workload that opens, and nothing of their own yet', async ({ page, browser }) => {
  // Invited to an address that no person on the project has: joining makes them one (migration 0192).
  const email = 'new.teammate@example.test';
  const pm = await browser.newContext();
  const pmPage = await pm.newPage();
  await signInAs(pmPage, USERS.layla.email, null);
  await trpc(pmPage.request, 'invitations.create', { email, orgRole: 'member', projectId: DEMO.project, projectRole: 'team' }, 'mutation');
  await pm.close();

  await signInAs(page, email, '/');
  await page.getByRole('button', { name: 'Join the project' }).click();
  await expectPage(page, 'Today');
  await openSpace(page, 'Run');
  await mainNav(page).getByRole('link', { name: 'Tasks', exact: true }).click();
  await expect(heading(page, 'Tasks')).toBeVisible();
  // Nothing is assigned to them yet, so they start on every task's card, on the Board.
  await expect(page.getByRole('button', { name: 'Board', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'List', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Workload', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Workload', exact: true })).toHaveAttribute('aria-pressed', 'true');
  // A team member sees the weeks of their own, and theirs are empty.
  await expect(page.getByRole('heading', { name: 'No planned work in these weeks' })).toBeVisible();
  // Mine has nothing of theirs, and doesn't say that they aren't on the team.
  await page.getByRole('button', { name: 'Mine', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Mine', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('heading', { name: 'You aren’t on this project’s team' })).toHaveCount(0);
});

test('a client representative is not shown the plan, and is pointed to Today', async ({ page }) => {
  await signInAs(page, USERS.salma.email);
  await expectPage(page, 'Today');
  // Their Plan lists the Team and the documents shared with them, never the Schedule.
  await openSpace(page, 'Plan');
  await expect(mainNav(page).getByRole('link', { name: 'People', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Schedule' })).toHaveCount(0);
  await page.goto('/plan/schedule');
  await expect(page.getByRole('heading', { name: 'This isn’t here, or it isn’t shared with you.' })).toBeVisible();
  await expect(page.getByText(SDD)).toHaveCount(0);
  await page.getByRole('main').getByRole('link', { name: 'Today', exact: true }).click();
  await expectPage(page, 'Today');
});

test('the plan says when Go-live lands and what that rests on, keeps its contract date beside it, and its counts filter it', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();
  // When it lands if the rest goes to plan, and at the pace so far, each with what it rests on.
  await expect(sentence(page)).toHaveText(/^The Schedule as planned, from 10\sJanuary to 26\sSeptember\. Go-\u2060?live lands on 26\sSeptember if the rest goes to plan\.$/);
  await expect(projectButton(page, 'Qamar patient portal')).toHaveAccessibleName(/31\sAug in the contract, 8\sDec at the pace so far$/);
  // Its line has the plan's own date and the contract's.
  await expect(line(page, 'Go-live')).toHaveAccessibleName(/^Go-live\. Milestone\. 22 Aug\. Due 31 Aug\. /);
  // "Solution design accepted" was due on 7 March and is not done; more would be missed if everything unfinished starts today.
  await expect(line(page, 'Solution design accepted')).toHaveAccessibleName(/^Solution design accepted\. Milestone\. 28 Feb\. Due 7 Mar\. 3 days late, /);
  await expect(page.getByText(/^1\scontract date missed$/)).toBeVisible();
  await expect(page.getByText('No contract date missed')).toHaveCount(0);
  await page.getByRole('button', { name: 'From today', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Schedule' })).toContainText('5 more contract dates would be missed.');
  await expect(line(page, 'Go-live')).toHaveAccessibleName(/^Go-live\. Milestone\. 26 Sep\. Due 31 Aug\. 26 days (late|after)/);
  await page.getByRole('button', { name: 'As planned', exact: true }).click();

  const late = page.getByRole('group', { name: 'Show', exact: true }).getByRole('button', { name: /^Late \d+$/ });
  await expect(late).toHaveAttribute('aria-pressed', 'false');
  await late.click();
  await expect(late).toHaveAttribute('aria-pressed', 'true');
  await expect(line(page, SDD)).toBeVisible();
  await expect(line(page, 'Requirements workshops')).toHaveCount(0);
  // Appointment booking cannot start until the design is accepted: it is waiting, not late or behind.
  await expect(line(page, 'Build appointment booking')).toHaveCount(0);
  await page.getByRole('group', { name: 'Show', exact: true }).getByRole('button', { name: 'All 28' }).click();
  await expect(late).toHaveAttribute('aria-pressed', 'false');
  await expect(line(page, 'Requirements workshops')).toBeVisible();
});

test('a task waiting on late work names every late piece that holds it up first, not its own owner, and opens them', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/run/commitments?view=list');
  await expect(heading(page, 'All commitments')).toBeVisible();
  // The row says what it waits for, not "Less is done than the plan expects by now"; what it waits for says the same of what
  // holds it up, so the two late pieces stand at the head of the list, late on their own.
  const table = page.getByRole('table', { name: 'Commitments, by cause' });
  const row = table.getByRole('row').filter({ has: page.getByRole('rowheader', { name: 'Build appointment booking', exact: true }) });
  await expect(row).toContainText('Waits for Solution design accepted');
  await expect(table.getByRole('rowgroup').filter({ hasText: 'Late on their own' }).getByRole('row')).toHaveCount(3);
  await expect(row.getByText('Less is done than the plan expects by now')).toHaveCount(0);

  await page.goto('/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();
  const panel = await openTask(page, 'Build appointment booking');
  // The panel opens with what it waits for, not behind, and with the late pieces that hold it up, each with its owner and its days.
  await expect(panel.getByText('Waits for Solution design accepted')).toBeVisible();
  await expect(panel.getByText(/^Behind/)).toHaveCount(0);
  const roots = panel.getByRole('list', { name: 'It can’t move until these are done' }).getByRole('listitem');
  await expect(roots).toHaveCount(2);
  await expect(roots.nth(0)).toHaveText(new RegExp(`^${SDD}\\s*Yousef\\sKarim\\s*24\\sdays\\slate$`));
  await expect(roots.nth(1)).toHaveText(new RegExp(`^${UX}\\s*Dana\\sYassin\\s*28\\sdays\\slate$`));
  // Each of them opens.
  await roots.nth(0).getByRole('button', { name: SDD }).click();
  await expect(panelOf(page, SDD)).toBeVisible();
  await closePanel(page, panelOf(page, SDD));

  // Work that a single late piece holds up opens that one in the same way.
  const held = await openTask(page, 'Set up development and test environments');
  const root = held.getByRole('list', { name: 'It can’t move until this is done' }).getByRole('listitem');
  await expect(root).toHaveText(new RegExp(`^${SDD}\\s*Yousef\\sKarim\\s*24\\sdays\\slate$`));
  await root.getByRole('button', { name: SDD }).click();
  await expect(panelOf(page, SDD)).toBeVisible();
});

test('a milestone the contract gives two dates for shows both until the project manager keeps one, and Undo reopens it', async ({ page }) => {
  const RELEASE = 'Release for user acceptance testing';
  type Dated = { id: string; version: number; deadline: string | null; altDeadline: { date: string; source: string | null } | null };
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();
  await expect(line(page, RELEASE)).toHaveAccessibleName(/Due 15 or 22 Jun/);
  const panel = await openTask(page, RELEASE);
  // No line of the panel gives one of them as its date.
  await expect(panel.getByRole('list', { name: 'The way to its acceptance' }).getByRole('listitem').filter({ hasText: 'Accepted' })).toContainText('Due 15 or 22 Jun');
  await unfold(panel, 'Dates');
  await fact(panel, 'Contract date', '15 or 22 Jun').click();
  // Both are there with where the contract gives them, until one is kept.
  await expect(panel.getByText('While the contract gives two dates, both are shown until one is kept.')).toBeVisible();
  await expect(panel.getByText('15 June, Clause 4.3')).toBeVisible();
  await expect(panel.getByText('22 June, Annex B, M4')).toBeVisible();
  const release = async () => (await trpc<{ tasks: (Dated & { name: string })[] }>(page.request, 'plan.get', { projectId: DEMO.project }, 'query')).tasks.find((x) => x.name === RELEASE)!;
  try {
    // Keeping the clause's date settles it; the contract's date stays 15 June, and a second one can be recorded again.
    await panel.getByRole('button', { name: 'Keep 15 Jun' }).click();
    await expect(fact(panel, 'Contract date', '15 June')).not.toHaveAttribute('aria-expanded', 'true');
    expect(await release()).toMatchObject({ deadline: '2027-06-15', altDeadline: null });
    await fact(panel, 'Contract date').click();
    await expect(panel.getByRole('button', { name: 'A second date in the contract' })).toBeVisible();
    // Undo, once the panel is closed, reopens the question with the client.
    await closePanel(page, panel);
    await undoOf(page).click();
    await expect(line(page, RELEASE)).toHaveAccessibleName(/Due 15 or 22 Jun/);
    expect(await release()).toMatchObject({ deadline: '2027-06-15', altDeadline: { date: '2027-06-22' } });
  } finally {
    // The demo keeps the conflict open; Stages' readiness test relies on it.
    const now = await release();
    if (!now.altDeadline) {
      await trpc(page.request, 'plan.updateTask', { taskId: now.id, version: now.version, altDeadline: { date: '2027-06-22', source: 'Annex B, M4' } }, 'mutation');
    }
  }
});

test('the project manager reads the plan with unfinished work from today, moves it there, and one Undo puts the plan back', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();
  // When Go-live is expected already counts the unfinished work from today, so the move does not change it; what moves are the plan's own dates.
  const said = sentence(page);
  const EXPECTED = 'Go-\\u2060?live lands on 26\\sSeptember if the rest goes to plan\\.';
  await expect(said).toContainText(new RegExp(EXPECTED));
  const plannedFor = async () => (await taskNamed(page.request, 'Go-live')).finish;
  expect(await plannedFor()).toBe('2027-08-22');

  await page.getByRole('button', { name: 'From today', exact: true }).click();
  await expect(said).toHaveText(new RegExp(`^The Schedule with everything unfinished starting today\\. ${EXPECTED}$`));
  // The new forecast beside the plan's own date, the contract dates then missed, and every task with its new days.
  const foot = page.getByRole('region', { name: 'Schedule' });
  await expect(foot).toContainText('22 August in the Schedule until the work is moved. 5 more contract dates would be missed.');
  await expect(line(page, 'Solution design accepted')).toHaveAccessibleName(/^Solution design accepted\. Milestone\. 4 Apr\. Due 7 Mar\. /);
  await expect(line(page, SDD)).toHaveAccessibleName(/ to 17 Mar\. /);
  // All of it by name: each task with how it goes on and its new finish, where the plan then ends, and the contract dates missed, those already missed said to be.
  await foot.getByRole('button', { name: 'See the tasks', exact: true }).click();
  const list = page.getByRole('dialog', { name: /^\d+ tasks that would move$/ });
  await expect(list).toContainText(/The work after go-\u2060?live ends 26\sSep now, 31\sOct once moved\./);
  const named = (name: string) => list.getByRole('listitem').filter({ hasText: name });
  await expect(named(SDD).first()).toContainText(/What is left starts 10\sMar/);
  await expect(named('Solution design accepted').first()).toContainText('Moves with what it waits for');
  await expect(named('Solution design accepted').last()).toContainText(/Due 7\sMar\s· planned 4\sApr\s· Already missed/);
  await list.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(list).toHaveCount(0);
  // Nothing changes until the move is made.
  expect(await plannedFor()).toBe('2027-08-22');

  await foot.getByRole('button', { name: /^Move \d+ tasks$/ }).click();
  await expect.poll(plannedFor).toBe('2027-09-26');
  await expect(said).toContainText(new RegExp(EXPECTED));
  await expect(foot.getByRole('button', { name: /^Move \d+ tasks$/ })).toHaveCount(0);

  // One Undo puts every moved task back.
  await undoOf(page).click();
  await expect.poll(plannedFor).toBe('2027-08-22');
  await expect(said).toContainText(new RegExp(EXPECTED));
});

test('Today offers the project manager to move unfinished work, says where Go-live would land, and “Not this week” puts it off', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/today');
  await expectPage(page, 'Today');
  const main = page.getByRole('main');
  // Late work and what the project waits for come before it, so it may wait behind them.
  const planned = /^\d+ tasks are still planned before today$/;
  const offer = await needing(page, planned, planned);
  // What the Schedule says of Go-live now, and what it would say.
  await expect(offer).toContainText(/takes go-\u2060?live in the plan from 22\sAugust to 26\sSeptember\./);
  await offer.getByRole('button', { name: /^See (all \d+|what moves)$/ }).click();
  const list = page.getByRole('dialog', { name: /^\d+ tasks that would move$/ });
  await expect(list.getByRole('heading', { name: /^Planned before today/ })).toBeVisible();
  await expect(list.getByRole('heading', { name: /^Deadlines missed after the move/ })).toBeVisible();
  await list.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(list).toHaveCount(0);

  // Put off, it leaves the page, whose own line says so with the way back. It needs nobody, and stays away once the page is opened again.
  const link = mainNav(page).getByRole('link', { name: /^Today, \d+ things? needs? you$/ });
  const before = Number(/\d+/.exec(await link.innerText())![0]);
  await offer.getByRole('button', { name: 'Not this week', exact: true }).click();
  await expect(main.getByText('Not this week: tasks planned before today', { exact: true })).toBeVisible();
  await expect(main.getByRole('button', { name: 'Undo', exact: true })).toBeVisible();
  await expect(offer).toHaveCount(0);
  await expect(mainNav(page).getByRole('link', { name: new RegExp(`^Today, ${before - 1} things? needs? you$`) })).toBeVisible();
  await page.reload();
  await expectPage(page, 'Today');
  await expect(main.getByRole('heading', { name: 'Coming up', exact: true })).toBeVisible();
  await expect(offer).toHaveCount(0);
  await expect(main.getByRole('button', { name: planned })).toHaveCount(0);
});

test('the sponsor sees Go-live’s forecast but is not offered the move; a client representative sees the agreed date alone', async ({ page }) => {
  // The sponsor's Today is a page of its own (docs/reports-and-sponsor.md section 3): what was promised against where it lands.
  await signInAs(page, USERS.omar.email, '/today');
  await expect(page).toHaveURL(/\/sponsor$/);
  await expectPage(page, 'Today');
  const golive = tile(page, 'Go-live');
  await expect(golive).toContainText(/99\s*days late\s*at the pace so far/);
  await expect(golive.getByRole('img', { name: 'Go-live: 31 August in the contract, 26 September if the rest goes to plan, 8 December at the pace so far.' })).toBeVisible();
  await expect(page.getByRole('main')).not.toContainText(/planned before today|would move/);
  await page.goto('/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();
  // They read the plan from today as well, and the move itself is the project manager's.
  await page.getByRole('button', { name: 'From today', exact: true }).click();
  await expect(line(page, 'Go-live')).toHaveAccessibleName(/^Go-live\. Milestone\. 26 Sep\. /);
  await expect(page.getByRole('button', { name: /^Move \d+ tasks$/ })).toHaveCount(0);

  // The client's page has the contract's date in the project's own button and in the list of what is owed, and no other day for it.
  await page.context().clearCookies();
  await signInAs(page, USERS.salma.email, '/today');
  await expectPage(page, 'Today');
  await expect(projectButton(page, 'Qamar patient portal')).toHaveAccessibleName(/31\sAug in the contract/);
  await expect(projectButton(page, 'Qamar patient portal')).not.toHaveAccessibleName(/Dec|Sep|pace|plan/);
  await expect(page.getByRole('main')).not.toContainText(/8\sDec|at the pace|goes to plan/);
  await page.getByRole('main').getByRole('button', { name: 'Show as a list', exact: true }).click();
  const owed = page.getByRole('dialog', { name: 'Between you and Sarab Systems' });
  await expect(owed.getByRole('listitem').filter({ hasText: /^Go-\u2060?live/ })).toHaveText(/^Go-\u2060?live\s*31\sAug$/);
  await expect(owed).not.toContainText(/8\sDec/);
  // What is done stands apart from what is still owed, so the count in the page's words is the list's.
  await expect(owed.getByRole('list', { name: 'From Sarab Systems' }).getByRole('listitem')).toHaveCount(7);
  await expect(owed.getByRole('list', { name: 'Done' })).toContainText(/Project kick-\u2060?off\s*17\sJan/);
});

test('the plan reads right to left in Arabic', async ({ page }) => {
  await presetLook(page, 'ar', 'light');
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await expect(heading(page, 'الجدول الزمني')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  // The key date and what it rests on are said in Arabic.
  await expect(sentence(page)).toContainText('26 سبتمبر إذا سار باقي العمل وفق الخطة');
  await page.getByRole('button', { name: 'قائمة المهام', exact: true }).click();
  const table = page.getByRole('main').getByRole('table');
  const sdd = table.getByRole('row').filter({ has: page.getByRole('button', { name: SDD, exact: true }) });
  await expect(sdd.getByRole('cell', { name: '7', exact: true })).toBeVisible();
  await expect(sdd).toContainText('متأخرة 24 يومًا');
  // The first column stands at the right, where the reading begins.
  const box = async (name: string) => (await table.getByRole('columnheader', { name, exact: true }).boundingBox())!;
  expect((await box('المهمة')).x).toBeGreaterThan((await box('البداية')).x);
  // Indenting follows the reading direction, so its shortcut is the left arrow in Arabic.
  await page.getByRole('main').getByRole('button', { name: 'المزيد', exact: true }).click();
  await page.getByRole('menuitem', { name: 'اختصارات لوحة المفاتيح' }).click();
  await expect(page.getByRole('dialog').getByRole('listitem').filter({ hasText: 'إزاحة للداخل أو للخارج' })).toHaveAccessibleName(/Alt\+Shift\+←.*Alt\+Shift\+→/);
  // The app keeps the language on the account; the journeys after this one read in English.
  await setLanguage(page.request, 'en');
});

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const PROJECT_FILE = path.join(root, 'apps/server/test/fixtures/import/bid-schedule.xml');

test('a team member exports the plan as a PDF for chosen dates in Arabic, and as an Excel file, but is not offered the import', async ({ page }) => {
  await signInAs(page, USERS.yousef.email, '/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();
  await expect((await openMore(page)).getByRole('menuitem', { name: /^Import from Microsoft Project or Excel/ })).toHaveCount(0);
  await page.getByRole('menuitem', { name: 'Export as PDF or Excel' }).click();
  const sheet = page.getByRole('dialog', { name: 'Export the Schedule' });
  const pick = (name: string) => sheet.getByRole('button', { name, exact: true });
  await expect(pick('PDF')).toHaveAttribute('aria-pressed', 'true');
  await expect(sheet.getByText('Dates shown: 10 Jan 2027 to 26 Sep 2027')).toBeVisible();

  // Chosen dates are checked before anything is asked of the server.
  await pick('Choose dates').click();
  await sheet.getByRole('textbox', { name: 'From' }).fill('soon');
  await pick('Download').click();
  await expect(sheet.getByText('Write a date such as 10 Mar 2027.')).toBeVisible();
  await sheet.getByRole('textbox', { name: 'From' }).fill('2027-04-01');
  await sheet.getByRole('textbox', { name: 'To' }).fill('2027-02-01');
  await expect(sheet.getByText('The end comes before the start.')).toBeVisible();
  await sheet.getByRole('textbox', { name: 'To' }).fill('2027-05-31');
  await pick('Weeks').click();
  await pick('Arabic').click();
  const pdfDownload = page.waitForEvent('download');
  await pick('Download').click();
  const pdf = await pdfDownload;
  await expect(sheet.getByRole('status')).toHaveText('PDF downloaded');
  expect(pdf.suggestedFilename()).toBe('QPP الجدول الزمني.pdf');
  expect((await readFile((await pdf.path())!)).subarray(0, 5).toString()).toBe('%PDF-');

  // The panel stays, so the other kind of file is one more press.
  await pick('Excel').click();
  await expect(sheet.getByText('Every row of the plan with its dates, links and people, to work on in a spreadsheet.')).toBeVisible();
  // The PDF's own choices are not offered for a spreadsheet.
  await expect(pick('Weeks')).toHaveCount(0);
  await pick('English').click();
  const xlsxDownload = page.waitForEvent('download');
  await pick('Download').click();
  const xlsx = await xlsxDownload;
  await expect(sheet.getByRole('status')).toHaveText('Excel file downloaded');
  expect(xlsx.suggestedFilename()).toBe('QPP Schedule.xlsx');
  expect((await readFile((await xlsx.path())!)).subarray(0, 2).toString()).toBe('PK');
});

test('the project manager imports a Microsoft Project file from a preview, and one Undo takes it back out', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();
  await (await openMore(page)).getByRole('menuitem', { name: 'Import from Microsoft Project or Excel' }).click();
  const sheet = page.getByRole('dialog', { name: 'Import from Microsoft Project or Excel' });
  await expect(sheet.getByText('A Microsoft Project file (.mpp) must first be saved as XML', { exact: false })).toBeVisible();
  const chooser = page.waitForEvent('filechooser');
  await sheet.getByRole('button', { name: 'Choose a file' }).click();
  await (await chooser).setFiles(PROJECT_FILE);

  // What was found, against this project's team and plan, before anything is written.
  await expect(sheet.getByRole('heading', { name: 'Found in bid-schedule.xml' })).toBeVisible();
  await expect(sheet).toContainText('9 tasks · 2 summary tasks · 2 milestones · 6 links · 7 people named');
  await expect(sheet).toContainText('The tasks are added after the last task of the plan, as one change you can undo.');
  await expect(sheet.getByText(/^Not in the team: .*Nadia Kareem.*Their tasks come in without them\./s)).toBeVisible();
  await expect(sheet.getByRole('list', { name: 'Tasks' }).getByRole('listitem').first()).toContainText('Discovery');
  await expect(sheet).toContainText('1 link to or from a summary task: the plan links tasks, and a summary task follows its own');
  await expect(sheet).toContainText('1 link to a row that isn’t in the file');
  await expect(sheet).toContainText('1 duration in part days, rounded to whole working days');
  const imported = async () => (await trpc<{ tasks: { name: string }[] }>(page.request, 'plan.get', { projectId: DEMO.project }, 'query')).tasks.some((t) => t.name === 'Stakeholder interviews');
  expect(await imported()).toBe(false);

  await sheet.getByRole('button', { name: 'Import 9 tasks' }).click();
  await expect(sheet).toHaveCount(0);
  await expect(told(page, 'Imported 9 tasks.')).toBeVisible();
  await expect.poll(imported).toBe(true);

  // One Undo takes every imported task back out, also after the page is loaded again.
  await page.reload();
  await expect(heading(page, 'Schedule')).toBeVisible();
  await undoOf(page).click();
  await expect.poll(imported).toBe(false);
});

test('on a phone More offers the export to everyone who sees the plan, and the import to the project manager only', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();
  await expect((await openMore(page)).getByRole('menuitem', { name: 'Import from Microsoft Project or Excel' })).toBeVisible();
  await page.getByRole('menuitem', { name: 'Export as PDF or Excel' }).click();
  await expect(page.getByRole('dialog', { name: 'Export the Schedule' })).toBeVisible();
  await page.keyboard.press('Escape');

  await page.context().clearCookies();
  await signInAs(page, USERS.yousef.email, '/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();
  await expect((await openMore(page)).getByRole('menuitem', { name: 'Export as PDF or Excel' })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Import from Microsoft Project or Excel' })).toHaveCount(0);
});

test('on a phone the plan keeps red for trouble: a critical task that is not late has none, and a late one says so in words (design-system 14.2)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();
  // Every colour in a task's row: its words, its surfaces and its marks.
  const item = (name: string) => page.getByRole('main').getByRole('listitem').filter({ has: page.getByRole('button', { name: new RegExp(`^\\d+ \\w+ (due |planned |starts )?${name} `) }) });
  const colours = (name: string) =>
    item(name).evaluate((of) => {
      const reddish = (colour: string) => {
        const [r, g, b, a = 1] = (/^rgba?\(([^)]+)\)$/.exec(colour)?.[1] ?? '0,0,0').split(/[ ,/]+/).filter(Boolean).map(Number);
        return a > 0 && r! > 110 && r! > 2 * g! && r! > 2 * b!;
      };
      return [...of.querySelectorAll('*')].some((el) => {
        const { color, backgroundColor, borderTopColor, borderTopWidth, fill, stroke } = getComputedStyle(el);
        const worded = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim());
        return reddish(backgroundColor) || (worded && reddish(color)) || (borderTopWidth !== '0px' && reddish(borderTopColor)) || (el instanceof SVGGraphicsElement && (reddish(fill) || reddish(stroke)));
      });
    });
  // Build test results is on the critical path and has not started: the phone never shows the path, so nothing in its row is red.
  await expect(item('Build test results and prescription renewals')).toBeVisible();
  expect(await colours('Build test results and prescription renewals')).toBe(false);
  // A late task still says so in red, with its words.
  await expect(item(SDD)).toContainText('24 days late');
  expect(await colours(SDD)).toBe(true);
});
