import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEMO, USERS, confirmFacts, drawn, ensureReading, expectPage, heading, managersOnly, needing, openFromSidebar, setLanguage, signInAs, trpc, twoLateLead, viewOf } from './helpers';

/**
 * Phase 1a journeys: the project manager asks Deputy to read the documents, reviews the facts,
 * settles issues and answers questions, and adds documents. The server serves hand-written answers
 * (fixtures/demo-reading.ts) through the real reading pipeline; no model is called.
 *
 * The reading runs first: an upload changes the documents, and with them what Deputy would read.
 */
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

/** The panel that adds a file, with the file chosen. */
async function chooseFile(page: Page, file: string) {
  await page.getByRole('button', { name: 'Add a file', exact: true }).click();
  const panel = page.getByRole('dialog', { name: 'Add a file' });
  const chooser = page.waitForEvent('filechooser');
  await panel.getByRole('button', { name: /^Choose the file, or drop it here/ }).click();
  await (await chooser).setFiles(path.join(root, file));
  return panel;
}

/** A file's row once the project's files are shown as a list, where each says how far its reading is. */
async function fileRow(page: Page, name: string | RegExp) {
  await page.getByRole('group', { name: 'Show as' }).getByRole('button', { name: 'List' }).click();
  return page.getByRole('table').getByRole('row').filter({ hasText: name });
}

test('before anybody has read the contract, its page answers with the dates it writes, each with its clause', async ({ page }) => {
  await signInAs(page, USERS.layla.email);
  await setLanguage(page.request, 'en');
  await page.goto('/plan/contract');
  await expect(heading(page, 'The contract names 10 dates')).toBeVisible();
  await expect(page.getByText(/^Contract\. The next is 30\sApril, .*B\.1\. Copied from the text as it stands\.$/)).toBeVisible();
  const goLive = page.getByRole('listitem').filter({ hasText: /Go-\u2060?live shall take place no later than 31\sAugust\s2027/ });
  await goLive.getByRole('button', { name: 'Clause 4.4', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Clause 4.4' }).getByRole('link', { name: 'Read it in the document' })).toBeVisible();
  await page.keyboard.press('Escape');
  // All ten stand there at once: two more rows are no reason for a button.
  await expect(page.getByRole('main').getByRole('listitem').filter({ hasText: /“.*\s202[67]/ })).toHaveCount(10);
  await expect(page.getByRole('button', { name: /^Show all/ })).toHaveCount(0);
  await expect(page.getByRole('listitem').filter({ hasText: /This Services Agreement is made on 1\sDecember\s2026/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Have Deputy read it' })).toBeVisible();
});

test('the project manager asks Deputy to read the documents and reviews what it read', async ({ page }) => {
  test.setTimeout(120_000);
  await signInAs(page, USERS.layla.email);
  await setLanguage(page.request, 'en');
  await page.goto('/today');
  // Reading the documents is setup work, which Today ranks after the delivery: the two late pieces
  // that hold up the most work lead the page (UX-10). The reading starts from Documents, another view of Contract.
  await twoLateLead(page);
  await openFromSidebar(page, 'Plan', 'Contract');
  await viewOf(page, 'Documents').click();
  await expectPage(page, 'Documents');
  await expect(heading(page, '2 files to read')).toBeVisible();

  await page.getByRole('button', { name: 'Have Deputy read them' }).click();
  // Under the files' own pages stands what the reading found in them, once: the facts to check and the points only a person
  // can settle, which joins the reading's four issues and three questions where both ask the same.
  const read = page.getByRole('list', { name: 'Read from these files' });
  await expect(read.getByRole('link', { name: '33 facts to check', exact: true })).toBeVisible({ timeout: 60_000 });
  await expect(read.getByRole('link', { name: '4 points to settle', exact: true })).toBeVisible();
  await expect(page.locator('#main').getByText('facts to check')).toHaveCount(1);
  // As a list, each file counts the facts read from its own words.
  await expect((await fileRow(page, 'Services agreement')).getByRole('cell', { name: '27 to check', exact: true })).toBeVisible();
  await expect((await fileRow(page, 'Annex B: delivery schedule')).getByRole('cell', { name: '6 to check', exact: true })).toBeVisible();
  await read.getByRole('link', { name: '33 facts to check', exact: true }).click();

  // The contract's own dates come first, on their line, with what each was read to be beside the words it was read from.
  await expectPage(page, 'Facts');
  await expect(heading(page, 'The contract names 10 dates')).toBeVisible();
  await expect(page.getByRole('main').getByRole('button', { name: 'Confirm these 8 dates' })).toBeVisible();
  // The rest waits folded, by kind, each with how much of it waits.
  const kinds = page.getByRole('main').getByRole('region').getByRole('heading').getByRole('button');
  await expect(kinds).toHaveText([/^Deliverables.*4 to check$/s, /^Payments.*6 to check$/s, /^Penalties.*1 to check$/s, /^Promises.*8 to check$/s, /^Scope.*4 to check$/s, /^Acceptance.*2 to check$/s]);
  const inScope = page.getByRole('region', { name: 'Scope' });
  const scope = inScope.getByRole('listitem');
  await expect(scope).toHaveCount(0);
  await inScope.getByRole('button', { name: /^Scope/ }).click();
  const design = scope.filter({ hasText: 'Design, build, test and deploy the patient portal' });
  await expect(design).toContainText('The Supplier shall design, build, test and deploy the Portal');
  await expect(design.getByRole('button', { name: 'Clause 2.1', exact: true })).toBeVisible();
  await design.getByRole('button', { name: /^Confirm: Design, build, test and deploy/ }).click();
  await expect(inScope.getByRole('button', { name: /^Scope.*3 to check/ })).toBeVisible();
  await expect(design).toContainText('Confirmed');
  await expect(design.getByRole('button', { name: /^Undo/ })).toBeVisible();

  // Leave one out, with a reason.
  await scope.filter({ hasText: 'Train up to forty Client staff' }).getByRole('button', { name: /^More for this fact/ }).click();
  await page.getByRole('menuitem', { name: 'It isn’t in the contract' }).click();
  const leave = page.getByRole('dialog', { name: 'Leave this fact out?' });
  await expect(leave).toContainText('The Supplier shall train up to forty (40) Client staff as trainers before');
  await leave.getByRole('radio', { name: 'It repeats another fact' }).click();
  await leave.getByRole('button', { name: 'Leave it out' }).click();
  await expect(leave).toBeHidden();
  await expect(inScope.getByRole('button', { name: /^Scope.*2 to check/ })).toBeVisible();

  // Deputy quoted this milestone short of its date, which its sentence gives: the quote is taken on to it, and the fact is confirmed with the others.
  const dated = page.getByRole('region', { name: 'Dates' });
  const release = dated.getByRole('listitem').filter({ has: page.getByRole('button', { name: /^More for this fact: .*M4 Release for user acceptance testing/ }) });
  await expect(release).toContainText('M4 Release for user acceptance testing');
  await expect(release).toContainText('M4 Release for user acceptance testing: 22 June 2027');
  await expect(release).not.toContainText('Look at both before you confirm it.');
  await expect(dated.getByRole('listitem')).toHaveCount(8);
  await expect(dated.getByRole('listitem').first()).toContainText('Start Date');
  await expect(dated.getByRole('listitem').last()).toContainText(drawn('Go-live'));

  // Correct it: the date as read is kept beside the correction.
  await release.getByRole('button', { name: /^More for this fact/ }).click();
  await page.getByRole('menuitem', { name: 'Change it' }).click();
  const change = page.getByRole('dialog', { name: 'Change the fact' });
  await change.getByLabel('Date', { exact: true }).fill('2027-06-31');
  await change.getByRole('button', { name: 'Save' }).click();
  await expect(change.getByText(drawn('Enter a real date as year-month-day, for example 2027-06-15.'))).toBeVisible();
  await change.getByLabel('Date', { exact: true }).fill('2027-06-15');
  await change.getByRole('button', { name: 'Save' }).click();
  await expect(change).toBeHidden();
  const changed = dated.getByRole('listitem').filter({ hasText: 'Changed and confirmed' });
  await expect(changed).toContainText('M4 Release for user acceptance testing');
  await expect(changed).toContainText('15 June');
  await expect(changed).toContainText('Deputy read: 22 June 2027');
  await expect(page.getByRole('main').getByRole('button', { name: 'Confirm these 7 dates' })).toBeVisible();

  // Issues: the two dates are settled on Contract, by one of those its clauses give.
  await openFromSidebar(page, 'Plan', 'Contract');
  await viewOf(page, 'Documents').click();
  await expectPage(page, 'Documents');
  await read.getByRole('link', { name: '4 points to settle', exact: true }).click();
  await expectPage(page, 'Contract');
  await expect(heading(page, '4 points to settle in the contract')).toBeVisible();
  // The facts are counted by the way to them, with the number that page has.
  await expect(page.locator('#main').getByRole('link', { name: 'Check 30 facts', exact: true })).toHaveAttribute('href', '/plan/documents/review');
  type Task = { id: string; name: string; version: number; altDeadline: { date: string; source: string | null } | null };
  const taskNow = async () =>
    (await trpc<{ tasks: Task[] }>(page.request, 'plan.get', { projectId: DEMO.project }, 'query')).tasks.find((x) => x.name === 'Release for user acceptance testing')!;
  const both = await taskNow();
  expect(both.altDeadline).toEqual({ date: '2027-06-22', source: 'Annex B, M4' });
  const dates = page.getByRole('group', { name: 'Which of the two dates holds?' }).first();
  await expect(dates).toContainText('Release for user acceptance testing');
  await dates.getByRole('button', { name: /^15 June/ }).click();
  await expect(dates.getByText('The Schedule keeps 15 June, and the other date goes. The answer joins the project’s sources.')).toBeVisible();
  await dates.getByRole('button', { name: 'Record this answer' }).click();
  await expect(dates).toContainText('Recorded today');
  await expect(heading(page, '3 points to settle in the contract')).toBeVisible();
  // Read again, it stands among the settled ones with who answered and when, from where it can be changed.
  await page.reload();
  await page.getByRole('button', { name: '1 settled', exact: true }).click();
  const kept = page.getByRole('list', { name: 'Settled points' }).getByRole('listitem');
  await expect(kept).toContainText(/Two dates for the testing release.*15\sJune\s2027.*Layla Haddad, 10\sMarch/);
  await expect(kept.getByRole('button', { name: 'Change: Two dates for the testing release' })).toBeVisible();
  // The Schedule keeps the one. The other is put back for the journeys that follow, where the client hasn't said.
  const settled = await taskNow();
  expect(settled.altDeadline).toBeNull();
  await trpc(page.request, 'plan.updateTask', { taskId: settled.id, version: settled.version, altDeadline: both.altDeadline }, 'mutation');

  // Questions: an answer in a person's own words, given beside the clause it is about, becomes a source of its own.
  await page.getByRole('link', { name: 'Read the contract' }).click();
  await expect(heading(page, 'Services agreement')).toBeVisible();
  await page.getByRole('button', { name: /^11\.2 .*to settle$/ }).click();
  await page.getByRole('button', { name: /^More ways to settle it: / }).click();
  await page.getByRole('menuitem', { name: 'Write the answer' }).click();
  const write = page.getByRole('dialog', { name: 'Write the answer' });
  await write.getByRole('textbox', { name: 'The answer' }).fill('The client approved Bayan Hosting in writing on 12 January.');
  await write.getByRole('button', { name: 'The client said it' }).click();
  await write.getByRole('button', { name: 'Record this answer' }).click();
  await expect(write).toBeHidden();
  await expect(page.locator('#main').getByText('The client approved Bayan Hosting in writing on 12 January.').filter({ visible: true }).first()).toBeVisible();
  await page.goto('/plan/documents/review');
  await expect(page.getByText(/Deputy hasn’t used your answers yet\. It does when it reads the files again\./)).toBeVisible();

  // Today now holds the facts still waiting to be checked.
  await page.goto('/today');
  const facts = await needing(page, /^30 facts (to check in the contract|in the contract to check)$/, /^30 facts to check in the contract$/);
  await expect(facts).toBeVisible();
  await expect(facts.getByRole('link', { name: 'Check the first fact', exact: true })).toHaveAttribute('href', '/plan/documents/review');

  // Each file is one row of the list: what it is, how many of its facts are left, and its date (UX-65).
  await page.goto('/plan/documents');
  const contract = await fileRow(page, 'Services agreement');
  await expect(contract.getByRole('cell')).toHaveText([/Services agreement/, 'Contract', '25 to check', /1\sDec\s2026$/]);
});

test('a cited passage opens the document at that passage', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/documents/review');
  const start = page.getByRole('region', { name: 'Dates' }).getByRole('listitem').filter({ hasText: 'Start Date' });
  // The clause opens on its own words, with the way to the document from there.
  await start.getByRole('button', { name: 'Clause 3.1', exact: true }).click();
  await page.getByRole('link', { name: 'Read it in the document' }).first().click();
  await expect(page).toHaveURL(/\/plan\/documents\/[0-9a-f-]{36}\?passage=[0-9a-f-]{36}/);
  await expect(page.getByRole('heading', { level: 1, name: /Services agreement|Annex B/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^3\.1 10 January Start Date/ })).toBeInViewport();
});

test('when the facts or the points do not load, the page says so and tries again, never that there are none', async ({ page }) => {
  await signInAs(page, USERS.layla.email, null);
  await ensureReading(page.request);
  // The answers with the facts and the points fail; the rest of the same batch is answered as usual.
  let failing = ['reading.items', 'matters.questions'];
  await page.route(
    (url) => url.pathname.includes('reading.items') || url.pathname.includes('matters.questions'),
    async (route) => {
      const response = await route.fetch();
      const procedures = decodeURIComponent(new URL(route.request().url()).pathname).split('/trpc/')[1]!.split(',');
      if (!procedures.some((p) => failing.includes(p))) return route.fulfill({ response });
      const failed = (path: string) => ({ error: { json: { message: 'unavailable', code: -32603, data: { code: 'INTERNAL_SERVER_ERROR', httpStatus: 500, path } } } });
      const body = (await response.json()) as unknown;
      const json = Array.isArray(body) ? body.map((item, i) => (failing.includes(procedures[i]!) ? failed(procedures[i]!) : item)) : failed(procedures[0]!);
      await route.fulfill({ response, json });
    },
  );
  // A link to the issues opens Contract, where the points stand.
  await page.goto('/plan/documents/review?tab=issues');
  await expect(page).toHaveURL(/\/plan\/contract/);
  const alert = page.getByRole('main').getByRole('alert').filter({ hasText: 'This didn’t load' });
  await expect(alert).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/Nothing is open|to settle in the contract/)).toHaveCount(0);

  // Once the server answers, each page shows what it holds.
  failing = ['reading.items'];
  await alert.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('group', { name: 'How often is a report owed?' }).first()).toBeVisible();
  await expect(alert).toHaveCount(0);
  await page.goto('/plan/documents/review');
  await expect(alert).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/Every fact|facts to check|The contract names/)).toHaveCount(0);
  failing = [];
  await alert.getByRole('button', { name: 'Try again' }).click();
  await expect(heading(page, 'The contract names 10 dates')).toBeVisible();
  await expect(alert).toHaveCount(0);
  await page.unrouteAll({ behavior: 'wait' });
});

test('the project manager adds a Word file, which is processed into passages, and downloads the original', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/documents');
  const panel = await chooseFile(page, 'packages/eval/fixtures/en-04-marketing-1.docx');
  await panel.getByLabel('Its name', { exact: true }).fill('Marketing services agreement');
  await panel.getByRole('radio', { name: 'Read it', exact: true }).click();
  await panel.getByRole('button', { name: /^What it is/ }).click();
  await page.getByRole('menuitemradio', { name: 'Proposal', exact: true }).click();
  await panel.getByRole('button', { name: 'Add it', exact: true }).click();
  await expect(panel).toBeHidden();
  await expect(page.getByText(/^\u2068?Marketing services agreement\u2069? added$/).first()).toBeAttached();
  const row = await fileRow(page, 'Marketing services agreement');
  await expect(row.getByRole('cell', { name: 'Proposal', exact: true })).toBeVisible();

  // Its own words stand on its page once they are out of the file.
  await row.getByRole('link').click();
  await expect(heading(page, 'Marketing services agreement')).toBeVisible();
  await expect(page.getByRole('article', { name: 'Marketing services agreement' })).toContainText('The Agency shall manage the paid social media advertising', { timeout: 30_000 });
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Open the original Word file' }).click();
  expect((await download).suggestedFilename()).toBe('en-04-marketing-1.docx');

  // The same file again is recognised.
  await page.goto('/plan/documents');
  const again = await chooseFile(page, 'packages/eval/fixtures/en-04-marketing-1.docx');
  await again.getByRole('radio', { name: 'Read it', exact: true }).click();
  await again.getByRole('button', { name: 'Add it', exact: true }).click();
  await expect(again.getByRole('alert').getByText('This file is already in the project.')).toBeVisible();
  await expect(again.getByRole('link', { name: 'Open it' })).toBeVisible();
});

test('a scanned PDF is refused, and says why', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/documents');
  const panel = await chooseFile(page, 'packages/documents/test/fixtures/scan.pdf');
  await panel.getByRole('radio', { name: 'Read it', exact: true }).click();
  await panel.getByRole('button', { name: /^What it is/ }).click();
  await page.getByRole('menuitemradio', { name: 'Minutes', exact: true }).click();
  await panel.getByRole('button', { name: 'Add it', exact: true }).click();
  await expect(panel).toBeHidden();
  const row = await fileRow(page, /scan/);
  await expect(row.getByRole('cell', { name: 'It can’t be read', exact: true })).toBeVisible({ timeout: 30_000 });
  // Why is on its own page.
  await row.getByRole('link').click();
  await expect(page.getByRole('heading', { name: 'Its words can’t be read' })).toBeVisible();
  await expect(page.getByText(/This file is pictures of pages, so its words can’t be read\./)).toBeVisible();
});

test('only the project manager and co-manager see Deputy’s reading', async ({ page }) => {
  // Yousef, a team member, reads in Arabic.
  await signInAs(page, USERS.yousef.email);
  await setLanguage(page.request, 'ar');
  await page.goto('/plan/documents');
  await expectPage(page, 'المستندات');
  await expect(page.getByRole('button', { name: 'إضافة ملف' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'تكليف النائب بقراءتها' })).toHaveCount(0);
  await expect(page.getByRole('list', { name: 'ما قُرئ منها' })).toHaveCount(0);
  await expect(page.getByText(/للمراجعة/)).toHaveCount(0);
  await page.goto('/plan/documents/review');
  await expect(managersOnly(page, 'ar')).toBeVisible();

  // The server refuses too, whatever the app shows.
  const res = await page.request.get(`/trpc/reading.items?input=${encodeURIComponent(JSON.stringify({ json: { projectId: DEMO.project } }))}`, {
    headers: { 'x-almodeer-org': DEMO.org },
  });
  expect(res.status()).toBe(403);
});

test('when the original can’t be downloaded, the document stays open and says so', async ({ page }) => {
  // The signed link is refused, as when it has expired.
  await page.route('**/api/files/**', (route) => route.fulfill({ status: 403, json: { error: 'link_expired' } }));
  await signInAs(page, USERS.layla.email, '/plan/documents');
  await (await fileRow(page, 'Marketing services agreement')).getByRole('link').click();
  await expect(heading(page, 'Marketing services agreement')).toBeVisible();
  const at = page.url();
  const open = async () => {
    await page.getByRole('button', { name: 'More', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Open the original Word file' }).click();
  };
  await open();
  await expect(page.getByText('The file didn’t download. Try again.')).toBeVisible();
  await expect(page).toHaveURL(at);
  await expect(heading(page, 'Marketing services agreement')).toBeVisible();
  // It can be tried again from the same place.
  await open();
  await expect(page).toHaveURL(at);
});

test('a rule says that the facts and the plan are on their way, or that they did not load, never that there is nothing to count from', async ({ page }) => {
  test.setTimeout(120_000);
  const DUTY = 'Provide anonymised test data for user acceptance testing';
  await signInAs(page, USERS.layla.email, null);
  await ensureReading(page.request);
  // A promise is given its rule once every fact is checked.
  type Item = { id: string; version: number; reviewStatus: string };
  const facts = () => trpc<Item[]>(page.request, 'reading.items', { projectId: DEMO.project }, 'query');
  const unchecked = new Set((await facts()).filter((f) => f.reviewStatus === 'proposed').map((f) => f.id));
  await confirmFacts(page.request);

  // The facts and the plan fail while the page opens; from there on each is held back, then fails, then comes.
  const refused = ['reading.items', 'plan.get'];
  let failing = refused;
  let arrive = () => {};
  let held = Promise.resolve();
  const hold = () => (held = new Promise<void>((resolve) => (arrive = resolve)));
  await page.route(
    (url) => refused.some((p) => url.pathname.includes(p)),
    async (route) => {
      await held;
      const response = await route.fetch();
      const procedures = decodeURIComponent(new URL(route.request().url()).pathname).split('/trpc/')[1]!.split(',');
      if (!procedures.some((p) => failing.includes(p))) return route.fulfill({ response });
      const failed = (path: string) => ({ error: { json: { message: 'unavailable', code: -32603, data: { code: 'INTERNAL_SERVER_ERROR', httpStatus: 500, path } } } });
      const body = (await response.json()) as unknown;
      const json = Array.isArray(body) ? body.map((item, i) => (failing.includes(procedures[i]!) ? failed(procedures[i]!) : item)) : failed(procedures[0]!);
      await route.fulfill({ response, json });
    },
  );
  await page.goto('/plan/contract?view=dates');
  await page.locator('#main').getByRole('button', { name: new RegExp(`^${DUTY}`) }).first().click({ timeout: 30_000 });
  const promise = page.getByRole('dialog', { name: DUTY });
  await expect(promise.getByRole('button', { name: 'Set the date' })).toBeVisible();
  hold();
  await promise.getByRole('button', { name: 'Set the date' }).click();
  const sheet = page.getByRole('dialog', { name: `Set the date for “${DUTY}”` });
  await expect(sheet.getByRole('textbox', { name: 'What is due' })).toHaveValue(/\S/);

  const none = sheet.getByText(/No other confirmed milestone|The plan has no task/);
  const alert = sheet.getByRole('alert').filter({ hasText: 'This didn’t load' });
  const from = (kind: string) => sheet.getByRole('button', { name: kind, exact: true }).click();
  await from('A date in the contract');
  await expect(sheet.getByRole('img', { name: 'Loading' }).first()).toBeVisible();
  await expect(none).toHaveCount(0);
  await from('A plan task starts');
  await expect(sheet.getByRole('img', { name: 'Loading' }).first()).toBeVisible();
  await expect(none).toHaveCount(0);
  await expect(sheet.getByRole('button', { name: /^The plan task/ })).toHaveCount(0);

  // Neither came: each says so where it is chosen from.
  arrive();
  await expect(alert).toBeVisible({ timeout: 20_000 });
  await expect(none).toHaveCount(0);
  await from('A date in the contract');
  await expect(alert).toBeVisible({ timeout: 20_000 });
  await expect(none).toHaveCount(0);

  // Asked for again, they are there to choose from.
  failing = [];
  await alert.getByRole('button', { name: 'Try again' }).click();
  await expect(sheet.getByRole('button', { name: /^The contract date/ })).toBeVisible();
  await expect(alert).toHaveCount(0);
  await from('A plan task starts');
  await alert.getByRole('button', { name: 'Try again' }).click();
  await sheet.getByRole('button', { name: /^The plan task/ }).click();
  await expect(page.getByRole('menuitemradio', { name: 'Release for user acceptance testing' })).toBeVisible();
  await page.keyboard.press('Escape');
  await sheet.getByRole('button', { name: 'Close', exact: true }).click();

  // The facts wait to be checked again, as the journeys that follow find them. The open page learns of each and reads again, which
  // is the server's to answer and not this test's any more.
  await page.unrouteAll({ behavior: 'wait' });
  for (const f of (await facts()).filter((x) => unchecked.has(x.id))) await trpc(page.request, 'reading.review', { action: 'reopen', itemId: f.id, version: f.version }, 'mutation');
  expect((await facts()).filter((f) => f.reviewStatus === 'proposed')).toHaveLength(unchecked.size);
});
