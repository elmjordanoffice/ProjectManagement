import { ar, en } from '@almodeer/i18n';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { DEMO, USERS, expectAccessible, heading, mainNav, presetLook, projectButton, signInAs, trpc, expectPage, spareOnToday } from './helpers';
import { undoBeside } from './plan-pages';
import { choose, confirmMilestones, makeProject, onProject, suggested, WADI_CONTRACT_PATH } from './new-projects';

/**
 * New projects and how the work runs (docs/delivery-and-agile.md section 22.3, step 3f-a), on a fresh
 * database with the demo seed. Deputy answers from the HAND-WRITTEN fixtures of
 * fixtures/wadi-ghaim-reading.ts; none of it is model output.
 * - F1: Layla Haddad creates Wadi Ghaim refill app from the "+" beside PROJECTS, from the Mixed template
 *   with the contract, and lands on Documents with the reading under way; Today then asks how the work
 *   will run, with Deputy's Mixed in two sentences whose clauses open their passages; Layla chooses Mixed
 *   and Backlog appears. On a 390-wide phone the sheet rises to the screen's height, its main action at
 *   its foot.
 * - F2: before Deputy has read the contract, as with Deputy off, the card lists the passages code finds,
 *   clauses 3.1, 3.2, 3.3, 5.1 and 7.1, and nothing is chosen.
 * - F3: who may create a project: Maha lists the members who may; Yousef, not listed, is offered no
 *   "New project" and a direct call is refused; a guest is always refused; Maha creates a project for
 *   Layla and holds no role on it.
 * - F4: the Organisation area for Faris and Maha, Projects alone for Noura, nothing for Layla.
 * - F5: the contract's milestones into the Schedule, with one undo.
 * - F6: Layla, the Qamar patient portal's project manager, saves its outline as a template from Project
 *   settings; Maha finds it under Organisation → Templates; Hana makes a project from it.
 * - Navigation follows the approach: on the Qamar patient portal no role is offered Backlog or Sprint.
 * - The accessibility of the New project sheet, the suggestion card, How the work runs and the
 *   Organisation area, in English and Arabic, light and dark.
 */

test.describe.configure({ mode: 'serial' });

const PHONE = { width: 390, height: 844 };

/** Wadi Ghaim refill app once F1 has made it. */
let wadi = '';

async function open(browser: Browser, who: keyof typeof USERS, at: string | null, opts: { phone?: boolean; project?: string; locale?: 'en' | 'ar'; appearance?: 'light' | 'dark' } = {}) {
  const ctx = await browser.newContext({ viewport: opts.phone ? PHONE : { width: 1440, height: 900 }, hasTouch: !!opts.phone, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await presetLook(page, opts.locale ?? 'en', opts.appearance ?? 'light');
  if (opts.project) await onProject(page, opts.project);
  await signInAs(page, USERS[who].email, at);
  return page;
}

/** Adds someone in the sheet's third step. */
async function addPerson(page: Page, person: { name: string; email?: string; title?: string; role: RegExp }) {
  await page.getByRole('button', { name: 'Add someone' }).click();
  const sheet = page.getByRole('dialog', { name: 'Someone on the project' });
  await sheet.getByRole('textbox', { name: 'Name' }).fill(person.name);
  if (person.email) await sheet.getByRole('textbox', { name: 'Email (optional)' }).fill(person.email);
  if (person.title) await sheet.getByRole('textbox', { name: 'Job title (optional)' }).fill(person.title);
  await sheet.getByRole('radio', { name: person.role }).click();
  await sheet.getByRole('button', { name: 'Add to the list' }).click();
  await expect(sheet).toHaveCount(0);
}

test.beforeAll(() => {
  test.setTimeout(180_000);
  resetDatabase();
});

test('F1: Layla creates Wadi Ghaim refill app in three steps, from the Mixed template with its contract, and lands on Documents with the reading under way', async ({ browser }) => {
  test.setTimeout(120_000);
  const page = await open(browser, 'layla', '/today');
  await expectPage(page, 'Today');
  // From the project's menu, at the head of the sidebar.
  await projectButton(page, 'Qamar patient portal').click();
  await page.getByRole('menuitem', { name: 'New project' }).click();
  const sheet = page.getByRole('dialog', { name: 'New project' });
  await expect(sheet.getByText('Step 1 of 3', { exact: true })).toBeVisible();

  // Step 1: the Mixed template, and the contract.
  await sheet.getByRole('radio', { name: /^Mixed\./ }).click();
  const chooser = page.waitForEvent('filechooser');
  await sheet.getByRole('button', { name: 'Add the contract and its annexes' }).click();
  await (await chooser).setFiles(WADI_CONTRACT_PATH);
  await expect(sheet.getByText('wadi-ghaim-contract.docx')).toBeVisible();
  await expect(sheet.getByRole('radiogroup', { name: 'What it is: wadi-ghaim-contract.docx' }).getByRole('radio', { name: 'Contract' })).toHaveAttribute('aria-checked', 'true');
  await sheet.getByRole('button', { name: 'Next' }).click();

  // Step 2: the details, the short code made from the name, and "Decide after the contract is read" chosen.
  await expect(sheet.getByText('Step 2 of 3', { exact: true })).toBeVisible();
  await sheet.getByRole('textbox', { name: 'Name' }).fill('Wadi Ghaim refill app');
  await sheet.getByRole('textbox', { name: 'Client' }).fill('Wadi Ghaim Pharmacies');
  await expect(sheet.getByRole('textbox', { name: 'Our side' })).toHaveValue('Sarab Systems');
  await sheet.getByRole('textbox', { name: 'Start' }).fill('2027-01-03');
  await sheet.getByRole('textbox', { name: 'Start' }).press('Tab');
  await sheet.getByRole('textbox', { name: 'Contract date' }).fill('2027-07-29');
  await sheet.getByRole('textbox', { name: 'Contract date' }).press('Tab');
  await expect(sheet.getByRole('textbox', { name: 'Short code' })).toHaveValue('WGR');
  await expect(sheet.getByRole('radio', { name: /^Decide after the contract is read\./ })).toHaveAttribute('aria-checked', 'true');
  await sheet.getByRole('button', { name: 'Next' }).click();

  // Step 3: Layla manages it; Hana, Reem for the client, and Bilal, who has no email.
  await expect(sheet.getByText('Step 3 of 3', { exact: true })).toBeVisible();
  await expect(sheet.getByText('Layla Haddad')).toBeVisible();
  await addPerson(page, { name: 'Hana Aziz', email: 'hana@sarab.example', role: /^Co-manager\./ });
  await addPerson(page, { name: 'Reem Khatib', email: 'reem@wadi-ghaim.example', role: /^Client representative\./ });
  await addPerson(page, { name: 'Bilal Saad', title: 'Pharmacy operations lead', role: /^Client representative\./ });
  await expect(sheet.getByRole('list', { name: 'People' }).getByRole('listitem')).toHaveCount(3);
  await sheet.getByRole('button', { name: 'Create the project' }).click();

  await expect(page).toHaveURL(/\/plan\/documents$/);
  await expect(page.getByText('Wadi Ghaim refill app is ready. The contract is being read.')).toBeVisible();
  await expect(page.getByText('2 invitations are ready to send, on Team and roles.')).toBeVisible();
  const project = (await trpc<{ id: string; code: string; myRole: string }[]>(page.request, 'projects.list', undefined, 'query')).find((p) => p.code === 'WGR')!;
  expect(project.myRole).toBe('manager');
  wadi = project.id;
  await suggested(page.request, wadi);
  await page.context().close();
});

test('F1: Today sends Layla to choose how the work will run, with Deputy’s Mixed in two sentences whose clauses open their passages; Layla chooses Mixed and Backlog appears', async ({ browser }) => {
  const page = await open(browser, 'layla', '/today', { project: wadi });
  await spareOnToday(page, '1 choice to make: how the work will run').click();
  await expect(page).toHaveURL(/\/settings\/project$/);
  const card = page.getByTestId('choose-approach');
  await expect(card.getByRole('heading', { name: 'Choose how the work will run.' })).toBeVisible();
  await expect(card.getByText('Deputy suggests: Mixed.')).toBeVisible();
  await expect(card.getByText('The contract asks for each release to be built in two-week iterations with the customer’s product owner (Clause 3.1).')).toBeVisible();
  await expect(card.getByText('It also fixes acceptance dates for each release and a rollout to every branch by 29 July 2027 (Clauses 3.2 and 3.4).')).toBeVisible();
  await expect(card.getByText(/^Test text: what Deputy would suggest here was written by hand/)).toBeVisible();
  // Each clause opens its passage, the quote marked.
  await card.getByRole('button', { name: 'Clause 3.4 of wadi-ghaim-contract' }).click();
  const passage = page.getByRole('dialog', { name: 'Clause 3.4 of wadi-ghaim-contract' });
  await expect(passage.getByText('complete the rollout to every branch by 29 July 2027', { exact: true })).toBeVisible();
  await passage.getByRole('button', { name: 'Close', exact: true }).click();
  // Until it is chosen the project reads as Step by step: no Backlog, no Sprint.
  await page.goto('/plan');
  await expect(heading(page, 'Plan')).toBeVisible();
  await expect(page.getByRole('link', { name: /Backlog/ })).toHaveCount(0);
  await page.goto('/settings/project');
  // None is chosen for Layla: the suggested one is marked, and Layla chooses.
  await expect(card.getByRole('listitem').filter({ hasText: 'Suggested' })).toContainText('Mixed');
  await card.getByRole('button', { name: 'Choose Mixed' }).click();
  await expect(page.getByText('How the work runs: Mixed.')).toBeVisible();
  await expect(card).toHaveCount(0);
  await page.goto('/today');
  await expectPage(page, 'Today');
  await expect(spareOnToday(page, /how the work will run/)).toHaveCount(0);
  await page.goto('/plan');
  await expect(page.getByRole('main').getByRole('link', { name: /^Backlog/ })).toBeVisible();
  // Run → Sprint follows once a phase runs in sprints (agileNav).
  await page.goto('/run');
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).not.toHaveText('Run');
  await expect(page.getByRole('main').getByRole('link', { name: 'Open Sprint' })).toHaveCount(0);
  // Project settings shows how the work runs, with who chose it.
  await page.goto('/settings/project');
  const settings = page.getByTestId('settings-how-the-work-runs');
  await expect(settings.getByText('Mixed', { exact: true })).toBeVisible();
  await expect(settings.getByText(/Chosen by Layla Haddad, /)).toBeVisible();
  await expect(settings.getByTestId('definition-of-done').getByRole('textbox', { name: 'Line 1' })).toHaveValue('Meets its acceptance criteria.');
  await page.context().close();
});

test('F1 on a 390-wide phone: the sheet rises from the project’s menu to the screen’s height, its main action at its foot', async ({ browser }) => {
  const page = await open(browser, 'layla', '/today', { phone: true });
  await projectButton(page, 'Qamar patient portal').click();
  await page.getByRole('menuitem', { name: 'New project' }).click();
  const sheet = page.getByRole('dialog', { name: 'New project' });
  await expect(sheet.getByText('Step 1 of 3', { exact: true })).toBeVisible();
  const next = sheet.getByRole('button', { name: 'Next' });
  const box = (await next.boundingBox())!;
  // Within thumb reach: the main action sits at the foot of the screen.
  expect(box.y + box.height).toBeGreaterThan(PHONE.height - 120);
  await sheet.getByRole('radio', { name: /^Sprints\./ }).click();
  await next.click();
  await sheet.getByRole('textbox', { name: 'Name' }).fill('Pharmacy kiosk pilot');
  await expect(sheet.getByRole('textbox', { name: 'Short code' })).toHaveValue('PKP');
  await expect(sheet.getByRole('radio', { name: /^Sprints\./ })).toHaveAttribute('aria-checked', 'true');
  await next.click();
  await expect(sheet.getByText('Does the client take part in the sprints?')).toBeVisible();
  await sheet.getByRole('button', { name: 'Create the project' }).click();
  await expect(page).toHaveURL(/\/plan\/schedule$/);
  await expect(page.getByText('Pharmacy kiosk pilot is ready.')).toBeVisible();
  await page.context().close();
});

test('F2: before the contract is read, as with Deputy off, the card lists the passages code finds and suggests nothing', async ({ browser }) => {
  const setup = await open(browser, 'layla', null);
  const { projectId } = await makeProject(setup.request, { name: 'Wadi Ghaim, not yet read', code: 'WGN', approach: 'later', contract: 'parsed' });
  await setup.context().close();
  const page = await open(browser, 'layla', '/today', { project: projectId });
  await spareOnToday(page, '1 choice to make: how the work will run').click();
  const card = page.getByTestId('choose-approach');
  await expect(card.getByRole('heading', { name: 'Choose how the work will run.' })).toBeVisible();
  await expect(card.getByText('Passages that bear on it')).toBeVisible();
  const chips = card.getByTestId('approach-passages').getByRole('button');
  await expect(chips).toHaveText(['Clause 3.1', 'Clause 3.2', 'Clause 3.3', 'Clause 5.1', 'Clause 7.1']);
  await expect(card.getByText(/^Deputy suggests/)).toHaveCount(0);
  await expect(card.getByText('Suggested', { exact: true })).toHaveCount(0);
  await chips.filter({ hasText: 'Clause 5.1' }).click();
  await expect(page.getByRole('dialog', { name: 'Clause 5.1 of wadi-ghaim-contract' }).getByText('The Customer shall name its product owner within five working days of the start.')).toBeVisible();
  await page.context().close();
});

test('F3: with "Only the members listed", Yousef is offered no New project and is refused; a guest always is; Maha creates a project for Layla and holds no role on it', async ({ browser }) => {
  test.setTimeout(120_000);
  const maha = await open(browser, 'maha', '/organisation/settings');
  await expect(heading(maha, 'Organisation')).toBeVisible();
  const form = maha.getByTestId('organisation-settings-form');
  await form.getByRole('radio', { name: 'Only the members listed' }).click();
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(maha.getByText('Saved.')).toBeVisible();
  await maha.getByRole('navigation', { name: 'Organisation' }).getByRole('link', { name: 'Members' }).click();
  await maha.getByTestId(`member-${USERS.layla.email}`).getByRole('switch', { name: 'May create projects' }).click();
  await expect(maha.getByTestId(`member-${USERS.layla.email}`).getByRole('switch', { name: 'May create projects' })).toHaveAttribute('aria-checked', 'true');

  const yousef = await open(browser, 'yousef', '/today');
  await expectPage(yousef, 'Today');
  await expect(yousef.getByRole('button', { name: 'New project' })).toHaveCount(0);
  await yousef.keyboard.press('Control+k');
  await yousef.getByRole('combobox').fill('New project');
  await expect(yousef.getByRole('option', { name: /^New project/ })).toHaveCount(0);
  await yousef.keyboard.press('Escape');
  const refused = await yousef.request.post('/trpc/newProject.create', {
    headers: { 'x-almodeer-org': DEMO.org },
    data: { json: { name: 'Mine', code: 'YKM', client: null, ourParty: null, startsOn: null, finishesOn: null, template: 'blank', approach: 'step_by_step', managerId: null, clientPart: 'our_side', people: [], language: 'en' } },
  });
  expect(refused.status()).toBe(403);
  await yousef.context().close();

  const salma = await open(browser, 'salma', null);
  const guest = await salma.request.post('/trpc/newProject.create', {
    headers: { 'x-almodeer-org': DEMO.org },
    data: { json: { name: 'Ours', code: 'SRO', client: null, ourParty: null, startsOn: null, finishesOn: null, template: 'blank', approach: 'step_by_step', managerId: null, clientPart: 'our_side', people: [], language: 'en' } },
  });
  expect(guest.status()).toBe(403);
  await salma.context().close();

  // Maha creates a project from Organisation → Projects, names Layla its project manager, and holds no role on it.
  await maha.getByRole('navigation', { name: 'Organisation' }).getByRole('link', { name: 'Projects' }).click();
  await maha.getByRole('button', { name: 'New project' }).click();
  const sheet = maha.getByRole('dialog', { name: 'New project' });
  await sheet.getByRole('button', { name: 'Next' }).click();
  await sheet.getByRole('textbox', { name: 'Name' }).fill('Branch fees portal');
  await sheet.getByRole('radio', { name: /^Step by step\./ }).click();
  await sheet.getByRole('button', { name: 'Next' }).click();
  await sheet.getByRole('radio', { name: 'Someone else' }).click();
  await sheet.getByRole('radio', { name: /^Layla Haddad\./ }).click();
  await expect(sheet.getByText('The project manager adds the contract and the rest of the team once the project is created. You hold no role on it.')).toBeVisible();
  await sheet.getByRole('button', { name: 'Create the project' }).click();
  await expect(maha).toHaveURL(/\/organisation\/projects$/);
  await expect(maha.getByRole('main').getByText('Branch fees portal')).toBeVisible();
  const made = (await trpc<{ code: string; myRole: string | null }[]>(maha.request, 'projects.list', undefined, 'query')).find((p) => p.code === 'BFP')!;
  expect(made.myRole).toBeNull();

  // As seeded again: every member may create projects.
  await maha.goto('/organisation/settings');
  await maha.getByTestId('organisation-settings-form').getByRole('radio', { name: 'Every member' }).click();
  await maha.getByTestId('organisation-settings-form').getByRole('button', { name: 'Save' }).click();
  await expect(maha.getByText('Saved.')).toBeVisible();
  await maha.context().close();
});

test('F4: Faris reaches the Organisation area from the project’s menu; Noura is offered Projects alone; Layla is offered none of it', async ({ browser }) => {
  const faris = await open(browser, 'faris', '/today');
  await expectPage(faris, 'Today');
  await projectButton(faris, 'Qamar patient portal').click();
  await faris.getByRole('menuitem', { name: 'Sarab Systems' }).click();
  await expect(faris).toHaveURL(/\/organisation\/members$/);
  await expect(heading(faris, 'Organisation')).toBeVisible();
  await expect(faris.getByTestId('organisation-sentence')).toHaveText('8 members, 3 guests.');
  // Outside any project, the area is the current place: no project's Today, Plan or Report, no Deputy, and the organisation named at the head.
  const main = faris.getByRole('navigation', { name: 'Main navigation' });
  await expect(main.getByRole('link', { name: 'Members' })).toHaveAttribute('aria-current', 'page');
  for (const space of ['Today', 'Plan', 'Report']) await expect(main.getByRole('link', { name: space, exact: true })).toHaveCount(0);
  await expect(faris.getByRole('button', { name: /^Deputy/ })).toHaveCount(0);
  await expect(faris.getByRole('button', { name: /^Sarab Systems, \d+ projects$/ })).toBeVisible();
  const pages = faris.getByRole('navigation', { name: 'Organisation' });
  await expect(pages.getByRole('link')).toHaveText(['Members', 'Projects', 'Templates', 'Settings']);
  await pages.getByRole('link', { name: 'Projects' }).click();
  // Organisation → Projects is the portfolio (Phase 5c): one row per project, worst first, and how the work runs a filter.
  const projects = faris.getByRole('list', { name: 'Finish against the contract date' }).getByRole('listitem');
  await expect(projects.first()).toContainText('Qamar patient portal');
  await expect(projects.filter({ hasText: 'Wadi Ghaim refill app' })).toHaveCount(1);
  await faris.getByRole('group', { name: 'Filter the projects' }).getByRole('button', { name: 'How the work runs' }).click();
  await expect(faris.getByRole('menuitemradio', { name: 'Mixed' })).toBeVisible();
  await faris.keyboard.press('Escape');
  await pages.getByRole('link', { name: 'Templates' }).click();
  await faris.getByRole('radio', { name: 'Reports' }).click();
  await expect(faris).toHaveURL(/\/organisation\/templates\?view=reports$/);
  await expect(faris.getByRole('heading', { name: 'Report templates' })).toBeVisible();
  await pages.getByRole('link', { name: 'Settings' }).click();
  await expect(faris.getByRole('heading', { name: 'Organisation logo' })).toBeVisible();
  await faris.context().close();

  // On a phone, Maha, an admin with no project role, has the area's two tabs, and no project's space or Deputy beside them.
  const maha = await open(browser, 'maha', '/organisation/members', { phone: true });
  await expect(heading(maha, 'Members')).toBeVisible();
  await expect(maha.getByRole('navigation', { name: 'Main navigation' }).getByRole('link')).toHaveText(['Projects', 'Organisation']);
  await expect(maha.getByRole('button', { name: /^Deputy/ })).toHaveCount(0);
  await maha.context().close();

  const noura = await open(browser, 'noura', '/today');
  await projectButton(noura, 'Qamar patient portal').click();
  await noura.getByRole('menuitem', { name: 'Sarab Systems' }).click();
  await expect(noura).toHaveURL(/\/organisation\/projects$/);
  await expect(noura.getByRole('navigation', { name: 'Organisation' })).toHaveCount(0);
  await expect(noura.getByRole('list', { name: 'Finish against the contract date' }).getByRole('listitem').first()).toContainText('Qamar patient portal');
  expect((await noura.request.get(`/trpc/organisation.members`, { headers: { 'x-almodeer-org': DEMO.org } })).status()).toBe(403);
  await noura.context().close();

  const layla = await open(browser, 'layla', '/today');
  await projectButton(layla, 'Qamar patient portal').click();
  await expect(layla.getByRole('menuitem', { name: 'Settings of this project' })).toBeVisible();
  await expect(layla.getByRole('menuitem', { name: 'Sarab Systems' })).toHaveCount(0);
  await layla.context().close();
});

test('F6: Layla, the Qamar patient portal’s project manager, saves its outline as a template, which Maha finds under Organisation → Templates and Hana is offered and makes a project from, with its outline and no fact of the Qamar patient portal', async ({ browser }) => {
  // Yousef Karim, on Qamar's team, is offered no "Save as a template".
  const yousef = await open(browser, 'yousef', '/settings/project', { project: DEMO.project });
  await expect(yousef.getByRole('heading', { name: 'Project settings' })).toBeVisible();
  await expect(yousef.getByRole('button', { name: 'Save as a template' })).toHaveCount(0);
  await yousef.context().close();
  const layla = await open(browser, 'layla', '/settings/project', { project: DEMO.project });
  await layla.getByTestId('settings-template').getByRole('button', { name: 'Save as a template' }).click();
  const sheet = layla.getByRole('dialog', { name: 'Save as a template' });
  await expect(sheet.getByText('A template keeps the project’s outline, its durations and links, and how its work runs. Never its people, dates, deadlines, progress, notes or entries.')).toBeVisible();
  await sheet.getByRole('textbox', { name: 'Name' }).fill('Contract delivery, phases');
  await sheet.getByRole('textbox', { name: 'When to use it' }).fill('For a contract delivered phase by phase.');
  await sheet.getByRole('button', { name: 'Save as a template' }).click();
  await expect(layla.getByText('Contract delivery, phases is saved as a template. Owners and admins find it under Organisation → Templates.')).toBeVisible();
  await layla.context().close();
  // Maha Qasim, an admin with no role on Qamar, finds it under Organisation → Templates, which lists the saved templates only.
  const maha = await open(browser, 'maha', '/organisation/templates');
  await expect(maha.getByRole('list', { name: 'Projects' }).getByRole('heading', { name: 'Contract delivery, phases' })).toBeVisible();
  await expect(maha.getByText(/^\d+ rows · From Qamar patient portal, saved by Layla Haddad on /)).toBeVisible();
  await expect(maha.getByRole('button', { name: /Save a project as a template/ })).toHaveCount(0);
  await maha.context().close();
  const hana = await open(browser, 'hana', null);
  const offered = await trpc<{ templates: { id: string; name: string; approach: string }[] }>(hana.request, 'newProject.setup', undefined, 'query');
  expect(offered.templates).toEqual([expect.objectContaining({ name: 'Contract delivery, phases', approach: 'step_by_step' })]);
  // Hana makes a project from it: the outline with its durations and links, starting on its own start date, and no deadline, person or progress.
  const made = await trpc<{ projectId: string }>(
    hana.request,
    'newProject.create',
    { name: 'Clinic booking, second phase', code: 'CBS', client: null, ourParty: null, startsOn: '2027-05-02', finishesOn: null, template: offered.templates[0]!.id, approach: 'step_by_step', managerId: null, clientPart: 'our_side', people: [], language: 'en' },
    'mutation',
  );
  type Plan = { tasks: { name: string; duration: number; deadline: string | null; assignees: unknown[]; percentComplete: number; start: string; summary: boolean }[]; links: unknown[] };
  const plan = await trpc<Plan>(hana.request, 'plan.get', { projectId: made.projectId }, 'query');
  expect(plan.tasks.length).toBeGreaterThan(0);
  expect(plan.links.length).toBeGreaterThan(0);
  expect(plan.tasks.every((t) => t.deadline === null && t.assignees.length === 0 && t.percentComplete === 0)).toBe(true);
  expect(plan.tasks.some((t) => !t.summary && t.duration > 0)).toBe(true);
  expect(plan.tasks.map((t) => t.start).sort()[0]).toBe('2027-05-02');
  await hana.context().close();
});

test('F5: Layla adds the contract’s confirmed milestones to the Schedule, takes them back out with one undo, and adds them again', async ({ browser }) => {
  const setup = await open(browser, 'layla', null);
  await confirmMilestones(setup.request, wadi);
  await setup.context().close();
  const page = await open(browser, 'layla', '/plan/schedule', { project: wadi });
  // One line over the Schedule says how many confirmed milestones of the contract aren't on it.
  const offer = page.getByRole('main').getByRole('button', { name: 'Add them', exact: true });
  await offer.click();
  const sheet = page.getByRole('dialog', { name: 'Add the contract’s milestones' });
  await expect(sheet.getByText('One milestone for each confirmed milestone of the contract, with its date and clause, owed to Wadi Ghaim Pharmacies.')).toBeVisible();
  const rows = sheet.getByRole('list', { name: 'Add the contract’s milestones' }).getByRole('listitem');
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toContainText('First release accepted');
  await expect(rows.nth(0)).toContainText('29 April 2027 · Clause 3.2');
  await expect(rows.nth(2)).toContainText('Rollout complete');
  await sheet.getByRole('button', { name: 'Add 3 milestones' }).click();
  await expect(page.getByText('3 milestones added.')).toBeVisible();
  await expect(page.getByText('Rollout complete').first()).toBeVisible();
  // The Undo beside it takes the three back out as one change.
  await undoBeside(page, '3 milestones added.').click();
  await expect(page.getByText('The milestones were taken out again.')).toBeVisible();
  await offer.click();
  await page.getByRole('dialog', { name: 'Add the contract’s milestones' }).getByRole('button', { name: 'Add 3 milestones' }).click();
  await expect(page.getByText('3 milestones added.')).toBeVisible();
  await expect(offer).toHaveCount(0);
  await page.context().close();
});

test('F13 on the Qamar patient portal: no role is offered Backlog, Sprint or a sprint word; on Wadi Ghaim, once Mixed is chosen, the managers are offered Backlog', async ({ browser }) => {
  for (const who of ['layla', 'hana', 'yousef', 'omar', 'salma', 'faris'] as const) {
    const page = await open(browser, who, '/plan');
    await expect(heading(page, 'Plan')).toBeVisible();
    for (const word of ['Backlog', 'Sprint']) await expect(page.getByRole('main').getByText(word)).toHaveCount(0);
    await expect(mainNav(page).getByRole('link', { name: /^(Backlog|Sprint)$/ })).toHaveCount(0);
    await page.keyboard.press('Control+k');
    await page.getByRole('combobox').fill('Backlog');
    await expect(page.getByRole('option', { name: /^Backlog/ })).toHaveCount(0);
    await page.context().close();
  }
  const layla = await open(browser, 'layla', '/plan', { project: wadi });
  await expect(layla.getByRole('main').getByRole('link', { name: /^Backlog/ })).toBeVisible();
  await layla.keyboard.press('Control+k');
  await layla.getByRole('combobox').fill('Backlog');
  await expect(layla.getByRole('option', { name: /^Backlog/ })).toBeVisible();
  await layla.context().close();
});

test.describe('accessibility of the new screens', () => {
  for (const locale of ['en', 'ar'] as const) {
    for (const appearance of ['light', 'dark'] as const) {
      const m = locale === 'ar' ? ar : en;
      test(`the New project sheet's three steps, ${locale}, ${appearance}`, async ({ browser }) => {
        const page = await open(browser, 'layla', '/projects/new', { locale, appearance });
        const sheet = page.getByRole('dialog', { name: m.projects.newProject.title });
        await expect(sheet.getByTestId('new-project-start')).toBeVisible();
        await expectAccessible(page);
        await sheet.getByRole('button', { name: m.projects.newProject.next }).click();
        await expect(sheet.getByTestId('new-project-about')).toBeVisible();
        await sheet.getByRole('textbox', { name: m.projects.newProject.name }).fill('Wadi Ghaim refill app');
        await sheet.getByRole('radio').first().click();
        await expectAccessible(page);
        await sheet.getByRole('button', { name: m.projects.newProject.next }).click();
        await expect(sheet.getByTestId('new-project-people')).toBeVisible();
        await expectAccessible(page);
        await page.context().close();
      });
      test(`Today with the choice waiting, the suggestion, and How the work runs, ${locale}, ${appearance}`, async ({ browser }) => {
        const setup = await open(browser, 'layla', null);
        const code = `A${locale === 'ar' ? 'R' : 'E'}${appearance === 'dark' ? 'D' : 'L'}`;
        const { projectId } = await makeProject(setup.request, { name: `Wadi Ghaim ${code}`, code, approach: 'later', contract: 'read' });
        await setup.context().close();
        const page = await open(browser, 'layla', '/today', { project: projectId, locale, appearance });
        const waits = spareOnToday(page, locale === 'en' ? /how the work will run$/ : /كيف يسير العمل$/);
        await expect(waits).toBeVisible();
        await expectAccessible(page);
        await waits.click();
        await expect(page.getByTestId('approach-suggestion')).toBeVisible();
        await expectAccessible(page);
        await choose(page.request, projectId, 'mixed');
        await page.goto('/settings/project');
        await expect(page.getByTestId('agile-setup')).toBeVisible();
        await expectAccessible(page);
        await page.context().close();
      });
      test(`the Organisation area, ${locale}, ${appearance}`, async ({ browser }) => {
        const page = await open(browser, 'maha', '/organisation/members', { locale, appearance });
        for (const [path, ready] of [
          ['/organisation/members', 'organisation-sentence'],
          ['/organisation/projects', 'organisation-sentence'],
          ['/organisation/templates', 'organisation-sentence'],
          ['/organisation/settings', 'organisation-settings-form'],
        ] as const) {
          await page.goto(path);
          await expect(heading(page, m.projects.organisation.title)).toBeVisible();
          await expect(page.getByTestId(ready)).toBeVisible();
          await expectAccessible(page);
        }
        await page.context().close();
        const phone = await open(browser, 'maha', '/organisation', { phone: true, locale, appearance });
        await expect(heading(phone, m.projects.organisation.title)).toBeVisible();
        await expectAccessible(phone);
        await phone.context().close();
      });
    }
  }
});
