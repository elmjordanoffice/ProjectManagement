import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { DEMO, USERS, heading, presetLook, setLanguage, signInAs, trpc, leads, darkTile } from './helpers';
import { chosenBar, closePanel, exactly, fact, line, openMore, panelOf, show, shownBy, told, unfold } from './plan-pages';

/**
 * The plan, the tasks and Overview on a phone and a tablet: the Schedule opens at today's work and
 * folds what is finished, a task is added from the heading, a task opens as a page of its own with
 * where it stands first and its parts folded to one line each, a date says what it would move before
 * it is saved, the board and the workload fit a narrow screen, the filters are a panel, and an
 * upright tablet has the timeline and the table.
 *
 * Every test puts back what it changes, so the screens shot later show the demo plan.
 */

const PHONE = { width: 390, height: 844 };
const UPRIGHT_TABLET = { width: 820, height: 1180 };
const SDD = 'Write the solution design document';
const BOOKING = 'Build appointment booking';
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

/** A task's line in the phone's two lists, by date and by phase: its day, its name and how it stands are one button. */
const item = (page: Page, name: string) => page.getByRole('main').getByRole('listitem').getByRole('button', { name: new RegExp(`^(\\d+ \\w+ (due |planned |starts )?)?${exactly(name)}(\\.| |$)`) });

test.describe('on a phone', () => {
  test.use({ viewport: PHONE });

  test('the Schedule opens at today’s work, and a finished phase folds to one line', async ({ page }) => {
    await signInAs(page, USERS.layla.email, null);
    const tasks = await planTasks(page.request);
    // Today's work: the first unfinished task that should have started by now.
    const leaves = tasks.filter((t) => !t.summary);
    const target = leaves.find((t) => t.status !== 'done' && t.start <= TODAY)!;
    expect(target.name).toBe(SDD);

    await page.goto('/plan/schedule');
    await expect(heading(page, 'Schedule')).toBeVisible();
    await expect(item(page, SDD)).toBeInViewport();
    // By date, what is late stands first and what is done stands behind its number at the foot.
    await expect(page.getByRole('main').getByRole('heading', { level: 2 }).first()).toHaveText('Late');
    await expect(item(page, 'Project kick-off')).toHaveCount(0);

    // By phase, Start-up is finished: it reads as one line, and its tasks are folded away until it is opened.
    await show(page, 'By phase');
    const startUp = page.getByRole('button', { name: /^Start-\u2060?up Done / });
    await expect(startUp).toBeVisible();
    await expect(startUp).not.toHaveAttribute('aria-expanded', 'true');
    await expect(item(page, 'Project kick-off')).toHaveCount(0);
    await startUp.click();
    await expect(item(page, 'Project kick-off')).toBeVisible();
    await expect(startUp).toHaveAttribute('aria-expanded', 'true');

    // The way in from Today opens at today's work again, whatever was left folded or scrolled.
    await page.mouse.wheel(0, 20_000);
    await page.goto('/plan/schedule?at=today');
    await expect(item(page, SDD)).toBeInViewport();
  });

  test('the project manager adds a task from the heading with its phase, person and due date, in one panel', async ({ page }) => {
    await signInAs(page, USERS.layla.email, '/plan/schedule');
    await expect(heading(page, 'Schedule')).toBeVisible();
    await page.getByRole('button', { name: 'Add a task', exact: true }).click();
    const sheet = page.getByRole('dialog', { name: 'Add a task' });
    await expect(sheet.getByText('Planned to start on or after 10 Mar 2027.', { exact: false })).toBeVisible();

    // A name is needed first.
    await sheet.getByRole('button', { name: 'Add task', exact: true }).click();
    await expect(sheet.getByText('Give the task a name.')).toBeVisible();

    const name = 'Phone quick add check';
    await sheet.getByRole('textbox', { name: 'Task name' }).fill(name);
    // The phase today's work is in is offered first.
    await expect(sheet.getByRole('button', { name: 'Phase: Design', exact: true })).toBeVisible();
    await sheet.getByRole('button', { name: 'Who does it: No one yet' }).click();
    await page.getByRole('menuitemradio', { name: USERS.yousef.name }).click();
    await expect(sheet.getByRole('button', { name: `Who does it: ${USERS.yousef.name}` })).toBeVisible();

    // The due date is given on the days themselves, not typed: tomorrow is two presses.
    const due = sheet.getByRole('group', { name: 'Due date' });
    const slider = due.getByRole('slider', { name: 'Due date' });
    await expect(due.getByText('No date yet').first()).toBeVisible();
    await due.getByRole('button', { name: 'A day on' }).click();
    await expect(slider).toHaveAttribute('aria-valuetext', /10 March/);
    await due.getByRole('button', { name: 'A day on' }).click();
    await expect(slider).toHaveAttribute('aria-valuetext', /11 March/);

    await sheet.getByRole('button', { name: 'Add task', exact: true }).click();
    await expect(sheet).toHaveCount(0);
    await expect(told(page, `Added “${name}”`)).toBeVisible();
    await expect(item(page, name)).toBeInViewport();

    const tasks = await planTasks(page.request);
    const added = tasks.find((t) => t.name === name)!;
    const design = tasks.find((t) => t.name === 'Design')!;
    expect(added.parentId).toBe(design.id);
    expect(added.start).toBe(TODAY);
    expect(added.deadline).toBe('2027-03-11');
    expect(added.assignees).toHaveLength(1);
    await trpc(page.request, 'plan.deleteTasks', { projectId: DEMO.project, tasks: [{ taskId: added.id, version: added.version }] }, 'mutation');
  });

  test('a task opens as a page with where it stands first and each part folded to a line, and says what a date moves before it is saved', async ({ page }) => {
    await signInAs(page, USERS.layla.email, '/plan/schedule');
    await item(page, SDD).click();
    const panel = panelOf(page, SDD);

    // It takes three quarters of the window, with the page it was opened from still in sight, and is closed from its head.
    const close = panel.getByRole('button', { name: 'Close', exact: true });
    await expect.poll(async () => (await close.boundingBox())!.y).toBeLessThan(PHONE.height * 0.26);
    expect((await close.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    // Who has it and how it stands come first, then the one thing to do, then how much is done.
    await expect(panel.getByRole('button', { name: `${USERS.yousef.name}. Press to change who does it` })).toBeInViewport();
    await expect(panel.getByText(/^24\sdays\slate$/).first()).toBeInViewport();
    // An earlier journey gives Yousef's day: then it is taken into the plan, where without one he is asked for it.
    await expect(panel.getByRole('button', { name: /^(Ask for a date|Use 21\sMar in the plan)$/ })).toBeInViewport();
    // A day that was given brings what it moves with it: that is in sight as the panel opens, and how much is done comes after it.
    const howMuch = panel.getByRole('group', { name: 'How much of it is done' });
    const moves = panel.getByText('Then, by the Schedule');
    if (await panel.getByRole('button', { name: /^Use 21\sMar in the plan$/ }).isVisible()) {
      await expect(moves).toBeInViewport();
      expect((await howMuch.boundingBox())!.y).toBeGreaterThan((await moves.boundingBox())!.y);
      await howMuch.scrollIntoViewIfNeeded();
    }
    await expect(howMuch).toBeInViewport();
    // The comment box stays at the foot of the panel.
    await expect(panel.getByRole('combobox', { name: 'Write a comment' })).toBeInViewport();

    // One press gives it the whole height.
    await panel.getByRole('button', { name: 'Show all of the panel' }).click();
    await expect.poll(async () => (await close.boundingBox())!.y).toBeLessThan(PHONE.height * 0.15);

    // Dates and the order are one line each until opened.
    const part = (name: string) => panel.getByRole('heading', { level: 3 }).getByRole('button', { name: new RegExp(`^${name}`) });
    await expect(part('Dates. 15 working days')).not.toHaveAttribute('aria-expanded', 'true');
    await expect(part('Order. One before it, two after')).not.toHaveAttribute('aria-expanded', 'true');
    await unfold(panel, 'Dates');

    // Another start is given on the days themselves, which say what it would move before it is saved.
    const before = await planTasks(page.request);
    const start = fact(panel, 'Start');
    await start.click();
    await panel.getByRole('group', { name: 'Start', exact: true }).getByRole('slider').focus();
    await page.keyboard.press('PageUp');
    // Go-live first, then how that stands to the contract and what it rests on, then who has new days.
    await expect(panel.getByText(/^Go-.?live moves \d+\sdays?, to \d+\s\w+/)).toBeVisible();
    await expect(panel.getByText(/^\d[^,]*\sdays?\s(late|early), in the Schedule$/)).toBeVisible();
    await expect(panel.getByText(/^New days for /)).toBeVisible();
    await start.click();
    await expect(panel.getByRole('group', { name: 'Start', exact: true })).toHaveCount(0);

    // The length has a minus and a plus, and says the same before it is saved.
    const length = fact(panel, 'Length');
    await length.click();
    await panel.getByRole('button', { name: 'A day longer' }).click();
    await expect(panel.getByRole('textbox', { name: 'Length' })).toHaveValue('16');
    await expect(panel.getByText(/^It ends on 15\sFebruary in the Schedule\.$/)).toBeVisible();
    await expect(panel.getByText(/^Go-.?live moves \d+\sdays?, to \d+\s\w+/)).toBeVisible();
    await length.click();
    await expect(panel.getByRole('textbox', { name: 'Length' })).toHaveCount(0);
    await expect(length).toHaveAccessibleName(/^Length: 15\sworking\sdays\. Press to change it$/);
    expect(await planTasks(page.request)).toEqual(before);
    await closePanel(page, panel);
  });

  test('the board’s filters are a panel behind More, not a row of chips, and the page says what they keep', async ({ page }) => {
    await signInAs(page, USERS.layla.email, '/run/tasks?view=board');
    await expect(page.getByRole('main').getByRole('group', { name: 'Show' })).toHaveCount(0);
    await (await openMore(page)).getByRole('menuitem', { name: 'Which tasks' }).click();
    const sheet = page.getByRole('dialog', { name: 'Which tasks' });
    const late = sheet.getByRole('checkbox', { name: 'Past its date', exact: true });
    await late.click();
    await expect(late).toBeChecked();
    // Its button says how many are kept before it is pressed.
    await sheet.getByRole('button', { name: 'Show 5 tasks' }).click();
    await expect(sheet).toHaveCount(0);
    // That one is on stands over the board, which counts only what it keeps, and its panel lets it go again.
    await expect(page.getByRole('group', { name: 'Column' }).getByRole('button', { name: 'Not started 3' })).toBeVisible();
    await expect(shownBy(page)).toHaveText(/^Board\s· All \d+\s· \+1$/);
    await shownBy(page).click();
    await page.getByRole('dialog', { name: 'What is shown' }).getByRole('button', { name: 'By person, phase or due date' }).click();
    await sheet.getByRole('button', { name: 'Show all', exact: true }).click();
    await sheet.getByRole('button', { name: 'Show 28 tasks' }).click();
    await expect(shownBy(page)).toHaveText('Board · All 28');
    await expect(page.getByRole('group', { name: 'Column' }).getByRole('button', { name: 'Not started 22' })).toBeVisible();
  });

  test('the board shows one column at a time, picked from a switch with the counts', async ({ page }) => {
    await signInAs(page, USERS.layla.email, '/run/tasks?view=board');
    const columns = page.getByRole('group', { name: 'Column' });
    await expect(columns.getByRole('button', { name: /^In progress \d+$/ })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('main').getByRole('button', { name: SDD, exact: true })).toBeVisible();
    await expect(page.getByRole('main').getByRole('button', { name: BOOKING, exact: true })).toHaveCount(0);
    await columns.getByRole('button', { name: /^Not started \d+$/ }).click();
    await expect(columns.getByRole('button', { name: /^Not started \d+$/ })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('main').getByRole('button', { name: SDD, exact: true })).toHaveCount(0);
  });

  test('the workload has a line of weeks for each person, in the plan’s own order; a team member sees their own', async ({ page }) => {
    await signInAs(page, USERS.layla.email, '/run/tasks?view=workload');
    const weeks = (name: string) => page.getByRole('group', { name: `The weeks of ${name}`, exact: true });
    const week = weeks('Tariq Habib').getByRole('button', { name: 'Week of 14 March, 9 working days, 4 days over' });
    await expect(week).toBeVisible();
    // The people stand in the plan's own order, whoever has the most work, and nobody has a score.
    const names = await page.getByRole('group', { name: /^The weeks of / }).evaluateAll((all) => all.map((one) => one.getAttribute('aria-label')!.replace('The weeks of ', '')));
    const { tasks, people } = await trpc<{ tasks: Task[]; people: { id: string; name: string }[] }>(page.request, 'plan.get', { projectId: DEMO.project }, 'query');
    const inPlan = [...new Set(tasks.flatMap((t) => t.assignees.map((a) => people.find((p) => p.id === a.personId)!.name)))];
    expect(names.length).toBeGreaterThan(1);
    expect(names).toEqual(inPlan.filter((name) => names.includes(name)));
    await expect(page.getByRole('main').getByText(/%/)).toHaveCount(0);
    await week.click();
    const inIt = page.getByRole('region', { name: 'Week of 14 March, 9 working days' });
    await expect(inIt.getByRole('button', { name: new RegExp(BOOKING) })).toBeVisible();

    await page.context().clearCookies();
    await signInAs(page, USERS.yousef.email, '/run/tasks?view=workload');
    await expect(weeks('Yousef Karim').getByRole('button', { name: /^Week of 7 March, \d+ working days/ })).toBeVisible();
    await expect(page.getByRole('group', { name: /^The weeks of / })).toHaveCount(1);
  });

  for (const locale of ['en', 'ar'] as const) {
    test(`Deputy is a round button of the tab bar’s height beside the spaces, at their end, mirrored in Arabic (${locale})`, async ({ page }) => {
      await presetLook(page, locale, 'light');
      await signInAs(page, USERS.layla.email, '/today');
      const words =
        locale === 'en' ? { nav: 'Main navigation', deputy: 'Deputy', first: 'Today', last: 'Report' } : { nav: 'التنقل الرئيسي', deputy: 'عمل النائب', first: 'اليوم', last: 'التقارير' };
      try {
        const nav = page.getByRole('navigation', { name: words.nav });
        const button = page.getByRole('button', { name: new RegExp(`^${words.deputy}`) });
        // A button that isn't there fails here, with time left to put the language back for the journeys after this one.
        await expect(button).toBeVisible();
        const deputy = (await button.boundingBox())!;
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

  test('the plan opens as the timeline, with a switch to its table that is remembered', async ({ page }) => {
    await signInAs(page, USERS.layla.email, '/plan/schedule');
    await expect(heading(page, 'Schedule')).toBeVisible();
    const view = page.getByRole('group', { name: 'How to see it' });
    await expect(view.getByRole('button', { name: 'Timeline' })).toHaveAttribute('aria-pressed', 'true');
    await expect(line(page, SDD)).toBeInViewport();
    await view.getByRole('button', { name: 'Table' }).click();
    const table = page.getByRole('table', { name: 'The Schedule as a table' });
    await expect(table.getByRole('button', { name: SDD, exact: true })).toBeInViewport();
    await page.reload();
    await expect(view.getByRole('button', { name: 'Table' })).toHaveAttribute('aria-pressed', 'true');
    await expect(table).toBeVisible();

    // Held sideways it keeps what was chosen, and nothing runs past the window's edge either way.
    for (const size of [{ width: 1024, height: 768 }, UPRIGHT_TABLET]) {
      await page.setViewportSize(size);
      await expect(view.getByRole('button', { name: 'Table' })).toHaveAttribute('aria-pressed', 'true');
      await expect(table.getByRole('button', { name: SDD, exact: true })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(size.width);
    }
    await view.getByRole('button', { name: 'Timeline' }).click();
    await expect(line(page, SDD)).toBeVisible();
  });

  test('Today draws each late task with how late it is beside it, and says under them what waits for them', async ({ page }) => {
    await signInAs(page, USERS.layla.email, '/today');
    await expect(leads(page, /^\d+ commitments wait on two late tasks$/)).toBeVisible();
    const main = page.getByRole('main');
    const boxOf = async (words: string) => (await main.getByText(words, { exact: true }).first().boundingBox())!;
    for (const [task, late] of [
      [SDD, '24 days late'],
      ['UX design and clickable prototype', '28 days late'],
    ] as const) {
      const row = (await main.getByRole('button', { name: new RegExp(`^${task} `) }).first().boundingBox())!;
      const [name, days] = [await boxOf(task), await boxOf(late)];
      expect(days.x, late).toBeGreaterThan(name.x + name.width);
      for (const box of [name, days]) expect(box.y >= row.y && box.y + box.height <= row.y + row.height, task).toBe(true);
    }
    const waits = (await darkTile(page).getByText(/^Waiting on them: Client review of the design, Solution design accepted and \d+ more\.$/).boundingBox())!;
    const last = await boxOf('UX design and clickable prototype');
    expect(waits.y).toBeGreaterThan(last.y + last.height);
    expect(waits.x).toBeGreaterThanOrEqual(0);
    expect(waits.x + waits.width).toBeLessThanOrEqual(UPRIGHT_TABLET.width);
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

  test('controls are sized for a finger, adding a task has its words, and a press on a task’s name opens it', async ({ page }) => {
    await signInAs(page, USERS.layla.email, '/plan/schedule');
    await expect(heading(page, 'Schedule')).toBeVisible();
    const main = page.getByRole('main');
    const add = main.getByRole('button', { name: 'Add a task', exact: true });
    await expect(add).toHaveText('Add a task');
    for (const tool of [add, main.getByRole('button', { name: 'More', exact: true }), main.getByRole('button', { name: 'Table', exact: true }), main.getByRole('button', { name: 'Show', exact: true }), line(page, SDD)]) {
      const box = (await tool.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.width).toBeGreaterThanOrEqual(44);
    }
    // The rarer actions are in More, and what is drawn over the days is in Show.
    await expect(main.getByRole('button', { name: 'Add a milestone' })).toHaveCount(0);
    await expect(main.getByRole('button', { name: 'Critical path', exact: true })).toHaveCount(0);
    const more = await openMore(page);
    await expect(more.getByRole('menuitem', { name: 'Add a milestone' })).toBeVisible();
    // A finger has no pointer to show a row's ring under, so choosing several is turned on from here.
    const ring = main.getByRole('checkbox', { name: `Choose ${SDD}`, exact: true });
    await expect(ring).toHaveCount(0);
    await more.getByRole('menuitem', { name: 'Choose several' }).click();
    const box = (await ring.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    await ring.tap();
    await expect(ring).toBeChecked();
    await chosenBar(page).getByRole('button', { name: 'Choose none' }).click();
    await expect(ring).toHaveCount(0);
    await main.getByRole('button', { name: 'Show', exact: true }).click();
    await expect(page.getByRole('menu', { name: 'Show' }).getByRole('menuitemcheckbox', { name: /^Critical path/ })).toHaveAttribute('aria-checked', 'false');
    await page.keyboard.press('Escape');

    await line(page, SDD).tap();
    await expect(panelOf(page, SDD)).toBeVisible();
  });
});
