import { expect, test, type Page } from '@playwright/test';
import { USERS, prepareSentRequest, signInAs } from './helpers';

/**
 * The history question, journey C6 (docs/reports-and-sponsor.md sections 12.10 and 18.3): "What did
 * we tell Qamar in March 2027?" lists the reports and the other documents sent to Qamar Health
 * Cluster that month, each with its recipients. It runs after the contract's journeys, which send
 * Payment request 1 (journey J2), so asking it never sets the contract's dates before journey J1
 * does. Deputy's answer is the HAND-WRITTEN fixture in fixtures/demo-reports.ts, never a model.
 */
const CUSTOM = '/report/reports?view=custom';

/** Asks in words, as the project manager does, and waits for Deputy to have read the question. */
async function ask(page: Page, words: string) {
  await page.getByRole('textbox', { name: 'Ask in words' }).fill(words);
  await page.getByRole('button', { name: 'Ask Deputy', exact: true }).click();
  await expect(page.getByText('Deputy is reading your question…')).toBeHidden({ timeout: 30_000 });
}

test('C6, as far as this step’s screens go: "What did we tell Qamar in March 2027?" lists the client progress report with both recipients, and Payment request 1 under Other documents once it is sent', async ({ page }) => {
  await signInAs(page, USERS.layla.email, null);
  await prepareSentRequest(page.request);
  await page.goto(CUSTOM);
  await ask(page, 'What did we tell Qamar in March 2027?');
  await expect(page.getByText(/Documents sent · Party: Qamar Health Cluster · March 2027/)).toBeVisible();
  const documents = page.getByTestId('custom-documents');
  const other = documents.getByRole('list', { name: 'Other documents' });
  await expect(other.getByRole('button', { name: /Payment request 1/ })).toBeVisible();
  // The row's lines are shown once and read once more after its name, so the first is the one in view.
  await expect(other.getByText(/Solution design accepted · sent on 10 March 2027/).first()).toBeVisible();
  await expect(other.getByText(/To Qamar Health Cluster/).first()).toBeVisible();
  // The client progress report marked sent on 10 March 2027 to Salma Rahman and Khalid Mansour (report-files.spec.ts
  // writes the approved reports) is listed under Reports, with both recipients.
  const reports = documents.getByRole('list', { name: 'Reports' });
  await expect(reports.getByRole('button', { name: /^Progress report 1/ })).toBeVisible();
  await expect(reports.getByText(/To Salma Rahman \(Qamar Health Cluster\), Khalid Mansour \(Qamar Health Cluster\)/).first()).toBeVisible();
});
