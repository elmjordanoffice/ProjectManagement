import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { DEMO, USERS, heading, presetLook, setLanguage, signInAs, trpc } from './helpers';

/**
 * The plan, the tasks and Overview on a phone and a tablet: the outline opens at today's work with
 * finished phases folded, a task is added from the header, the task page opens at full height with
 * its header first and its sections folded to one line each, dates are picked on a calendar that says
 * what a change would move, the board and the workload fit a narrow screen, the filters are a sheet
 * from the navigation bar, and an upright tablet gets the outline.
 *
 * Every test puts back what it changes, so the screens shot later show the demo plan.
 */

const PHONE = { width: 390, height: 844 };
const UPRIGHT_TABLET = { width: 820, height: 1180 };
const SDD = 'Write the solution design document';
const TODAY = '2027-03-10';

interface Task {
  id: string;
  name: string;
  version: number;
  parentId: string | null;
  summary: boolean;
  status: string;
  start: string;
  deadline: string | null;
  constraint: { type: string; date: string | null };
  assignees: { personId: string }[];
}

async function planTasks(request: APIRequestContext): Promise<Task[]> {
  return (await trpc<{ tasks: Task[] }>(request, 'plan.get', { projectId: DEMO.project }, 'query')).tasks;
}

/** The outline's row for a task: the button that opens it. */
const rowButton = (page: Page, name: string) => page.getByRole('list', { name: 'Task list' }).getByRole('button', { name: new RegExp(`^${name}`) });

test.describe('on a phone', () => {
  test.use({ viewport: PHONE });

  test('the outline opens at today’s work, finished phases fold to one line, and Today comes back to it', async ({ page }) => {
    await signInAs(page, USERS.layla.email, null);
    const tasks = await planTasks(page.request);
    // Today's work: the first unfinished task that should have started by now.
    const leaves = tasks.filter((t) => !t.summary);
    const target = leaves.find((t) => t.status !== 'done' && t.start <= TODAY)!;
    expect(target.name).toBe(SDD);

    await page.goto('/plan/schedule');
    await expect(heading(page, 'Schedule')).toBeVisible();
    await expect(rowButton(page, SDD)).toBeInViewport();

    // Start-up is finished: it reads as one line, and its tasks are folded away until it is opened.
    await expect(page.getByRole('button', { name: /^Start-up\s*· Done · 3 tasks$/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Show the tasks under Start-up' })).toHaveAttribute('aria-expanded', 'false');
    await expect(rowButton(page, 'Project kick-off')).toHaveCount(0);
    await page.getByRole('button', { name: 'Show the tasks under Start-up' }).click();
    await expect(rowButton(page, 'Project kick-off')).toBeVisible();

    // Back at the top of the page, Today scrolls the outline to today's work again.
    await page.mouse.wheel(0, -20_000);
    await expect(heading(page, 'Schedule')).toBeInViewport();
    const before = (await rowButton(page, SDD).boundingBox())!.y;
    await page.getByRole('button', { name: 'Go to today’s work' }).click();
    await expect.poll(async () => (await rowButton(page, SDD).boundingBox())!.y).toBeLessThan(before - 100);
    await expect(rowButton(page, SDD)).toBeInViewport();
  });

  test('the project manager adds a task from the header with its phase, person and due date, in one sheet', async ({ page }) => {
    await signInAs(page, USERS.layla.email, '/plan/schedule');
    await expect(heading(page, 'Schedule')).toBeVisible();
    await page.mouse.wheel(0, -20_000);
    await page.getByRole('button', { name: 'Add task', exact: true }).click();
    const sheet = page.getByRole('dialog', { name: 'Add a task' });
    await expect(sheet.getByText('Planned to start on or after 10 Mar 2027.', { exact: false })).toBeVisible();

    // A name is needed first.
    await sheet.getByRole('button', { name: 'Add task' }).click();
    await expect(sheet.getByText('Give the task a name.')).toBeVisible();

    const name = 'Phone quick add check';
    await sheet.getByRole('textbox', { name: 'Task name' }).fill(name);
    // The phase today's work is in is offered first.
    await expect(sheet.getByRole('radiogroup', { name: 'Phase' }).getByRole('radio', { name: 'Design' })).toHaveAttribute('aria-checked', 'true');
    await sheet.getByRole('radiogroup', { name: 'Who does it' }).getByRole('radio', { name: USERS.yousef.name }).click();

    // The due date is picked on a calendar, not typed: Tomorrow is one tap.
    await sheet.getByRole('button', { name: 'Due date: No due date' }).click();
    const calendar = page.getByRole('dialog', { name: 'Due date' });
    await calendar.getByRole('button', { name: /^Tomorrow, / }).click();
    await calendar.getByRole('button', { name: 'Choose' }).click();
    await expect(sheet.getByRole('button', { name: 'Due date: 11 Mar 2027' })).toBeVisible();

    await sheet.getByRole('button', { name: 'Add task' }).click();
    await expect(sheet).toHaveCount(0);
    await expect(page.getByText(`Added “${name}”`)).toBeVisible();
    await expect(rowButton(page, name)).toBeInViewport();

    const tasks = await planTasks(page.request);
    const added = tasks.find((t) => t.name === name)!;
    const design = tasks.find((t) => t.name === 'Design')!;
    expect(added.parentId).toBe(design.id);
    expect(added.start).toBe(TODAY);
    expect(added.deadline).toBe('2027-03-11');
    expect(added.assignees).toHaveLength(1);
    await trpc(page.request, 'plan.deleteTasks', { projectId: DEMO.project, tasks: [{ taskId: added.id, version: added.version }] }, 'mutation');
  });

  test('the task page opens at full height with its header first and each section folded to a line, and says what a date change moves', async ({ page }) => {
    await signInAs(page, USERS.layla.email, '/plan/schedule');
    await rowButton(page, SDD).click();
    const panel = page.getByRole('dialog', { name: SDD });

    // A page of its own (docs/redesign.md section 3): full height from the start, closed from its bar, a fingertip's size.
    const close = panel.getByRole('button', { name: 'Close', exact: true });
    await expect.poll(async () => (await close.boundingBox())!.y).toBeLessThan(PHONE.height * 0.15);
    expect((await close.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await expect(panel.getByRole('button', { name: 'Show all of the panel' })).toHaveCount(0);
    // Its header says first where the task stands, when it is due and how sure its owner is, in one
    // sentence, and who owns it, beside their avatar.
    await expect(panel.getByText(/^Late: due 14 Feb, \d+% done, owner(’s answer: [a-z ]+, said on| says| expects) /)).toBeInViewport();
    await expect(panel.getByText(USERS.yousef.name, { exact: true }).first()).toBeInViewport();
    await expect(panel.getByRole('heading', { name: 'Status', exact: true })).toBeInViewport();

    // The comment box stays at the bottom of the panel.
    await expect(panel.getByRole('combobox', { name: 'Write a comment' })).toBeInViewport();

    // When, People and the links are one line each until opened.
    const when = panel.getByRole('button', { name: /^When/ });
    await expect(when).toHaveAttribute('aria-expanded', 'false');
    await expect(when).toContainText('·');
    await expect(panel.getByRole('button', { name: /^People/ })).toHaveAttribute('aria-expanded', 'false');
    await expect(panel.getByRole('button', { name: /^Waits for/ })).toContainText('Requirements workshops');
    await when.click();
    await expect(when).toHaveAttribute('aria-expanded', 'true');

    // A new start date is picked on the calendar, which says what it would move before it is saved.
    const before = await planTasks(page.request);
    await panel.getByRole('button', { name: /^Start: / }).click();
    const picker = page.getByRole('dialog', { name: 'Start' });
    await picker.getByRole('button', { name: /^\+1 week, / }).click();
    await expect(picker.getByTestId('date-effect')).toHaveText(/^Moves \d+ later tasks · Go-live (stays|would be) planned for /);
    await picker.getByRole('button', { name: 'Cancel' }).click();
    await expect(picker).toHaveCount(0);

    // The duration has a minus and a plus, and the same line before saving.
    await panel.getByRole('button', { name: 'One working day longer' }).click();
    await expect(panel.getByRole('textbox', { name: 'Duration' })).toHaveValue('16');
    await expect(panel.getByTestId('date-effect')).toHaveText(/^Moves \d+ later tasks?/);
    await panel.getByRole('button', { name: 'Cancel' }).click();
    await expect(panel.getByRole('textbox', { name: 'Duration' })).toHaveValue('15');
    expect(await planTasks(page.request)).toEqual(before);
  });

  test('the filters are a sheet from the navigation bar, not a row of chips, and say what they keep', async ({ page }) => {
    await signInAs(page, USERS.layla.email, '/run/tasks?view=board');
    await expect(page.getByRole('group', { name: 'Filters' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Filters', exact: true }).click();
    const sheet = page.getByRole('dialog', { name: 'Filters' });
    await sheet.getByRole('switch', { name: 'Late', exact: true }).click();
    await expect(sheet.getByRole('switch', { name: 'Late', exact: true })).toHaveAttribute('aria-checked', 'true');
    await sheet.getByRole('button', { name: 'Done' }).click();
    await expect(sheet).toHaveCount(0);
    // The bar's button says how many are on, and the page what they keep, with a way to clear them.
    await expect(page.getByRole('button', { name: 'Filters, 1 on', exact: true })).toBeVisible();
    await expect(page.getByText(/^Showing \d+ of \d+$/)).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(page.getByRole('button', { name: 'Filters', exact: true })).toBeVisible();
  });

  test('the board shows one column at a time, picked from a switch with the counts', async ({ page }) => {
    await signInAs(page, USERS.layla.email, '/run/tasks?view=board');
    const columns = page.getByRole('radiogroup', { name: 'Column' });
    await expect(columns.getByRole('radio', { name: /^In progress \d+$/ })).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByRole('list', { name: 'In progress' }).getByText(SDD)).toBeVisible();
    await expect(page.getByRole('list', { name: 'Not started' })).toHaveCount(0);
    await columns.getByRole('radio', { name: /^Not started \d+$/ }).click();
    await expect(page.getByRole('list', { name: 'Not started' })).toBeVisible();
    await expect(page.getByRole('list', { name: 'In progress' })).toHaveCount(0);
  });

  test('the workload lists the people for one week, most loaded first; a team member sees their own weeks', async ({ page }) => {
    await signInAs(page, USERS.layla.email, '/run/tasks?view=workload');
    await page.getByRole('radiogroup', { name: 'Week' }).getByRole('radio', { name: 'Week of 14 Mar 2027' }).click();
    const people = page.getByRole('list', { name: 'Week of 14 Mar 2027' }).getByRole('button');
    await expect(people.filter({ hasText: 'Tariq Habib' })).toHaveAccessibleName(/^Tariq Habib( [^%]+)? 180% 9 days of work in a 5-day week$/);
    // Each row shows its load on a line of its own: a percent, or Full at exactly 100%.
    const percents = (await people.allInnerTexts()).map((text) => {
      const shown = /^(\d+)%$|^(Full)$/m.exec(text);
      return shown?.[2] ? 100 : Number(shown?.[1] ?? -1);
    });
    expect(percents).not.toContain(-1);
    expect(percents.length).toBeGreaterThan(1);
    expect(percents).toEqual([...percents].sort((a, b) => b - a));
    await people.filter({ hasText: 'Tariq Habib' }).click();
    await expect(page.getByRole('heading', { name: 'Tariq Habib · Week of 14 Mar 2027' })).toBeVisible();

    await page.context().clearCookies();
    await signInAs(page, USERS.yousef.email, '/run/tasks?view=workload');
    await expect(page.getByRole('list', { name: 'Your weeks' }).getByRole('button', { name: /^Week of 7 Mar 2027 (\d+%|Full) / })).toBeVisible();
    await expect(page.getByRole('radiogroup', { name: 'Week' })).toHaveCount(0);
  });

  for (const locale of ['en', 'ar'] as const) {
    test(`Deputy is a round button of the tab bar’s height beside the spaces, at their end, mirrored in Arabic (${locale})`, async ({ page }) => {
      await presetLook(page, locale, 'light');
      await signInAs(page, USERS.layla.email, '/today');
      const words =
        locale === 'en' ? { nav: 'Main navigation', deputy: 'Deputy', first: 'Today', last: 'Report' } : { nav: 'التنقل الرئيسي', deputy: 'النائب', first: 'اليوم', last: 'التقارير' };
      try {
        const nav = page.getByRole('navigation', { name: words.nav });
        const deputy = (await page.getByRole('button', { name: new RegExp(`^${words.deputy}`) }).boundingBox())!;
        const first = (await nav.getByRole('link', { name: new RegExp(`^${words.first}`) }).boundingBox())!;
        const last = (await nav.getByRole('link', { name: words.last, exact: true }).boundingBox())!;
        expect(deputy.height).toBeGreaterThanOrEqual(44);
        expect(Math.abs(deputy.width - deputy.height)).toBeLessThanOrEqual(1);
        if (locale === 'en') {
          expect(first.x).toBeLessThan(last.x);
          expect(deputy.x).toBeGreaterThan(last.x + last.width);
        } else {
          expect(first.x).toBeGreaterThan(last.x);
          expect(deputy.x + deputy.width).toBeLessThan(last.x);
        }
      } finally {
        // The app keeps the language on the account; the journeys after this one read in English.
        await setLanguage(page.request, 'en');
      }
    });
  }
});

test.describe('on an upright tablet', () => {
  test.use({ viewport: UPRIGHT_TABLET });

  test('the plan opens as the outline, with a switch to the timeline that is remembered', async ({ page }) => {
    await signInAs(page, USERS.layla.email, '/plan/schedule');
    await expect(heading(page, 'Schedule')).toBeVisible();
    const view = page.getByRole('radiogroup', { name: 'Show the plan as' });
    await expect(view.getByRole('radio', { name: 'Outline' })).toHaveAttribute('aria-checked', 'true');
    await expect(rowButton(page, SDD)).toBeInViewport();
    await view.getByRole('radio', { name: 'Timeline' }).click();
    await expect(page.getByRole('listitem', { name: `Row 7, ${SDD}` })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('radiogroup', { name: 'Show the plan as' }).getByRole('radio', { name: 'Timeline' })).toHaveAttribute('aria-checked', 'true');

    // A smaller tablet on its side (an iPad mini's 1024 points) opens the timeline and keeps its own
    // choice; a larger one on its side is wide enough for the desktop plan.
    await page.setViewportSize({ width: 1024, height: 768 });
    const wide = page.getByRole('radiogroup', { name: 'Show the plan as' });
    await expect(wide.getByRole('radio', { name: 'Timeline' })).toHaveAttribute('aria-checked', 'true');
    await wide.getByRole('radio', { name: 'Outline' }).click();
    await expect(rowButton(page, SDD)).toBeVisible();
    await page.setViewportSize(UPRIGHT_TABLET);
    await expect(page.getByRole('radiogroup', { name: 'Show the plan as' }).getByRole('radio', { name: 'Timeline' })).toHaveAttribute('aria-checked', 'true');
  });

  test('Today draws each late task with how late it is beside it, and what waits for them in one row under them', async ({ page }) => {
    await signInAs(page, USERS.layla.email, '/today');
    await expect(heading(page, /^\d+ commitments wait on two late tasks$/)).toBeVisible();
    const main = page.getByRole('main');
    const boxOf = async (words: string) => (await main.getByText(words, { exact: true }).first().boundingBox())!;
    for (const [task, late] of [
      [SDD, '24 days late'],
      ['UX design and clickable prototype', '28 days late'],
    ] as const) {
      const row = (await main.getByRole('button', { name: new RegExp(`^${task}, `) }).first().boundingBox())!;
      const [name, days] = [await boxOf(task), await boxOf(late)];
      expect(days.x, late).toBeGreaterThan(name.x + name.width);
      for (const box of [name, days]) expect(box.y >= row.y && box.y + box.height <= row.y + row.height, task).toBe(true);
    }
    const [review, accepted, more] = [await boxOf('Client review of the design'), await boxOf('Solution design accepted'), await boxOf('15 more')];
    expect(Math.abs(review.y - accepted.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(accepted.y - more.y)).toBeLessThanOrEqual(1);
    expect(more.x).toBeGreaterThan(accepted.x + accepted.width);
    expect(more.x + more.width).toBeLessThanOrEqual(UPRIGHT_TABLET.width);
  });

  test('a meeting’s day is the next working day until another is typed, which is said back with its weekday and whether it has a brief', async ({ page }) => {
    await signInAs(page, USERS.layla.email, null);
    const brief = await trpc<{ id: string }>(page.request, 'briefs.create', { projectId: DEMO.project, with: 'team', meetsOn: '2027-03-16', title: 'Tablet calendar check', language: 'en' }, 'mutation');
    try {
      await page.goto('/today');
      await page.getByRole('button', { name: 'Prepare another meeting', exact: true }).click();
      const panel = page.getByRole('dialog', { name: 'Prepare a meeting' });
      // Wednesday 10 March, so the next working day is Thursday 11 March.
      const day = panel.getByRole('textbox', { name: 'The day' });
      await expect(day).toHaveValue('11 March 2027');
      await day.fill('16 March 2027');
      await expect(panel.getByText('Tuesday, 16 March 2027 · It already has a brief')).toBeVisible();
      await day.fill('18 March 2027');
      await expect(panel.getByText('Thursday, 18 March 2027', { exact: true })).toBeVisible();
      await expect(panel.getByRole('button', { name: 'Prepare it', exact: true })).toBeEnabled();
      // One prepared before opens from the same panel.
      await expect(panel.getByRole('listitem').filter({ hasText: 'Tablet calendar check' })).toBeVisible();
    } finally {
      await trpc(page.request, 'briefs.delete', { briefId: brief.id }, 'mutation');
    }
  });
});

test.describe('on a touch tablet held sideways', () => {
  test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true });

  test('controls are sized for a finger, the key toolbar buttons are labelled, and tapping a task name opens it', async ({ page }) => {
    await signInAs(page, USERS.layla.email, '/plan/schedule');
    await expect(heading(page, 'Schedule')).toBeVisible();
    const add = page.getByRole('toolbar').getByRole('button', { name: 'Add task', exact: true });
    await expect(add).toHaveText('Add task');
    const box = (await add.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    // The rarer actions are in More.
    await expect(page.getByRole('toolbar').getByRole('button', { name: 'Add milestone' })).toHaveCount(0);
    await expect(page.getByRole('toolbar').getByRole('button', { name: 'Critical path' })).toHaveCount(0);
    await page.getByRole('toolbar').getByRole('button', { name: 'More' }).click();
    await expect(page.getByRole('menuitem', { name: 'Add milestone' })).toBeVisible();
    await expect(page.getByRole('menuitemcheckbox', { name: 'Critical path' })).toHaveAttribute('aria-checked', 'false');
    // The popover takes Escape once it has faded in and become a dialog.
    await expect(page.getByRole('dialog', { name: 'More' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu', { name: 'More' })).toHaveCount(0);

    await page.getByRole('listitem', { name: `Row 7, ${SDD}` }).getByText(SDD, { exact: true }).click();
    await expect(page.getByRole('dialog', { name: SDD })).toBeVisible();
  });
});
