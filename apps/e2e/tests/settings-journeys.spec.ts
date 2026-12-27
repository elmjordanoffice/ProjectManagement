import AxeBuilder from '@axe-core/playwright';
import { expect, test, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import { DEMO, USERS, drawn, heading, projectButton, searchField, signInAs, trpc, expectPage } from './helpers';

/**
 * Project settings and the person's own Settings (UX-59). Project settings opens from the project's
 * name and search for the project manager and co-manager; only the project manager changes the
 * details. Settings opens from the account menu and holds the profile, language and appearance, and
 * the keyboard shortcuts.
 */

const SEEDED = { name: 'Qamar patient portal', client: 'Qamar Health Cluster', startsOn: '2027-01-10', finishesOn: '2027-08-31', approach: 'hybrid' } as const;

type Calendar = { workingWeekdays: number[]; holidays: string[]; version: number };
const calendarOf = async (request: APIRequestContext) => (await trpc<{ calendar: Calendar }>(request, 'plan.get', { projectId: DEMO.project }, 'query')).calendar;

/** Puts the demo project's details and working days back as they were, whatever a test changed. */
async function restore(request: APIRequestContext, calendar: Calendar) {
  const now = await calendarOf(request);
  if (now.holidays.join() !== calendar.holidays.join() || now.workingWeekdays.join() !== calendar.workingWeekdays.join()) {
    await trpc(request, 'plan.setCalendar', { projectId: DEMO.project, version: now.version, workingWeekdays: calendar.workingWeekdays, holidays: calendar.holidays }, 'mutation');
  }
  const { version } = await trpc<{ version: number }>(request, 'projects.get', { projectId: DEMO.project }, 'query');
  await trpc(request, 'projects.updateDetails', { projectId: DEMO.project, version, ...SEEDED }, 'mutation');
}

async function noSeriousViolations(page: Page) {
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
}

/** A new team member of the demo project, so a name can be changed without touching the demo people. */
async function newTeamMember(browser: Browser, page: Page, email: string) {
  const ctx = await browser.newContext();
  const pm = await ctx.newPage();
  await signInAs(pm, USERS.layla.email, null);
  const { id } = await trpc<{ id: string }>(pm.request, 'invitations.create', { email, orgRole: 'member', projectId: DEMO.project, projectRole: 'team' }, 'mutation');
  await ctx.close();
  await signInAs(page, email, null);
  await trpc(page.request, 'invitations.accept', { id }, 'mutation');
}

test('the project manager opens Project settings from the project’s name, changes the name, and every page shows it', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/today');
  await expectPage(page, 'Today');
  const calendar = await calendarOf(page.request);
  try {
    await page.getByRole('button', { name: /^Qamar patient portal/ }).click();
    await page.getByRole('menuitem', { name: 'Settings of this project' }).click();
    await expect(page).toHaveURL(/\/settings\/project$/);
    await expect(heading(page, 'Settings')).toBeVisible();
    await expect(page.getByRole('group', { name: 'Whose settings' }).getByRole('button', { name: 'Qamar patient portal' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page).toHaveTitle('Settings · Qamar patient portal · Almodeer');

    const details = page.getByRole('region', { name: 'Details' });
    const name = details.getByRole('textbox', { name: 'Name' });
    await expect(name).toHaveValue('Qamar patient portal');
    await expect(details.getByRole('textbox', { name: 'Client' })).toHaveValue('Qamar Health Cluster');
    // Until a way of working is chosen the project reads as Step by step (docs/delivery-and-agile.md section 3.3).
    const approach = page.getByRole('region', { name: 'Way of working' });
    await expect(approach.getByText('Step by step', { exact: true })).toBeVisible();
    await expect(approach.getByText(/Not chosen yet, so the project reads as Step by step\./)).toBeVisible();

    // A client's name can be changed, never removed: the field says so before the server would.
    const client = details.getByRole('textbox', { name: 'Client' });
    await client.fill('');
    await expect(details.getByText('The client needs a name. Until then it is still Qamar Health Cluster.')).toBeVisible();
    await client.fill('Qamar Health Cluster');

    // There is no Save: a name is kept as its field is left, and says so under it, with the way back.
    await name.fill('Qamar patient portal, phase one');
    await name.press('Tab');
    await expect(details.getByText('Saved', { exact: true })).toBeVisible();
    // The name above the page, the page's title and the server all have the new name.
    await expect(projectButton(page, 'Qamar patient portal, phase one')).toBeVisible();
    await expect(page).toHaveTitle('Settings · Qamar patient portal, phase one · Almodeer');
    const called = async () => (await trpc<{ name: string }>(page.request, 'projects.get', { projectId: DEMO.project }, 'query')).name;
    expect(await called()).toBe('Qamar patient portal, phase one');
    await details.getByRole('button', { name: /^Undo/ }).click();
    await expect(name).toHaveValue('Qamar patient portal');
    await expect.poll(called).toBe('Qamar patient portal');

    // A holiday says what it moves before anything is saved, and can be undone.
    const days = page.getByRole('region', { name: 'Working days' });
    await expect(days.getByRole('button', { name: 'Thursday' })).toHaveAttribute('aria-pressed', 'true');
    await days.getByRole('button', { name: 'Add a holiday' }).click();
    const holiday = days.getByRole('group', { name: 'Add a holiday' });
    await holiday.getByRole('textbox', { name: 'First day off' }).fill('23 March 2027');
    await expect(holiday.getByText('What it moves')).toBeVisible();
    const kept = async () => (await calendarOf(page.request)).holidays;
    expect(await kept()).toEqual(calendar.holidays);
    await holiday.getByRole('button', { name: 'Add the holiday' }).click();
    await expect(days.getByText('The holiday is added')).toBeVisible();
    expect(await kept()).toContain('2027-03-23');
    await days.getByRole('button', { name: /^Undo/ }).click();
    await expect.poll(kept).toEqual(calendar.holidays);

    // Deputy's authority is shown, not chosen.
    const deputy = page.getByRole('region', { name: 'What Deputy may do' });
    await expect(deputy.getByText('Suggest only', { exact: true })).toBeVisible();
    await expect(deputy.getByRole('radio')).toHaveCount(0);
    await noSeriousViolations(page);
  } finally {
    await restore(page.request, calendar);
  }
});

test('Undo pressed twice in Project settings takes both changes back though no page has been read again since: each goes by what the server answered to the one before', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/settings/project');
  const calendar = await calendarOf(page.request);
  try {
    const name = page.getByRole('region', { name: 'Details' }).getByRole('textbox', { name: 'Name' });
    const days = page.getByRole('region', { name: 'Working days' });
    await name.fill('Qamar patient portal, phase one');
    await name.press('Tab');
    await expect(projectButton(page, 'Qamar patient portal, phase one')).toBeVisible();
    await days.getByRole('button', { name: 'Add a holiday' }).click();
    const holiday = days.getByRole('group', { name: 'Add a holiday' });
    await holiday.getByRole('textbox', { name: 'First day off' }).fill('23 March 2027');
    await holiday.getByRole('button', { name: 'Add the holiday' }).click();
    await expect(days.getByText('The holiday is added')).toBeVisible();

    // From here on the server answers what is changed, and nothing that is read arrives.
    let arrive = () => {};
    const arrives = new Promise<void>((resolve) => (arrive = resolve));
    await page.route(
      (url) => url.pathname.startsWith('/trpc/'),
      async (route) => {
        if (route.request().method() === 'GET') await arrives;
        await route.continue();
      },
    );
    await page.keyboard.press('ControlOrMeta+z');
    await expect.poll(async () => (await calendarOf(page.request)).holidays).toEqual(calendar.holidays);
    await page.keyboard.press('ControlOrMeta+z');
    await expect.poll(async () => (await trpc<{ name: string }>(page.request, 'projects.get', { projectId: DEMO.project }, 'query')).name).toBe(SEEDED.name);
    await expect(name).toHaveValue(SEEDED.name);
    // What the page said of both goes once it has been read again.
    arrive();
    await expect(days.getByText('The holiday is added')).toBeHidden();
    await expect(page.getByText('Saved', { exact: true })).toBeHidden();
    await expect(name).toHaveValue(SEEDED.name);
    await page.unrouteAll({ behavior: 'wait' });
  } finally {
    await restore(page.request, calendar);
  }
});

test('search finds Project settings and Settings, the one way to language and appearance there', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/today');
  await expectPage(page, 'Today');
  await page.keyboard.press('Control+k');
  await searchField(page).fill('settings');
  await expect(page.getByRole('option', { name: /^Project settings/ })).toBeVisible();
  await expect(page.getByRole('option', { name: /^Settings/ })).toBeVisible();
  // The four language and appearance actions are gone; typing what they changed finds Settings.
  await searchField(page).fill('dark');
  await expect(page.getByRole('group', { name: 'Go to' }).getByRole('option')).toHaveCount(1);
  await expect(page.getByRole('option', { name: /^Settings/ })).toBeVisible();
  await searchField(page).fill('working days');
  await page.getByRole('option', { name: /^Project settings/ }).click();
  await expect(page.getByRole('region', { name: 'Working days' })).toBeVisible();
});

test('the co-manager reads the details and changes the working days; a team member is not offered Project settings', async ({ page }) => {
  await signInAs(page, USERS.hana.email, '/today');
  await expect(page.getByRole('button', { name: /^Qamar patient portal/ })).toBeVisible();
  await page.goto('/settings/project');
  await expect(heading(page, 'Settings')).toBeVisible();
  const details = page.getByRole('region', { name: 'Details' });
  await expect(details.getByText('Qamar Health Cluster')).toBeVisible();
  await expect(details.getByRole('textbox')).toHaveCount(0);
  await expect(details.getByText('Only the project manager changes them.')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Dates' }).getByRole('button')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Working days' }).getByRole('button', { name: 'Add a holiday' })).toBeVisible();
  // The server refuses the co-manager too, so the page offering nothing is the truth.
  const { version } = await trpc<{ version: number }>(page.request, 'projects.get', { projectId: DEMO.project }, 'query');
  const refused = await page.request.post('/trpc/projects.updateDetails', {
    data: { json: { projectId: DEMO.project, version, ...SEEDED, name: 'Not allowed' } },
    headers: { 'x-almodeer-org': DEMO.org },
  });
  expect(refused.status()).toBe(403);

  // A team member's project menu holds the project alone, and search offers only their own Settings.
  // Their pages read in English here, whatever an earlier journey left on their account.
  await signInAs(page, USERS.yousef.email, null);
  await trpc(page.request, 'me.updatePreferences', { locale: 'en' }, 'mutation');
  await page.goto('/run/tasks');
  await expect(heading(page, 'Tasks')).toBeVisible();
  await page.getByRole('button', { name: /^Qamar patient portal/ }).click();
  await expect(page.getByRole('menu', { name: 'Projects' }).getByRole('menuitemradio', { name: /^Qamar patient portal/ })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('menuitem', { name: 'Settings of this project' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+k');
  await searchField(page).fill('settings');
  await expect(page.getByRole('option', { name: /^Settings/ })).toBeVisible();
  await expect(page.getByRole('option', { name: /^Project settings/ })).toHaveCount(0);
});

test('on a phone the project’s name over Today’s title opens Project settings', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signInAs(page, USERS.layla.email, '/today');
  await page.getByRole('button', { name: /^Qamar patient portal/ }).click();
  await page.getByRole('menuitem', { name: 'Settings of this project' }).click();
  await expect(heading(page, 'Settings')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Details' }).getByRole('textbox', { name: 'Name' })).toBeVisible();
});

test('Settings opens from the account menu: the person changes their name, and finds the keyboard shortcuts', async ({ page, browser }) => {
  await newTeamMember(browser, page, 'settings.name@example.test');
  await page.goto('/run/tasks');
  await expect(heading(page, 'Tasks')).toBeVisible();

  await page.getByRole('button', { name: /^Settings Name/ }).click();
  await page.getByRole('menu', { name: 'Account and settings' }).getByRole('menuitem', { name: 'Settings' }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(heading(page, 'Settings')).toBeVisible();
  // The person's own Settings belong to no project.
  await expect(page).toHaveTitle('Settings · Almodeer');
  await expect(page.locator('#main').getByText('settings.name@example.test')).toBeVisible();

  const name = page.getByRole('textbox', { name: 'Name' });
  await expect(name).toHaveValue('Settings Name');
  await name.fill('   ');
  await expect(page.getByText('Write your name. Until then it is still Settings Name.')).toBeVisible();
  await name.fill('Noor Al-Harbi');
  await name.press('Tab');
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: new RegExp(`^${drawn('Noor Al-Harbi')}`) })).toBeVisible();
  const me = await trpc<{ user: { name: string } }>(page.request, 'me.get', undefined, 'query');
  expect(me.user.name).toBe('Noor Al-Harbi');

  await expect(page.getByRole('radiogroup', { name: 'Language' })).toBeVisible();
  await expect(page.getByRole('radiogroup', { name: 'Appearance' })).toBeVisible();
  await page.getByRole('button', { name: 'Every shortcut' }).click();
  await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible();
  await page.keyboard.press('Escape');
  await noSeriousViolations(page);
});
