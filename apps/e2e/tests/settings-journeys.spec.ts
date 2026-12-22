import AxeBuilder from '@axe-core/playwright';
import { expect, test, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import { DEMO, USERS, heading, projectButton, searchField, signInAs, trpc } from './helpers';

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
  await expect(heading(page, 'Today')).toBeVisible();
  const calendar = await calendarOf(page.request);
  try {
    await page.getByRole('button', { name: /^Qamar patient portal/ }).click();
    await page.getByRole('menuitem', { name: 'Settings of this project' }).click();
    await expect(page).toHaveURL(/\/settings\/project$/);
    await expect(heading(page, 'Project settings')).toBeVisible();
    await expect(page).toHaveTitle('Project settings · Qamar patient portal · Almodeer');

    const details = page.getByTestId('settings-details');
    const name = details.getByRole('textbox', { name: 'Project name' });
    await expect(name).toHaveValue('Qamar patient portal');
    await expect(details.getByRole('textbox', { name: 'Client' })).toHaveValue('Qamar Health Cluster');
    // How the work runs has its own card in place of the approach field: the project reads as Step by step (docs/delivery-and-agile.md section 3.3).
    const approach = page.getByTestId('settings-how-the-work-runs');
    await expect(approach.getByText('Step by step', { exact: true })).toBeVisible();
    await expect(approach.getByText(/Not chosen yet, so the project reads as Step by step\./)).toBeVisible();
    const save = details.getByRole('button', { name: 'Save details' });
    // Nothing changed yet, so there is nothing to save.
    await expect(save).toBeDisabled();

    // A client's name can be changed, never removed: the form says so before the server would.
    await details.getByRole('textbox', { name: 'Client' }).fill('');
    await save.click();
    await expect(details.getByText('The client needs a name. It can be changed, not removed.')).toBeVisible();
    await details.getByRole('textbox', { name: 'Client' }).fill('Qamar Health Cluster');

    // Changing the working days here first does not get in the way of saving the details after.
    await name.fill('Qamar patient portal, phase one');
    const days = page.getByTestId('settings-working-days');
    await expect(days.getByText('Sunday to Thursday')).toBeVisible();
    await days.getByRole('button', { name: 'Change working days' }).click();
    const sheet = page.getByRole('dialog', { name: 'Working days' });
    const holidays = sheet.getByRole('textbox', { name: 'Holidays' });
    await holidays.fill([...calendar.holidays, '2027-09-23'].join('\n'));
    await sheet.getByRole('button', { name: 'Save working days' }).click();
    await expect(sheet).toHaveCount(0);
    await expect(days.getByText(/holidays?, next on /)).toBeVisible();
    // What was typed is still there.
    await expect(name).toHaveValue('Qamar patient portal, phase one');
    await save.click();
    await expect(page.getByText('Project details saved.')).toBeVisible();
    // The name above the page, the page's title and the server all have the new name.
    await expect(projectButton(page, 'Qamar patient portal, phase one')).toBeVisible();
    await expect(page).toHaveTitle('Project settings · Qamar patient portal, phase one · Almodeer');
    await expect(name).toHaveValue('Qamar patient portal, phase one');
    await expect(save).toBeDisabled();
    const saved = await trpc<{ name: string }>(page.request, 'projects.get', { projectId: DEMO.project }, 'query');
    expect(saved.name).toBe('Qamar patient portal, phase one');

    // Deputy's authority is shown, not chosen.
    const deputy = page.getByTestId('settings-deputy');
    await expect(deputy.getByText('Suggest only (the default)')).toBeVisible();
    await expect(deputy.getByRole('radio')).toHaveCount(0);
    await noSeriousViolations(page);
  } finally {
    await restore(page.request, calendar);
  }
});

test('search finds Project settings and Settings, the one way to language and appearance there', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/today');
  await expect(heading(page, 'Today')).toBeVisible();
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
  await expect(heading(page, 'Project settings')).toBeVisible();
});

test('the co-manager reads the details and changes the working days; a team member is not offered Project settings', async ({ page }) => {
  await signInAs(page, USERS.hana.email, '/today');
  await expect(page.getByRole('button', { name: /^Qamar patient portal/ })).toBeVisible();
  await page.goto('/settings/project');
  await expect(heading(page, 'Project settings')).toBeVisible();
  const details = page.getByTestId('settings-details');
  await expect(details.getByText('Qamar Health Cluster')).toBeVisible();
  await expect(details.getByRole('textbox')).toHaveCount(0);
  await expect(details.getByRole('button', { name: 'Save details' })).toHaveCount(0);
  await expect(details.getByText('Only the project manager changes the project’s details.')).toBeVisible();
  await expect(page.getByTestId('settings-working-days').getByRole('button', { name: 'Change working days' })).toBeVisible();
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
  await expect(heading(page, 'Project settings')).toBeVisible();
  await expect(page.getByTestId('settings-details').getByRole('textbox', { name: 'Project name' })).toBeVisible();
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
  await page.getByRole('button', { name: 'Save name' }).click();
  await expect(page.getByText('Write your name.')).toBeVisible();
  await name.fill('Noor Al-Harbi');
  await page.getByRole('button', { name: 'Save name' }).click();
  await expect(page.getByText('Name saved.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Noor Al-Harbi/ })).toBeVisible();
  const me = await trpc<{ user: { name: string } }>(page.request, 'me.get', undefined, 'query');
  expect(me.user.name).toBe('Noor Al-Harbi');

  await expect(page.getByRole('radiogroup', { name: 'Language' })).toBeVisible();
  await expect(page.getByRole('radiogroup', { name: 'Appearance' })).toBeVisible();
  await page.getByRole('button', { name: 'Show keyboard shortcuts' }).click();
  await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible();
  await page.keyboard.press('Escape');
  await noSeriousViolations(page);
});
