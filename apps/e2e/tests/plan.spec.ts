import { expect, test, type Page } from '@playwright/test';
import { USERS, heading, presetLook, setLanguage, signInAs } from './helpers';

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
  // The app keeps the language on the account; the journeys after this one read in English.
  await setLanguage(page.request, 'en');
});
