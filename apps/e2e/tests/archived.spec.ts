import { readFileSync } from 'node:fs';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { drawn, expectAccessible, mainNav, presetLook, projectButton, searchField, signInAs, trpc, trpcRefusal, USERS } from './helpers';
import { onProject } from './new-projects';
import { ensureKnowledge } from './knowledge-fixture';
import { qamarLabId } from './qamar-lab';
import { moveDay } from './wadi-ghaim';

/**
 * Step 3h-a's journeys of an archived project (docs/knowledge-and-archive.md section 21.3), on Qamar lab
 * results app as archive.spec.ts leaves it, on the same database:
 *
 * - H8: Hana archives QLR from the archive check: the banner in every space and no main action; Today
 *   says nothing needs anyone; Salma's project list holds no QLR.
 * - H9: Yousef and Omar read QLR read-only; the user guide still previews; a direct write as Hana is
 *   refused; QLR sits under Finished in the project’s menu; Yousef's search for "released", with
 *   "All my projects", finds the user guide under QLR, marked Archived.
 * - H10: Hana restores QLR with a reason, Salma not ticked; Hana adds a tag; Salma still has no QLR;
 *   Hana archives it again, and the history keeps both.
 * - H11: Hana exports QLR's archive in English and in Arabic; each holds the index naming 19 items;
 *   Yousef is offered no export, and a direct call is refused.
 */
// A journey goes through several people's pages: two minutes for the whole of it. Each check keeps its own ten seconds.
test.describe.configure({ mode: 'serial', timeout: 120_000 });

let QLR = '';

async function open(browser: Browser, who: keyof typeof USERS, at: string, look: ['en' | 'ar', 'light' | 'dark'] = ['en', 'light']): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', colorScheme: look[1] });
  const page = await ctx.newPage();
  await presetLook(page, look[0], look[1]);
  await onProject(page, QLR);
  await signInAs(page, USERS[who].email, at);
  return page;
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(300_000);
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.hana.email, null);
  QLR = await ensureKnowledge(page.request);
  await moveDay(page.request, '2027-03-10');
  await ctx.close();
});

test('H8: Hana archives QLR: every space says so, offers no main action, and Salma loses it', async ({ browser }) => {
  const page = await open(browser, 'hana', '/report/stages/archive');
  await page.getByRole('button', { name: 'Archive the project' }).click();
  const sheet = page.getByRole('dialog', { name: 'Archive the project' });
  const guest = sheet.getByRole('list', { name: 'Who loses access' }).getByRole('listitem');
  await expect(guest).toHaveCount(1);
  await expect(guest).toContainText('Salma Rahman');
  await expect(guest).toContainText('Qamar Health Cluster');
  await expectAccessible(page);
  await sheet.getByRole('button', { name: 'Archive it' }).click();
  const banner = drawn('Read-only. Archived on 10 March 2027 · Hana Aziz.');
  await expect(page.getByText(banner)).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Archived on 10 March' })).toBeVisible();
  for (const at of ['/today', '/plan/documents', '/run/tasks', '/report']) {
    await page.goto(at);
    await expect(page.getByText(banner)).toBeVisible();
    // The line stands still: bringing the page's last thing into view scrolls the page under it, and nothing else.
    await page.getByRole('main').evaluate((main) => [...main.querySelectorAll('a, button')].at(-1)?.scrollIntoView({ block: 'center' }));
    await expect(page.getByText(banner)).toBeInViewport({ ratio: 1 });
  }
  await page.goto('/plan/documents');
  await expect(page.getByRole('button', { name: 'Add a file' })).toHaveCount(0);
  await page.goto('/today');
  await expect(page.getByRole('heading', { level: 1, name: 'Nothing needs you today', exact: true })).toBeVisible();
  // Nothing here needs anyone, so nothing is counted and nothing is asked.
  await expect(mainNav(page).getByRole('link', { name: 'Today', exact: true })).toBeVisible();
  await expect(page.getByRole('main').getByRole('link', { name: 'Read the archive' })).toBeVisible();
  await expectAccessible(page);
  const salma = await (await browser.newContext()).newPage();
  await signInAs(salma, USERS.salma.email, null);
  expect(await qamarLabId(salma.request)).toBeNull();
});

test('H9: Yousef and Omar read QLR read-only; a direct write is refused; QLR sits under Finished in the project’s menu, and is marked in search', async ({ browser }) => {
  for (const who of ['yousef', 'omar'] as const) {
    const page = await open(browser, who, '/plan/documents');
    await expect(page.getByRole('heading', { level: 1, name: /^\d+ files you can open$/ })).toBeVisible();
    // Whoever leaves the page finds it again in the list of Plan.
    await expect(page.getByRole('navigation').getByRole('link', { name: 'Documents', exact: true }).first()).toHaveAttribute('aria-current', 'page');
    await page.getByRole('listitem').getByRole('link', { name: /^User guide/ }).first().click();
    await expect(page.getByRole('img', { name: /^\u2068?User guide\u2069?, page 1 of 6$/ })).toBeVisible();
    await page.context().close();
  }
  // Gate item 9: Yousef's search for "released", with "All my projects", finds the user guide under QLR, marked Archived.
  const yousef = await open(browser, 'yousef', '/today');
  await expect(yousef.getByRole('heading', { level: 1, name: 'Nothing needs you today', exact: true })).toBeVisible();
  await yousef.keyboard.press('Control+k');
  const field = searchField(yousef);
  await expect(field).toBeVisible();
  await yousef.getByRole('button', { name: 'All my projects', exact: true }).click();
  await field.fill('released');
  // Archived projects' results come after the active ones': the Qamar patient portal's passages on "release" are the two shown.
  await yousef.getByRole('group', { name: 'In the documents' }).getByRole('option', { name: /^\d+ more passages?$/ }).click();
  const guide = yousef.getByRole('option').filter({ hasText: 'Results are released after the doctor reviews them.' }).filter({ hasText: 'User guide' });
  await expect(guide.first()).toContainText('Qamar lab results app · Archived');
  await expectAccessible(yousef);
  await yousef.context().close();
  const hana = await open(browser, 'hana', '/plan/documents');
  const refusal = await trpcRefusal(hana.request, 'plan.addTask', { projectId: QLR, name: 'One more' }, 'mutation');
  expect(refusal.message).toBe('projectArchived');
  // QLR sits under Finished, folded until opened.
  await projectButton(hana, 'Qamar lab results app').click();
  await hana.getByRole('menuitem', { name: /^Finished/ }).click();
  // And nothing of its go-live: the contract's date alone would read as the day it went live, which was 28 October.
  await expect(hana.getByRole('menuitemradio', { name: /^Qamar lab results app, Archived on 10 March 2027$/ })).toBeVisible();
});

test('H10: Hana restores QLR with a reason, Salma unticked, adds a tag, and archives it again', async ({ browser }) => {
  const page = await open(browser, 'hana', '/report/stages/archive');
  await page.getByRole('button', { name: 'Restore the project' }).click();
  const sheet = page.getByRole('dialog', { name: 'Restore the project' });
  await sheet.getByRole('textbox', { name: 'Why restore it?' }).fill('Warranty fix for the results screen.');
  await expect(sheet.getByRole('checkbox', { name: /Salma Rahman/ })).not.toBeChecked();
  await expectAccessible(page);
  await sheet.getByRole('button', { name: 'Restore it' }).click();
  await expect(page.getByText(drawn('Read-only. Archived on 10 March 2027 · Hana Aziz.'))).toHaveCount(0);
  const letter = (await trpc<{ items: { id: string; title: string }[] }>(page.request, 'archive.items', { projectId: QLR }, 'query')).items.find((i) => i.title === 'Hosting approval letter')!;
  const file = await trpc<{ version: number; tags: string[] }>(page.request, 'archive.file', { id: letter.id }, 'query');
  await trpc(page.request, 'archive.setTags', { id: letter.id, version: file.version, tags: [...file.tags, 'warranty'] }, 'mutation');
  const salma = await (await browser.newContext()).newPage();
  await signInAs(salma, USERS.salma.email, null);
  expect(await qamarLabId(salma.request)).toBeNull();
  await trpc(page.request, 'archive.archive', { projectId: QLR, note: null }, 'mutation');
  const history = await trpc<{ event: string }[]>(page.request, 'archive.history', { projectId: QLR }, 'query');
  expect(history.map((h) => h.event)).toEqual(['archived', 'restored', 'archived']);
});

test('H11: Hana exports QLR’s archive in English and Arabic, each naming its 19 items; Yousef is offered no export', async ({ browser }) => {
  const page = await open(browser, 'hana', '/plan/documents');
  await page.getByRole('main').getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Download every file' }).click();
  const all = page.getByRole('dialog', { name: 'Download every file' });
  // The newest copy stands first with its download, and the one before it among the earlier ones.
  for (const [language, prepare] of [['English', 'Prepare it'], ['Arabic', 'Prepare another']] as const) {
    await all.getByRole('radiogroup', { name: 'The list in' }).getByRole('radio', { name: language }).click();
    await all.getByRole('button', { name: prepare }).click();
    await expect(all.getByText(new RegExp(`^19 files, with their list in ${language}\\. Kept until `))).toBeVisible({ timeout: 60_000 });
  }
  await expect(all.getByRole('list', { name: 'Earlier copies' }).getByRole('listitem').filter({ hasText: 'English' })).toContainText(/19 files, kept until/);
  await expectAccessible(page);
  // The package downloads through its signed link as a ZIP; apps/server/test/archiving.test.ts opens it and checks every item's SHA-256.
  const download = page.waitForEvent('download');
  await all.getByRole('button', { name: /^Download the copy of 10 Mar/ }).first().click();
  const saved = await download;
  expect(saved.suggestedFilename()).toMatch(/^QLR archive \((en|ar)\)\.zip$/);
  expect(readFileSync((await saved.path())!).subarray(0, 2).toString('latin1')).toBe('PK');
  const yousef = await open(browser, 'yousef', '/plan/documents');
  await expect(yousef.getByRole('heading', { level: 1, name: /^\d+ files you can open$/ })).toBeVisible();
  await expect(yousef.getByRole('button', { name: 'Download every file' })).toHaveCount(0);
  await expect(yousef.getByRole('main').getByRole('button', { name: 'More', exact: true })).toHaveCount(0);
  expect((await trpcRefusal(yousef.request, 'archive.requestExport', { projectId: QLR, language: 'en' }, 'mutation')).status).toBe(403);
});
