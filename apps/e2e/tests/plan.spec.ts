import { expect, test, type APIRequestContext, type Page, type Route } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEMO, USERS, expectPage, heading, mainNav, openSpace, presetLook, projectButton, setLanguage, signInAs, trpc } from './helpers';

/**
 * The project plan and the tasks: the project manager edits the schedule and the tasks after a
 * change move with it, links of every kind are typed in the grid, everyone with the plan open sees
 * edits live, team members tick off their own work, and each role sees only what it should.
 *
 * Every test puts the plan back as it found it (Undo), so the screens shot later show the demo plan.
 */

const SDD = 'Write the solution design document';
const UX = 'UX design and clickable prototype';
/** Why most of the build waits: both design pieces are late, and each is named with its owner and its own days. */
const HELD_UP_BY_TWO = `Held up by two late pieces: ${SDD} (Yousef Karim, 24 days) and ${UX} (Dana Yassin, 28 days)`;
const REVIEW = 'Client review of the design';

const row = (page: Page, n: number, name: string) => page.getByRole('listitem', { name: `Row ${n}, ${name}` });

/** The widest task list, so the predecessors and people columns show beside an uncut name (UX-33). */
async function wideGrid(page: Page) {
  await page.addInitScript(() => localStorage.setItem('almodeer.planGrid', '940'));
}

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

/** Holds the answers to some requests until `open` is called, as a slow network would. */
function gate() {
  let open: () => void = () => undefined;
  const opened = new Promise<void>((resolve) => (open = resolve));
  return { opened, open };
}

/** Changes a task as a teammate would, elsewhere, and waits until the page has fetched the plan again. */
async function changeElsewhere(page: Page, name: string, patch: Record<string, unknown>) {
  const refetched = page.waitForResponse((r) => r.url().includes('plan.get'));
  const task = await taskNamed(page.request, name);
  await trpc(page.request, 'plan.updateTask', { taskId: task.id, version: task.version, ...patch }, 'mutation');
  await refetched;
}

test('the project manager lengthens a task, the tasks after it move, and Undo puts them back', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();
  const review = row(page, 9, REVIEW);
  await expect(review).toBeVisible();
  const before = await review.textContent();

  await page.getByRole('button', { name: `Open: ${SDD}` }).click();
  const panel = page.getByRole('dialog', { name: SDD });
  await expect(panel.getByText('Row 7', { exact: true })).toBeVisible();
  const duration = panel.getByRole('textbox', { name: 'Duration' });
  await duration.fill('30');
  await duration.press('Enter');
  await expect(duration).toHaveValue('30');
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);

  // The client review waits for the design document, so its dates moved.
  await expect.poll(() => review.textContent()).not.toBe(before);

  await page.getByRole('button', { name: 'Undo', exact: true }).first().click();
  await expect.poll(() => review.textContent()).toBe(before);
});

test('links of any kind are typed in the predecessors column, with a lead or a lag', async ({ page }) => {
  await wideGrid(page);
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  const sdd = row(page, 7, SDD);
  // The design document starts five working days after the workshops start.
  await sdd.getByText('6SS+5d').dblclick();
  const cell = page.getByRole('textbox', { name: `Edit Predecessors of ${SDD}` });
  await expect(cell).toHaveValue('6SS+5d');
  await cell.fill('6FF+2d');
  await cell.press('Enter');
  await expect(sdd.getByText('6FF+2d')).toBeVisible();

  // The task panel says the same in words.
  await page.getByRole('button', { name: `Open: ${SDD}` }).click();
  const panel = page.getByRole('dialog', { name: SDD });
  await expect(panel.getByText(/Finish to finish/).first()).toBeVisible();
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Undo', exact: true }).first().click();
  await expect(sdd.getByText('6SS+5d')).toBeVisible();
});

test('everyone with the plan open sees a change as it happens, and who else is looking', async ({ page, browser }) => {
  await wideGrid(page);
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();

  const other = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const hana = await other.newPage();
  await wideGrid(hana);
  await signInAs(hana, USERS.hana.email, '/plan/schedule');
  await expect(hana.getByRole('img', { name: /Also looking at the plan: Layla Haddad/ })).toBeVisible();
  await expect(row(hana, 8, UX).getByText('15d')).toBeVisible();

  // Layla changes the prototype's length in the grid; Hana's plan follows without a reload.
  await row(page, 8, UX).getByText('15d').dblclick();
  const cell = page.getByRole('textbox', { name: `Edit Duration of ${UX}` });
  await cell.fill('18');
  await cell.press('Enter');
  await expect(row(page, 8, UX).getByText('18d')).toBeVisible();
  await expect(row(hana, 8, UX).getByText('18d')).toBeVisible();

  await page.getByRole('button', { name: 'Undo', exact: true }).first().click();
  await expect(row(hana, 8, UX).getByText('15d')).toBeVisible();
  await other.close();
});

test('a plan whose live stream the server once refused still hears about changes', async ({ page, browser }) => {
  // A server that is restarting, or waiting for its database, answers the stream with an error, and
  // a browser never retries that by itself.
  let refused = 0;
  await page.route(
    (url) => url.pathname.startsWith('/api/projects/') && url.pathname.endsWith('/events'),
    async (route) => {
      if (refused > 0) return route.continue();
      refused++;
      await route.fulfill({ status: 503, json: { error: 'unavailable' } });
    },
  );
  await wideGrid(page);
  await signInAs(page, USERS.hana.email, '/plan/schedule');
  await expect(row(page, 8, UX).getByText('15d')).toBeVisible();
  await expect.poll(() => refused).toBe(1);

  const other = await browser.newContext();
  const layla = await other.newPage();
  await signInAs(layla, USERS.layla.email, null);
  const ux = await taskNamed(layla.request, UX);
  try {
    // Layla changes the prototype's length; Hana's plan follows without a reload.
    await trpc(layla.request, 'plan.updateTask', { taskId: ux.id, version: ux.version, duration: 18 }, 'mutation');
    await expect(row(page, 8, UX).getByText('18d')).toBeVisible({ timeout: 15_000 });
  } finally {
    const now = await taskNamed(layla.request, UX);
    await trpc(layla.request, 'plan.updateTask', { taskId: now.id, version: now.version, duration: ux.duration }, 'mutation');
  }
  // And it stays live: putting it back reaches them too.
  await expect(row(page, 8, UX).getByText('15d')).toBeVisible();
  await other.close();
});

test('a field in the task panel saves once, even when it is left before the save comes back', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  const saves: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('plan.updateTask')) saves.push(r.url());
  });
  // A slow answer, so the field is left while its save is still on the way.
  await page.route(
    (url) => url.pathname.includes('plan.updateTask'),
    async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 500));
      await route.continue();
    },
  );
  await page.getByRole('button', { name: `Open: ${SDD}` }).click();
  const panel = page.getByRole('dialog', { name: SDD });
  const duration = panel.getByRole('textbox', { name: 'Duration' });
  await duration.fill('30');
  await duration.press('Enter');
  await duration.press('Tab');
  await expect.poll(async () => (await taskNamed(page.request, SDD)).duration).toBe(30);
  await expect(duration).toHaveValue('30');
  expect(saves).toHaveLength(1);
  await expect(page.getByText('Someone changed this a moment ago. The plan now shows the latest.')).toHaveCount(0);

  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Undo', exact: true }).first().click();
  await expect.poll(async () => (await taskNamed(page.request, SDD)).duration).toBe(15);
});

test('text typed in a task panel field while its last save is still on the way is saved too', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  // A slow answer, so the person is back in the field before the first save lands.
  await page.route(
    (url) => url.pathname.includes('plan.updateTask'),
    async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 800));
      await route.continue();
    },
  );
  await page.getByRole('button', { name: `Open: ${SDD}` }).click();
  const panel = page.getByRole('dialog', { name: SDD });
  const duration = panel.getByRole('textbox', { name: 'Duration' });
  const original = await taskNamed(page.request, SDD);
  try {
    await duration.fill('30');
    await duration.press('Tab');
    await duration.click();
    await duration.press('End');
    await duration.pressSequentially('1');
    await duration.press('Tab');
    await expect.poll(async () => (await taskNamed(page.request, SDD)).duration).toBe(301);
    await expect(duration).toHaveValue('301');
    await expect(page.getByText('Someone changed this a moment ago. The plan now shows the latest.')).toHaveCount(0);
  } finally {
    const task = await taskNamed(page.request, SDD);
    await trpc(page.request, 'plan.updateTask', { taskId: task.id, version: task.version, duration: original.duration }, 'mutation');
  }
});

test('a field in the task panel never saves over a teammate’s change made while it had focus', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await page.getByRole('button', { name: `Open: ${SDD}` }).click();
  const panel = page.getByRole('dialog', { name: SDD });
  const notes = panel.getByRole('textbox', { name: 'Notes' });
  const original = (await taskNamed(page.request, SDD)).notes;
  try {
    // Layla only passes through the field: the teammate's notes stay, and the field shows them.
    await notes.focus();
    await changeElsewhere(page, SDD, { notes: 'Agreed with the client on Tuesday.' });
    await notes.blur();
    await expect(notes).toHaveValue('Agreed with the client on Tuesday.');
    expect((await taskNamed(page.request, SDD)).notes).toBe('Agreed with the client on Tuesday.');

    // Layla edits notes that changed after they began: Layla's edit is refused, not saved over the other change.
    await notes.focus();
    await notes.fill('Layla’s notes');
    await changeElsewhere(page, SDD, { notes: 'Moved to Thursday.' });
    await notes.blur();
    await expect(page.getByText('Someone changed this a moment ago. The plan now shows the latest.')).toBeVisible();
    await expect(notes).toHaveValue('Moved to Thursday.');
    expect((await taskNamed(page.request, SDD)).notes).toBe('Moved to Thursday.');
  } finally {
    const now = await taskNamed(page.request, SDD);
    await trpc(page.request, 'plan.updateTask', { taskId: now.id, version: now.version, notes: original }, 'mutation');
  }
});

test('moving straight from one field of the task panel to the next saves both, with no false conflict', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await page.getByRole('button', { name: `Open: ${SDD}` }).click();
  const panel = page.getByRole('dialog', { name: SDD });
  const duration = panel.getByRole('textbox', { name: 'Duration' });
  const finish = panel.getByRole('textbox', { name: 'Finish' });
  const deadline = panel.getByRole('textbox', { name: 'Deadline' });
  const original = await taskNamed(page.request, SDD);
  const now = () => taskNamed(page.request, SDD);
  try {
    // The length, then straight into the deadline: the deadline goes on top of the new length.
    await duration.fill('30');
    await deadline.click();
    await expect.poll(async () => (await now()).duration).toBe(30);
    await deadline.fill('2027-06-30');
    await deadline.press('Tab');
    await expect.poll(async () => (await now()).deadline).toBe('2027-06-30');
    expect((await now()).duration).toBe(30);

    // The length, then straight into the finish, which that length has just moved: the person's own
    // change, not a teammate's, so the finish they type is saved too.
    await duration.fill('20');
    await finish.click();
    await expect.poll(async () => (await now()).duration).toBe(20);
    await finish.fill(original.finish);
    await finish.press('Tab');
    await expect.poll(async () => (await now()).duration).toBe(original.duration);
    await expect(page.getByText('Someone changed this a moment ago. The plan now shows the latest.')).toHaveCount(0);
  } finally {
    const task = await now();
    await trpc(page.request, 'plan.updateTask', { taskId: task.id, version: task.version, duration: original.duration, deadline: original.deadline }, 'mutation');
  }
});

test('text typed while a save is on its way survives the plan coming back before that save answers', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await page.getByRole('button', { name: `Open: ${SDD}` }).click();
  const panel = page.getByRole('dialog', { name: SDD });
  const duration = panel.getByRole('textbox', { name: 'Duration' });
  await expect(duration).toHaveValue('15');
  const original = await taskNamed(page.request, SDD);
  // The save reaches the server at once but its answer is held, and so is the plan, until the person
  // has typed more and left the field. The plan, fetched again on the server's word that the task
  // changed, then comes back first, as it can on a slow connection.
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
    await duration.fill('30');
    await duration.press('Tab');
    await expect.poll(async () => (await taskNamed(page.request, SDD)).duration).toBe(30);
    await duration.click();
    await duration.press('End');
    await duration.pressSequentially('1');
    await duration.press('Tab');
    plan.open();
    await expect(row(page, 7, SDD)).toContainText('Duration: 30d');
    answer.open();
    await expect.poll(async () => (await taskNamed(page.request, SDD)).duration).toBe(301);
    await expect(duration).toHaveValue('301');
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
  await page.getByRole('button', { name: `Open: ${SDD}` }).click();
  const panel = page.getByRole('dialog', { name: SDD });
  const duration = panel.getByRole('textbox', { name: 'Duration' });
  const finish = panel.getByRole('textbox', { name: 'Finish' });
  const original = await taskNamed(page.request, SDD);
  const now = () => taskNamed(page.request, SDD);
  try {
    // 15 days, then 20, then a finish that makes it 15 again.
    await duration.fill('20');
    await finish.click();
    await finish.fill(original.finish);
    await finish.press('Tab');
    await expect.poll(async () => (await now()).version).toBe(original.version + 2);
    expect((await now()).duration).toBe(original.duration);
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);

    // The finish is undone first, back to the 20 days the length change left, then the length.
    const undo = page.getByRole('button', { name: 'Undo', exact: true }).first();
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
  await page.getByRole('button', { name: `Open: ${SDD}` }).click();
  const panel = page.getByRole('dialog', { name: SDD });
  const original = await taskNamed(page.request, SDD);
  const people = async () => (await taskNamed(page.request, SDD)).assignees.length;
  try {
    await panel.getByRole('button', { name: 'Assign people' }).click();
    await panel.getByRole('button', { name: 'Add Tariq Habib' }).click();
    await panel.getByRole('button', { name: 'Add Sami Odeh' }).click();
    await expect(panel.getByRole('button', { name: 'Remove Tariq Habib' })).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Remove Sami Odeh' })).toBeVisible();
    await expect.poll(people).toBe(original.assignees.length + 2);
    await expect(page.getByText(CONFLICT)).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);

    // Undo takes them off again, the last added first.
    const undo = page.getByRole('button', { name: 'Undo', exact: true }).first();
    await undo.click();
    await expect.poll(people).toBe(original.assignees.length + 1);
    await undo.click();
    await expect.poll(people).toBe(original.assignees.length);
    await expect(page.getByText('That can no longer be undone: it has changed since.')).toHaveCount(0);
  } finally {
    const task = await taskNamed(page.request, SDD);
    if (task.assignees.length !== original.assignees.length) {
      await trpc(page.request, 'plan.assign', { taskId: task.id, assignees: original.assignees, expected: task.assignees }, 'mutation');
    }
  }
});

test('a predecessors cell opened again before the list shows its last change saves on top of it, with no false conflict', async ({ page }) => {
  await wideGrid(page);
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  const sdd = row(page, 7, SDD);
  await expect(sdd).toContainText('Predecessors: 6SS+5d');
  const cell = page.getByRole('textbox', { name: `Edit Predecessors of ${SDD}` });
  const original = await taskNamed(page.request, SDD);
  const before = await linksInto(page.request, original.id);
  // The plan comes back slowly, so the list still shows the old links when the cell is opened again.
  const slow = async (route: Route) => {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    await route.continue();
  };
  const isPlan = (url: URL) => url.pathname.includes('plan.get');
  await page.route(isPlan, slow);
  try {
    await sdd.getByText('6SS+5d').dblclick();
    await cell.fill('6SS+5d,4');
    await cell.press('Enter');
    await expect.poll(async () => (await linksInto(page.request, original.id)).length).toBe(2);
    await expect(sdd).toContainText('Predecessors: 6SS+5d');
    await sdd.getByText('6SS+5d').dblclick();
    await expect(cell).toHaveValue('6SS+5d');
    await cell.fill('6FF+2d');
    await cell.press('Enter');
    await expect(sdd).toContainText('Predecessors: 6FF+2d');
    await expect(page.getByText(CONFLICT)).toHaveCount(0);
    await page.unroute(isPlan, slow);

    // Undo puts back the two links, then the one the plan began with.
    const types = async () => (await linksInto(page.request, original.id)).map((l) => l.type).sort();
    const undo = page.getByRole('button', { name: 'Undo', exact: true }).first();
    await undo.click();
    await expect.poll(types).toEqual(['FS', 'SS']);
    await undo.click();
    await expect.poll(types).toEqual(['SS']);
    await expect(sdd).toContainText('Predecessors: 6SS+5d');
    await expect(page.getByText('That can no longer be undone: it has changed since.')).toHaveCount(0);
  } finally {
    await page.unroute(isPlan, slow);
    const links = await linksInto(page.request, original.id);
    if (links.length !== 1 || links[0]!.type !== 'SS') {
      const bare = (list: IncomingLink[]) => list.map(({ predecessorId, type, lag, lagUnit }) => ({ predecessorId, type, lag, lagUnit }));
      await trpc(page.request, 'plan.setPredecessors', { taskId: original.id, links: bare(before), expected: bare(links) }, 'mutation');
    }
  }
});

test('a cell in the task list never saves over a teammate’s change made while it was open', async ({ page }) => {
  await wideGrid(page);
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  const ux = row(page, 8, UX);
  const cell = page.getByRole('textbox', { name: `Edit Duration of ${UX}` });
  const original = await taskNamed(page.request, UX);
  try {
    // Opened and left as it was: nothing is saved, and the teammate's length stays.
    await ux.getByText('15d').dblclick();
    await expect(cell).toHaveValue('15');
    await changeElsewhere(page, UX, { duration: 17 });
    await cell.press('Enter');
    await expect(ux.getByText('17d')).toBeVisible();
    expect((await taskNamed(page.request, UX)).duration).toBe(17);

    // Opened and changed while the teammate changed the length: refused, not saved over theirs.
    await ux.getByText('17d').dblclick();
    await cell.fill('18');
    await changeElsewhere(page, UX, { duration: 19 });
    await cell.press('Enter');
    await expect(page.getByText('Someone changed this a moment ago. The plan now shows the latest.')).toBeVisible();
    await expect(ux.getByText('19d')).toBeVisible();
    expect((await taskNamed(page.request, UX)).duration).toBe(19);

    // Opened and changed while the teammate changed something else: the length goes on top of it.
    await ux.getByText('19d').dblclick();
    await cell.fill('16');
    await changeElsewhere(page, UX, { notes: 'Prototype reviewed with the nurses.' });
    await cell.press('Enter');
    await expect(ux.getByText('16d')).toBeVisible();
    expect(await taskNamed(page.request, UX)).toMatchObject({ duration: 16, notes: 'Prototype reviewed with the nurses.' });
  } finally {
    const task = await taskNamed(page.request, UX);
    await trpc(page.request, 'plan.updateTask', { taskId: task.id, version: task.version, duration: original.duration, notes: original.notes }, 'mutation');
  }
});

test('a predecessors cell refuses a row number that moved while it was open, rather than link the wrong task', async ({ page }) => {
  await wideGrid(page);
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await row(page, 7, SDD).getByText('6SS+5d').dblclick();
  const cell = page.getByRole('textbox', { name: `Edit Predecessors of ${SDD}` });
  await expect(cell).toHaveValue('6SS+5d');
  // Row 4 is the kick-off when the edit begins. A teammate then adds a task after row 3, so the
  // kick-off moves to row 5 and the new task takes row 4.
  const mobilise = await taskNamed(page.request, 'Mobilise the team and tools');
  const refetched = page.waitForResponse((r) => r.url().includes('plan.get'));
  const added = await trpc<{ id: string }>(page.request, 'plan.addTask', { projectId: DEMO.project, name: 'Visit the hospital', afterTaskId: mobilise.id }, 'mutation');
  await refetched;
  try {
    await expect(row(page, 8, SDD)).toBeVisible();
    await cell.fill('4');
    await cell.press('Enter');
    await expect(page.getByText('The rows were renumbered while you typed, so row 4 may not be the task you meant. Nothing was saved; check the numbers and try again.')).toBeVisible();
    await expect(row(page, 8, SDD).getByText('7SS+5d')).toBeVisible();
  } finally {
    const visit = await taskNamed(page.request, 'Visit the hospital');
    await trpc(page.request, 'plan.deleteTasks', { projectId: DEMO.project, tasks: [{ taskId: added.id, version: visit.version }] }, 'mutation');
  }
  await expect(row(page, 7, SDD).getByText('6SS+5d')).toBeVisible();
});

test('Undo never reaches back into a project left by switching organisation', async ({ page, browser }) => {
  // A co-manager of the demo project who also has a personal organisation of their own.
  const email = 'rana.aziz@example.test';
  await wideGrid(page);
  await signInAs(page, email, null);
  const me = await trpc<{ organisations: { kind: string }[] }>(page.request, 'me.get', undefined, 'query');
  expect(me.organisations.map((o) => o.kind)).toEqual(['personal']);
  const manager = await browser.newContext();
  const pm = await manager.newPage();
  await signInAs(pm, USERS.layla.email, null);
  const { link } = await trpc<{ link: string }>(pm.request, 'invitations.create', { email, orgRole: 'member', projectId: DEMO.project, projectRole: 'co_manager' }, 'mutation');
  await manager.close();
  await trpc(page.request, 'invitations.accept', { id: new URL(link).pathname.split('/').pop() }, 'mutation');

  await page.goto('/plan/schedule');
  const ux = row(page, 8, UX);
  await ux.getByText('15d').dblclick();
  const cell = page.getByRole('textbox', { name: `Edit Duration of ${UX}` });
  await cell.fill('18');
  await cell.press('Enter');
  await expect(ux.getByText('18d')).toBeVisible();
  try {
    // To the personal organisation and back, without reloading the page.
    await projectButton(page, 'Qamar patient portal').click();
    await page.getByRole('menuitem', { name: 'Personal' }).click();
    // Its owner, with no project there, lands on Organisation → Projects (docs/delivery-and-agile.md section 4.7), the
    // portfolio since Phase 5c, which says "No project yet" (docs/closure-and-portfolio.md section 3.5).
    await expect(page.getByRole('heading', { name: 'No project yet' })).toBeVisible();
    await projectButton(page, 'Personal').click();
    await page.getByRole('menuitem', { name: 'Sarab Systems' }).click();
    // Plan opens on its home, and the Schedule is one click from it.
    await openSpace(page, 'Plan');
    await expect(heading(page, 'Plan')).toBeVisible();
    await mainNav(page).getByRole('link', { name: 'Schedule', exact: true }).click();
    await expect(heading(page, 'Schedule')).toBeVisible();

    await page.getByRole('button', { name: 'Undo', exact: true }).first().click();
    await expect(page.getByText('Nothing to undo.')).toBeVisible();
    await expect(ux.getByText('18d')).toBeVisible();
    expect((await taskNamed(page.request, UX)).duration).toBe(18);
  } finally {
    const task = await taskNamed(page.request, UX);
    await trpc(page.request, 'plan.updateTask', { taskId: task.id, version: task.version, duration: 15 }, 'mutation');
  }
});

test('undoing a change of links puts back the same tasks, even after the rows moved', async ({ page }) => {
  await wideGrid(page);
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await row(page, 7, SDD).getByText('6SS+5d').dblclick();
  const cell = page.getByRole('textbox', { name: `Edit Predecessors of ${SDD}` });
  await cell.fill('6FF+2d');
  await cell.press('Enter');
  await expect(row(page, 7, SDD).getByText('6FF+2d')).toBeVisible();

  // A teammate adds a task near the top, so every row below it moves down by one.
  const mobilise = await taskNamed(page.request, 'Mobilise the team and tools');
  const added = await trpc<{ id: string }>(page.request, 'plan.addTask', { projectId: DEMO.project, name: 'Visit the hospital', afterTaskId: mobilise.id }, 'mutation');
  const sdd = row(page, 8, SDD);
  try {
    await expect(sdd.getByText('7FF+2d')).toBeVisible();
    await page.getByRole('button', { name: 'Undo', exact: true }).first().click();
    // Still the requirements workshops, now on row 7: not whatever moved onto row 6.
    await expect(sdd.getByText('7SS+5d')).toBeVisible();
  } finally {
    const visit = await taskNamed(page.request, 'Visit the hospital');
    await trpc(page.request, 'plan.deleteTasks', { projectId: DEMO.project, tasks: [{ taskId: added.id, version: visit.version }] }, 'mutation');
  }
  await expect(row(page, 7, SDD).getByText('6SS+5d')).toBeVisible();
});

test('Undo does not overwrite a teammate’s later change, and says why', async ({ page }) => {
  await wideGrid(page);
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  const ux = row(page, 8, UX);
  await ux.getByText('15d').dblclick();
  const cell = page.getByRole('textbox', { name: `Edit Duration of ${UX}` });
  await cell.fill('18');
  await cell.press('Enter');
  await expect(ux.getByText('18d')).toBeVisible();
  try {
    await changeElsewhere(page, UX, { duration: 20 });
    await expect(ux.getByText('20d')).toBeVisible();
    await page.getByRole('button', { name: 'Undo', exact: true }).first().click();
    await expect(page.getByText('That can no longer be undone: it has changed since.')).toBeVisible();
    await expect(ux.getByText('20d')).toBeVisible();
    expect((await taskNamed(page.request, UX)).duration).toBe(20);
  } finally {
    await changeElsewhere(page, UX, { duration: 15 });
  }
});

test('with a row selected, Enter and Delete on a toolbar button keep their meaning, and only that row’s Open button is a Tab stop', async ({ page }) => {
  await wideGrid(page);
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  const sdd = row(page, 7, SDD);
  await expect(sdd).toBeVisible();
  const openStops = page.locator('[aria-label^="Open: "][tabindex="0"]');
  await expect(openStops).toHaveCount(0);
  // The column headings are hidden from screen readers, so each cell says which column it is in.
  await expect(sdd).toContainText('Duration: 15d');
  await expect(sdd).toContainText('Predecessors: 6SS+5d');

  await sdd.getByText(SDD).click();
  await expect(sdd).toHaveAttribute('aria-current', 'true');
  await expect(openStops).toHaveCount(1);
  await expect(openStops).toHaveAttribute('aria-label', `Open: ${SDD}`);

  const show = page.getByRole('button', { name: 'Show' });
  await show.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('menu', { name: 'Show' })).toBeVisible();
  await expect(page.getByRole('dialog', { name: SDD })).toHaveCount(0);
  // The popover takes Escape once it has faded in and become a dialog.
  await expect(page.getByRole('dialog', { name: 'Show' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu', { name: 'Show' })).toHaveCount(0);
  await expect(sdd).toHaveAttribute('aria-current', 'true');

  const confirm = page.getByRole('dialog', { name: `Delete ${SDD}?` });
  await show.focus();
  await page.keyboard.press('Delete');
  await expect(confirm).toHaveCount(0);
  // On the task list itself, the keys still act on the selected row.
  await sdd.getByText(SDD).click();
  await page.keyboard.press('Delete');
  await expect(confirm).toBeVisible();
  await confirm.getByRole('button', { name: 'Cancel' }).click();
  await expect(confirm).toHaveCount(0);
});

test('in the task panel, the choice of how much time a person gives is named for that person', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await page.getByRole('button', { name: `Open: ${SDD}` }).click();
  const panel = page.getByRole('dialog', { name: SDD });
  await panel.getByRole('button', { name: 'Assign people' }).click();
  await expect(panel.getByRole('radiogroup', { name: 'Time Yousef Karim spends on this task' })).toBeVisible();
  await page.keyboard.press('Escape');
});

test('a team member lands on Today, finds their tasks in Run, ticks one done, can undo it, and sees the plan without changing it', async ({ page }) => {
  await signInAs(page, USERS.yousef.email);
  // An earlier journey leaves Yousef reading in Arabic; this one reads in English.
  await setLanguage(page.request, 'en');
  await page.goto('/');
  await expectPage(page, 'Today');
  // Run opens on its home, and Tasks opens at their own tasks.
  await openSpace(page, 'Run');
  await expect(heading(page, 'Run')).toBeVisible();
  await mainNav(page).getByRole('link', { name: 'Tasks', exact: true }).click();
  await expect(heading(page, 'Tasks')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'My tasks' })).toHaveAttribute('aria-checked', 'true');
  // The design document is late, so it comes first.
  const late = page.getByRole('list', { name: 'Late' });
  await expect(late.getByText(SDD)).toBeVisible();

  const tick = page.getByRole('checkbox', { name: `Mark ${SDD} done` });
  await tick.click();
  await expect(page.getByText(`${SDD} is done.`)).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('checkbox', { name: `Mark ${SDD} done` })).toHaveAttribute('aria-checked', 'false');

  await openSpace(page, 'Plan');
  await mainNav(page).getByRole('link', { name: 'Schedule', exact: true }).click();
  await expect(heading(page, 'Schedule')).toBeVisible();
  await expect(page.getByText('You can see the plan. The project manager and co-manager change it.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add task' })).toHaveCount(0);
});

test('on a wide screen All tasks is a table grouped by phase, whose headings sort the rows inside each phase (UX-48)', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/run/tasks?view=list');
  await expect(heading(page, 'Tasks')).toBeVisible();
  const table = page.getByRole('table', { name: 'All tasks' });
  for (const name of ['Task', 'Person', 'Start', 'Due', 'Status', '% done']) await expect(table.getByRole('columnheader', { name, exact: true })).toBeVisible();
  // The name opens the task; the date and the status sit beside it, not at the far edge.
  const sdd = table.getByRole('row').filter({ has: page.getByRole('button', { name: SDD, exact: true }) });
  await expect(sdd.getByRole('cell')).toHaveCount(8);
  const done = table.getByRole('columnheader', { name: '% done' });
  await done.getByRole('button').click();
  await expect(done).toHaveAttribute('aria-sort', 'ascending');
  // Sorting keeps the phases: each phase's heading still leads its own rows.
  await expect(table.getByRole('rowgroup', { name: 'Design' })).toBeVisible();
  await sdd.getByRole('button', { name: SDD, exact: true }).click();
  await expect(page.getByRole('dialog', { name: SDD })).toBeVisible();
});

test('Deputy opens over the plan on a laptop, so the timeline keeps its width and the toolbar stays on one row (UX-47)', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();
  const timeline = page.getByRole('region', { name: 'Timeline' });
  const before = (await timeline.boundingBox())!;
  const tools = page.getByRole('toolbar', { name: 'Schedule' });
  const toolsBefore = (await tools.boundingBox())!;
  await page.keyboard.press('Control+j');
  const deputy = page.getByRole('complementary', { name: 'Deputy' });
  await expect(deputy).toBeVisible();
  const after = (await timeline.boundingBox())!;
  expect(Math.abs(after.width - before.width)).toBeLessThanOrEqual(2);
  expect((await tools.boundingBox())!.height).toBeLessThanOrEqual(toolsBefore.height + 1);
  // Over the page, Escape puts it away again.
  await page.keyboard.press('Escape');
  await expect(deputy).toHaveCount(0);
});

test('each toast’s Undo reverts the change it names, not the latest one', async ({ page }) => {
  const HANDBOOK = 'Write the operations handbook';
  await signInAs(page, USERS.yousef.email);
  await setLanguage(page.request, 'en');
  await page.goto('/run/tasks?view=mine');
  await expect(heading(page, 'Tasks')).toBeVisible();
  try {
    await page.getByRole('checkbox', { name: `Mark ${SDD} done` }).click();
    await expect(page.getByText(`${SDD} is done.`)).toBeVisible();
    await page.getByRole('checkbox', { name: `Mark ${HANDBOOK} done` }).click();
    await expect(page.getByText(`${HANDBOOK} is done.`)).toBeVisible();

    await page.getByText(`${SDD} is done.`).locator('xpath=..').getByRole('button', { name: 'Undo' }).click();
    await expect(page.getByRole('checkbox', { name: `Mark ${SDD} done` })).toHaveAttribute('aria-checked', 'false');
    await expect(page.getByRole('checkbox', { name: `Mark ${HANDBOOK} not done` })).toHaveAttribute('aria-checked', 'true');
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
  const inProgress = page.getByRole('list', { name: 'In progress' });
  const done = page.getByRole('list', { name: 'Done' });
  await expect(inProgress.getByText(SDD)).toBeVisible();
  // A card's moves are in its menu, so the card is one line of details tall (UX-65).
  await expect(page.getByRole('button', { name: `Mark done: ${SDD}` })).toHaveCount(0);
  await inProgress.getByRole('button', { name: `Move: ${SDD}` }).click();
  await expect(page.getByRole('menu', { name: `Move: ${SDD}` }).getByRole('menuitem')).toHaveText(['Mark done', 'Move back to Not started']);
  await page.getByRole('menuitem', { name: 'Mark done' }).click();
  await expect(done.getByText(SDD)).toBeVisible();
  await expect(inProgress.getByText(SDD)).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(inProgress.getByText(SDD)).toBeVisible();
});

test('the workload shows each person’s working days with the numbers, and the tasks behind a week', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/run/tasks?view=workload');
  const cell = page.getByRole('button', { name: '180%, 9 days of work in a 5-day week: Tariq Habib, week of 14 Mar 2027' });
  await expect(cell).toBeVisible();
  await cell.click();
  await expect(page.getByRole('heading', { name: 'Tariq Habib · Week of 14 Mar 2027' })).toBeVisible();
  await expect(page.getByText('Busiest day 200%')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Tasks that week' }).getByRole('listitem').first()).toBeVisible();
});

test('the sponsor sees the plan and the tasks, but not the team’s workload', async ({ page }) => {
  await signInAs(page, USERS.omar.email, '/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();
  await expect(page.getByText('You can see the plan. The project manager and co-manager change it.')).toBeVisible();
  await page.goto('/run/tasks?view=workload');
  await expect(heading(page, 'Tasks')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Workload' })).toHaveCount(0);
  // A link to the workload opens the sponsor's usual view, with its content, not a selected tab over
  // an empty page. Nothing is assigned to the sponsor, so they get every task's card on the Board rather than an empty list of their own.
  await expect(page.getByRole('radio', { name: 'Board' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('list', { name: 'In progress' }).getByText(SDD)).toBeVisible();
});

test('a team member not yet on the team list is not offered a workload that would only be refused', async ({ page, browser }) => {
  // Invited to an address that no person on the project has, so no person record is linked to them.
  const email = 'new.teammate@example.test';
  const pm = await browser.newContext();
  const pmPage = await pm.newPage();
  await signInAs(pmPage, USERS.layla.email, null);
  await trpc(pmPage.request, 'invitations.create', { email, orgRole: 'member', projectId: DEMO.project, projectRole: 'team' }, 'mutation');
  await pm.close();

  await signInAs(page, email, '/');
  await page.getByRole('button', { name: 'Accept invitation' }).click();
  await expectPage(page, 'Today');
  await openSpace(page, 'Run');
  await mainNav(page).getByRole('link', { name: 'Tasks', exact: true }).click();
  await expect(heading(page, 'Tasks')).toBeVisible();
  // Nothing can be assigned to them yet, so they start on every task's card, on the Board.
  await expect(page.getByRole('radio', { name: 'Board' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('radio', { name: 'All tasks' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Workload' })).toHaveCount(0);
  await page.goto('/run/tasks?view=workload');
  await expect(page.getByRole('radio', { name: 'Board' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('radio', { name: 'Workload' })).toHaveCount(0);
  // My tasks says why it is empty.
  await page.getByRole('radio', { name: 'My tasks' }).click();
  await expect(page.getByText('You are not on the team list yet')).toBeVisible();
});

test('a client representative is not shown the plan, and is pointed to Today', async ({ page }) => {
  await signInAs(page, USERS.salma.email);
  await expectPage(page, 'Today');
  // Their Plan lists the Team and the documents shared with them, never the Schedule.
  await openSpace(page, 'Plan');
  await expect(mainNav(page).getByRole('link', { name: 'Team and roles', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Schedule' })).toHaveCount(0);
  await page.goto('/plan/schedule');
  await expect(page.getByText('Your role doesn’t allow this.')).toBeVisible();
  await page.getByRole('button', { name: 'Open Today' }).click();
  await expectPage(page, 'Today');
});

test('the plan names when Go-live is expected beside its contract date, counts the contract dates missed, and its counts switch on their filter', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();
  // Go-live's contract date, then when it is expected with what each date rests on; the plan's own end is the warranty handover.
  await expect(page.getByTestId('plan-key-date')).toHaveText('Go-live due 31 Aug 2027 (Clause 4.4) · 26 Sep if the rest goes to plan, or 8 Dec at the pace so far');
  await expect(page.getByText('Plan ends with Warranty and handover, 31 Oct 2027 if the rest goes to plan')).toBeVisible();
  // "Solution design accepted" was due on 7 March and is not done; five more are expected after their dates, counted apart.
  await expect(page.getByText('1 contract date already missed')).toBeVisible();
  await expect(page.getByText('5 contract dates expected to be missed')).toBeVisible();
  await expect(page.getByText('No contract date missed')).toHaveCount(0);

  const late = page.getByRole('button', { name: /^\d+ late tasks?$/ });
  await expect(late).toHaveAttribute('aria-pressed', 'false');
  await late.click();
  await expect(late).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Late', exact: true })).toBeVisible();
  await expect(page.getByRole('listitem', { name: /, Write the solution design document$/ })).toBeVisible();
  await expect(page.getByRole('listitem', { name: /, Project kick-off$/ })).toHaveCount(0);
  // Appointment booking cannot start until the design is accepted: it is waiting, not late or behind.
  await expect(page.getByRole('listitem', { name: /, Build appointment booking$/ })).toHaveCount(0);
  await late.click();
  await expect(late).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('listitem', { name: /, Project kick-off$/ })).toBeVisible();
});

test('a task waiting on late work names every late piece that holds it up first, not its own owner, and opens them', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/run/commitments?view=list');
  await expect(heading(page, 'Commitments')).toBeVisible();
  // The row's reason is what holds it up, not "Less is done than the plan expects by now".
  const row = page.getByRole('table', { name: 'List' }).getByRole('row').filter({ hasText: 'Build appointment booking' });
  await expect(row.getByText(HELD_UP_BY_TWO)).toBeVisible();
  await expect(row.getByText('Less is done than the plan expects by now')).toHaveCount(0);

  await page.goto('/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();
  await page.getByRole('button', { name: 'Open: Build appointment booking' }).click();
  const panel = page.getByRole('dialog', { name: 'Build appointment booking' });
  // The panel opens with the late pieces that hold it up, and the task is waiting, not behind.
  await expect(panel.getByText(HELD_UP_BY_TWO)).toBeVisible();
  // Its first line is one sentence that starts with its state (UX-46).
  await expect(panel.getByText(/^Waiting: (due|planned) /)).toBeVisible();
  await expect(panel.getByText(/^Behind/)).toHaveCount(0);
  // Its chain opens each of them.
  await panel.getByRole('list', { name: 'What it waits on' }).getByRole('button', { name: new RegExp(`^${SDD}`) }).click();
  await expect(page.getByRole('dialog', { name: SDD })).toBeVisible();

  // Work that a single late piece holds up opens that one from its first line.
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: SDD })).toBeHidden();
  await page.getByRole('button', { name: 'Open: Set up development and test environments' }).click();
  const root = page.getByRole('dialog', { name: 'Set up development and test environments' }).getByRole('link').first();
  await expect(root).toHaveText('Held up by Write the solution design document (Yousef Karim, 24 days late)');
  await root.click();
  await expect(page.getByRole('dialog', { name: SDD })).toBeVisible();
});

test('a milestone the contract gives two dates for shows both until the project manager keeps one, and Undo reopens it', async ({ page }) => {
  const RELEASE = 'Release for user acceptance testing';
  type Dated = { id: string; version: number; altDeadline: { date: string; source: string | null } | null };
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();
  await page.getByRole('button', { name: `Open: ${RELEASE}` }).click();
  const panel = page.getByRole('dialog', { name: RELEASE });
  const conflict = panel.getByRole('group', { name: 'Due 15 June 2027 (Clause 4.3) or 22 June 2027 (Annex B, M4); the contract gives two dates' });
  await expect(conflict).toBeVisible();
  // Until then no line of the panel gives one of them as its date.
  await expect(panel.getByText('Due 15 June or 22 June 2027; the contract gives two dates', { exact: true })).toBeVisible();
  await expect(panel.getByText(/^Waiting: due 15\sJun or 22\sJun; the contract gives two dates/)).toBeVisible();
  try {
    // Keeping the clause's date settles it; the deadline stays 15 June.
    await conflict.getByRole('button', { name: 'Keep 15 Jun' }).click();
    const settled = page.getByText('Settled: the deadline is 15 Jun 2027.');
    await expect(settled).toBeVisible();
    await expect(conflict).toHaveCount(0);
    await expect(panel.getByRole('button', { name: 'Record a second date in the contract' })).toBeVisible();
    // Undo, once the panel is closed, reopens the question with the client.
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await page.getByRole('button', { name: 'Undo', exact: true }).first().click();
    await page.getByRole('button', { name: `Open: ${RELEASE}` }).click();
    await expect(conflict).toBeVisible();
  } finally {
    // The demo keeps the conflict open; Stages' readiness test relies on it.
    const plan = await trpc<{ tasks: (Dated & { name: string })[] }>(page.request, 'plan.get', { projectId: DEMO.project }, 'query');
    const release = plan.tasks.find((x) => x.name === RELEASE)!;
    if (!release.altDeadline) {
      await trpc(page.request, 'plan.updateTask', { taskId: release.id, version: release.version, altDeadline: { date: '2027-06-22', source: 'Annex B, M4' } }, 'mutation');
    }
  }
});

test('the project manager moves unfinished work to after today from a preview, and one Undo puts the plan back', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();
  // When Go-live is expected already counts the unfinished work from today, so the move does not change it; what moves are the plan's own dates.
  const key = page.getByTestId('plan-key-date');
  const EXPECTED = '26 Sep if the rest goes to plan';
  await expect(key).toContainText(EXPECTED);
  const plannedFor = async () => (await taskNamed(page.request, 'Go-live')).finish;
  expect(await plannedFor()).toBe('2027-08-22');

  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Move unfinished work to after today' }).click();
  const sheet = page.getByRole('dialog', { name: 'Move unfinished work to after today' });
  await expect(sheet.getByText('Work planned before today and not done keeps its dates until you move it.', { exact: false })).toBeVisible();
  // The new forecast, the deadlines then missed, and every task with new dates.
  await expect(sheet).toContainText('Go-live due 31 Aug 2027 · planned 22 Aug 2027, now ');
  await expect(sheet).toContainText('Plan ends 26 Sep 2027, now ');
  const missed = sheet.getByTestId('move-missed').filter({ hasText: 'Solution design accepted' });
  await expect(missed.getByText('Already missed')).toBeVisible();
  await expect(missed).toContainText('Due 7 Mar 2027');
  await expect(sheet.getByTestId('move-task').filter({ hasText: SDD })).toContainText('What is left starts 10 Mar 2027');
  await expect(sheet.getByTestId('move-task').filter({ hasText: 'Solution design accepted' })).toContainText('Moves with what it waits for');
  // Nothing changes until the move is applied.
  expect(await plannedFor()).toBe('2027-08-22');

  await sheet.getByRole('button', { name: /^Move \d+ tasks$/ }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByText(/^Unfinished work moved to after today\. \d+ tasks have new dates\.$/)).toBeVisible();
  expect(await plannedFor()).toBe('2027-09-26');
  await expect(key).toContainText(EXPECTED);

  // One Undo puts every moved task back.
  await page.getByRole('button', { name: 'Undo', exact: true }).first().click();
  await expect.poll(plannedFor).toBe('2027-08-22');
  await expect(key).toContainText(EXPECTED);
});

test('Today offers the project manager to move unfinished work, says where Go-live would land, and “Not this week” puts it off', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/today');
  await expectPage(page, 'Today');
  const main = page.getByRole('main');
  const offer = main.getByRole('region', { name: /^\d+ tasks are still planned before today$/ });
  // What the Schedule says of Go-live now, and what it would say, beside the contract.
  await expect(offer).toContainText(/go-\u2060?live in the Schedule moves/);
  await expect(offer).toContainText('22 August');
  await expect(offer).toContainText('26 September');
  await expect(offer).toContainText('26 days after the contract');
  await offer.getByRole('button', { name: /^See all \d+$/ }).click();
  const list = page.getByRole('dialog', { name: /^\d+ tasks that would move$/ });
  await expect(list.getByRole('heading', { name: /^Planned before today/ })).toBeVisible();
  await expect(list.getByRole('heading', { name: /^Deadlines missed after the move/ })).toBeVisible();
  await list.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(list).toHaveCount(0);

  // Put off, it says so in its place with the way back, needs nobody, and is gone once the page is opened again.
  const link = mainNav(page).getByRole('link', { name: /^Today, \d+ things? needs? you$/ });
  const before = Number(/\d+/.exec(await link.innerText())![0]);
  await offer.getByRole('button', { name: 'Not this week', exact: true }).click();
  await expect(offer.getByRole('button', { name: 'Undo', exact: true })).toBeVisible();
  await expect(mainNav(page).getByRole('link', { name: new RegExp(`^Today, ${before - 1} things? needs? you$`) })).toBeVisible();
  await page.reload();
  await expectPage(page, 'Today');
  await expect(main.getByRole('heading', { name: 'Coming up', exact: true })).toBeVisible();
  await expect(offer).toHaveCount(0);
});

test('the sponsor sees Go-live’s forecast but is not offered the move; a client representative sees the agreed date alone', async ({ page }) => {
  // The sponsor's Today is a page of its own (docs/reports-and-sponsor.md section 3): what was promised against where it lands.
  await signInAs(page, USERS.omar.email, '/today');
  await expect(page).toHaveURL(/\/sponsor$/);
  await expectPage(page, 'Today');
  await expect(page.getByRole('main')).toContainText(/What we promised: 31\sAugust\..* at the pace so far\. 26\sSeptember, 26\sdays late if the rest goes to plan\./);
  await expect(page.getByRole('main')).not.toContainText(/planned before today|would move/);
  await page.goto('/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await expect(page.getByRole('menuitem', { name: 'Move unfinished work to after today' })).toHaveCount(0);
  await page.keyboard.press('Escape');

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
  await expect(owed.getByRole('list', { name: 'Sarab Systems owes you' }).getByRole('listitem')).toHaveCount(7);
  await expect(owed.getByRole('list', { name: 'Done' })).toContainText(/Project kick-off\s*17\sJan/);
});

test('the plan reads right to left in Arabic', async ({ page }) => {
  await presetLook(page, 'ar', 'light');
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await expect(heading(page, 'الجدول الزمني')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('listitem', { name: `الصف 7، ${SDD}` })).toBeVisible();
  // The key date's clause, kept as the contract wrote it, is named in Arabic (UX-70).
  await expect(page.getByTestId('plan-key-date')).toContainText('(البند 4.4)');
  // The last phase is named in quotes before its date, not tacked on after a comma (UX-69).
  await expect(page.getByText('نهاية الخطة مع «\u2068Warranty and handover\u2069»، 31 أكتوبر 2027 إذا سار باقي العمل وفق الخطة')).toBeVisible();
  // Indenting follows the reading direction, so its shortcut is the left arrow in Arabic.
  await expect(page.getByRole('button', { name: 'إزاحة للداخل' })).toHaveAttribute('aria-keyshortcuts', 'Alt+Shift+ArrowLeft');
  await expect(page.getByRole('button', { name: 'إزاحة للخارج' })).toHaveAttribute('aria-keyshortcuts', 'Alt+Shift+ArrowRight');
  // The app keeps the language on the account; the journeys after this one read in English.
  await setLanguage(page.request, 'en');
});

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const PROJECT_FILE = path.join(root, 'apps/server/test/fixtures/import/bid-schedule.xml');

test('a team member exports the plan as a PDF for chosen dates in Arabic, and as an Excel file, but is not offered the import', async ({ page }) => {
  await signInAs(page, USERS.yousef.email, '/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await expect(page.getByRole('menuitem', { name: 'Import from Microsoft Project or Excel' })).toHaveCount(0);
  await page.getByRole('menuitem', { name: 'Export', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Export the Schedule' });
  await expect(sheet.getByRole('radio', { name: 'PDF', checked: true })).toBeVisible();
  await expect(sheet.getByText('Dates shown: 10 Jan 2027 to 26 Sep 2027')).toBeVisible();

  // Chosen dates are checked before anything is asked of the server.
  await sheet.getByRole('radio', { name: 'Choose dates' }).click();
  await sheet.getByRole('textbox', { name: 'From' }).fill('soon');
  await sheet.getByRole('button', { name: 'Download' }).click();
  await expect(sheet.getByText('Write a date such as 10 Mar 2027.')).toBeVisible();
  await sheet.getByRole('textbox', { name: 'From' }).fill('2027-04-01');
  await sheet.getByRole('textbox', { name: 'To' }).fill('2027-02-01');
  await expect(sheet.getByText('The end comes before the start.')).toBeVisible();
  await sheet.getByRole('textbox', { name: 'To' }).fill('2027-05-31');
  await sheet.getByRole('radio', { name: 'Weeks' }).click();
  await sheet.getByRole('radio', { name: 'Arabic' }).click();
  const pdfDownload = page.waitForEvent('download');
  await sheet.getByRole('button', { name: 'Download' }).click();
  const pdf = await pdfDownload;
  await expect(sheet).toBeHidden();
  expect(pdf.suggestedFilename()).toBe('QPP الجدول الزمني.pdf');
  expect((await readFile((await pdf.path())!)).subarray(0, 5).toString()).toBe('%PDF-');

  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Export', exact: true }).click();
  await sheet.getByRole('radio', { name: 'Excel' }).click();
  await expect(sheet.getByText('Every row of the plan with its dates, links and people, to work on in a spreadsheet.')).toBeVisible();
  // The PDF's own choices are not offered for a spreadsheet.
  await expect(sheet.getByRole('radio', { name: 'Weeks' })).toHaveCount(0);
  const xlsxDownload = page.waitForEvent('download');
  await sheet.getByRole('button', { name: 'Download' }).click();
  const xlsx = await xlsxDownload;
  expect(xlsx.suggestedFilename()).toBe('QPP Schedule.xlsx');
  expect((await readFile((await xlsx.path())!)).subarray(0, 2).toString()).toBe('PK');
});

test('the project manager imports a Microsoft Project file from a preview, and one Undo takes it back out', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Import from Microsoft Project or Excel' }).click();
  const sheet = page.getByRole('dialog', { name: 'Import from Microsoft Project or Excel' });
  await expect(sheet.getByText('A Microsoft Project file (.mpp) must first be saved as XML', { exact: false })).toBeVisible();
  const chooser = page.waitForEvent('filechooser');
  await sheet.getByRole('button', { name: 'Choose a file' }).click();
  await (await chooser).setFiles(PROJECT_FILE);

  // What was found, against this project's team and plan, before anything is written.
  const preview = sheet.getByTestId('import-preview');
  await expect(preview.getByText('Found in bid-schedule.xml')).toBeVisible();
  await expect(preview).toContainText('9 tasks · 2 summary tasks · 2 milestones · 6 links · 7 people named');
  await expect(preview).toContainText('The tasks are added after the last task of the plan, as one change you can undo.');
  await expect(preview.getByTestId('import-not-in-team')).toContainText('Nadia Kareem');
  await expect(preview.getByTestId('import-not-in-team')).toContainText('Their tasks come in without them.');
  await expect(preview.getByTestId('import-task').first()).toContainText('Discovery');
  await expect(preview).toContainText('1 link to or from a summary task: the plan links tasks, and a summary task follows its own');
  await expect(preview).toContainText('1 link to a row that isn’t in the file');
  await expect(preview).toContainText('1 duration in part days, rounded to whole working days');
  const imported = async () => (await trpc<{ tasks: { name: string }[] }>(page.request, 'plan.get', { projectId: DEMO.project }, 'query')).tasks.some((t) => t.name === 'Stakeholder interviews');
  expect(await imported()).toBe(false);

  await sheet.getByRole('button', { name: 'Import 9 tasks' }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByText('Imported 9 tasks.')).toBeVisible();
  await expect.poll(imported).toBe(true);

  // One Undo takes every imported task back out.
  await page.getByRole('button', { name: 'Undo', exact: true }).first().click();
  await expect.poll(imported).toBe(false);
});

test('on a phone the outline offers Export to everyone who sees the plan, and the import to the project manager only', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Import from Microsoft Project or Excel' })).toBeVisible();
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Export the Schedule' })).toBeVisible();
  await page.keyboard.press('Escape');

  await page.context().clearCookies();
  await signInAs(page, USERS.yousef.email, '/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Export', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Import from Microsoft Project or Excel' })).toHaveCount(0);
});

test('on a phone the outline keeps red for trouble: a critical task that is not late has the muted bar of work still to do (design-system 14.2)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();
  // Every fill in a task's row: its status dot and its bar.
  const fills = (name: string) =>
    page
      .getByRole('list', { name: 'Task list' })
      .getByRole('listitem')
      .filter({ has: page.getByRole('button', { name: new RegExp(`^${name}`) }) })
      .evaluate((item) => [...item.querySelectorAll('*')].map((el) => getComputedStyle(el).backgroundColor));
  // Build test results is on the critical path and has not started: the outline never shows the
  // critical path, so its bar is ink-muted, the colour of work still to do, and nothing in its row is red.
  const critical = await fills('Build test results and prescription renewals');
  expect(critical).toContain('rgb(99, 99, 102)');
  expect(critical).not.toContain('rgb(219, 31, 69)');
  // A late task still says so in red, with its status dot.
  expect(await fills(SDD)).toContain('rgb(219, 31, 69)');
});
