import { expect, test, type Browser, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { expectAccessible, presetLook, signInAs, trpc, USERS } from './helpers';
import { onProject } from './new-projects';
import { ensureKnowledge } from './knowledge-fixture';
import { qamarLabId } from './qamar-lab';
import { moveDay } from './wadi-ghaim';

/**
 * Step 3h-a's journeys of the archive (docs/knowledge-and-archive.md section 21.3), on Qamar lab results
 * app as its fixture and its knowledge play it, as `pnpm db:seed` leaves it (the lessons its moments
 * drafted confirmed or set aside), on a database made afresh, with the day pinned to 10 March 2027:
 *
 * - H1: Hana opens Documents and lands on Files: the sentence, CR-2 waiting first, the 17 items by kind,
 *   by stage and by month, and the full table; on a 390-wide phone, two columns.
 * - H2: Yousef, Omar, Salma and Noura Al-Faisal each see what section 17 gives them; Lina is offered no QLR.
 * - H3: Hana finds the user guide by "released" and the certificate by its description; adds version 2
 *   of the guide and marks it Approved; on QPP the scanned contract is kept in the archive instead.
 * - H4: the archive check reads 9 of 10, Hana attaches CR-2's signed copy from CR-2's page, and it reads
 *   all 10.
 * - H5: the files preview as section 7 sets, on a phone, a tablet and a computer.
 * - H6: Hana tags the hosting letter, filters by the tag, and keeps "Results screen.png" in the archive.
 * - H7: Yousef finds the user guide by "released" in the project's search and in the search across
 *   every project, "All my projects", under QLR.
 *
 * They run in order, each building on the one before; archived.spec.ts follows on the same database.
 */
test.describe.configure({ mode: 'serial' });

const FIXTURES = new URL('../fixtures/archive/', import.meta.url).pathname;
const SIZES = { phone: { width: 390, height: 844 }, tablet: { width: 820, height: 1180 }, desktop: { width: 1440, height: 900 } } as const;
let QLR = '';

async function open(browser: Browser, who: keyof typeof USERS, at: string, size: keyof typeof SIZES = 'desktop', project = QLR): Promise<Page> {
  const ctx = await browser.newContext({ viewport: SIZES[size], hasTouch: size === 'phone', reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await presetLook(page, 'en', 'light');
  await onProject(page, project);
  await signInAs(page, USERS[who].email, at);
  return page;
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(300_000);
  resetDatabase();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.hana.email, null);
  QLR = await ensureKnowledge(page.request);
  await moveDay(page.request, '2027-03-10');
  await ctx.close();
});

test('H1: Hana lands on Files, with what waits for her first, every grouping and the full table', async ({ browser }) => {
  const page = await open(browser, 'hana', '/plan/documents');
  await expect(page.getByRole('status').filter({ hasText: '17 files in the archive; 1 waits for you.' })).toBeVisible();
  const grid = page.getByRole('list', { name: 'Files' });
  await expect(grid.getByRole('link').first()).toHaveAccessibleName(/Change request 2.*Signed.*Waits for you/);
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Show all' }).click();
  await expect(grid.getByRole('link')).toHaveCount(17);
  for (const group of ['By kind', 'By stage', 'By month']) {
    await page.getByRole('radio', { name: group }).click();
    await expect(page.getByRole('main').getByRole('link')).toHaveCount(17);
  }
  await page.getByRole('button', { name: 'The full table' }).click();
  await expect(page.getByRole('heading', { name: 'Every item in the archive' })).toBeVisible();
  await expect(page.getByText('17 files')).toBeVisible();
  await expectAccessible(page);
  const phone = await open(browser, 'hana', '/plan/documents', 'phone');
  await expect(phone.getByRole('list', { name: 'Files' }).getByRole('link')).toHaveCount(6);
});

test('H2: each reader sees only what they may read, and Lina is offered no QLR', async ({ browser }) => {
  const counts = { yousef: 11, omar: 15, salma: 8 } as const;
  for (const [who, n] of Object.entries(counts) as [keyof typeof counts, number][]) {
    const page = await open(browser, who, '/plan/documents');
    await expect(page.getByRole('status').filter({ hasText: `${n} files you can read` })).toBeVisible();
    await page.context().close();
  }
  const noura = await open(browser, 'noura', '/plan/documents');
  await expect(noura.getByRole('list', { name: 'Files' }).getByRole('link').first()).toHaveAccessibleName(/.+/);
  const lina = await browser.newContext();
  const linaPage = await lina.newPage();
  await signInAs(linaPage, USERS.lina.email, null);
  expect(await qamarLabId(linaPage.request)).toBeNull();
});

test('H3: Hana finds files by their words and descriptions, adds version 2 of the guide, and keeps a scanned contract in the archive instead', async ({ browser }) => {
  const page = await open(browser, 'hana', '/plan/documents');
  await page.getByRole('searchbox', { name: 'Words' }).fill('signed acceptance certificate');
  await expect(page.getByRole('list', { name: 'Files' }).getByRole('link')).toHaveCount(1);
  await page.getByRole('button', { name: 'Clear the filters' }).click();
  await page.getByRole('list', { name: 'Files' }).getByRole('link', { name: /^User guide/ }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Approved on 3 November 2026; version 1 of 1.' })).toBeVisible();
  await page.getByRole('button', { name: 'More' }).click();
  await page.getByRole('menuitem', { name: 'Add a version' }).click();
  const sheet = page.getByRole('dialog');
  const chooser = page.waitForEvent('filechooser');
  await sheet.getByRole('button', { name: 'Choose a file' }).click();
  await (await chooser).setFiles(`${FIXTURES}qlr-user-guide-v2.pdf`);
  await sheet.getByRole('radio', { name: 'Approved' }).check();
  await expectAccessible(page);
  await sheet.getByRole('button', { name: 'Add the version' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Approved on 10 March 2027; version 2 of 2.' })).toBeVisible();
  // On QPP, the scanned contract is refused as a source, and kept in the archive instead.
  const qpp = await trpc<{ id: string; code: string }[]>(page.request, 'projects.list', undefined, 'query');
  const layla = await open(browser, 'layla', '/plan/documents?view=reading', 'desktop', qpp.find((p) => p.code === 'QPP')!.id);
  await layla.getByRole('button', { name: 'Add a document' }).click();
  const add = layla.getByRole('dialog');
  const picker = layla.waitForEvent('filechooser');
  await add.getByRole('button', { name: 'Choose a file' }).click();
  await (await picker).setFiles(`${FIXTURES}qpp-contract-scan.pdf`);
  await add.getByRole('button', { name: 'Add document' }).click();
  await layla.getByRole('link', { name: /qpp-contract-scan/ }).first().click();
  await layla.getByRole('button', { name: 'Keep it in the archive instead' }).click();
  const keep = layla.getByRole('dialog');
  await keep.getByRole('textbox', { name: 'Description' }).fill('A scanned page of the patient portal agreement.');
  await keep.getByRole('button', { name: 'Keep in the archive' }).click();
  await expect(layla.getByText('A scan: stored and shown, never read.')).toBeVisible();
});

test('H4: the archive check reads 9 of 10, and all 10 once CR-2’s signed copy is attached from CR-2’s page', async ({ browser }) => {
  const page = await open(browser, 'hana', '/report/stages/archive');
  await expect(page.getByRole('status').filter({ hasText: '9 of 10 checks in place; 1 gap to close.' })).toBeVisible();
  await expect(page.getByText('CR-2 is signed, but its signed copy is not in the archive.')).toBeVisible();
  await expectAccessible(page);
  const changes = await trpc<{ log: { id: string; number: number }[] }>(page.request, 'changes.list', { projectId: QLR }, 'query');
  const cr2 = changes.log.find((r) => r.number === 2)!;
  await page.goto(`/plan/scope/changes/${cr2.id}`);
  await page.getByRole('button', { name: 'Attach the signed copy' }).click();
  const sheet = page.getByRole('dialog');
  const chooser = page.waitForEvent('filechooser');
  await sheet.getByRole('button', { name: 'Choose a file' }).click();
  await (await chooser).setFiles(`${FIXTURES}qlr-cr2-signed-scan.pdf`);
  await sheet.getByRole('textbox', { name: 'Description' }).fill('CR-2, Add a results history screen, signed by both parties.');
  await sheet.getByRole('button', { name: 'Attach it' }).click();
  await expect(page.getByRole('button', { name: 'Open the signed copy' })).toBeVisible();
  await page.goto('/report/stages/archive');
  await expect(page.getByRole('status').filter({ hasText: 'All 10 checks are in place.' })).toBeVisible();
});

test('H5: each file previews as section 7 sets it, on a phone, a tablet and a computer', async ({ browser }) => {
  for (const size of ['phone', 'tablet', 'desktop'] as const) {
    const page = await open(browser, 'hana', '/plan/documents', size);
    // A phone folds the filters under one button.
    if (size === 'phone') await page.getByRole('button', { name: 'Filter the files' }).click();
    await page.getByRole('searchbox', { name: 'Words' }).fill('certificate');
    await page.getByRole('list', { name: 'Files' }).getByRole('link', { name: /^Acceptance certificate/ }).click();
    await expect(page.getByText('A scan: stored and shown, never read.')).toBeVisible();
    await expect(page.getByRole('img', { name: 'Page 1' })).toBeVisible();
    await page.context().close();
  }
  const page = await open(browser, 'hana', '/plan/documents');
  await page.getByRole('searchbox', { name: 'Words' }).fill('go-live');
  await page.getByRole('list', { name: 'Files' }).getByRole('link', { name: /^Go-live day/ }).click();
  await expect(page.getByRole('img', { name: 'The results screen at the first clinic on go-live day.' })).toBeVisible();
  await expectAccessible(page);
});

test('H6: Hana tags the hosting letter, filters by the tag, and keeps a task’s file in the archive once', async ({ browser }) => {
  const page = await open(browser, 'hana', '/plan/documents');
  await page.getByRole('searchbox', { name: 'Words' }).fill('hosting approval');
  await page.getByRole('list', { name: 'Files' }).getByRole('link', { name: /^Hosting approval letter/ }).click();
  await page.getByRole('button', { name: 'More' }).click();
  await page.getByRole('menuitem', { name: 'Tags' }).click();
  const sheet = page.getByRole('dialog');
  for (const tag of ['hosting', 'approvals']) {
    await sheet.getByRole('textbox', { name: 'Tags' }).fill(tag);
    await sheet.getByRole('button', { name: 'Add a tag' }).click();
  }
  await sheet.getByRole('button', { name: 'Save the tags' }).click();
  await expect(page.getByText('hosting · approvals')).toBeVisible();
  await page.goto('/plan/documents');
  await page.getByRole('button', { name: /^Tag/ }).click();
  await page.getByRole('menuitemradio', { name: 'hosting' }).click();
  await expect(page.getByRole('list', { name: 'Files' }).getByRole('link')).toHaveCount(1);
  await page.getByRole('button', { name: 'Clear the filters' }).click();
  await page.getByRole('button', { name: 'Show all' }).click();
  await page.getByRole('list', { name: 'Files' }).getByRole('link', { name: /^Results screen\.png/ }).click();
  const keep = page.getByRole('dialog');
  await keep.getByRole('textbox', { name: 'Description' }).fill('The results screen as designed.');
  await expectAccessible(page);
  await keep.getByRole('button', { name: 'Keep in the archive' }).click();
  await expect(page.getByRole('status').filter({ hasText: '19 files in the archive' })).toBeVisible();
});

test('H7: Yousef finds the user guide by a word inside it, in the project and across all his projects', async ({ browser }) => {
  const page = await open(browser, 'yousef', '/plan/documents');
  const found = await trpc<unknown>(page.request, 'search.find', { projectId: QLR, query: 'released' }, 'query');
  expect(JSON.stringify(found)).toContain('Results are released after the doctor reviews them.');
  // "All my projects" (step 3h-b's search) finds it under QLR, not yet archived.
  const everywhere = await trpc<{ hits: { project: { id: string; archived: boolean } | null; hit: unknown }[] }>(page.request, 'search.everywhere', { query: 'released' }, 'query');
  const guide = everywhere.hits.filter((h) => h.project?.id === QLR && JSON.stringify(h.hit).includes('User guide'));
  expect(guide.length).toBeGreaterThan(0);
  expect(guide.every((h) => h.project?.archived === false)).toBe(true);
});
