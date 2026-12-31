import { expect, test, type Page } from '@playwright/test';
import { USERS, prepareSentRequest, setLook, signInAs } from './helpers';
import { approveOnPage, markSentOnPage, prepareOnPage } from './report-delivery';

/**
 * The history question, journey C6 (docs/reports-and-sponsor.md sections 12.10 and 18.3): Layla
 * prepares the client progress report, approves it and marks it given on 10 March 2027 to Salma Rahman
 * and Khalid Mansour, and marks a weekly status given to the team. "What did we tell Qamar in March
 * 2027?" then lists the progress report with both recipients, and Payment request 1 under Other
 * documents; the weekly status, which went to our own team, is not listed.
 *
 * It runs after the contract's journeys, which send Payment request 1 (journey J2), so asking it never
 * sets the contract's dates before journey J1 does. Deputy's words and answer are the HAND-WRITTEN
 * fixtures in fixtures/demo-reports.ts, never a model.
 */
const CUSTOM = '/report/reports/custom';

/** Asks in words, as the project manager does, and waits for Deputy to have read the question. */
async function ask(page: Page, words: string) {
  await page.getByRole('textbox', { name: 'Ask in words' }).fill(words);
  await page.getByRole('button', { name: 'Ask', exact: true }).click();
  await expect(page.getByText('Deputy is reading your question…')).toBeHidden({ timeout: 30_000 });
}

test('C6: "What did we tell Qamar in March 2027?" lists the client progress report given to Salma and Khalid, and Payment request 1 under Other documents, but not the weekly status sent to the team', async ({ page }) => {
  test.setTimeout(120_000);
  await signInAs(page, USERS.layla.email, null);
  await setLook(page.request, 'en', 'light');
  await prepareSentRequest(page.request);

  const progress = await prepareOnPage(page, 'client_progress');
  await approveOnPage(page, progress.id);
  await markSentOnPage(page, [
    { name: 'Salma Rahman', party: 'Qamar Health Cluster' },
    { name: 'Khalid Mansour', party: 'Qamar Health Cluster' },
  ]);
  const weekly = await prepareOnPage(page, 'weekly_status');
  await approveOnPage(page, weekly.id);
  await markSentOnPage(page, [{ name: USERS.yousef.name, party: 'Sarab Systems' }], ['The team']);

  await page.goto(CUSTOM);
  await ask(page, 'What did we tell Qamar in March 2027?');
  await expect(page.getByText(/Documents sent\s· Party: Qamar Health Cluster\s· March\s2027/)).toBeVisible();
  const documents = page.getByTestId('custom-documents');
  const reports = documents.getByRole('list', { name: 'Reports' });
  await expect(reports.getByRole('link', { name: new RegExp(`^${progress.title}`) })).toBeVisible();
  // A report is given, as its own button says; a request is sent.
  await expect(reports.getByText(/Client progress report\s· given on 10\sMarch\s2027/).first()).toBeVisible();
  // Both recipients, in the order the sheet offered them, by name.
  await expect(reports.getByText(/To Khalid Mansour \(Qamar Health Cluster\), Salma Rahman \(Qamar Health Cluster\)/).first()).toBeVisible();
  await expect(documents.getByText(weekly.title)).toHaveCount(0);
  const other = documents.getByRole('list', { name: 'Other documents' });
  await expect(other.getByRole('link', { name: /Payment request 1/ })).toBeVisible();
  await expect(other.getByText(/Solution design accepted\s· sent on 10\sMarch\s2027/).first()).toBeVisible();
  await expect(other.getByText(/To Qamar Health Cluster/).first()).toBeVisible();
});
