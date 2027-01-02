import { ar, en, newProjectPageWords } from '@almodeer/i18n';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { DEMO, USERS, drawn, expectAccessible, expectDemo, heading, mainNav, presetLook, projectButton, signInAs, trpc, expectPage, openSpace, spareOnToday } from './helpers';
import { told, undoBeside } from './plan-pages';
import { choose, confirmMilestones, makeProject, onProject, suggested, RIMAL_CONTRACT_PATH, WADI_CONTRACT_PATH } from './new-projects';

/**
 * New projects and how the work runs (docs/delivery-and-agile.md section 22.3, step 3f-a), on a fresh
 * database with the demo seed. Deputy answers from the HAND-WRITTEN fixtures of
 * fixtures/wadi-ghaim-reading.ts; none of it is model output.
 * - F1: Layla Haddad starts Wadi Ghaim refill app from the project's menu, with the contract, whose dates
 *   stand there before anything is filled in and which fills the details in; the project opens on Today,
 *   which says once how long it runs, and its Contract has the same dates and what can follow; Today then asks how the work will run, with Deputy's Mixed in two sentences whose clauses open their passages; Layla chooses Mixed and
 *   Backlog appears. On a 390-wide phone the page keeps its main action at its foot, and what is written
 *   is there again after leaving it. Left while it is still being made, it goes on without changing the
 *   project that is open, and is said wherever the person is.
 * - Whose contract it is before the project starts: kept for Layla across a reload and gone once Layla starts over,
 *   and nothing of it for Hana.
 * - F2: before Deputy has read the contract, as with Deputy off, the card lists the passages code finds,
 *   clauses 3.1, 3.2, 3.3, 5.1 and 7.1, and nothing is chosen.
 * - F3: who may create a project: Maha lists the members who may; Yousef, not listed, is offered no
 *   "New project" and a direct call is refused; a guest is always refused; Maha creates a project for
 *   Layla and holds no role on it.
 * - F4: the Organisation area for Faris and Maha, Projects alone for Noura, nothing for Layla.
 * - F5: the contract's milestones into the Schedule, with one undo; once there is work and none of it leads to go-live, the same
 *   panel offers what go-live could wait for, and links it when that is pressed.
 * - F6: Layla, the Qamar patient portal's project manager, saves its outline as a template from Project
 *   settings; Maha finds it under Organisation → Templates; Hana makes a project from it.
 * - Navigation follows the approach: on the Qamar patient portal no role is offered Backlog or Sprint.
 * - The accessibility of the New project page, the suggestion card, How the work runs and the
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

/** Adds someone to a side of the project in the page's third step. */
async function addPerson(page: Page, side: string, person: { name: string; email?: string; title?: string; role: RegExp }) {
  await page.getByRole('region', { name: side }).getByRole('button', { name: /^Add someone/ }).click();
  const panel = page.getByRole('dialog', { name: 'Add someone' });
  await panel.getByRole('textbox', { name: 'Name' }).fill(person.name);
  if (person.email) await panel.getByRole('textbox', { name: 'Email' }).fill(person.email);
  if (person.title) await panel.getByRole('textbox', { name: 'Job title' }).fill(person.title);
  await panel.getByRole('radio', { name: person.role }).click();
  await panel.getByRole('button', { name: 'Add them' }).click();
  await expect(panel).toHaveCount(0);
}

/** The first line of a clause's passage: the clause, and the document it stands in. */
const standsIn = (clause: string) => new RegExp(`^Clause\\s${clause.replace('.', '\\.')}\\s· \u2068?wadi-\u2060?ghaim-\u2060?contract`);

const step = (page: Page, says: string) => page.getByRole('heading', { level: 1, name: says });

test.beforeAll(() => {
  test.setTimeout(180_000);
  resetDatabase();
});

test('F1: Layla starts Wadi Ghaim refill app from its contract, whose dates come first and which fills the details in, and the project opens on the same dates', async ({ browser }) => {
  test.setTimeout(120_000);
  const page = await open(browser, 'layla', '/today');
  await expectPage(page, 'Today');
  // From the project's menu, at the head of the sidebar.
  await projectButton(page, 'Qamar patient portal').click();
  await page.getByRole('menuitem', { name: 'New project' }).click();
  await expect(page).toHaveURL(/\/projects\/new$/);
  await expect(step(page, 'Start with the contract')).toBeVisible();
  // A page of its own: none of the app's bars.
  await expect(mainNav(page)).toHaveCount(0);

  // Step 1: the contract. Its dates stand there before anything is filled in, each with its clause.
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose the contract' }).click();
  await (await chooser).setFiles(WADI_CONTRACT_PATH);
  await expect(step(page, 'The contract names 4 dates')).toBeVisible({ timeout: 30_000 });
  // Those to come stand first, and the one that has passed by itself under them.
  const written = page.getByRole('main').getByRole('list').filter({ hasText: 'complete the rollout' });
  await expect(written.getByRole('listitem')).toHaveCount(3);
  await expect(page.getByRole('main').getByRole('listitem').filter({ hasText: 'The Agreement starts on 3 January 2027.' })).toHaveCount(1);
  await written.getByRole('button', { name: 'Clause 3.4', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Clause 3.4', exact: true })).toContainText('complete the rollout to every branch by 29 July 2027');
  await page.keyboard.press('Escape');
  await expect(page.getByText('Only you can open this. It is deleted when you start over, or 14 days after you last opened it.')).toBeVisible();
  await page.getByRole('button', { name: 'Go on to the details' }).click();
  await expect(step(page, 'Check the name and the dates')).toBeVisible();

  // Step 2: the details, the short code made from the name, and the way of working left for later.
  // Its name is what the contract's title says it is for. Emptied, the whole title is offered in its place.
  const name = page.getByRole('textbox', { name: 'Name' });
  await expect(name).toHaveValue('Wadi Ghaim refill app');
  await name.fill('');
  await page.getByRole('button', { name: 'Use it: Services agreement: Wadi Ghaim refill app' }).click();
  await expect(name).toHaveValue('Services agreement: Wadi Ghaim refill app');
  await expect(name).toBeFocused();
  await name.fill('Wadi Ghaim refill app');
  await expect(page.getByRole('button', { name: /^Use it/ })).toHaveCount(0);
  await expect(page.getByRole('textbox', { name: 'Client' })).toHaveValue('Wadi Ghaim Pharmacies');
  await expect(page.getByRole('textbox', { name: 'Start' })).toHaveValue('3 January 2027');
  await expect(page.getByRole('textbox', { name: 'Contract date' })).toHaveValue('29 July 2027');
  await expect(page.getByRole('textbox', { name: 'Short code' })).toHaveValue('WGR');
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0);
  await expect(page.getByText('Once the project starts, Deputy suggests a way from the contract and says why. You choose then.')).toBeVisible();
  // It can be chosen now all the same, and put off again.
  await expect(page.getByRole('radio')).toHaveCount(0);
  await page.getByRole('button', { name: 'Choose it now' }).click();
  await expect(page.getByRole('radio')).toHaveCount(4);
  await page.getByRole('button', { name: 'Decide later' }).click();
  await expect(page.getByRole('radio')).toHaveCount(0);
  await page.getByRole('button', { name: 'Go on to people' }).click();

  // Step 3: Layla manages it; Hana, Reem for the client, and Bilal, who has no email.
  await expect(step(page, 'Who is on it?')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Sarab Systems' }).getByText('Layla Haddad')).toBeVisible();
  await addPerson(page, 'Sarab Systems', { name: 'Hana Aziz', email: 'hana@sarab.example', role: new RegExp(`^${drawn('Co-manager')}\\b`) });
  await addPerson(page, 'Wadi Ghaim Pharmacies', { name: 'Reem Khatib', email: 'reem@wadi-ghaim.example', role: /^Client representative\b/ });
  await addPerson(page, 'Wadi Ghaim Pharmacies', { name: 'Bilal Saad', title: 'Pharmacy operations lead', role: /^Client representative\b/ });
  await expect(page.getByRole('list', { name: 'Sarab Systems' }).getByRole('listitem')).toHaveCount(2);
  await expect(page.getByRole('list', { name: 'Wadi Ghaim Pharmacies' }).getByRole('listitem')).toHaveCount(2);
  await page.getByRole('button', { name: 'Start the project' }).click();

  // It opens on Today, which says on this visit alone how long it runs, and nothing covers what stands under it.
  await expect(page).toHaveURL(/\/today$/);
  await expect(projectButton(page, 'Wadi Ghaim refill app')).toBeVisible();
  const runs = page.getByRole('heading', { name: /^Your project runs from\s3\sJanuary to\s29\sJuly$/ });
  await expect(runs).toBeVisible();
  await expect(page.getByText(/has started$/)).toHaveCount(0);
  await openSpace(page, 'Plan');
  // Plan has the same day, and says what makes it one to plan from.
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(/^29\sJuly is in the contract$/);
  await expect(page.getByRole('main').getByText('No confirmed date in the contract is coming up.')).toHaveCount(0);
  // Layla has two projects now, and Today reads both. On the new one's own it is there no more.
  await openSpace(page, 'Today');
  await expectPage(page, 'All my projects');
  await mainNav(page).getByRole('button', { name: 'Wadi Ghaim refill app', exact: true }).click();
  await expectPage(page, 'Today');
  await expect(runs).toHaveCount(0);
  await page.goto('/plan/contract');
  const next = page.getByRole('main').getByRole('list', { name: 'When you are ready' });
  await expect(next.getByRole('link', { name: '2 invitations to hand over' })).toBeVisible();
  await expect(next.getByText('Hana and Reem')).toBeVisible();
  await expect(next.getByRole('link', { name: 'Choose how you will work' })).toBeVisible();
  const project = (await trpc<{ id: string; code: string; myRole: string }[]>(page.request, 'projects.list', undefined, 'query')).find((p) => p.code === 'WGR')!;
  expect(project.myRole).toBe('manager');
  wadi = project.id;
  await suggested(page.request, wadi);
  // Read by Deputy, the same page leads to the facts to check. The contract went up once: it is the project's one document.
  await page.getByRole('main').getByRole('link', { name: /^Check \d+ facts$/ }).click({ timeout: 30_000 });
  await expect(page).toHaveURL(/\/plan\/documents\/review$/);
  expect(await trpc<{ kind: string; status: string }[]>(page.request, 'projects.documents', { projectId: wadi }, 'query')).toMatchObject([{ kind: 'contract', status: 'parsed' }]);
  // Nothing of it waits on the New project page any more.
  await page.goto('/projects/new');
  await expect(step(page, 'Start with the contract')).toBeVisible();
  await page.context().close();
});

test('F1: Today sends Layla to choose how the work will run, with Deputy’s Mixed in two sentences whose clauses open their passages; Layla chooses Mixed and Backlog appears', async ({ browser }) => {
  const page = await open(browser, 'layla', '/today', { project: wadi });
  await spareOnToday(page, '1 choice to make: how the work will run').click();
  await expect(page).toHaveURL(/\/settings\/project$/);
  const card = page.getByTestId('choose-approach');
  await expect(card.getByRole('heading', { name: 'Choose how the work will run' })).toBeVisible();
  await expect(card.getByText('Deputy suggests: Mixed.')).toBeVisible();
  await expect(card.getByText(drawn('The contract asks for each release to be built in two-week iterations with the customer’s product owner (Clause 3.1).'))).toBeVisible();
  await expect(card.getByText('It also fixes acceptance dates for each release and a rollout to every branch by 29 July 2027 (Clauses 3.2 and 3.4).')).toBeVisible();
  await expectDemo(card);
  // Each clause that a sentence names opens its passage from there, with the document it stands in, the quote marked. It isn't named a second time.
  await expect(card.getByRole('button', { name: /^Clause / })).toHaveText(['Clause 3.1', '3.2', '3.4']);
  await card.getByRole('button', { name: 'Clause 3.4', exact: true }).click();
  const passage = page.getByRole('dialog', { name: 'Clause 3.4', exact: true });
  await expect(passage.getByText(standsIn('3.4'))).toBeVisible();
  await expect(passage.getByText('complete the rollout to every branch by 29 July 2027', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(passage).toHaveCount(0);
  // Until it is chosen the project reads as Step by step: no Backlog, no Sprint.
  await page.goto('/plan');
  await expectPage(page, 'Plan');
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
  // The project's settings say how the work runs, with who chose it.
  await page.goto('/settings/project');
  const settings = page.getByRole('region', { name: 'Way of working' });
  await expect(settings.getByText('Mixed', { exact: true })).toBeVisible();
  await expect(settings.getByText(/Chosen by Layla Haddad, /)).toBeVisible();
  await expect(settings.getByTestId('definition-of-done').getByRole('textbox', { name: 'Line 1' })).toHaveValue('Meets its acceptance criteria.');
  await page.context().close();
});

test('F1 on a 390-wide phone: a page of its own with its main action at its foot, which keeps what is written when it is left and when the app is loaded anew', async ({ browser }) => {
  const page = await open(browser, 'layla', '/today', { phone: true });
  await projectButton(page, 'Qamar patient portal').click();
  await page.getByRole('menuitem', { name: 'New project' }).click();
  await expect(page.getByText('Step 1 of 3', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Start without a contract' }).click();
  await expect(step(page, 'Name the project and its dates')).toBeVisible();
  await page.getByRole('textbox', { name: 'Name' }).fill('Pharmacy kiosk pilot');
  await expect(page.getByRole('textbox', { name: 'Short code' })).toHaveValue('PKP');
  const next = page.getByRole('button', { name: 'Go on to people' });
  const box = (await next.boundingBox())!;
  // Within thumb reach: the main action is held at the foot of the screen.
  expect(box.y + box.height).toBeGreaterThan(PHONE.height - 120);
  expect(box.y + box.height).toBeLessThanOrEqual(PHONE.height);
  await page.getByRole('radio', { name: /^Sprints\b/ }).click();

  // Left and opened again, it stands where it was.
  await page.getByRole('button', { name: 'Close, and keep what is here' }).click();
  await expectPage(page, 'Today');
  await projectButton(page, 'Qamar patient portal').click();
  await page.getByRole('menuitem', { name: 'New project' }).click();
  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('Pharmacy kiosk pilot');
  await expect(page.getByRole('radio', { name: /^Sprints\b/ })).toHaveAttribute('aria-checked', 'true');
  // It is a draft on this device: loaded anew, the app opens it at the same step.
  await expect(page.getByText('Step 2 of 3, kept as a draft', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('Pharmacy kiosk pilot');
  await expect(page.getByRole('radio', { name: /^Sprints\b/ })).toHaveAttribute('aria-checked', 'true');
  await next.click();
  await expect(step(page, 'Who is on it?')).toBeVisible();
  // Without the contract's date it says what that means, with the way back to it.
  await expect(page.getByText('There is no contract date yet. Until there is, nobody can tell whether the project will finish late.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Set the contract date' })).toBeVisible();
  await expect(page.getByRole('switch', { name: 'Takes part in the sprints' })).toHaveAttribute('aria-checked', 'false');
  await page.getByRole('button', { name: 'Start the project' }).click();
  // It opens on Today, which asks for the contract. What else can follow stands on its Contract.
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByRole('main').getByRole('heading', { name: 'No contract added yet' })).toBeVisible();
  await expect(page.getByRole('main').getByRole('link', { name: 'Add the contract' })).toBeVisible();
  await page.goto('/plan/contract');
  await expect(heading(page, 'No contract added yet')).toBeVisible();
  await page.getByRole('list', { name: 'When you are ready' }).getByRole('link', { name: 'Set the first sprint' }).click();
  await expect(page).toHaveURL(/\/run\/sprint/);
  await expect(projectButton(page, 'Pharmacy kiosk pilot')).toBeVisible();
  await page.context().close();
});

test('a contract that has no project yet is there again for Layla after a reload, is nothing to Hana, and is gone once Layla starts over', async ({ browser }) => {
  const page = await open(browser, 'layla', '/projects/new');
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose the contract' }).click();
  await (await chooser).setFiles(WADI_CONTRACT_PATH);
  await expect(step(page, 'The contract names 4 dates')).toBeVisible({ timeout: 30_000 });
  await page.reload();
  await expect(step(page, 'The contract names 4 dates')).toBeVisible();
  const files = page.getByRole('list', { name: 'The contract and its annexes' });
  await expect(files.getByRole('listitem')).toHaveCount(1);

  // An annex brings its own dates onto the line, and takes them with it when it is taken out.
  const more = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Add an annex' }).click();
  await (await more).setFiles(RIMAL_CONTRACT_PATH);
  await expect(files.getByRole('listitem')).toHaveCount(2);
  await expect(step(page, 'The contract names 4 dates')).toHaveCount(0);
  await files.getByRole('button', { name: 'Take rimal-clinic-fit-out.docx out' }).click();
  await expect(step(page, 'The contract names 4 dates')).toBeVisible();
  await expect(files.getByRole('listitem')).toHaveCount(1);

  // Another person who may start projects here finds the page as it is at first, and no word of it in the search.
  const hana = await open(browser, 'hana', '/projects/new');
  await expect(step(hana, 'Start with the contract')).toBeVisible();
  expect(await trpc(hana.request, 'newProject.kept', undefined, 'query')).toBeNull();
  await hana.context().close();

  // Starting over deletes it, so it asks first, in the same place.
  await page.getByRole('button', { name: 'Start over' }).click();
  await expect(page.getByText('This deletes the contract and all that was filled in here. It can’t be undone.')).toBeVisible();
  await page.getByRole('button', { name: 'Keep it' }).click();
  await expect(files).toBeVisible();
  await page.getByRole('button', { name: 'Start over' }).click();
  await page.getByRole('button', { name: 'Delete it, and start over' }).click();
  await expect(step(page, 'Start with the contract')).toBeVisible();
  await page.reload();
  await expect(step(page, 'Start with the contract')).toBeVisible();
  await page.context().close();
});

test('F1, left before it is through: the project that is open stays open, the new one is said there, and nothing starts it a second time', async ({ browser }) => {
  test.setTimeout(120_000);
  const page = await open(browser, 'layla', '/today', { project: wadi });
  // It is being made for as long as this waits.
  let make = () => {};
  const waits = new Promise<void>((done) => (make = done));
  const asked: string[] = [];
  await page.route('**/trpc/newProject.create**', async (route) => {
    asked.push(route.request().url());
    await waits;
    return route.continue();
  });
  const newProject = async () => {
    await projectButton(page, 'Wadi Ghaim refill app').click();
    await page.getByRole('menuitem', { name: 'New project' }).click();
  };
  await newProject();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose the contract' }).click();
  await (await chooser).setFiles(WADI_CONTRACT_PATH);
  await expect(step(page, 'The contract names 4 dates')).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Go on to the details' }).click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Wadi Ghaim kiosks');
  await page.getByRole('textbox', { name: 'Short code' }).fill('WGK');
  await page.getByRole('button', { name: 'Go on to people' }).click();
  const start = page.getByRole('button', { name: 'Start the project' });
  await start.click();
  await expect.poll(() => asked.length).toBe(1);

  // Left meanwhile, it goes on: the project that was open is still the one open, and New project shows the one on its way.
  await page.getByRole('button', { name: 'Close, and keep what is here' }).click();
  await expectPage(page, 'Today');
  await newProject();
  await expect(step(page, 'Who is on it?')).toBeVisible();
  await expect(start).toHaveAttribute('aria-busy', 'true');
  await page.getByRole('button', { name: 'Close, and keep what is here' }).click();
  await expectPage(page, 'Today');
  make();
  await expect(page.getByText(/^\u2068?Wadi Ghaim kiosks\u2069? has started$/)).toBeVisible();
  await expect(projectButton(page, 'Wadi Ghaim refill app')).toBeVisible();
  expect(asked).toHaveLength(1);

  // It is one press away, with the contract that waited for it.
  await page.getByRole('button', { name: 'Open the project' }).click();
  await expect(projectButton(page, 'Wadi Ghaim kiosks')).toBeVisible();
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByRole('heading', { name: /^Your project runs from\s3\sJanuary to\s29\sJuly$/ })).toBeVisible({ timeout: 30_000 });
  // The next one begins anew.
  await page.goto('/projects/new');
  await expect(step(page, 'Start with the contract')).toBeVisible();
  await page.context().close();
});

test('F2: before the contract is read, as with Deputy off, the card lists the passages code finds and suggests nothing', async ({ browser }) => {
  const setup = await open(browser, 'layla', null);
  const { projectId } = await makeProject(setup.request, { name: 'Wadi Ghaim, not yet read', code: 'WGN', approach: 'later', contract: 'parsed' });
  await setup.context().close();
  const page = await open(browser, 'layla', '/today', { project: projectId });
  await spareOnToday(page, '1 choice to make: how the work will run').click();
  const card = page.getByTestId('choose-approach');
  await expect(card.getByRole('heading', { name: 'Choose how the work will run' })).toBeVisible();
  await expect(card.getByText('Passages that bear on it')).toBeVisible();
  const chips = card.getByTestId('approach-passages').getByRole('button');
  await expect(chips).toHaveText(['Clause 3.1', 'Clause 3.2', 'Clause 3.3', 'Clause 5.1', 'Clause 7.1']);
  await expect(card.getByText(/^Deputy suggests/)).toHaveCount(0);
  await expect(card.getByText('Suggested', { exact: true })).toHaveCount(0);
  await chips.filter({ hasText: 'Clause 5.1' }).click();
  const passage = page.getByRole('dialog', { name: 'Clause 5.1' });
  await expect(passage.getByText(standsIn('5.1'))).toBeVisible();
  await expect(passage.getByText('The Customer shall name its product owner within five working days of the start.')).toBeVisible();
  await page.context().close();
});

test('F3: with "Only the members listed", Yousef is offered no New project and is refused; a guest always is; Maha creates a project for Layla and holds no role on it', async ({ browser }) => {
  test.setTimeout(120_000);
  const maha = await open(browser, 'maha', '/organisation/settings');
  await expect(heading(maha, 'Settings')).toBeVisible();
  // It takes effect as it is chosen, with Undo beside the word.
  await maha.getByRole('radio', { name: 'Only some members' }).click();
  await expect(maha.getByRole('main').getByText('Saved', { exact: true })).toBeVisible();
  await maha.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Members' }).click();
  await maha.getByRole('main').getByRole('button', { name: USERS.layla.name }).click();
  const may = maha.getByRole('dialog', { name: USERS.layla.name }).getByRole('switch', { name: 'May create projects' });
  await may.click();
  await expect(may).toHaveAttribute('aria-checked', 'true');
  await maha.keyboard.press('Escape');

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
  await maha.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Projects' }).click();
  await maha.getByRole('link', { name: 'New project' }).click();
  await maha.getByRole('button', { name: 'Start without a contract' }).click();
  await maha.getByRole('textbox', { name: 'Name' }).fill('Branch fees portal');
  await maha.getByRole('radio', { name: /^Step by step\b/ }).click();
  await maha.getByRole('button', { name: 'Go on to people' }).click();
  await maha.getByRole('button', { name: 'Someone else' }).click();
  await maha.getByRole('menuitemradio', { name: /^Layla Haddad/ }).click();
  await expect(maha.getByText('Layla Haddad adds the people and the contract once the project starts. You hold no role on it.')).toBeVisible();
  await maha.getByRole('button', { name: 'Start the project' }).click();
  await expect(step(maha, 'Your project is ready')).toBeVisible();
  await maha.getByRole('link', { name: 'See the projects' }).click();
  await expect(maha).toHaveURL(/\/organisation\/projects$/);
  await expect(maha.getByRole('main').getByText('Branch fees portal')).toBeVisible();
  const made = (await trpc<{ code: string; myRole: string | null }[]>(maha.request, 'projects.list', undefined, 'query')).find((p) => p.code === 'BFP')!;
  expect(made.myRole).toBeNull();

  // As seeded again: every member may create projects.
  await maha.goto('/organisation/settings');
  await maha.getByRole('radio', { name: 'Every member' }).click();
  await expect(maha.getByRole('main').getByText('Saved', { exact: true })).toBeVisible();
  await maha.context().close();
});

test('F4: Faris reaches the Organisation area from the project’s menu; Noura is offered Projects alone; Layla is offered none of it', async ({ browser }) => {
  const faris = await open(browser, 'faris', '/today');
  await expectPage(faris, 'Today');
  await projectButton(faris, 'Qamar patient portal').click();
  await faris.getByRole('menuitem', { name: 'Sarab Systems' }).click();
  await expect(faris).toHaveURL(/\/organisation\/members$/);
  await expectPage(faris, 'Members');
  await expect(faris.getByRole('region', { name: '8 members' }).getByRole('list', { name: 'Members' }).getByRole('listitem')).toHaveCount(8);
  await expect(faris.getByRole('region', { name: '3 guests' }).getByRole('list', { name: 'Guests' }).getByRole('listitem')).toHaveCount(3);
  // Outside any project, the area is the current place: no project's Today, Plan or Report, no Deputy, and the organisation named at the head.
  const main = faris.getByRole('navigation', { name: 'Main navigation' });
  await expect(main.getByRole('link', { name: 'Members' })).toHaveAttribute('aria-current', 'page');
  for (const space of ['Today', 'Plan', 'Report']) await expect(main.getByRole('link', { name: space, exact: true })).toHaveCount(0);
  await expect(faris.getByRole('button', { name: /^Deputy/ })).toHaveCount(0);
  await expect(faris.getByRole('button', { name: /^Sarab Systems, \d+ projects$/ })).toBeVisible();
  // Projects stands beside Organisation, whose own pages are listed under it.
  await expect(main.getByRole('link')).toHaveText(['Projects', 'Organisation', 'Members', 'Templates', 'Settings', 'Knowledge']);
  await main.getByRole('link', { name: 'Projects' }).click();
  await expectPage(faris, 'Projects');
  await expect(faris.getByRole('main').getByText('Wadi Ghaim refill app').first()).toBeVisible();
  await main.getByRole('link', { name: 'Organisation' }).click();
  await main.getByRole('link', { name: 'Templates' }).click();
  await faris.getByRole('main').getByRole('button', { name: 'For reports' }).click();
  await expect(faris).toHaveURL(/\/organisation\/templates\?view=reports$/);
  await expect(faris.getByRole('heading', { name: 'Word and PowerPoint' })).toBeVisible();
  await main.getByRole('link', { name: 'Settings' }).click();
  await expect(faris.getByRole('heading', { name: 'Logo' })).toBeVisible();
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
  await expectPage(noura, 'Projects');
  await expect(noura.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Organisation' })).toHaveCount(0);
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
  await expect(yousef.getByRole('region', { name: 'Way of working' })).toBeVisible();
  await expect(yousef.getByRole('button', { name: 'Save as a template' })).toHaveCount(0);
  await yousef.context().close();
  const layla = await open(browser, 'layla', '/settings/project', { project: DEMO.project });
  await layla.getByRole('region', { name: 'Template' }).getByRole('button', { name: 'Save as a template' }).click();
  const sheet = layla.getByRole('dialog', { name: 'Save as a template' });
  await expect(sheet.getByText('A template keeps the project’s outline, its durations and links, and how its work runs. Never its people, dates, deadlines, progress, notes or entries.')).toBeVisible();
  await sheet.getByRole('textbox', { name: 'Name' }).fill('Contract delivery, phases');
  await sheet.getByRole('textbox', { name: 'When to use it' }).fill('For a contract delivered phase by phase.');
  await sheet.getByRole('button', { name: 'Save as a template' }).click();
  await expect(layla.getByText('Contract delivery, phases is saved. New projects can start from it.')).toBeVisible();
  await layla.context().close();
  // Maha Qasim, an admin with no role on Qamar, finds it under Organisation → Templates, which lists the saved templates only.
  const maha = await open(browser, 'maha', '/organisation/templates');
  await maha.getByRole('list', { name: 'Offered' }).getByRole('button', { name: 'Contract delivery, phases' }).click();
  const template = maha.getByRole('dialog', { name: 'Contract delivery, phases' });
  await expect(template.getByText('For a contract delivered phase by phase.')).toBeVisible();
  // What it holds, counted, and the phases themselves.
  await expect(template.getByText(/^\d+ tasks in \d+ phases$/)).toBeVisible();
  await expect(template.getByText(/^From Qamar patient portal, saved by Layla Haddad on /)).toBeVisible();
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
  await expect(told(page, '3 milestones added.')).toBeVisible();
  await expect(page.getByText('Rollout complete').first()).toBeVisible();
  // The Undo beside it takes the three back out as one change.
  await undoBeside(page, '3 milestones added.').click();
  await expect(told(page, 'The milestones were taken out again.')).toBeVisible();

  // With work on the Schedule and none of it leading to the last of them, the same panel says what was added and what is missing.
  await trpc(page.request, 'plan.addTask', { projectId: wadi, name: 'Train the pharmacists', duration: 100 }, 'mutation');
  await page.reload();
  const missing = page.getByRole('dialog', { name: 'No work leads to go-live yet', exact: true });
  const keyDate = async () => (await trpc<{ keyDate: { name: string; expected: string | null; unlinked?: object } | null }>(page.request, 'plan.get', { projectId: wadi }, 'query')).keyDate;
  for (const answer of ['Undo', drawn('Make go-live wait for: Train the pharmacists')]) {
    await offer.click();
    await sheet.getByRole('button', { name: 'Add 3 milestones' }).click();
    await expect(missing.getByText('3 milestones added.', { exact: true })).toBeVisible();
    await expect(missing).toContainText('The contract asks for 29 July (Clause 3.4).');
    // Nothing is linked before it is pressed.
    expect(await keyDate()).toMatchObject({ name: 'Rollout complete', expected: null, unlinked: { work: true } });
    await missing.getByRole('button', { name: answer, exact: true }).click();
    await expect(missing).toHaveCount(0);
    if (answer === 'Undo') await expect(told(page, 'The milestones were taken out again.')).toBeVisible();
  }
  await expect(offer).toHaveCount(0);
  const linked = await keyDate();
  expect(linked).toMatchObject({ name: 'Rollout complete', expected: expect.stringMatching(/^2027-/) });
  expect(linked).not.toHaveProperty('unlinked');
  await page.context().close();
});

test('F13 on the Qamar patient portal: no role is offered Backlog, Sprint or a sprint word; on Wadi Ghaim, once Mixed is chosen, the managers are offered Backlog', async ({ browser }) => {
  for (const who of ['layla', 'hana', 'yousef', 'omar', 'salma', 'faris'] as const) {
    const page = await open(browser, who, '/plan');
    await expectPage(page, 'Plan');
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
      test(`the New project page's three steps, ${locale}, ${appearance}`, async ({ browser }) => {
        const w = newProjectPageWords(locale);
        const page = await open(browser, 'layla', '/projects/new', { locale, appearance });
        await expect(page.getByRole('button', { name: w.contract.choose })).toBeVisible();
        await expectAccessible(page);
        await page.getByRole('button', { name: w.contract.blank }).click();
        await page.getByRole('textbox', { name: w.details.name }).fill('Wadi Ghaim refill app');
        await page.getByRole('textbox', { name: w.client }).fill('Wadi Ghaim Pharmacies');
        await page.getByRole('radio').first().click();
        await expectAccessible(page);
        await page.getByRole('button', { name: w.details.next }).click();
        await expect(page.getByRole('region', { name: 'Wadi Ghaim Pharmacies' })).toBeVisible();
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
        const { pages } = m.projects.organisation;
        for (const [path, name] of [
          ['/organisation/members', pages.members],
          ['/organisation/projects', pages.projects],
          ['/organisation/templates', pages.templates],
          ['/organisation/settings', pages.settings],
        ] as const) {
          await page.goto(path);
          await expectPage(page, name);
          await expect(page.getByRole('main').getByRole('heading', { level: 2 }).first()).toBeVisible();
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
