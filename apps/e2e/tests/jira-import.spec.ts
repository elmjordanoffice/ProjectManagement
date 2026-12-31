import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ar, en, jiraLeftOutText, sprintPageWords, type Messages } from '@almodeer/i18n';
import { resetDatabase } from '../global-setup';
import { drawn, expectAccessible, fromMenu, presetLook, signInAs, trpc, USERS } from './helpers';
import { onProject } from './new-projects';
import { moveDay, playWadiGhaim, wadiGhaimId } from './wadi-ghaim';
import { E2E_DB } from '../server-env';

type Client = { connect(): Promise<void>; query(text: string, params?: readonly unknown[]): Promise<{ rows: Record<string, unknown>[] }>; end(): Promise<void> };
const pg = createRequire(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../packages/db/package.json'))('pg') as { Client: new (o: { connectionString: string }) => Client };

/**
 * Every row of the plan with its parent's name, read as the tables' owner (it only reads): the Schedule
 * shows a row only under rows it shows, and a story waiting in the backlog has no dates there, so plan.get
 * leaves it and its sub-tasks out.
 */
async function rowsOf(projectId: string): Promise<{ id: string; name: string; parent: string | null }[]> {
  const c = new pg.Client({ connectionString: `postgres://almodeer_owner:almodeer_owner@${process.env.PG_HOST ?? 'localhost:5432'}/${E2E_DB}` });
  await c.connect();
  try {
    return (await c.query('select t.id, t.name, p.name as parent from plan_task t left join plan_task p on p.id = t.parent_id where t.project_id = $1', [projectId])).rows as {
      id: string;
      name: string;
      parent: string | null;
    }[];
  } finally {
    await c.end();
  }
}

/**
 * Step 3f-b's Jira import (docs/delivery-and-agile.md sections 16 and 22.3), on Wadi Ghaim refill app as
 * its fixture plays it to Wednesday 10 March 2027, with the HAND-WRITTEN Jira fixtures of
 * fixtures/jira: the accessibility of the import sheet in both languages and appearances and on a
 * phone; F14, the CSV, previewed, matched, imported, undone and imported again; and F15, the XML, on
 * the database as it stood before F14, giving the same items, parents, estimates, links and order.
 * Each part makes the database afresh and plays the fixture before it starts.
 */
test.describe.configure({ mode: 'serial' });

const here = path.dirname(fileURLToPath(import.meta.url));
const CSV = path.resolve(here, '../fixtures/jira/wadi-ghaim-jira.csv');
const XML = path.resolve(here, '../fixtures/jira/wadi-ghaim-jira.xml');
const PHONE = { width: 390, height: 844 };
let project = '';

/** The imported items in the backlog's order, as both fixtures give them: name, epic, estimate and owner. */
const ITEMS: [string, string | null, number | null, string[]][] = [
  ['Earn points on every refill', 'Loyalty points', 5, ['Tariq Habib']],
  ['See the points balance on the home screen', 'Loyalty points', 3, ['Dana Yassin']],
  ['Spend points at the counter', 'Loyalty points', 8, ['Sami Odeh']],
  ['Points expire a year after they are earned', 'Loyalty points', 2, []],
  ['Show the points earned on the receipt', 'Loyalty points', 0.5, ['Lina Farouk']],
  ['Remind me before a refill runs out', 'Reminders', 5, ['Dana Yassin']],
  ['Turn reminders off for one medicine', 'Reminders', 2, []],
  ['Choose the time of day for reminders', 'Reminders', 3, []],
  ['Remind a family member of their refill', 'Reminders', 3, []],
  ['Reminders in Arabic and English', 'Reminders', 2, ['Yousef Karim']],
  ['Find the nearest open branch', 'Branch finder', 5, ['Tariq Habib']],
  ['Filter branches by opening hours', 'Branch finder', 3, []],
  ['Get directions to a branch', 'Branch finder', 5, []],
  ['See which branches have a medicine in stock', 'Branch finder', 8, []],
  ['Call a branch from the app', 'Branch finder', 1, ['Sami Odeh']],
  ['Points counted twice after a refill is cancelled', 'Loyalty points', 2, ['Lina Farouk']],
  ['A reminder arrives a day late after the clocks change', 'Reminders', 1, []],
  ['The map shows a closed branch as open', 'Branch finder', 2, ['Sami Odeh']],
  ['The points balance shows Latin digits in Arabic', null, 1, []],
];
const NAMES = new Set(ITEMS.map((i) => i[0]));
/** The two sub-tasks, each under its story, and the one link: getting directions waits for finding the branch. */
const SUBTASKS: [string, string][] = [
  ['Write the counter staff’s guide to spending points', 'Spend points at the counter'],
  ['Check the receipt printer’s width', 'Show the points earned on the receipt'],
];

type BacklogPage = { groups: { current: { items: { name: string }[] } | null; notInSprint: Row[]; done: Row[] } };
type Row = { name: string; rank: string; epic: { name: string } | null; estimate: number | null; owners: string[]; sprint: unknown };
type PlanPage = { tasks: { id: string; parentId: string | null; name: string }[]; links: { predecessorId: string; successorId: string }[] };

/** What the import brought into the project, read through the routes as Layla. */
async function importedFrom(page: Page) {
  const backlog = await trpc<BacklogPage>(page.request, 'backlog.page', { projectId: project }, 'query');
  const rows = [...backlog.groups.notInSprint, ...backlog.groups.done].filter((r) => NAMES.has(r.name)).sort((a, b) => (a.rank < b.rank ? -1 : 1));
  const plan = await trpc<PlanPage>(page.request, 'plan.get', { projectId: project }, 'query');
  const rows0 = await rowsOf(project);
  const name = new Map(rows0.map((t) => [t.id, t.name]));
  return {
    items: rows.map((r): [string, string | null, number | null, string[]] => [r.name, r.epic?.name ?? null, r.estimate, r.owners]),
    inSprint: rows.filter((r) => r.sprint !== null).length,
    lastNotDone: backlog.groups.notInSprint.slice(-3).map((r) => r.name),
    subtasks: SUBTASKS.map(([child]) => [child, rows0.find((t) => t.name === child)?.parent ?? null]),
    links: plan.links.map((l) => [name.get(l.predecessorId), name.get(l.successorId)]).filter(([a, b]) => NAMES.has(a ?? '') || NAMES.has(b ?? '')),
  };
}

/** A new browser signed in as someone, on Wadi Ghaim refill app, opened at a path. */
async function open(browser: Browser, who: keyof typeof USERS, at: string, opts: { phone?: boolean; look?: ['en' | 'ar', 'light' | 'dark'] } = {}): Promise<Page> {
  const look = opts.look ?? ['en', 'light'];
  const ctx = await browser.newContext({ viewport: opts.phone ? PHONE : { width: 1440, height: 900 }, hasTouch: !!opts.phone, colorScheme: look[1], reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await presetLook(page, look[0], look[1]);
  await onProject(page, project);
  await signInAs(page, USERS[who].email, at);
  return page;
}

/** The database made afresh, with Wadi Ghaim refill app played to 10 March 2027. */
async function fresh(browser: Browser): Promise<void> {
  resetDatabase();
  playWadiGhaim();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.layla.email, null);
  project = (await wadiGhaimId(page.request))!;
  await moveDay(page.request, '2027-03-10');
  await ctx.close();
}

/** Opens Plan → Backlog's "⋯", then "Import from Jira", and chooses a file; returns the sheet once its preview shows. */
async function chooseFile(page: Page, file: string, m: Messages = en): Promise<Locator> {
  await expect(page.getByTestId('backlog-list')).toBeVisible();
  const w = sprintPageWords(m === ar ? 'ar' : 'en', '2027-03-10');
  await page.getByRole('main').getByRole('button', { name: w.more, exact: true }).click();
  await fromMenu(page.getByRole('menuitem', { name: w.backlog.menu.jira }));
  const sheet = page.getByRole('dialog', { name: m.jira.title });
  await expect(sheet.getByText(m.jira.body)).toBeVisible();
  const chooser = page.waitForEvent('filechooser');
  await sheet.getByRole('button', { name: m.jira.choose }).click();
  await (await chooser).setFiles(file);
  await expect(sheet.getByTestId('jira-preview')).toBeVisible();
  return sheet;
}

/** Chooses from one of the preview's rows, as a menu on a desktop and an action sheet on a phone. */
async function choose(page: Page, sheet: Locator, row: string, option: string): Promise<void> {
  await sheet.getByRole('button', { name: row }).click();
  await fromMenu(page.getByRole('menuitemradio', { name: option }));
}

/** F14's choices: Waiting for client into In progress, and 2.1 left without a release. */
async function matchAsF14(page: Page, sheet: Locator, m: Messages = en): Promise<void> {
  await choose(page, sheet, `${m.jira.chooseColumn}: Waiting for client`, m.agile.board.columns.in_progress);
  await choose(page, sheet, `${m.jira.chooseRelease}: 2.1`, m.jira.leaveWithout);
}

test.describe('the import sheet', () => {
  test.beforeAll(async ({ browser }) => {
    test.setTimeout(300_000);
    await fresh(browser);
  });

  test('passes the accessibility checks in both languages and appearances, with a choice open, and as a full page on a phone', async ({ browser }) => {
    test.setTimeout(600_000);
    for (const look of [['en', 'light'], ['ar', 'dark'], ['en', 'dark'], ['ar', 'light']] as const) {
      const m = look[0] === 'ar' ? ar : en;
      const page = await open(browser, 'layla', '/plan/backlog', { look: [look[0], look[1]] });
      const sheet = await chooseFile(page, CSV, m);
      await expectAccessible(page);
      await sheet.getByRole('button', { name: `${m.jira.chooseColumn}: Waiting for client` }).click();
      await expect(page.getByRole('menuitemradio', { name: m.agile.board.columns.in_progress })).toBeVisible();
      await expectAccessible(page);
      await page.keyboard.press('Escape');
      await page.context().close();
    }
    const phone = await open(browser, 'layla', '/plan/backlog', { phone: true });
    const sheet = await chooseFile(phone, CSV);
    // Its panel takes what every panel that is filled in takes of a phone, down to the window's foot, and its main action waits there, shown before every choice is made.
    const box = (await sheet.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(PHONE.height * 0.87);
    expect(Math.round(box.y + box.height)).toBeGreaterThanOrEqual(PHONE.height);
    await expect(sheet.getByRole('button', { name: 'Import 24 issues' })).toBeDisabled();
    await expectAccessible(phone);
    await matchAsF14(phone, sheet);
    const main = sheet.getByRole('button', { name: 'Import 24 issues' });
    await expect(main).toBeVisible();
    // In the sheet's foot, under the preview, with Cancel beneath it; Choose another file sits by the file's name.
    const at = (await main.boundingBox())!;
    expect(at.y).toBeGreaterThan(PHONE.height - 240);
    expect(at.y + at.height).toBeLessThanOrEqual(PHONE.height);
    await expectAccessible(phone);
    await phone.context().close();
  });

  test('is offered to the managers only', async ({ browser }) => {
    for (const who of ['yousef', 'lina', 'omar'] as const) {
      const page = await open(browser, who, '/plan/backlog');
      await expect(page.getByTestId('backlog-list')).toBeVisible();
      // The sponsor's More holds the export alone, a team member's a bug to add.
      await page.getByRole('main').getByRole('button', { name: 'More', exact: true }).click();
      await expect(page.getByRole('menuitem').first()).toBeVisible();
      await expect(page.getByRole('menuitem', { name: 'Import from Jira' })).toHaveCount(0);
      await page.context().close();
    }
    const hana = await open(browser, 'hana', '/plan/backlog');
    await hana.getByRole('main').getByRole('button', { name: 'More', exact: true }).click();
    await expect(hana.getByRole('menuitem', { name: 'Import from Jira' })).toBeVisible();
    await hana.context().close();
  });
});

test.describe('F14 and F15', () => {
  test.beforeAll(async ({ browser }) => {
    test.setTimeout(300_000);
    await fresh(browser);
  });

  test('F14: Layla imports the Jira CSV: the preview asks for Waiting for client’s column, then 24 items land at the foot of the backlog; undo takes them out; a second import adds nothing', async ({ browser }) => {
    test.setTimeout(300_000);
    const page = await open(browser, 'layla', '/plan/backlog');
    const currentBefore = (await trpc<BacklogPage>(page.request, 'backlog.page', { projectId: project }, 'query')).groups.current!.items.map((i) => i.name);
    const sheet = await chooseFile(page, CSV);

    // The preview of section 16.3, before anything is written.
    await expect(sheet.getByText('Found in wadi-ghaim-jira.csv')).toBeVisible();
    await expect(sheet.getByTestId('jira-found')).toHaveText(drawn('24 issues: 3 epics, 15 stories, 4 bugs and 2 sub-tasks.'));
    await expect(sheet.getByTestId('jira-not-in-team')).toHaveText('Not on the team: Nadia Haroun. Their items come in unassigned.');
    await expect(sheet.getByTestId('jira-left-out')).toHaveText('12 comments, 3 attachments and 40 labels are not brought in.');
    await expect(sheet.getByText('WGA Sprint 7 and WGA Sprint 8', { exact: true })).toBeVisible();
    const receipt = sheet.getByTestId('jira-item').filter({ hasText: 'Show the points earned on the receipt' });
    await expect(receipt).toContainText('0.5 points');
    // Each status but one matched by name; Waiting for client waits for a column, so importing is not offered yet.
    await expect(sheet.getByRole('button', { name: 'Column for “To Do”: To do' })).toBeVisible();
    // What is left to choose, each part a link to its row; "Import 24 issues" is shown, and waits.
    await expect(sheet.getByTestId('jira-choose-first')).toContainText('2 choices left: 1 status and 1 fix version.');
    await expect(sheet.getByRole('button', { name: 'Import 24 issues' })).toBeDisabled();
    await sheet.getByRole('button', { name: 'Go to: 1 fix version' }).click();
    await expect(sheet.getByRole('button', { name: 'Choose a release: 2.1' })).toBeFocused();
    await expect(sheet.getByRole('button', { name: 'Choose another file' })).toBeVisible();
    await choose(page, sheet, 'Choose a column: Waiting for client', 'In progress');
    await expect(sheet.getByRole('button', { name: 'Column for “Waiting for client”: In progress' })).toBeVisible();
    await expect(sheet.getByTestId('jira-choose-first')).toContainText('1 choice left: 1 fix version.');
    await expect(sheet.getByRole('button', { name: 'Import 24 issues' })).toBeDisabled();
    // 2.1 is left without a release, so no forecast moves.
    await choose(page, sheet, 'Choose a release: 2.1', 'Leave without a release');
    await expect(sheet.getByTestId('jira-choose-first')).toHaveCount(0);
    await sheet.getByRole('button', { name: 'Import 24 issues' }).click();
    // A banner says what came in and offers its undo until it is dismissed; each imported row says it is from Jira.
    await expect(page.getByTestId('jira-banner')).toContainText('24 issues imported from Jira.');
    await expect(sheet).toBeHidden();
    await expect(page.getByText(drawn('From Jira, WGA-6'), { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByTestId('jira-banner')).toContainText('24 issues imported from Jira.');

    // The items, at the foot of the backlog in Jira's order, outside any sprint; the sprint holds what it held.
    const after = await importedFrom(page);
    expect(after.items).toEqual(ITEMS);
    expect(after.inSprint).toBe(0);
    expect(after.lastNotDone).toEqual(['A reminder arrives a day late after the clocks change', 'The map shows a closed branch as open', 'The points balance shows Latin digits in Arabic']);
    expect(after.subtasks).toEqual(SUBTASKS);
    expect(after.links).toEqual([['Find the nearest open branch', 'Get directions to a branch']]);
    expect((await trpc<BacklogPage>(page.request, 'backlog.page', { projectId: project }, 'query')).groups.current!.items.map((i) => i.name)).toEqual(currentBefore);
    await expect(page.getByText('The points balance shows Latin digits in Arabic', { exact: true })).toBeVisible();

    // Its history keeps Jira's sprints. The line's first button is its estimate, which bears its name too.
    await page.getByRole('button', { name: /^Spend points at the counter/ }).click();
    const item = page.getByRole('dialog', { name: 'Spend points at the counter' });
    await expect(item.getByTestId('jira-history')).toContainText('In Jira: WGA Sprint 7 and WGA Sprint 8');
    await item.getByRole('button', { name: 'Close' }).first().click();
    await expect(item).toBeHidden();

    // One undo takes the import back out.
    await page.getByTestId('jira-banner').getByRole('button', { name: 'Undo' }).click();
    // Seen on the page, and told to who listens.
    await expect(page.getByRole('region', { name: 'Backlog' }).getByText('The import is undone.')).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'The import is undone.' })).toHaveCount(1);
    expect((await importedFrom(page)).items).toEqual([]);

    // Importing again brings them back; importing once more adds nothing.
    let again = await chooseFile(page, CSV);
    await matchAsF14(page, again);
    await again.getByRole('button', { name: 'Import 24 issues' }).click();
    await expect(page.getByTestId('jira-banner')).toContainText('24 issues imported from Jira.');
    expect((await importedFrom(page)).items).toEqual(ITEMS);
    again = await chooseFile(page, CSV);
    await expect(again.getByTestId('jira-already-here')).toHaveText('24 issues are already here.');
    await expect(again.getByRole('button', { name: /^Import \d+ issues?$/ })).toHaveCount(0);
    await again.getByRole('button', { name: 'Close' }).last().click();
    await expect(again).toBeHidden();
    // Dismissed, the banner stays away, after a reload too.
    await page.getByTestId('jira-banner').getByRole('button', { name: 'Dismiss' }).click();
    await expect(page.getByTestId('jira-banner')).toHaveCount(0);
    await page.reload();
    await expect(page.getByTestId('backlog-list')).toBeVisible();
    await expect(page.getByTestId('jira-banner')).toHaveCount(0);
    expect((await importedFrom(page)).items).toEqual(ITEMS);
    await page.context().close();
  });

  test('F15: on the database as it stood before F14, the Jira XML gives the same items, parents, estimates, links and order', async ({ browser }) => {
    test.setTimeout(400_000);
    await fresh(browser);
    const page = await open(browser, 'layla', '/plan/backlog');
    expect((await importedFrom(page)).items).toEqual([]);
    const sheet = await chooseFile(page, XML);
    await expect(sheet.getByText('Found in wadi-ghaim-jira.xml')).toBeVisible();
    await expect(sheet.getByTestId('jira-found')).toHaveText(drawn('24 issues: 3 epics, 15 stories, 4 bugs and 2 sub-tasks.'));
    await expect(sheet.getByTestId('jira-left-out')).toHaveText(jiraLeftOutText('en', { comments: 12, attachments: 3, labels: 40, components: 0, priorities: 0, timeTracking: 0, watchers: 0 }));
    await matchAsF14(page, sheet);
    await sheet.getByRole('button', { name: 'Import 24 issues' }).click();
    await expect(page.getByTestId('jira-banner')).toContainText('24 issues imported from Jira.');
    const after = await importedFrom(page);
    expect(after.items).toEqual(ITEMS);
    expect(after.inSprint).toBe(0);
    expect(after.subtasks).toEqual(SUBTASKS);
    expect(after.links).toEqual([['Find the nearest open branch', 'Get directions to a branch']]);
    // And the CSV's issues are now here too: they are the same keys.
    const again = await chooseFile(page, CSV);
    await expect(again.getByTestId('jira-already-here')).toHaveText('24 issues are already here.');
    await page.context().close();
  });
});
