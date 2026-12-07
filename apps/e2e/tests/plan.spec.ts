import { expect, test, type APIRequestContext, type Page, type Route } from '@playwright/test';
import { DEMO, USERS, heading, presetLook, setLanguage, signInAs, trpc } from './helpers';

/**
 * The project plan and the tasks: the project manager edits the schedule and the tasks after a
 * change move with it, links of every kind are typed in the grid, everyone with the plan open sees
 * edits live, team members tick off their own work, and each role sees only what it should.
 *
 * Every test puts the plan back as it found it (Undo), so the screens shot later show the demo plan.
 */

const SDD = 'Write the solution design document';
const UX = 'UX design and clickable prototype';
const REVIEW = 'Client review of the design';

const row = (page: Page, n: number, name: string) => page.getByRole('listitem', { name: `Row ${n}, ${name}` });

/** A wide task list, so the predecessors and people columns show. */
async function wideGrid(page: Page) {
  await page.addInitScript(() => localStorage.setItem('almodeer.planGrid', '860'));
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
  await signInAs(page, USERS.layla.email, '/plan');
  await expect(heading(page, 'Project plan')).toBeVisible();
  const review = row(page, 9, REVIEW);
  await expect(review).toBeVisible();
  const before = await review.textContent();

  await page.getByRole('button', { name: `Open: ${SDD}` }).click();
  const panel = page.getByRole('dialog', { name: SDD });
  await expect(panel.getByText('Task 2.2')).toBeVisible();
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
  await signInAs(page, USERS.layla.email, '/plan');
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
  await signInAs(page, USERS.layla.email, '/plan');
  await expect(heading(page, 'Project plan')).toBeVisible();

  const other = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const hana = await other.newPage();
  await wideGrid(hana);
  await signInAs(hana, USERS.hana.email, '/plan');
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
  await signInAs(page, USERS.hana.email, '/plan');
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
  // And it stays live: putting it back reaches her too.
  await expect(row(page, 8, UX).getByText('15d')).toBeVisible();
  await other.close();
});

test('a field in the task panel saves once, even when it is left before the save comes back', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan');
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
  await signInAs(page, USERS.layla.email, '/plan');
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
  await signInAs(page, USERS.layla.email, '/plan');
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

    // Layla edits notes that changed after she began: her edit is refused, not saved over theirs.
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
  await signInAs(page, USERS.layla.email, '/plan');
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
  await signInAs(page, USERS.layla.email, '/plan');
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
  await signInAs(page, USERS.layla.email, '/plan');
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
  await signInAs(page, USERS.layla.email, '/plan');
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
  await signInAs(page, USERS.layla.email, '/plan');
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
  await signInAs(page, USERS.layla.email, '/plan');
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
  await signInAs(page, USERS.layla.email, '/plan');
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
    await trpc(page.request, 'plan.deleteTask', { taskId: added.id, version: visit.version }, 'mutation');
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

  await page.goto('/plan');
  const ux = row(page, 8, UX);
  await ux.getByText('15d').dblclick();
  const cell = page.getByRole('textbox', { name: `Edit Duration of ${UX}` });
  await cell.fill('18');
  await cell.press('Enter');
  await expect(ux.getByText('18d')).toBeVisible();
  try {
    // To the personal organisation and back, without reloading the page.
    const orgMenu = (name: RegExp) => page.getByRole('button', { name }).and(page.locator('[aria-haspopup="menu"]'));
    await orgMenu(/Sarab Systems/).click();
    await page.getByRole('menuitemradio', { name: 'Personal' }).click();
    await expect(page.getByText('No projects yet')).toBeVisible();
    await orgMenu(/Personal/).click();
    await page.getByRole('menuitemradio', { name: 'Sarab Systems' }).click();
    await page.getByRole('link', { name: 'Project plan' }).click();
    await expect(heading(page, 'Project plan')).toBeVisible();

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
  await signInAs(page, USERS.layla.email, '/plan');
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
    await trpc(page.request, 'plan.deleteTask', { taskId: added.id, version: visit.version }, 'mutation');
  }
  await expect(row(page, 7, SDD).getByText('6SS+5d')).toBeVisible();
});

test('Undo does not overwrite a teammate’s later change, and says why', async ({ page }) => {
  await wideGrid(page);
  await signInAs(page, USERS.layla.email, '/plan');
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
  await signInAs(page, USERS.layla.email, '/plan');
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
  await signInAs(page, USERS.layla.email, '/plan');
  await page.getByRole('button', { name: `Open: ${SDD}` }).click();
  const panel = page.getByRole('dialog', { name: SDD });
  await panel.getByRole('button', { name: 'Assign people' }).click();
  await expect(panel.getByRole('radiogroup', { name: 'Time Yousef Karim spends on this task' })).toBeVisible();
  await page.keyboard.press('Escape');
});

test('a team member lands on their tasks, ticks one done, can undo it, and sees the plan without changing it', async ({ page }) => {
  await signInAs(page, USERS.yousef.email);
  // An earlier journey leaves Yousef reading in Arabic; this one reads in English.
  await setLanguage(page.request, 'en');
  await page.goto('/');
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

  await page.getByRole('link', { name: 'Project plan' }).click();
  await expect(heading(page, 'Project plan')).toBeVisible();
  await expect(page.getByText('You can see the plan. The project manager and co-manager change it.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add task' })).toHaveCount(0);
});

test('each toast’s Undo reverts the change it names, not the latest one', async ({ page }) => {
  const HANDBOOK = 'Write the operations handbook';
  await signInAs(page, USERS.yousef.email);
  await setLanguage(page.request, 'en');
  await page.goto('/tasks?view=mine');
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
  await signInAs(page, USERS.layla.email, '/tasks?view=board');
  const inProgress = page.getByRole('list', { name: 'In progress' });
  const done = page.getByRole('list', { name: 'Done' });
  await expect(inProgress.getByText(SDD)).toBeVisible();
  await page.getByRole('button', { name: `Move ${SDD} to Done` }).click();
  await expect(done.getByText(SDD)).toBeVisible();
  await expect(inProgress.getByText(SDD)).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(inProgress.getByText(SDD)).toBeVisible();
});

test('the workload shows each person’s working days with the numbers, and the tasks behind a week', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/tasks?view=workload');
  const cell = page.getByRole('button', { name: '180%, 9 of 5 days: Tariq Habib, week of 14 Mar 2027' });
  await expect(cell).toBeVisible();
  await cell.click();
  await expect(page.getByRole('heading', { name: 'Tariq Habib · Week of 14 Mar 2027' })).toBeVisible();
  await expect(page.getByText('Busiest day 200%')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Tasks that week' }).getByRole('listitem').first()).toBeVisible();
});

test('the sponsor sees the plan and the tasks, but not the team’s workload', async ({ page }) => {
  await signInAs(page, USERS.omar.email, '/plan');
  await expect(heading(page, 'Project plan')).toBeVisible();
  await expect(page.getByText('You can see the plan. The project manager and co-manager change it.')).toBeVisible();
  await page.goto('/tasks?view=workload');
  await expect(heading(page, 'Tasks')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Workload' })).toHaveCount(0);
  await expect(page.getByRole('radio', { name: 'My tasks' })).toHaveAttribute('aria-checked', 'true');
  // A link to the workload opens My tasks, with its content, not a selected tab over an empty page.
  await expect(page.getByText('Nothing assigned to you')).toBeVisible();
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
  await expect(heading(page, 'Tasks')).toBeVisible();
  await expect(page.getByText('You are not on the team list yet')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Board' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Workload' })).toHaveCount(0);
  await page.goto('/tasks?view=workload');
  await expect(page.getByRole('radio', { name: 'My tasks' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('radio', { name: 'Workload' })).toHaveCount(0);
  await expect(page.getByText('You are not on the team list yet')).toBeVisible();
});

test('a client representative is not shown the plan, and is pointed to the overview', async ({ page }) => {
  await signInAs(page, USERS.salma.email);
  await expect(heading(page, 'Overview')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Project plan' })).toHaveCount(0);
  await page.goto('/plan');
  await expect(page.getByText('Your role doesn’t allow this.')).toBeVisible();
  await page.getByRole('button', { name: 'Open the overview' }).click();
  await expect(heading(page, 'Overview')).toBeVisible();
});

test('the plan reads right to left in Arabic', async ({ page }) => {
  await presetLook(page, 'ar', 'light');
  await signInAs(page, USERS.layla.email, '/plan');
  await expect(heading(page, 'خطة المشروع')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('listitem', { name: `الصف 7، ${SDD}` })).toBeVisible();
  // Indenting follows the reading direction, so its shortcut is the left arrow in Arabic.
  await expect(page.getByRole('button', { name: 'أزِح إلى الداخل' })).toHaveAttribute('aria-keyshortcuts', 'Alt+Shift+ArrowLeft');
  await expect(page.getByRole('button', { name: 'أزِح إلى الخارج' })).toHaveAttribute('aria-keyshortcuts', 'Alt+Shift+ArrowRight');
  // The app keeps the language on the account; the journeys after this one read in English.
  await setLanguage(page.request, 'en');
});
