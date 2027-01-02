import { expect, test, type Page } from '@playwright/test';
import { DEMO, USERS, answerTo, heading, notShared, presetLook, searchField, setLanguage, signInAs, trpc, expectPage } from './helpers';
import { chosenBar } from './plan-pages';

/**
 * Finding work (UX-17, UX-18, UX-34, UX-45): search finds tasks, commitments, plans,
 * briefs and risks and offers the common actions; every name opens the same person sheet, and a
 * party's heading its page; icon-only buttons say their name and shortcut; and the filters of Tasks
 * and of Commitments stand in the page's address.
 */

const SDD = 'Write the solution design document';
const BOOKING = 'Build appointment booking';

type PlanTask = { id: string; name: string; row: number; summary: boolean; status: string; assignees: { personId: string }[] };
type Plan = { tasks: PlanTask[]; people: { id: string; name: string }[] };
const planOf = (page: Page) => trpc<Plan>(page.request, 'plan.get', { projectId: DEMO.project }, 'query');

test('search finds a task by name or row number, opens it in the task panel, and offers it again under Opened lately', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/today');
  await expectPage(page, 'Today');
  const sdd = (await planOf(page)).tasks.find((x) => x.name === SDD)!;

  // An empty field offers the first of what can be done from anywhere, and names the rest, each one the server would allow.
  await page.keyboard.press('Control+k');
  // Nothing stands chosen in an empty field, so Enter there starts nothing.
  await expect(page.getByRole('option', { selected: true })).toHaveCount(0);
  await page.keyboard.press('Enter');
  await expect(searchField(page)).toBeFocused();
  // Where to go stands before what can be done.
  await expect(page.getByRole('option').first()).toHaveAttribute('id', /^palette-space-/);
  const actions = page.getByRole('group', { name: 'Do', exact: true });
  await expect(actions.getByRole('option')).toHaveText([/^Add a risk/, /^Add a question to decide/, /^Add someone/, /^Every action/]);
  await actions.getByRole('option', { name: /^Every action/ }).click();
  for (const action of ['Add a task', 'Add a milestone', 'Prepare for a meeting', 'Add a document', 'Go to today in the plan', 'My tasks', 'Board', 'Workload', 'Commitments late or at risk', 'New project', 'Keyboard shortcuts']) {
    await expect(page.getByRole('option', { name: new RegExp(`^${action}`) })).toBeVisible();
  }
  await expect(page.getByRole('group', { name: 'Opened lately' })).toHaveCount(0);

  await searchField(page).fill('solution design');
  // The task itself, by its name and who does it: the decision on its slip, once its owner says it will miss, is found too.
  const found = page.locator(`#palette-task-${sdd.id}`);
  await expect(found).toContainText(SDD);
  await expect(found).toContainText('Yousef Karim');
  await found.click();
  await expect(page.getByRole('dialog', { name: SDD })).toBeVisible();
  await page.keyboard.press('Escape');

  // The row number alone finds it too, as the plan's grid numbers it.
  await page.keyboard.press('Control+k');
  await searchField(page).fill(String(sdd.row));
  await expect(found).toContainText(`Row ${sdd.row}`);
  await searchField(page).fill('');
  // With the field empty again, what was opened comes first.
  await expect(page.getByRole('option').first()).toHaveAttribute('id', /^palette-recent-/);
  await expect(page.locator('[id^="palette-recent-"]').first()).toContainText(SDD);
  await page.locator('[id^="palette-recent-"]').first().click();
  await expect(page.getByRole('dialog', { name: SDD })).toBeVisible();
});

test('search finds risks, briefs, plan sections, people and parties; a person opens their sheet', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/today');
  await expectPage(page, 'Today');
  await page.keyboard.press('Control+k');

  // A section of a longer plan opens at that section.
  await searchField(page).fill('objectives');
  await page.getByRole('option', { name: /^Charter: Objectives/ }).click();
  await expect(page).toHaveURL(/\/plan\/plans\/charter\?focus=section-objectives|\/plan\/plans\/charter$/);
  // It isn't written yet in this journey: its page is headed by saying so, and keeps its name in the window's title.
  await expectPage(page, 'Charter');
  await expect(page.getByRole('heading', { level: 1, name: 'It isn’t written yet', exact: true })).toBeVisible();

  // Typing the word for a kind lists that kind.
  await page.keyboard.press('Control+k');
  await searchField(page).fill('commitments late');
  await page.getByRole('option', { name: /^Commitments late or at risk/ }).click();
  await expect(page).toHaveURL(/\/run\/commitments\?view=list&filter=risk/);
  await expect(page.getByRole('button', { name: 'Filter, 1 on', exact: true })).toBeVisible();

  // A person opens their sheet: facts only.
  await page.keyboard.press('Control+k');
  await searchField(page).fill('Yousef');
  await page.getByRole('option', { name: /^Yousef Karim/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Yousef Karim' });
  await expect(sheet.getByText('Technical lead').first()).toBeVisible();
  await expect(sheet.getByText('yousef@sarab.example')).toBeVisible();
  await expect(sheet.getByRole('heading', { name: 'What they owe' })).toBeVisible();
  await expect(sheet.getByRole('list', { name: 'What they owe' }).getByRole('button', { name: new RegExp(SDD) })).toBeVisible();
  await expect(sheet.getByRole('heading', { name: 'What their work waits for' })).toBeVisible();
  await expect(sheet.getByRole('heading', { name: 'The next eight weeks' })).toBeVisible();
  await expect(sheet.getByRole('list', { name: /^The next eight weeks of Yousef\sKarim$/ }).getByRole('listitem')).toHaveCount(8);
  // No score, ranking or count of what they have done.
  await expect(sheet.getByText(/score|rank|quiet|overloaded/i)).toHaveCount(0);
  // A task in the sheet opens in the task panel.
  await sheet.getByRole('list', { name: 'What they owe' }).getByRole('button', { name: new RegExp(SDD) }).click();
  await expect(page.getByRole('dialog', { name: SDD })).toBeVisible();
  await page.keyboard.press('Escape');

  // A party opens its page.
  await page.keyboard.press('Control+k');
  await searchField(page).fill('Qamar Health');
  await page.getByRole('option', { name: /^Qamar Health Cluster/ }).click();
  await expectPage(page, 'Qamar Health Cluster');
});

test('search offers a client representative only their own commitments and none of the plan’s actions', async ({ page }) => {
  await signInAs(page, USERS.salma.email, '/today');
  await expectPage(page, 'Today');
  await page.keyboard.press('Control+k');
  // The spaces and the pages they may read, and then the keys of the keyboard: nothing else can be done from here. Nothing has been sent to them yet, so there is no Report.
  await expect(page.getByRole('option')).toHaveText(['Plan', 'Run', 'DocumentsPlan', 'Every pagePeople, Commitments and Settings', 'Keyboard shortcuts']);
  await expect(page.getByRole('option', { name: /^Commitments late or at risk/ })).toHaveCount(0);
  await expect(page.getByRole('option', { name: /^Add a task/ })).toHaveCount(0);
  await expect(page.getByRole('option', { name: /^Prepare for a meeting/ })).toHaveCount(0);
  await searchField(page).fill('anonymised');
  const own = page.getByRole('option', { name: /^Anonymised test data from the client/ });
  await expect(own).toContainText('On your Commitments page');
  // A task the client does not owe is not found, even by its exact name.
  await searchField(page).fill(SDD);
  await expect(page.getByRole('option', { name: new RegExp(`^${SDD}`) })).toHaveCount(0);
});

test('every keyboard shortcut is on one sheet, opened with ? or from search and Settings; icon buttons say their name and keys', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();

  await page.keyboard.press('?');
  const sheet = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole('heading', { name: 'Everywhere' })).toBeVisible();
  await expect(sheet.getByRole('heading', { name: 'Schedule' })).toBeVisible();
  await expect(sheet.getByRole('heading', { name: 'Lists' })).toBeVisible();
  await expect(sheet.getByRole('listitem', { name: 'Indent: Alt+Shift+→' })).toBeVisible();
  await expect(sheet.getByRole('listitem', { name: /^Search, or ask: Ctrl\+K$/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);

  // From search.
  await page.keyboard.press('Control+k');
  await searchField(page).fill('keyboard');
  await page.getByRole('option', { name: /^Keyboard shortcuts/ }).click();
  await expect(sheet).toBeVisible();
  await page.keyboard.press('Escape');

  // Typing a question mark in a field types it, and opens nothing.
  await page.keyboard.press('Control+k');
  await searchField(page).fill('what?');
  await expect(page.getByText('Nothing here mentions “what?”')).toBeVisible();
  await expect(sheet).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(searchField(page)).toHaveCount(0);

  // An icon-only button says its name on hover, and its shortcut as it is printed on the keyboard.
  await page.getByRole('main').getByRole('button', { name: 'More', exact: true }).hover();
  await expect(page.getByRole('tooltip')).toHaveText('More');
  await page.getByRole('checkbox', { name: `Choose ${SDD}` }).click();
  const indent = chosenBar(page).getByRole('button', { name: 'Indent' });
  await expect(indent).toBeEnabled();
  await indent.hover();
  await expect(page.getByRole('tooltip')).toHaveText('Indent · Alt+Shift+→');
  await page.mouse.move(0, 0);
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  // Keyboard focus shows it at once.
  await indent.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('tooltip')).toHaveText('Indent · Alt+Shift+→');
});

test('in Arabic the shortcuts sheet mirrors the outline arrows, and the hover label reads Arabic then the keys', async ({ page }) => {
  await presetLook(page, 'ar', 'light');
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await expect(heading(page, 'الجدول الزمني')).toBeVisible();
  await page.keyboard.press('?');
  const sheet = page.getByRole('dialog', { name: 'اختصارات لوحة المفاتيح' });
  await expect(sheet).toBeVisible();
  // Indenting moves a row in towards the reading direction: left in Arabic.
  await expect(sheet.getByRole('listitem', { name: /Alt\+Shift\+←$/ }).first()).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('checkbox', { name: new RegExp(SDD) }).click();
  const indent = page.locator('[aria-keyshortcuts="Alt+Shift+ArrowLeft"]');
  const name = await indent.getAttribute('aria-label');
  await indent.hover();
  await expect(page.getByRole('tooltip')).toHaveText(`${name} · Alt+Shift+←`);
  await setLanguage(page.request, 'en');
});

test('Team opens each person’s sheet and each outside party’s page, which lists both sides and the documents shared with them', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/team');
  await expectPage(page, 'People');
  // A person's name opens their facts, and their role and whether they can sign in stand in the row.
  const row = page.getByRole('list', { name: 'Qamar Health Cluster' }).getByRole('listitem').filter({ hasText: 'Khalid Mansour' });
  await expect(row).toContainText(/Procurement manager\s*Can’t sign in yet/);
  await row.getByRole('button', { name: 'Khalid Mansour', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Khalid Mansour' });
  await expect(sheet.getByText('Procurement manager').first()).toBeVisible();
  // Khalid can't sign in yet: the manager may invite them from here, with their address filled in.
  await expect(sheet.getByText('Can’t sign in yet')).toBeVisible();
  await sheet.getByRole('button', { name: 'Invite Khalid Mansour' }).click();
  const invite = page.getByRole('dialog', { name: 'Invite someone' });
  await expect(invite.getByRole('textbox', { name: 'Work email' })).toHaveValue('khalid@qamar-health.example');
  await expect(invite.getByRole('radio', { name: /^Client representative/ })).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // A party has a page of its own: both sides on one line of time, their people and what they can read.
  await page.getByRole('link', { name: 'Open their page: Qamar Health Cluster', exact: true }).click();
  await expect(page).toHaveURL(/\/plan\/team\/[0-9a-f-]+$/);
  await expectPage(page, 'Qamar Health Cluster');
  await expect(heading(page, /^They owe us \w+,\s+we owe them \w+$/)).toBeVisible();
  // The drawing is a list a press away, and a row of it opens its task.
  await page.getByRole('button', { name: 'Show as a list' }).click();
  const list = page.getByRole('dialog', { name: 'Qamar Health Cluster' });
  await expect(list.getByRole('heading', { name: 'We owe them' })).toBeVisible();
  await expect(list.getByRole('list', { name: 'They owe us' }).getByRole('button', { name: /Anonymised test data from the client/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('list', { name: 'Their people' }).getByRole('button', { name: 'Salma Rahman', exact: true })).toBeVisible();
  await expect(page.getByRole('list', { name: 'What they can read' }).getByRole('link', { name: /^Services agreement/ })).toBeVisible();
  // Back returns to Team.
  await page.goBack();
  await expectPage(page, 'People');
});

test('while who was invited is on its way or didn’t load, nobody is said to have no way in, or invited again', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/today');
  const { id } = await trpc<{ id: string }>(page.request, 'invitations.create', { email: 'dana@sarab.example', orgRole: 'member', projectId: DEMO.project, projectRole: 'team' }, 'mutation');
  try {
    const invitations = await answerTo(page, 'invitations.list');
    const failed = page.getByRole('alert').filter({ hasText: 'This didn’t load' });
    const again = () => failed.getByRole('button', { name: 'Try again' }).click();

    // From any page: until the invitations are there, their panel says neither, and says that it is loading.
    invitations.hold();
    await page.reload();
    await expectPage(page, 'Today');
    await page.keyboard.press('Control+k');
    await searchField(page).fill('Dana');
    await page.getByRole('option', { name: /^Dana Yassin/ }).click();
    const sheet = page.getByRole('dialog', { name: 'Dana Yassin' });
    const unsaid = async () => {
      await expect(sheet.getByText('Can’t sign in yet')).toHaveCount(0);
      await expect(sheet.getByRole('button', { name: /^Invite/ })).toHaveCount(0);
    };
    await expect(sheet.getByText('dana@sarab.example')).toBeVisible();
    await expect(sheet.getByRole('img', { name: 'Loading' }).first()).toBeVisible();
    await unsaid();
    // They didn't come: that is said there, with the way to ask again, and the rest of the panel stands.
    invitations.fail();
    await expect(sheet.locator(failed)).toHaveCount(1, { timeout: 20_000 });
    await expect(sheet.getByRole('heading', { name: 'What they owe' })).toBeVisible();
    await expect(sheet.getByRole('button', { name: /^Message to/ })).toBeVisible();
    await unsaid();
    invitations.serve();
    await again();
    await expect(sheet.getByText('Link ready, not sent')).toBeVisible();
    await expect(sheet.getByRole('button', { name: 'Invitation for Dana Yassin' })).toBeVisible();
    await expect(failed).toHaveCount(0);

    // Team keeps to the same: the failure stands where the invitations would, and nothing false beside a name.
    invitations.fail();
    await page.goto('/plan/team');
    await expectPage(page, 'People');
    const row = page.getByRole('list', { name: 'Sarab Systems' }).getByRole('listitem').filter({ hasText: 'Dana Yassin' });
    await expect(failed).toHaveCount(1, { timeout: 20_000 });
    await expect(page.getByRole('heading', { name: 'Invited, not here yet' })).toBeVisible();
    await expect(row).toBeVisible();
    await expect(page.getByText('Can’t sign in yet', { exact: true })).toHaveCount(0);
    // How many have no account is known from the people themselves, whoever was invited.
    await expect(page.getByText(/^\d+\speople\scan’t\ssign\sin\syet$/)).toBeVisible();
    await expect(page.getByRole('main').getByRole('button', { name: /^Invite (?!someone)/ })).toHaveCount(0);
    invitations.serve();
    await again();
    await expect(row).toContainText('Link ready, not sent');
    await expect(page.getByRole('list', { name: 'Qamar Health Cluster' }).getByRole('listitem').filter({ hasText: 'Khalid Mansour' })).toContainText('Can’t sign in yet');
    await expect(failed).toHaveCount(0);
  } finally {
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await trpc(page.request, 'invitations.revoke', { id }, 'mutation');
  }
});

test('who can answer for a lesson is on its way or didn’t load, and never an empty choice', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/today');
  const people = await answerTo(page, 'projects.people');
  people.hold();
  await page.goto('/run/lessons');
  await page.getByRole('button', { name: 'Write a lesson' }).click();
  const panel = page.getByRole('dialog', { name: 'Write a lesson' });
  await panel.getByRole('button', { name: 'What it cost, and more' }).click();
  const faces = panel.getByRole('group', { name: 'Who answers for it' });
  await expect(panel.getByRole('img', { name: 'Loading' })).toBeVisible();
  await expect(faces).toHaveCount(0);
  people.fail();
  const failed = panel.getByRole('alert').filter({ hasText: 'This didn’t load' });
  await expect(failed).toBeVisible({ timeout: 20_000 });
  await expect(faces).toHaveCount(0);
  people.serve();
  await failed.getByRole('button', { name: 'Try again' }).click();
  await expect(faces.getByRole('button', { name: 'Layla Haddad' })).toBeVisible();
  await expect(failed).toHaveCount(0);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('a client representative sees a party’s people on Team but no party page, and is told so at its address', async ({ page }) => {
  await signInAs(page, USERS.salma.email, '/plan/team');
  await expectPage(page, 'People');
  await expect(page.locator('a[href^="/plan/team/"]')).toHaveCount(0);
  await page.getByRole('list', { name: 'Sarab Systems' }).getByRole('button', { name: 'Layla Haddad', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Layla Haddad' });
  await expect(sheet.getByText('Project manager').first()).toBeVisible();
  // A client sees neither what somebody owes nor anyone’s weeks.
  await expect(sheet.getByRole('heading', { name: 'The next eight weeks' })).toHaveCount(0);
  await expect(sheet.getByRole('heading', { name: 'What they owe' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  const parties = await trpc<{ parties: { id: string; kind: string }[] }>(page.request, 'projects.people', { projectId: DEMO.project }, 'query');
  await page.goto(`/plan/team/${parties.parties.find((p) => p.kind === 'client')!.id}`);
  // The page keeps the head of the one it belongs to, and says it under that.
  await expectPage(page, 'People');
  await expect(notShared(page)).toBeVisible();
});

test('what an outside party owes us and what we owe them is one filter of All commitments, and stands on the party’s own page', async ({ page }) => {
  // An address of the view by party there was leads to the table of all of it.
  await signInAs(page, USERS.layla.email, '/run/commitments?view=parties');
  await expect(heading(page, 'All commitments')).toBeVisible();
  const row = (name: string) => page.getByRole('table', { name: 'Commitments, by cause' }).getByRole('row').filter({ has: page.getByRole('rowheader', { name, exact: true }) });
  await page.getByRole('button', { name: 'Filter', exact: true }).click();
  await page.getByRole('dialog', { name: 'Filters' }).getByRole('group', { name: 'Party' }).getByRole('checkbox', { name: 'Qamar Health Cluster' }).click();
  await page.keyboard.press('Escape');
  await expect(row('Anonymised test data from the client')).toContainText('Salma Rahman');
  await expect(row('Solution design accepted')).toContainText('Owed to Qamar Health Cluster');
  // The party's own page has the two sides beside each other, and is reached from People.
  await page.goto('/plan/team');
  await page.getByRole('main').getByRole('link', { name: /Qamar Health Cluster/ }).click();
  await expectPage(page, 'Qamar Health Cluster');
  await expect(page.getByRole('main')).toContainText('Anonymised test data from the client');
  await expect(page.getByRole('main')).toContainText('Solution design accepted');
});

test('the List’s filters combine, live in the address, come back on the next visit and can be saved as a view', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/run/tasks?view=list');
  await expect(heading(page, 'Tasks')).toBeVisible();
  const plan = await planOf(page);
  const yousef = plan.people.find((p) => p.name === USERS.yousef.name)!.id;
  // The words over the list each say how many they leave. The rest stand in one panel.
  const late = page.getByRole('group', { name: 'Show', exact: true }).getByRole('button', { name: /^Late \d+$/ });
  await expect(late).toHaveAccessibleName('Late 5');
  const filter = page.getByRole('main').getByRole('button', { name: /^Filter/ });
  await filter.click();
  const panel = page.getByRole('dialog', { name: 'Which tasks' });
  const group = (name: string) => panel.getByRole('group', { name, exact: true });
  await expect(group('Only those that').getByRole('checkbox')).toHaveCount(3);
  for (const words of [/^hold go-\u2060?live$/, /^wait for other work$/, /^are late or at risk$/]) await expect(group('Only those that').getByRole('checkbox', { name: words })).toBeVisible();

  // Person (several may be chosen) and a word together.
  const his = group('Whose work').getByRole('checkbox', { name: USERS.yousef.name });
  await his.click();
  await expect(his).toBeChecked();
  await expect(page).toHaveURL(new RegExp(`people=${yousef}`));
  await panel.getByRole('button', { name: /^Show \d+ tasks$/ }).click();
  await expect(panel).toHaveCount(0);
  await expect(filter).toBeFocused();
  await expect(page.getByRole('group', { name: 'Whose work' }).getByRole('button', { name: `YK, ${USERS.yousef.name}` })).toHaveAttribute('aria-pressed', 'true');
  await late.click();
  await expect(page).toHaveURL(/filter=late/);
  await expect(page.getByText(SDD).first()).toBeVisible();
  // Every row left is Yousef's and late: the word counts them beside how many it was. On a wide screen the list is a table grouped by phase (UX-48).
  const names = page.getByRole('table', { name: 'Every task, by phase' }).getByRole('checkbox', { name: /^Done: / });
  await expect(names).toHaveCount(1);
  await expect(names).toHaveAccessibleName(`Done: ${SDD}`);
  await expect(late).toHaveAccessibleName('Late 1');

  // A reload keeps the filter; so does coming back to the page without one in the address.
  await page.reload();
  await expect(late).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/today');
  await page.goto('/run/tasks?view=list');
  await expect(late).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/filter=late/);

  // Saved as a view, kept on this device, and shown again with one press.
  await filter.click();
  const save = group('Save this view');
  await save.getByRole('textbox', { name: 'Its name' }).fill('Yousef late');
  await save.getByRole('button', { name: 'Save this view' }).click();
  const view = group('Saved views').getByRole('checkbox', { name: 'Yousef late', exact: true });
  await expect(view).toBeChecked();
  await expect(view).toBeFocused();
  await panel.getByRole('button', { name: 'Show all', exact: true }).click();
  await expect(page).not.toHaveURL(/filter=/);
  if (!(await panel.isVisible())) await filter.click();
  await expect(view).not.toBeChecked();
  await view.click();
  await expect(view).toBeChecked();
  await expect(page).toHaveURL(/filter=late/);
  await expect(page).toHaveURL(new RegExp(`people=${yousef}`));
  await panel.getByRole('button', { name: 'Remove Yousef late', exact: true }).click();
  await expect(group('Saved views')).toHaveCount(0);

  // Nobody assigned: nothing is waiting for someone, which is good news and says so.
  await panel.getByRole('button', { name: 'Show all', exact: true }).click();
  if (!(await panel.isVisible())) await filter.click();
  await group('Whose work').getByRole('checkbox', { name: 'No one yet' }).click();
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  const unassigned = plan.tasks.filter((x) => !x.summary && x.assignees.length === 0).length;
  if (unassigned === 0) await expect(page.getByText('Every task has someone', { exact: true })).toBeVisible();
});

test('the Board stands in rows by person or by phase, and Back returns to the view before', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/run/tasks?view=list');
  await expect(heading(page, 'Tasks')).toBeVisible();
  const views = page.getByRole('group', { name: 'How to see it' });
  await views.getByRole('button', { name: 'Board', exact: true }).click();
  await expect(page).toHaveURL(/view=board/);
  const filter = page.getByRole('main').getByRole('button', { name: /^Filter/ });
  const panel = page.getByRole('dialog', { name: 'Which tasks' });
  await filter.click();
  // The Board's columns are the states, so it is not narrowed by one.
  await expect(panel.getByRole('group', { name: 'Due', exact: true })).toBeVisible();
  await expect(panel.getByRole('group', { name: 'State', exact: true })).toHaveCount(0);
  const rows = panel.getByRole('group', { name: 'The board’s rows' });
  await rows.getByRole('checkbox', { name: 'By person' }).click();
  await expect(page).toHaveURL(/group=person/);
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  const board = page.getByRole('main');
  await expect(board.getByRole('heading', { name: USERS.yousef.name, level: 2 })).toBeVisible();
  await expect(board.getByRole('region', { name: `${USERS.yousef.name}: In progress` })).toContainText(SDD);
  await filter.click();
  await rows.getByRole('checkbox', { name: 'By phase' }).click();
  await expect(page).toHaveURL(/group=phase/);
  await page.keyboard.press('Escape');
  await expect(board.getByRole('region', { name: 'Design: In progress' })).toContainText(SDD);

  // Back goes to the view before, not to the filter before.
  await page.goBack();
  await expect(page).toHaveURL(/view=list/);
  await expect(views.getByRole('button', { name: 'List', exact: true })).toHaveAttribute('aria-pressed', 'true');
  // What both are kept by is in the address of this one too.
  await expect(page).toHaveURL(/view=list&group=phase/);
  await page.goForward();
  await expect(page).toHaveURL(/view=board/);
  await expect(page).toHaveURL(/group=phase/);

  // Forward pressed at once after Back leaves both as they were.
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        addEventListener('popstate', () => setTimeout(() => (history.forward(), done()), 3), { once: true });
        history.back();
      }),
  );
  await expect(views.getByRole('button', { name: 'Board', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(600);
  await expect(page).toHaveURL(/view=board&group=phase/);
});

test('the Commitments list keeps its own filters: they combine, live in the address, and come back on the next visit', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/run/commitments?view=list');
  const table = page.getByRole('table', { name: 'Commitments, by cause' });
  await expect(table).toBeVisible();
  await page.getByRole('button', { name: 'Filter', exact: true }).click();
  const panel = page.getByRole('dialog', { name: 'Filters' });
  await panel.getByRole('group', { name: 'Party' }).getByRole('checkbox', { name: 'Qamar Health Cluster' }).click();
  await panel.getByRole('group', { name: 'Person' }).getByRole('checkbox', { name: 'Salma Rahman' }).click();
  await expect(page).toHaveURL(/party=/);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Filter, 2 on', exact: true })).toBeVisible();
  const rows = table.getByRole('row').filter({ has: page.getByRole('cell') });
  await expect(rows).toHaveCount(2);

  // Tasks keeps its own filter: none was chosen there.
  await page.goto('/run/tasks?view=list');
  await expect(page.getByRole('group', { name: 'Show', exact: true }).getByRole('button', { name: 'Late 5', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await page.goto('/run/commitments?view=list');
  await expect(page.getByRole('button', { name: 'Filter, 2 on', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: new RegExp(BOOKING) })).toHaveCount(0);
  // One press takes them all away again.
  await page.getByRole('button', { name: 'Filter, 2 on', exact: true }).click();
  await panel.getByRole('button', { name: 'Clear filters' }).click();
  await page.keyboard.press('Escape');
  await expect(table.getByRole('button', { name: new RegExp(BOOKING) }).first()).toBeVisible();
});
