import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { drawn, expectAccessible, expectPage, heading, holdReads, openSpace, presetLook, projectButton, said, signInAs, trpc, USERS } from './helpers';
import { onProject } from './new-projects';
import { ensureKnowledge } from './knowledge-fixture';
import { qamarLabId } from './qamar-lab';
import { moveDay } from './wadi-ghaim';

/**
 * Step 3h-a's journeys of the archive (docs/knowledge-and-archive.md section 21.3), on Qamar lab results
 * app as its fixture and its knowledge play it, as `pnpm db:seed` leaves it (the lessons its moments
 * drafted confirmed or set aside), on a database made afresh, with the day pinned to 10 March 2027:
 *
 * - H1: Hana opens Documents: what waits is the page's first words, CR-2 without its signed copy; then the 17 files by
 *   kind, by stage and newest first under their months, and as a list; on a 390-wide phone they are rows.
 * - H2: Yousef, Omar, Salma and Noura Al-Faisal each see what section 17 gives them; Lina is offered no QLR.
 * - H3: Hana finds the user guide by "released" and the certificate by its description; adds version 2
 *   of the guide and marks it Approved; on QPP the scanned contract is kept in the archive instead.
 * - H4: the archive check reads 9 of 10, Hana attaches CR-2's signed copy from CR-2's page, and it reads
 *   all 10.
 * - H5: the files preview as section 7 sets, on a phone, a tablet and a computer.
 * - H6: Hana tags the hosting letter, filters by the tag, and keeps "Results screen.png" in the archive.
 * - H7: Yousef finds the user guide by "released" in the project's search and in the search across
 *   every project, "All my projects", under QLR.
 * - H8: an upload that was cut off is tried again where it stands, and one that is done after Hana has left
 *   the page leaves her where she is, and says so.
 * - H9: a file gone back to after another project was opened still names the people of its own.
 *
 * They run in order, each building on the one before; archived.spec.ts follows on the same database.
 */
// A journey goes through several people's pages: two minutes for the whole of it. Each check keeps its own ten seconds.
test.describe.configure({ mode: 'serial', timeout: 120_000 });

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

/** The files on the page, on whichever shelf they stand. */
const files = (page: Page): Locator => page.getByRole('main').getByRole('listitem');
const file = (page: Page, name: RegExp): Locator => files(page).getByRole('link', { name });
const find = (page: Page) => page.getByRole('searchbox', { name: 'Find a file' });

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

test('H1: Hana finds what waits for her first, then every file by kind, by stage, by month and as a list', async ({ browser }) => {
  const page = await open(browser, 'hana', '/plan/documents');
  await expectPage(page, 'Documents');
  await expect(heading(page, 'A signed copy is missing')).toBeVisible();
  await expect(page.getByText(drawn('CR-2 is signed, and only the unsigned copy is kept here.'))).toBeVisible();
  await expect(page.getByRole('main').getByRole('link').first()).toHaveAccessibleName(/^CR-\u2060?2: .*Signed/);
  await expect(page.getByRole('button', { name: 'Add the signed copy', exact: true })).toBeVisible();
  await expectAccessible(page);
  await expect(files(page)).toHaveCount(17);
  const order = page.getByRole('group', { name: 'Order' });
  await order.getByRole('button', { name: 'Newest first' }).click();
  await expect(files(page)).toHaveCount(17);
  // The newest month first, each with how many files it has: the 17 between them.
  const months = page.getByRole('main').getByRole('region').getByRole('heading', { name: /\s20\d\d\s+\d+$/ });
  await expect(months).toHaveText([/^November\s2026\s*7$/, /^October\s2026\s*1$/, /^September\s2026\s*2$/, /^June\s2026\s*2$/, /^May\s2026\s*1$/, /^March\s2026\s*4$/]);
  await expect(page.getByRole('region', { name: 'June 2026' }).getByRole('listitem')).toHaveCount(2);
  // The three stages hold all 17 between them. A long one shows its first files, and all of them at a press.
  await order.getByRole('button', { name: 'By stage' }).click();
  for (const [stage, n] of [['Starting up', 2], ['Planning', 2], ['Delivering', 13]] as const) await expect(page.getByRole('region', { name: stage }).getByRole('heading')).toHaveText(new RegExp(`^${stage}\\s*${n}$`));
  await page.getByRole('button', { name: 'All 13: Delivering' }).click();
  await expect(page.getByRole('table', { name: 'Delivering' }).getByRole('row')).toHaveCount(14);
  await page.getByRole('button', { name: 'Show every file', exact: true }).click();
  await order.getByRole('button', { name: 'By kind' }).click();
  await expect(files(page)).toHaveCount(17);
  await page.getByRole('group', { name: 'Show as' }).getByRole('button', { name: 'List' }).click();
  const table = page.getByRole('table', { name: 'List' });
  await expect(table.getByRole('row')).toHaveCount(18);
  await expect(table.getByRole('columnheader')).toHaveText(['Name', 'What it is', 'State', 'Date']);
  await expectAccessible(page);
  const phone = await open(browser, 'hana', '/plan/documents', 'phone');
  await expect(files(phone)).toHaveCount(17);
  // On a phone the files are rows, each under the one before it.
  const [first, second] = [(await files(phone).nth(0).boundingBox())!, (await files(phone).nth(1).boundingBox())!];
  expect(second.x).toBe(first.x);
  expect(second.y).toBeGreaterThanOrEqual(first.y + first.height);
});

test('H2: each reader sees only what they may read, and Lina is offered no QLR', async ({ browser }) => {
  const counts = { yousef: 11, omar: 15, salma: 8 } as const;
  for (const [who, n] of Object.entries(counts) as [keyof typeof counts, number][]) {
    const page = await open(browser, who, '/plan/documents');
    await expect(heading(page, `${n} files you can open`)).toBeVisible();
    await expect(files(page)).toHaveCount(n);
    await page.context().close();
  }
  // An observer nothing is shared with sees the files' names, and that none is open to them.
  const noura = await open(browser, 'noura', '/plan/documents');
  await expect(heading(noura, 'No file here is open to you yet')).toBeVisible();
  await expect(files(noura).getByRole('link').first()).toHaveAccessibleName(/^.+ Not shared with you$/);
  const lina = await browser.newContext();
  const linaPage = await lina.newPage();
  await signInAs(linaPage, USERS.lina.email, null);
  expect(await qamarLabId(linaPage.request)).toBeNull();
});

test('H3: Hana finds files by their words and descriptions, adds version 2 of the guide, and keeps a scanned contract in the archive instead', async ({ browser }) => {
  const page = await open(browser, 'hana', '/plan/documents');
  await find(page).fill('signed acceptance certificate');
  await expect(page.getByRole('heading', { name: '1 file has “signed acceptance certificate” in its name or description' })).toBeVisible();
  await expect(file(page, /^Acceptance certificate/)).toHaveCount(1);
  await page.getByRole('button', { name: 'Clear', exact: true }).last().click();
  await expect(files(page)).toHaveCount(17);
  await file(page, /^User guide/).click();
  await expectPage(page, 'User guide');
  await expect(page.getByText('Approved 3 November 2026', { exact: true })).toBeVisible();
  await expect(page.getByRole('article', { name: 'User guide' }).getByRole('listitem')).toHaveCount(6);
  await page.getByRole('button', { name: 'Add a new version' }).click();
  const sheet = page.getByRole('dialog', { name: 'A new version' });
  const chooser = page.waitForEvent('filechooser');
  await sheet.getByRole('button', { name: /^Choose the file/ }).click();
  await (await chooser).setFiles(`${FIXTURES}qlr-user-guide-v2.pdf`);
  await sheet.getByRole('radio', { name: 'Approved' }).check();
  await expectAccessible(page);
  await sheet.getByRole('button', { name: 'Add this version' }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByText('Approved 10 March, version 2 of 2')).toBeVisible();
  // The one before it is a press away, and leads back.
  await page.getByRole('link', { name: /^Version 1/ }).click();
  await expect(page.getByText('Version 1 of 2, replaced 10 March')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add a new version' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Open the current one' }).click();
  await expect(page.getByText('Approved 10 March, version 2 of 2')).toBeVisible();
  // On QPP, the scanned contract is refused as a source, and kept in the archive instead.
  const qpp = await trpc<{ id: string; code: string }[]>(page.request, 'projects.list', undefined, 'query');
  const layla = await open(browser, 'layla', '/plan/documents', 'desktop', qpp.find((p) => p.code === 'QPP')!.id);
  await layla.getByRole('button', { name: 'Add a file', exact: true }).first().click();
  const add = layla.getByRole('dialog', { name: 'Add a file' });
  const picker = layla.waitForEvent('filechooser');
  await add.getByRole('button', { name: /^Choose the file/ }).click();
  await (await picker).setFiles(`${FIXTURES}qpp-contract-scan.pdf`);
  await add.getByRole('radiogroup', { name: 'Should Deputy read it?' }).getByRole('radio', { name: 'Read it', exact: true }).click();
  await add.getByRole('button', { name: 'Add it', exact: true }).click();
  await expect(add).toBeHidden();
  await file(layla, /^qpp-contract-scan/).first().click();
  await layla.getByRole('button', { name: 'Save it in the archive instead' }).click();
  const keep = layla.getByRole('dialog');
  await keep.getByRole('textbox', { name: 'Description' }).fill('A scanned page of the patient portal agreement.');
  await keep.getByRole('button', { name: 'Save in the archive' }).click();
  await expect(layla.getByText('A scan, so its words can’t be searched.')).toBeVisible();
});

test('H4: the archive check reads 9 of 10, and all 10 once CR-2’s signed copy is attached from CR-2’s page', async ({ browser }) => {
  const page = await open(browser, 'hana', '/report/stages/archive');
  await expect(page.getByRole('heading', { level: 1, name: '1 thing still open before archiving' })).toBeVisible();
  await expect(page.getByText('9 of 10 checks are in place')).toBeVisible();
  await expect(page.getByText(drawn('CR-2 is signed, but its signed copy is not in the archive.'))).toBeVisible();
  await expectAccessible(page);
  const changes = await trpc<{ log: { id: string; number: number }[] }>(page.request, 'changes.list', { projectId: QLR }, 'query');
  const cr2 = changes.log.find((r) => r.number === 2)!;
  await page.goto(`/plan/scope/changes/${cr2.id}`);
  await page.getByRole('button', { name: 'Add the signed copy' }).click();
  const sheet = page.getByRole('dialog', { name: 'Add the signed copy' });
  // Who can read it is asked here too, the project's parties among them.
  for (const reader of ['Team members', 'The sponsor', 'Observers', /Qamar/]) await expect(sheet.getByRole('checkbox', { name: reader })).not.toBeChecked();
  const chooser = page.waitForEvent('filechooser');
  await sheet.getByRole('button', { name: /^Choose the file/ }).click();
  await (await chooser).setFiles(`${FIXTURES}qlr-cr2-signed-scan.pdf`);
  await sheet.getByRole('textbox', { name: 'In a few words, what is it?' }).fill('CR-2, Add a results history screen, signed by both parties.');
  await sheet.getByRole('button', { name: 'Add it', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Open the signed copy' })).toBeVisible();
  await page.goto('/report/stages/archive');
  await expect(page.getByRole('heading', { level: 1, name: 'Everything is kept and ready to archive' })).toBeVisible();
  await expect(page.getByText('10 of 10 checks are in place')).toBeVisible();
  await expect(page.getByRole('list', { name: 'In place' }).getByText('Every signed document has its signed copy.')).toBeVisible();
});

test('H5: each file previews as section 7 sets it, on a phone, a tablet and a computer', async ({ browser }) => {
  for (const size of ['phone', 'tablet', 'desktop'] as const) {
    const page = await open(browser, 'hana', '/plan/documents', size);
    await find(page).fill('certificate');
    await file(page, /^Acceptance certificate/).click();
    await expect(page.getByText('A scan, so its words can’t be searched.')).toBeVisible();
    await expect(page.getByRole('img', { name: /^\u2068?Acceptance certificate\u2069?, page 1 of 1\. It is a scan\.$/ })).toBeVisible();
    // Everything that is known of it stands with it, and on a phone the page is opened whole at a press.
    for (const part of ['Who can see it', 'What it is', 'How it came here']) await expect(page.getByRole('heading', { name: part })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Show the whole page' })).toHaveCount(size === 'phone' ? 1 : 0);
    if (size === 'phone') {
      await page.getByRole('button', { name: 'Show the whole page' }).click();
      await expect(page.getByRole('button', { name: 'Show less of it' })).toBeFocused();
    }
    await page.context().close();
  }
  const page = await open(browser, 'hana', '/plan/documents');
  await find(page).fill('go-live');
  await file(page, new RegExp(`^${drawn('Go-live day')}`)).click();
  await expect(page.getByRole('img', { name: 'The results screen at the first clinic on go-live day.' })).toBeVisible();
  await expectAccessible(page);
});

test('H6: Hana tags the hosting letter, filters by the tag, and keeps a task’s file in the archive once', async ({ browser }) => {
  const page = await open(browser, 'hana', '/plan/documents');
  await find(page).fill('hosting approval');
  await file(page, /^Hosting approval letter/).first().click();
  await page.getByRole('button', { name: 'Add a tag' }).click();
  const sheet = page.getByRole('dialog', { name: 'Add a tag' });
  for (const tag of ['hosting', 'approvals']) {
    await sheet.getByRole('textbox', { name: 'Tags' }).fill(tag);
    await sheet.getByRole('button', { name: 'Add', exact: true }).click();
  }
  await sheet.getByRole('button', { name: 'Save the tags' }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole('list', { name: 'Tags' }).getByRole('listitem')).toHaveText(['hosting', 'approvals']);
  // A change to a file can be taken back where it is said, and made again before the page has read either.
  const arrive = await holdReads(page, { onceChanged: true });
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('list', { name: 'Tags' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Add a tag' }).click();
  for (const tag of ['hosting', 'approvals']) {
    await sheet.getByRole('textbox', { name: 'Tags' }).fill(tag);
    await sheet.getByRole('button', { name: 'Add', exact: true }).click();
  }
  await sheet.getByRole('button', { name: 'Save the tags' }).click();
  arrive();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole('list', { name: 'Tags' }).getByRole('listitem')).toHaveCount(2);
  // Its date is typed as people write one, and kept as the calendar has it. What is no day is said, and the same day in other words is no change.
  const place = async () => {
    await page.getByRole('main').getByRole('button', { name: 'More', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Rename it or change its stage' }).click();
    const panel = page.getByRole('dialog', { name: 'Its name and its place' });
    return { panel, date: panel.getByRole('textbox', { name: 'The date it carries' }), save: panel.getByRole('button', { name: 'Save these' }) };
  };
  const { panel, date, save } = await place();
  await date.fill('soon');
  await expect(save).toHaveAccessibleDescription('Enter a date such as 24 March 2027.');
  await date.fill('24 March 2027');
  await save.click();
  await expect(panel).toBeHidden();
  await expect(page.getByText(/dated 24\sMarch/)).toBeVisible();
  await place();
  await date.fill('24/3/2027');
  await expect(save).toHaveAccessibleDescription('Nothing has changed');
  await panel.getByRole('button', { name: 'Close' }).click();
  // What was said of the tags can still stand above it: the newest is the last.
  await page.getByRole('button', { name: 'Undo' }).last().click();
  await expect(page.getByText(/dated 24\sMarch/)).toHaveCount(0);
  // Whoever loses it loses it everywhere, so the panel says so before anything is kept.
  await page.getByRole('button', { name: 'Change who can see it' }).click();
  const seers = page.getByRole('dialog', { name: 'Who can see it' });
  await expect(seers.getByText('Anyone who loses it also loses it in search and in their own Documents.')).toBeVisible();
  await expect(seers.getByRole('button', { name: 'Save who can see it' })).toHaveAccessibleDescription('Nothing has changed');
  await expectAccessible(page);
  await seers.getByRole('button', { name: 'Close' }).click();
  await page.goto('/plan/documents');
  // The 17, with the guide's second version and CR-2's signed copy.
  await expect(files(page)).toHaveCount(19);
  await page.getByRole('button', { name: 'Filter', exact: true }).click();
  const filter = page.getByRole('dialog', { name: 'Filter' });
  await filter.getByRole('radiogroup', { name: 'Tag' }).getByRole('radio', { name: 'hosting' }).click();
  await filter.getByRole('button', { name: 'Show 1 file', exact: true }).click();
  await expect(files(page)).toHaveCount(1);
  await expect(file(page, /^Hosting approval letter/)).toBeVisible();
  // The button says that some files are left out, and its panel brings them all back.
  await page.getByRole('button', { name: 'Filtered', exact: true }).click();
  await filter.getByRole('button', { name: 'Show every file', exact: true }).click();
  await expect(files(page)).toHaveCount(19);
  // The task's file gets a name, a state and readers of its own, and stands here once.
  await files(page).getByRole('button', { name: /^Results screen\.png/ }).click();
  const keep = page.getByRole('dialog', { name: 'Save this file with the project' });
  await keep.getByRole('textbox', { name: 'In a few words, what is it?' }).fill('The results screen as designed.');
  // Its date is written as people write one, and stays with the file; what is no day keeps the button waiting and says so.
  const dated = keep.getByRole('textbox', { name: 'Its date, if it carries one' });
  await dated.fill('last week');
  await expect(keep.getByRole('button', { name: 'Save', exact: true })).toHaveAccessibleDescription('Enter a date such as 24 March 2027.');
  await dated.fill('14 January 2027');
  await expectAccessible(page);
  await keep.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(keep).toBeHidden();
  await expect(files(page).filter({ hasText: 'Results screen' })).toHaveCount(1);
  await expect(files(page)).toHaveCount(19);
  await file(page, /^Results screen/).click();
  await expect(page.getByText(/dated 14\sJanuary/)).toBeVisible();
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

test('H8: a version whose upload was cut off is added with a second press, and one that arrives after Hana has gone to Today leaves her there and says so', async ({ browser }) => {
  const page = await open(browser, 'hana', '/plan/documents');
  await file(page, /^Hosting approval letter/).first().click();
  await expectPage(page, 'Hosting approval letter');
  // The upload is answered here, so the project's files stay as the journeys before left them.
  let cutOff = true;
  let arrive = () => {};
  const arrived = new Promise<void>((done) => (arrive = done));
  await page.route('**/api/projects/*/archive', async (route) => {
    if (cutOff) return route.abort('connectionreset');
    await arrived;
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: '01a5f8c2-0000-7000-8000-00000000c0de' }) });
  });
  // The page behind reads its file again after the upload that broke, slowly here: the second press doesn't wait for that.
  let slow = false;
  let read = () => {};
  const reads = new Promise<void>((done) => (read = done));
  await page.route(
    (url) => url.pathname.startsWith('/trpc/') && url.pathname.includes('archive.'),
    async (route) => {
      if (slow) await reads;
      await route.continue();
    },
  );
  await page.getByRole('button', { name: 'Add a new version' }).click();
  const sheet = page.getByRole('dialog', { name: 'A new version' });
  const chooser = page.waitForEvent('filechooser');
  await sheet.getByRole('button', { name: /^Choose the file/ }).click();
  await (await chooser).setFiles(`${FIXTURES}qlr-hosting-approval.pdf`);
  const add = sheet.getByRole('button', { name: 'Add this version' });
  slow = true;
  await add.click();
  // The line broke on the way, so nobody knows whether it arrived. A second press is safe either way: a version that is there is not added twice.
  await expect(sheet.getByRole('alert')).toHaveText('No answer came back. Check your connection, then look whether this was saved.');
  await expect(add).toBeEnabled();
  cutOff = false;
  await add.click();
  await expect(sheet.getByRole('alert')).toHaveCount(0);
  read();
  // It is still on its way, and Hana doesn't wait for it.
  await openSpace(page, 'Today');
  // All my projects: Hana is on two, and has chosen neither for Today on this device (docs/one-today.md section 4.2).
  await expect(page).toHaveURL(/\/today\/all$/);
  arrive();
  await expect(said(page, 'The new version is here')).toBeVisible();
  await expect(page).toHaveURL(/\/today\/all$/);
});

test('H9: a file Hana goes back to, after she opened another project, still says who of its own project sees it', async ({ browser }) => {
  const page = await open(browser, 'hana', '/plan/documents');
  await file(page, /^Acceptance certificate/).first().click();
  await expectPage(page, 'Acceptance certificate');
  const at = page.url();
  // The sponsor and the client of this project.
  const seers = page.getByRole('main').getByRole('listitem').filter({ hasText: /Omar\sSaleh|Salma\sRahman/ });
  await expect(seers).toHaveCount(2);
  await openSpace(page, 'Today');
  // All my projects, as in the journey above, so that is what the menu of projects is called there.
  await projectButton(page, 'All my projects').click();
  await page.getByRole('menuitemradio', { name: /^Qamar patient portal/ }).click();
  await expect(projectButton(page, 'Qamar patient portal')).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(at);
  await expectPage(page, 'Acceptance certificate');
  await expect(seers).toHaveCount(2);
  await page.context().close();
});
