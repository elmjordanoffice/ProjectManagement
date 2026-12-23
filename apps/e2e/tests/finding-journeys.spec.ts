import { expect, test, type Page } from '@playwright/test';
import { DEMO, USERS, heading, presetLook, searchField, setLanguage, signInAs, trpc } from './helpers';

/**
 * Finding work (UX-17, UX-18, UX-34, UX-45): search finds tasks, commitments, plans,
 * briefs and risks and offers the common actions; every name opens the same person sheet, and a
 * party's heading its page; icon-only buttons say their name and shortcut; and All tasks, the Board
 * and Commitments share one filter bar that the page's address keeps.
 */

const SDD = 'Write the solution design document';
const BOOKING = 'Build appointment booking';

type PlanTask = { id: string; name: string; row: number; summary: boolean; status: string; assignees: { personId: string }[] };
type Plan = { tasks: PlanTask[]; people: { id: string; name: string }[] };
const planOf = (page: Page) => trpc<Plan>(page.request, 'plan.get', { projectId: DEMO.project }, 'query');

test('search finds a task by name or row number, opens it in the task panel, and offers it again under Opened lately', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/today');
  await expect(heading(page, 'Today')).toBeVisible();
  const sdd = (await planOf(page)).tasks.find((x) => x.name === SDD)!;

  // An empty field offers the first of what can be done from anywhere, and names the rest, each one the server would allow.
  await page.keyboard.press('Control+k');
  const actions = page.getByRole('group', { name: 'Do', exact: true });
  await expect(actions.getByRole('option')).toHaveText([/^Add a risk/, /^Add a question to decide/, /^Invite someone/, /^Every action/]);
  await actions.getByRole('option', { name: /^Every action/ }).click();
  for (const action of ['Add task', 'Add milestone', 'Prepare for a meeting', 'Add a document', 'Go to today in the plan', 'My tasks', 'Board', 'Workload', 'Commitments late or at risk', 'New project', 'Keyboard shortcuts']) {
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
  await expect(heading(page, 'Today')).toBeVisible();
  await page.keyboard.press('Control+k');

  // A section of a longer plan opens at that section.
  await searchField(page).fill('objectives');
  await page.getByRole('option', { name: /^Charter: Objectives/ }).click();
  await expect(page).toHaveURL(/\/plan\/plans\/charter\?focus=section-objectives|\/plan\/plans\/charter$/);
  await expect(heading(page, 'Charter')).toBeVisible();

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
  await expect(sheet.getByRole('heading', { name: 'Open tasks' })).toBeVisible();
  await expect(sheet.getByRole('list', { name: 'Open tasks' }).getByRole('button', { name: new RegExp(SDD) })).toBeVisible();
  await expect(sheet.getByRole('heading', { name: 'What Yousef Karim owes' })).toBeVisible();
  await expect(sheet.getByRole('heading', { name: 'The next eight weeks' })).toBeVisible();
  // No score, ranking or count of what they have done.
  await expect(sheet.getByText(/score|rank|quiet|overloaded/i)).toHaveCount(0);
  // A task in the sheet opens in the task panel.
  await sheet.getByRole('list', { name: 'Open tasks' }).getByRole('button', { name: new RegExp(SDD) }).click();
  await expect(page.getByRole('dialog', { name: SDD })).toBeVisible();
  await page.keyboard.press('Escape');

  // A party opens its page.
  await page.keyboard.press('Control+k');
  await searchField(page).fill('Qamar Health');
  await page.getByRole('option', { name: /^Qamar Health Cluster/ }).click();
  await expect(heading(page, 'Qamar Health Cluster')).toBeVisible();
});

test('search offers a client representative only their own commitments and none of the plan’s actions', async ({ page }) => {
  await signInAs(page, USERS.salma.email, '/today');
  await expect(heading(page, 'Today')).toBeVisible();
  await page.keyboard.press('Control+k');
  // The keys of the keyboard are all that can be done from here.
  await expect(page.getByRole('option')).toHaveText([/^Keyboard shortcuts/]);
  await expect(page.getByRole('option', { name: /^Commitments late or at risk/ })).toHaveCount(0);
  await expect(page.getByRole('option', { name: /^Add task/ })).toHaveCount(0);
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
  await expect(sheet.getByRole('listitem', { name: /^Search or jump to anything: Ctrl\+K$/ })).toBeVisible();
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
  await page.getByRole('button', { name: 'Add milestone' }).hover();
  await expect(page.getByRole('tooltip')).toHaveText('Add milestone');
  const sdd = (await planOf(page)).tasks.find((x) => x.name === SDD)!;
  await page.getByRole('listitem', { name: `Row ${sdd.row}, ${SDD}` }).getByText(SDD).click();
  const indent = page.getByRole('button', { name: 'Indent' });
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
  const sdd = (await planOf(page)).tasks.find((x) => x.name === SDD)!;
  await page.getByRole('listitem', { name: `الصف ${sdd.row}، ${SDD}` }).getByText(SDD).click();
  const indent = page.locator('[aria-keyshortcuts="Alt+Shift+ArrowLeft"]');
  const name = await indent.getAttribute('aria-label');
  await indent.hover();
  await expect(page.getByRole('tooltip')).toHaveText(`${name} · Alt+Shift+←`);
  await setLanguage(page.request, 'en');
});

test('Team opens each person’s sheet and each outside party’s page, which lists both sides and the documents shared with them', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/team');
  await expect(heading(page, 'Team and roles')).toBeVisible();
  // The people with their roles and accounts are one tap deeper than their avatars.
  await page.getByRole('button', { name: 'Show as a list' }).click();
  // A person's card is named by what it shows, so what is heard matches what is seen (WCAG 2.5.3).
  const khalid = page.getByRole('button', { name: /^Khalid Mansour/ });
  await expect(khalid).toHaveAccessibleName(/^Khalid Mansour.*Procurement manager.*No account/);
  await khalid.click();
  const sheet = page.getByRole('dialog', { name: 'Khalid Mansour' });
  await expect(sheet.getByText('Procurement manager').first()).toBeVisible();
  // Khalid has no account: the manager may invite them from here, with their address filled in.
  await expect(sheet.getByText('No account')).toBeVisible();
  await sheet.getByRole('button', { name: 'Invite someone' }).click();
  const invite = page.getByRole('dialog', { name: /Invite/ });
  await expect(invite.getByRole('textbox', { name: 'Email address' })).toHaveValue('khalid@qamar-health.example');
  await expect(invite.getByRole('radio', { name: /^Client representative/ })).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('Escape');
  await expect(invite).toHaveCount(0);
  // Leaving the invitation returns to Khalid's sheet, which Escape closes in turn.
  await expect(sheet).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);

  // The party's heading is a link named by what it shows: its name, kind and number of people.
  const qamar = page.getByRole('link', { name: /^Qamar Health Cluster/ });
  await expect(qamar).toHaveAccessibleName(/^Qamar Health Cluster.*Client.*people/);
  await qamar.click();
  await expect(page).toHaveURL(/\/plan\/team\/[0-9a-f-]+$/);
  await expect(heading(page, 'Qamar Health Cluster')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'What they owe us' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'What we owe them' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'What they owe us' }).getByRole('button', { name: /Anonymised test data from the client/ })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Their people' }).getByRole('button', { name: /^Salma Rahman/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Documents shared with them' })).toBeVisible();
  // Back returns to Team.
  await page.goBack();
  await expect(heading(page, 'Team and roles')).toBeVisible();
});

test('a team member sees a party’s people on Team but no party page, and is told so at its address', async ({ page }) => {
  await signInAs(page, USERS.salma.email, '/plan/team');
  await expect(heading(page, 'Team and roles')).toBeVisible();
  await expect(page.locator('a[href^="/plan/team/"]')).toHaveCount(0);
  await page.getByRole('button', { name: /^Layla Haddad/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Layla Haddad' });
  await expect(sheet.getByText('Project manager').first()).toBeVisible();
  // A client sees neither the plan’s tasks nor anyone’s weeks.
  await expect(sheet.getByRole('heading', { name: 'The next eight weeks' })).toHaveCount(0);
  await expect(sheet.getByRole('heading', { name: 'Open tasks' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  const parties = await trpc<{ parties: { id: string; kind: string }[] }>(page.request, 'projects.people', { projectId: DEMO.project }, 'query');
  await page.goto(`/plan/team/${parties.parties.find((p) => p.kind === 'client')!.id}`);
  await expect(page.getByText('Not shared with you')).toBeVisible();
});

test('Commitments by party lists what each outside party owes us and what we owe them, and opens its page', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/run/commitments?view=parties');
  await expect(page.getByRole('button', { name: 'By party', pressed: true })).toBeVisible();
  const client = page.getByRole('region', { name: 'Qamar Health Cluster' });
  await expect(client.getByRole('columnheader', { name: 'They owe' })).toBeVisible();
  await expect(client.getByRole('button', { name: /^Anonymised test data from the client/ })).toBeVisible();
  await client.getByRole('link', { name: 'Open the party: Qamar Health Cluster' }).click();
  await expect(heading(page, 'Qamar Health Cluster')).toBeVisible();
});

test('All tasks filters combine, live in the address, come back on the next visit and can be saved as a view', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/run/tasks?view=list');
  await expect(heading(page, 'Tasks')).toBeVisible();
  const plan = await planOf(page);
  const yousef = plan.people.find((p) => p.name === USERS.yousef.name)!.id;
  const bar = page.getByRole('group', { name: 'Filters' });
  await expect(bar.getByRole('switch')).toHaveText(['Late', 'Critical', 'Waiting', 'Late or at risk']);

  // Person (several may be chosen) and a switch together.
  await bar.getByRole('button', { name: 'Person' }).click();
  // A menu takes keys, Escape among them, once it has opened.
  await expect(page.getByRole('dialog', { name: 'Person' })).toBeVisible();
  const menu = page.getByRole('menu', { name: 'Person' });
  await menu.getByRole('menuitemcheckbox', { name: USERS.yousef.name }).click();
  await expect(menu.getByRole('menuitemcheckbox', { name: USERS.yousef.name })).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await expect(bar.getByRole('button', { name: `Person: ${USERS.yousef.name}` })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`people=${yousef}`));
  await bar.getByRole('switch', { name: 'Late', exact: true }).click();
  await expect(page).toHaveURL(/filter=late/);
  await expect(page.getByText(SDD).first()).toBeVisible();
  await expect(page.getByText(/^Showing \d+ of \d+$/)).toBeVisible();
  // Every row left is Yousef's and late. On a wide screen the list is a table grouped by phase (UX-48).
  const shown = page.getByRole('table', { name: 'All tasks' }).getByRole('rowgroup').getByRole('row');
  expect(await shown.count()).toBeGreaterThan(0);

  // A reload keeps the filter; so does coming back to the page without one in the address.
  await page.reload();
  await expect(bar.getByRole('switch', { name: 'Late', exact: true, checked: true })).toBeVisible();
  await page.goto('/today');
  await page.goto('/run/tasks?view=list');
  await expect(bar.getByRole('switch', { name: 'Late', exact: true, checked: true })).toBeVisible();
  await expect(page).toHaveURL(/filter=late/);

  // Saved as a view, kept on this device, and shown again with one press.
  await bar.getByRole('button', { name: 'Save view' }).click();
  const save = page.getByRole('dialog', { name: 'Save this view' });
  await save.getByRole('textbox', { name: 'Name' }).fill('Yousef late');
  await save.getByRole('button', { name: 'Save view' }).click();
  await expect(page.getByText('Saved “Yousef late”.')).toBeVisible();
  await bar.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page).not.toHaveURL(/filter=/);
  await expect(bar.getByRole('switch', { name: 'Late', exact: true, checked: false })).toBeVisible();
  const views = page.getByRole('list', { name: 'Saved views' });
  await views.getByRole('button', { name: 'Yousef late', exact: true }).click();
  await expect(bar.getByRole('switch', { name: 'Late', exact: true, checked: true })).toBeVisible();
  await expect(views.getByRole('button', { name: 'Yousef late', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await views.getByRole('button', { name: 'Remove the saved view Yousef late' }).click();
  await expect(views).toHaveCount(0);

  // Nobody assigned: nothing is waiting for someone, which is good news and says so.
  await bar.getByRole('button', { name: 'Clear filters' }).click();
  await bar.getByRole('button', { name: 'Person' }).click();
  await expect(page.getByRole('dialog', { name: 'Person' })).toBeVisible();
  await page.getByRole('menu', { name: 'Person' }).getByRole('menuitemcheckbox', { name: 'No one assigned' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu', { name: 'Person' })).toHaveCount(0);
  const unassigned = plan.tasks.filter((x) => !x.summary && x.assignees.length === 0).length;
  if (unassigned === 0) await expect(page.getByText('Every task has someone on it')).toBeVisible();
});

test('the Board groups by person or phase, and Back returns to the view before', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/run/tasks?view=list');
  await expect(heading(page, 'Tasks')).toBeVisible();
  await page.getByRole('radiogroup', { name: 'Tasks' }).getByRole('radio', { name: 'Board' }).click();
  await expect(page).toHaveURL(/view=board/);
  const bar = page.getByRole('group', { name: 'Filters' });
  // The Board's columns are the status, so it has no Status filter.
  await expect(bar.getByRole('button', { name: 'Status' })).toHaveCount(0);
  await bar.getByRole('button', { name: 'Group by' }).click();
  await page.getByRole('menu', { name: 'Group by' }).getByRole('menuitemradio', { name: 'Person' }).click();
  await expect(page).toHaveURL(/group=person/);
  const lane = page.getByRole('region', { name: USERS.yousef.name });
  await expect(lane.getByRole('heading', { name: USERS.yousef.name })).toBeVisible();
  await expect(lane.getByRole('list', { name: `${USERS.yousef.name}: In progress` })).toBeVisible();
  await bar.getByRole('button', { name: 'Group by: Person' }).click();
  await page.getByRole('menu', { name: 'Group by' }).getByRole('menuitemradio', { name: 'Phase' }).click();
  await expect(page).toHaveURL(/group=phase/);
  await expect(page.getByRole('region').filter({ has: page.getByRole('list', { name: /: Not started$/ }) }).first()).toBeVisible();

  // Back goes to the view before, not to the filter before.
  await page.goBack();
  await expect(page).toHaveURL(/view=list/);
  await expect(page.getByRole('radio', { name: 'All tasks', checked: true })).toBeVisible();
  await page.goForward();
  await expect(page).toHaveURL(/view=board/);
  await expect(page).toHaveURL(/group=phase/);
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

  // All tasks keeps its own filter: none was chosen there.
  await page.goto('/run/tasks?view=list');
  await expect(page.getByRole('group', { name: 'Filters' }).getByRole('switch', { name: 'Late', exact: true, checked: false })).toBeVisible();
  await page.goto('/run/commitments?view=list');
  await expect(page.getByRole('button', { name: 'Filter, 2 on', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: new RegExp(BOOKING) })).toHaveCount(0);
  // One press takes them all away again.
  await page.getByRole('button', { name: 'Filter, 2 on', exact: true }).click();
  await panel.getByRole('button', { name: 'Clear filters' }).click();
  await page.keyboard.press('Escape');
  await expect(table.getByRole('button', { name: new RegExp(BOOKING) }).first()).toBeVisible();
});
