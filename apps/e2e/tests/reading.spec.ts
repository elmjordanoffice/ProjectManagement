import { expect, test } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEMO, USERS, ensureReading, heading, openFromSidebar, setLanguage, signInAs } from './helpers';

/**
 * Phase 1a journeys: the project manager asks Deputy to read the documents, reviews the facts,
 * settles issues and answers questions, and adds documents. The server serves hand-written answers
 * (fixtures/demo-reading.ts) through the real reading pipeline; no model is called.
 *
 * The reading runs first: an upload changes the documents, and with them what Deputy would read.
 */
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

test('the project manager asks Deputy to read the documents and reviews what it read', async ({ page }) => {
  await signInAs(page, USERS.layla.email);
  await setLanguage(page.request, 'en');
  await page.goto('/today');
  // Reading the documents is setup work, which the Overview's next step ranks after the delivery:
  // the two late pieces that hold up the most work come before it (UX-10). The reading starts from Documents.
  await expect(page.getByTestId('next-step')).toHaveText(/^Two pieces are late: Write the solution design document \(Yousef Karim, \d+ days\) and UX design and clickable prototype \(Dana Yassin, \d+ days\)\./);
  await openFromSidebar(page, 'Plan', 'Documents');
  await expect(heading(page, 'Documents')).toBeVisible();
  // Documents opens on the archive's Files (step 3h-a); the reading is its Contract reading.
  await page.getByRole('radio', { name: 'Contract reading' }).click();

  await page.getByRole('button', { name: 'Read the documents' }).click();
  // Deputy's card says what the reading found in every file; each thumbnail counts the facts read from its own file.
  await expect(page.locator('#main').getByText('33 facts to review', { exact: true })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('link', { name: /^Services agreement: Qamar patient portal.*27 facts to review$/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Annex B: delivery schedule.*6 facts to review$/ })).toBeVisible();
  await expect(page.locator('#main').getByText('33 facts to review')).toHaveCount(1);
  await expect(page.getByText(/4 open issues · 3 questions for you/)).toBeVisible();
  await page.getByRole('button', { name: 'Review', exact: true }).click();

  // The stack: one fact at a time beside its passage.
  await expect(heading(page, 'Review')).toBeVisible();
  await expect(page.getByText('0 of 33 reviewed')).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: /Design, build, test and deploy the patient portal/ })).toBeVisible();
  await expect(page.getByText('Clause 2.1').first()).toBeVisible();
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByText('1 of 33 reviewed')).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: /Integrate the portal with the hospital information system/ })).toBeVisible();

  // Reject with a reason.
  await page.getByRole('button', { name: 'Reject' }).click();
  await page.getByRole('radio', { name: 'It repeats another fact' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Reject' }).click();
  await expect(page.getByText('2 of 33 reviewed')).toBeVisible();

  // Jump to the milestone whose date isn't in its quote: Deputy says to check it.
  await page.getByRole('button', { name: /M4 Release for user acceptance testing/ }).click();
  await expect(page.getByText('The date in this fact isn’t in the quoted words. Check it against the passage before you confirm.')).toBeVisible();

  // Correct it: the date as read is kept beside the correction.
  await page.getByRole('button', { name: 'Correct' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Date', { exact: true }).fill('2027-06-31');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.getByText('Enter a real date as year-month-day, for example 2027-06-15.')).toBeVisible();
  await dialog.getByLabel('Date', { exact: true }).fill('2027-06-15');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('3 of 33 reviewed')).toBeVisible();
  await page.getByRole('button', { name: /M4 Release for user acceptance testing/ }).click();
  await expect(page.getByText('Corrected').first()).toBeVisible();
  const read = page.getByText('Deputy read', { exact: true }).locator('..');
  await expect(read).toContainText('22 June 2027');

  // Issues: settle the contradiction with a note.
  await page.getByRole('radio', { name: /^Issues/ }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Two dates for the testing release' })).toBeVisible();
  await page.getByRole('button', { name: 'Mark resolved' }).first().click();
  await page.getByRole('dialog').getByLabel('How it was settled').fill('The client confirmed 15 June in the kick-off meeting.');
  await page.getByRole('dialog').getByRole('button', { name: 'Mark resolved' }).click();
  await expect(page.getByText('The client confirmed 15 June in the kick-off meeting.')).toBeVisible();

  // Questions: an answer becomes a source of its own.
  await page.getByRole('radio', { name: /^Questions/ }).click();
  await page.getByLabel('Your answer').first().fill('15 June 2027, agreed with the client on 12 January.');
  await page.getByRole('button', { name: 'Save answer' }).first().click();
  await expect(page.getByText('Read the documents again to use your answers.')).toBeVisible();
  await expect(page.getByText(/Answered on/)).toBeVisible();

  // The overview now lists the facts still waiting for a decision.
  await page.goto('/today');
  await expect(page.getByRole('list', { name: 'Waiting for your decision' }).getByText('30 facts to review', { exact: true })).toBeVisible();

  // Each document is one compact row of the list, one tap deeper than the thumbnails: its pages and
  // passages, the facts confirmed from it, and when it was read (UX-65).
  await page.goto('/plan/documents?view=reading');
  await page.getByRole('button', { name: 'Show as a list' }).click();
  const rows = page.getByRole('list', { name: 'Documents' }).getByRole('listitem');
  await expect(rows.first().getByText(/^Contract · \d+ pages · \d+ passages · [1-9]\d* of \d+ facts confirmed · Read on /)).toBeVisible();
});

test('a cited passage opens the document at that passage', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/documents/review');
  await page.getByRole('link', { name: /^Open in the document: Clause/ }).first().click();
  await expect(page).toHaveURL(/\/plan\/documents\/[0-9a-f-]{36}\?passage=[0-9a-f-]{36}/);
  await expect(page.getByRole('heading', { level: 1, name: /Services agreement|Annex B/ })).toBeVisible();
});

test('when the facts or issues do not load, the review says so and tries again, never that there are none', async ({ page }) => {
  await signInAs(page, USERS.layla.email, null);
  await ensureReading(page.request);
  // The facts and issues answers fail; the rest of the same batch is answered as usual.
  let failing = ['reading.items', 'reading.findings'];
  await page.route(
    (url) => url.pathname.includes('reading.items') || url.pathname.includes('reading.findings'),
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
  await page.goto('/plan/documents/review?tab=issues');
  await expect(heading(page, 'Review')).toBeVisible();
  const alert = page.getByRole('alert').filter({ hasText: 'This didn’t load' });
  await expect(alert).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('No issues found')).toHaveCount(0);
  await page.getByRole('radio', { name: /^Facts/ }).click();
  await expect(alert).toBeVisible();
  await expect(page.getByText('Every fact is reviewed')).toHaveCount(0);
  await expect(page.getByText(/reviewed$/)).toHaveCount(0);

  // Once the server answers, each tab shows what it holds.
  failing = [];
  await alert.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText(/^\d+ of 33 reviewed$/)).toBeVisible();
  await expect(alert).toHaveCount(0);
  await page.getByRole('radio', { name: /^Issues/ }).click();
  await alert.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Two dates for the testing release' })).toBeVisible();
  await expect(alert).toHaveCount(0);
});

test('the project manager adds a Word file, which is processed into passages, and downloads the original', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/documents?view=reading');
  await page.getByRole('button', { name: 'Add a document' }).click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose a file' }).click();
  await (await chooser).setFiles(path.join(root, 'packages/eval/fixtures/en-04-marketing-1.docx'));
  await page.getByLabel('Title', { exact: true }).fill('Marketing services agreement');
  await page.getByRole('radio', { name: 'Proposal', exact: true }).click();
  await page.getByRole('button', { name: 'Add document' }).click();
  await expect(page.getByText('Added. Almodeer is processing the file.')).toBeVisible();
  const tile = page.getByRole('listitem').filter({ hasText: 'Marketing services agreement' });
  await expect(tile.getByText(/passages/)).toBeVisible({ timeout: 30_000 });

  await tile.getByRole('link').click();
  await expect(heading(page, 'Marketing services agreement')).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download the original' }).click();
  expect((await download).suggestedFilename()).toBe('en-04-marketing-1.docx');

  // The same file again is recognised.
  await page.goto('/plan/documents?view=reading');
  await page.getByRole('button', { name: 'Add a document' }).click();
  const again = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose a file' }).click();
  await (await again).setFiles(path.join(root, 'packages/eval/fixtures/en-04-marketing-1.docx'));
  await page.getByRole('button', { name: 'Add document' }).click();
  await expect(page.getByText('This file is already in the project.')).toBeVisible();
});

test('a scanned PDF is refused, and says why', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/documents?view=reading');
  await page.getByRole('button', { name: 'Add a document' }).click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose a file' }).click();
  await (await chooser).setFiles(path.join(root, 'packages/documents/test/fixtures/scan.pdf'));
  await page.getByRole('radio', { name: 'Minutes' }).click();
  await page.getByRole('button', { name: 'Add document' }).click();
  const tile = page.getByRole('listitem').filter({ hasText: 'scan' });
  await expect(tile.getByText('Couldn’t be read')).toBeVisible({ timeout: 30_000 });
  // Why is on its row of the list, one tap deeper than its thumbnail.
  await page.getByRole('button', { name: 'Show as a list' }).click();
  await expect(tile.getByText(/This is a scanned or image-only file/)).toBeVisible();
});

test('only the project manager and co-manager see Deputy’s reading', async ({ page }) => {
  // Yousef, a team member, reads in Arabic.
  await signInAs(page, USERS.yousef.email);
  await setLanguage(page.request, 'ar');
  await page.goto('/plan/documents?view=reading');
  await expect(heading(page, 'المستندات')).toBeVisible();
  await expect(page.getByRole('button', { name: 'إضافة مستند' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'قراءة المستندات' })).toHaveCount(0);
  await page.goto('/plan/documents/review');
  await expect(page.getByText('لا يرى قراءة النائب إلا مدير المشروع ونائبه.')).toBeVisible();

  // The server refuses too, whatever the app shows.
  const res = await page.request.get(`/trpc/reading.items?input=${encodeURIComponent(JSON.stringify({ json: { projectId: DEMO.project } }))}`, {
    headers: { 'x-almodeer-org': DEMO.org },
  });
  expect(res.status()).toBe(403);
});

test('when the original can’t be downloaded, the document stays open and says so', async ({ page }) => {
  // The signed link is refused, as when it has expired.
  await page.route('**/api/files/**', (route) => route.fulfill({ status: 403, json: { error: 'link_expired' } }));
  await signInAs(page, USERS.layla.email, '/plan/documents?view=reading');
  await page.getByRole('listitem').filter({ hasText: 'Marketing services agreement' }).getByRole('link').click();
  await expect(heading(page, 'Marketing services agreement')).toBeVisible();
  const at = page.url();
  await page.getByRole('button', { name: 'Download the original' }).click();
  await expect(page.getByText('The file didn’t download. Try again.')).toBeVisible();
  await expect(page).toHaveURL(at);
  await expect(heading(page, 'Marketing services agreement')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download the original' })).toBeEnabled();
});
